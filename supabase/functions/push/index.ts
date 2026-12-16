// Supabase Edge Function "push": schickt die Mitteilungen aufs Handy.
// Supabase Cron ruft sie alle 15 Minuten auf. Sie schaut für jedes Abo nach,
// ob gerade eine Mitteilung fällig ist (Satz, Überraschung oder strenger Antreiber).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

/* ---------- Einstellungen und Hilfen ---------- */
export const DEF = {
  times: ["07:30", "10:00", "12:30", "15:00", "17:30", "20:00"],
  weStart: "09:30",
  checks: ["13:00", "16:30", "19:30"],
  strict: true,
  extra: true,
  tz: "Europe/Zurich",
};
const S = "Ich bin froh und dankbar";
const pad = (n: number) => String(n).padStart(2, "0");
const toMin = (t: string) => {
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
};
const hhmm = (m: number) => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
const trim = (s: unknown) => String(s || "").trim().replace(/[.!]+$/, "");
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Ortszeit: Datum, Wochentag (Mo=0) und Minuten seit Mitternacht */
export function local(d: Date, tz: string) {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
  }).formatToParts(d)) p[x.type] = x.value;
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, wd, min: +p.hour * 60 + +p.minute };
}

/** Zufall, der für denselben Tag immer gleich ausfällt */
export function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(a: T[], r: () => number) => a[Math.floor(r() * a.length)];
function shuffle<T>(a: T[], r: () => number) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/* ---------- Was ist heute wann fällig? ---------- */
export type Ev = { id: string; at: number; kind: "fix" | "extra" | "check"; i: number };
export function dayPlan(cfg: typeof DEF, date: string, wd: number, uid: string): Ev[] {
  const we = wd >= 5;
  const ws = toMin(cfg.weStart || DEF.weStart);
  let fix = (cfg.times && cfg.times.length ? cfg.times : DEF.times).map(toMin).filter((x) => !isNaN(x));
  if (we) {
    // Wochenende: später starten, zu nahe Zeiten danach fallen weg
    fix = [...new Set(fix.map((x) => Math.max(x, ws)))].sort((a, b) => a - b)
      .filter((x, i, a) => i === 0 || x - a[0] >= 60);
  }
  fix = [...new Set(fix)].sort((a, b) => a - b);
  const ev: Ev[] = fix.map((at, i) => ({ id: "f" + i, at, kind: "fix", i }));
  if (cfg.strict !== false) {
    (cfg.checks || DEF.checks).map(toMin).forEach((at, i) => ev.push({ id: "c" + i, at, kind: "check", i }));
  }
  if (cfg.extra !== false) {
    const r = rng(uid + date + "x");
    const n = r() < 0.5 ? 2 : 3;
    const from = we ? Math.max(ws, 10 * 60) : 8 * 60 + 30, to = 21 * 60;
    let tries = 0, k = 0;
    while (k < n && tries++ < 200) {
      const at = from + Math.floor(r() * ((to - from) / 5)) * 5;
      if (ev.some((e) => Math.abs(e.at - at) < 40)) continue;
      ev.push({ id: "x" + k, at, kind: "extra", i: k });
      k++;
    }
  }
  return ev.sort((a, b) => a.at - b.at);
}

/* ---------- Texte ---------- */
type Task = { id: string; t: string; p?: number; g?: string };
type Msg = { title: string; body: string; tag?: string };

export function context(data: any, date: string) {
  const P = data?.profile || {}, A = P.a || {}, L = data?.learn || {};
  const votes = L.votes || {};
  const goals: any[] = (P.goals || []).filter((g: any) => g && g.title);
  let sent: string[] = (P.sentences || []).filter((s: string) => (votes[s] || 0) > -2);
  // Satz der Woche aus dem Sonntags-Check-in
  const wk = L.wk || {};
  const lastWk = Object.keys(wk).sort().pop();
  const plan = lastWk && wk[lastWk].plan;
  const week = plan && plan.w && plan.d ? `${S}, dass ich weiss: Wenn ${lc(trim(plan.w))}, dann ${lc(trim(plan.d))}.` : null;
  if (week && !sent.includes(week)) sent.push(week);
  if (!sent.length) sent = [`${S}, dass ich jeden Tag ein bisschen besser werde.`];
  const fav = sent.filter((s) => (votes[s] || 0) >= 2);
  const grat = A.grateful ? [A.grateful.a, A.grateful.b, A.grateful.c].map(trim).filter(Boolean) : [];
  // Tagesliste: heute, sonst die letzte bekannte Liste
  const days = data?.days || {};
  const today = days[date] || null;
  let list: Task[] = today?.list || [];
  if (!list.length) {
    const k = Object.keys(days).filter((d) => d < date && days[d]?.list?.length).sort().pop();
    list = k ? days[k].list.filter((t: Task) => !String(t.id).startsWith("u")) : [];
  }
  const done = today?.done || {};
  return { A, goals, sent, fav, week, grat, list, done, off: !!today?.off, name: trim(A.name) };
}
type Ctx = ReturnType<typeof context>;

const daysLeft = (iso: string, date: string) =>
  Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(date + "T00:00:00Z")) / 864e5);
const gname = (g: any) => trim(g.short || g.title);

function sentenceFor(c: Ctx, want: string, used: Set<string>, r: () => number) {
  const goalWords = c.goals.map(gname).filter(Boolean);
  const cat = (s: string) =>
    s === c.week || /\bWenn\b/.test(s) ? "wenn" :
    goalWords.some((w: string) => s.includes(w)) ? "ziel" :
    s.startsWith(S + " für") ? "dank" : "ich";
  const pool = shuffle(c.sent.concat(c.fav), r);
  const s = pool.find((x) => !used.has(x) && cat(x) === want) || pool.find((x) => !used.has(x)) || pick(pool, r);
  used.add(s);
  return s;
}

function countdown(c: Ctx, date: string, r: () => number): Msg | null {
  const gs = c.goals.filter((g: any) => g.date && daysLeft(g.date, date) >= 0);
  if (!gs.length) return null;
  const g: any = pick(gs, r), n = daysLeft(g.date, date);
  const step = g.step ? ` Heute zählt: ${trim(g.step)}.` : " Was tust du heute dafür?";
  return { title: n === 0 ? `Heute: ${gname(g)}` : `Noch ${n} ${n === 1 ? "Tag" : "Tage"} bis ${gname(g)}`, body: `${S}, dass ich jeden Tag näher an ${gname(g)} komme.${step}` };
}

function gratitude(c: Ctx, r: () => number): Msg {
  if (c.grat.length) {
    const g = c.grat.length > 1 ? c.grat.slice(0, -1).join(", ") + " und " + c.grat[c.grat.length - 1] : c.grat[0];
    return { title: "Dankbarkeit", body: `${S} für ${g}. Und für alles, was ich heute geschafft habe.` };
  }
  return { title: "Dankbarkeit", body: `${S} für alles, was ich heute geschafft habe.` };
}

const FIX_WANT = ["ziel", "ziel", "ich", "wenn", "ziel", "dank"];
const FIX_TITLE = ["Guten Morgen", "Dein Satz", "Dein Satz", "Dein Satz", "Dein Satz", "Zum Abend"];

export function fixMsg(c: Ctx, i: number, n: number, date: string, uid: string, used: Set<string>): Msg {
  const r = rng(uid + date + "f" + i);
  const last = i === n - 1 && n > 1;
  if (last && (c.grat.length || r() < 0.5)) return gratitude(c, r);
  const want = FIX_WANT[Math.min(i, FIX_WANT.length - 2)] || "ich";
  return { title: i === 0 ? (c.name ? `Guten Morgen, ${c.name}` : FIX_TITLE[0]) : last ? FIX_TITLE[5] : FIX_TITLE[1], body: sentenceFor(c, want, used, r) };
}

export function extraMsg(c: Ctx, i: number, date: string, uid: string, used: Set<string>): Msg {
  const r = rng(uid + date + "x" + i);
  const kind = pick(["satz", "ziel", "dank", "satz", "ziel"], r);
  if (kind === "ziel") {
    const m = countdown(c, date, r);
    if (m) return m;
  }
  if (kind === "dank" && c.grat.length) {
    const g = pick(c.grat, r);
    return { title: "Kurz innehalten", body: `${S} für ${g}.` };
  }
  return { title: "Erinnerung", body: sentenceFor(c, pick(["ziel", "ich", "wenn"], r), used, r) };
}

/** Der strenge Antreiber: schaut, wie weit die Tagesliste ist */
export function checkMsg(c: Ctx, at: number, date: string, uid: string, isLast: boolean, k = 0): Msg | null {
  if (c.off || !c.list.length) return null;
  const r = rng(uid + date + "c" + at);
  const n = c.list.length;
  const d = c.list.filter((t) => c.done[t.id]).length;
  const open = c.list.filter((t) => !c.done[t.id]).sort((a, b) =>
    (b.g === "Ziele" ? 1 : 0) - (a.g === "Ziele" ? 1 : 0) || (b.p || 0) - (a.p || 0));
  // jede Kontrolle nimmt eine andere offene Aufgabe dran (Ziele zuerst)
  if (isLast) k = 0;
  const q = (t?: Task) => (t ? "«" + trim(t.t) + "»" : "");
  const t1 = q(open[k % open.length]), t2 = open.length > 1 ? q(open[(k + 1) % open.length]) : "";
  const time = hhmm(at);
  const g = c.goals.length ? gname(pick(c.goals, r)) : "deine Ziele";
  if (!open.length) {
    return { title: "Alles erledigt", body: pick([
      `${n} von ${n}. So will ich das sehen. Morgen genauso, keine Ausnahme.`,
      `Alles abgehakt. Gut. Genau so kommst du zu ${g}. Nicht nachlassen.`,
    ], r), tag: "check" };
  }
  const want = isLast ? 0.85 : at < 15 * 60 ? 0.35 : 0.6;
  if (d / n >= want) {
    return { title: `${d} von ${n} erledigt`, body: pick([
      `Okay, du bist im Plan. Aber fertig bist du nicht. Als Nächstes: ${t1}.`,
      `Gut, weiter so. Jetzt nicht chillen. ${t1}, dann sehen wir weiter.`,
    ], r), tag: "check" };
  }
  const body = isLast
    ? pick([
      `Der Tag ist fast vorbei und ${open.length} Aufgaben sind noch offen. Kein Gejammer. ${t1}${t2 ? " und " + t2 : ""}, dann darfst du ausruhen.`,
      `${time} Uhr. ${d === 0 ? "Null erledigt, dein Streak ist in Gefahr." : `Erst ${d} von ${n}.`} Steh auf und mach ${t1}. Sofort.`,
      `Du wolltest ${g} schaffen. Mit ${d} von ${n} heute wird das nichts. ${t1}. Jetzt, nicht morgen.`,
    ], r)
    : d === 0
    ? pick([
      `${time} Uhr und null erledigt. Ernsthaft? Handy weg und fang an: ${t1}. Keine Ausreden.`,
      `Noch gar nichts abgehakt. So wird das nichts mit ${g}. Jetzt: ${t1}. 10 Minuten, sofort.`,
    ], r)
    : pick([
      `${time} Uhr und erst ${d} von ${n} erledigt. Das reicht nicht. Handy weg und jetzt: ${t1}. Keine Ausreden.`,
      `Was ist los? ${d} von ${n}. Du willst ${g} schaffen, also steh auf und mach ${t1}. Jetzt, nicht später.`,
      `Schluss mit Aufschieben. ${t1}. Leg los, bevor du es dir ausredest.`,
    ], r);
  return { title: d === 0 ? "Antreiber: Null erledigt" : `Antreiber: erst ${d} von ${n}`, body, tag: "check" };
}

/** Alle Mitteilungen eines Tages (für Tests und für den Lauf) */
export function messagesFor(data: any, uid: string, now: Date) {
  const cfg = { ...DEF, ...(data?.notify || {}) };
  const L = local(now, cfg.tz || DEF.tz);
  const c = context(data, L.date);
  const ev = dayPlan(cfg, L.date, L.wd, uid);
  const used = new Set<string>();
  const nFix = ev.filter((e) => e.kind === "fix").length;
  const lastCheck = Math.max(...ev.filter((e) => e.kind === "check").map((e) => e.at));
  return {
    L, cfg,
    list: ev.map((e) => ({
      ...e,
      msg: e.kind === "fix" ? fixMsg(c, e.i, nFix, L.date, uid, used)
        : e.kind === "extra" ? extraMsg(c, e.i, L.date, uid, used)
        : checkMsg(c, e.at, L.date, uid, e.at === lastCheck, e.i),
    })),
  };
}

/* ---------- Server ---------- */
const URL_ = Deno.env.get("SUPABASE_URL")!;
function adminKey() {
  try {
    const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    if (k.default) return k.default;
  } catch (_) { /* alte Schlüssel */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

async function config(db: any) {
  const get = async () => {
    const { data } = await db.from("push_config").select("k,v");
    return Object.fromEntries((data || []).map((x: any) => [x.k, x.v]));
  };
  let c = await get();
  if (!c.vapid_public || !c.vapid_private) {
    const k = webpush.generateVAPIDKeys();
    await db.from("push_config").upsert([{ k: "vapid_public", v: k.publicKey }, { k: "vapid_private", v: k.privateKey }], { onConflict: "k", ignoreDuplicates: true });
    c = await get();
    if (!c.vapid_public) throw new Error("push_config nicht lesbar: SQL für Mitteilungen (inkl. grant an service_role) ausführen");
  }
  webpush.setVapidDetails("https://yannisbrunner08-ops.github.io/Selbstoptimierung/", c.vapid_public, c.vapid_private);
  return c;
}

async function send(db: any, subs: any[], msg: Msg) {
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 3600, urgency: "normal" });
      ok++;
    } catch (e: any) {
      // Abo gibt es nicht mehr (z.B. App gelöscht): entfernen
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
      else console.error("push", e?.statusCode, e?.body || e?.message);
    }
  }
  return ok;
}

async function runCron(db: any) {
  const { data: subs } = await db.from("push_subs").select("endpoint,user_id,sub");
  const byUser: Record<string, any[]> = {};
  for (const s of subs || []) (byUser[s.user_id] ||= []).push(s);
  const now = new Date();
  let sent = 0;
  for (const uid in byUser) {
    const { data: row } = await db.from("app_state").select("data").eq("user_id", uid).maybeSingle();
    const data = row?.data || {};
    if (data.notify && data.notify.on === false) continue;
    const { L, list } = messagesFor(data, uid, now);
    // fällig: in den letzten 30 Minuten (falls ein Lauf etwas später kommt)
    for (const e of list) {
      if (!e.msg || e.at > L.min || e.at <= L.min - 30) continue;
      const slot = L.date + "|" + e.id + "|" + e.at;
      const { error } = await db.from("push_log").insert({ user_id: uid, slot });
      if (error) continue; // schon geschickt
      sent += await send(db, byUser[uid], { ...e.msg, tag: e.msg.tag || e.kind });
    }
  }
  await db.from("push_log").delete().lt("sent_at", new Date(Date.now() - 8 * 864e5).toISOString());
  return sent;
}

async function handler(req: Request) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const db = createClient(URL_, adminKey(), { auth: { persistSession: false } });
  const cfg = await config(db);
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* leer */ }

  if (body.action === "key") return json({ key: cfg.vapid_public });

  if (req.headers.get("x-cron")) {
    if (req.headers.get("x-cron") !== cfg.cron) return json({ error: "nein" }, 401);
    return json({ sent: await runCron(db) });
  }

  // Test-Mitteilung für den angemeldeten Benutzer
  if (body.action === "test") {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await db.auth.getUser(token);
    if (!u?.user) return json({ error: "Nicht angemeldet" }, 401);
    const uid = u.user.id;
    const { data: subs } = await db.from("push_subs").select("endpoint,sub").eq("user_id", uid);
    if (!subs?.length) return json({ error: "Kein Abo" }, 404);
    const { data: row } = await db.from("app_state").select("data").eq("user_id", uid).maybeSingle();
    const { list } = messagesFor(row?.data || {}, uid, new Date());
    const kind = body.kind === "check" ? "check" : "fix";
    const e = list.find((x) => x.kind === kind && x.msg) || list.find((x) => x.msg);
    const msg = e?.msg || { title: "Test", body: `${S}, dass meine Mitteilungen funktionieren.` };
    return json({ sent: await send(db, subs, { ...msg, tag: "test" }) });
  }
  return json({ error: "Unbekannt" }, 400);
}

// Fehler verständlich zurückgeben (mit CORS, damit die App sie sieht)
async function safe(req: Request) {
  try {
    return await handler(req);
  } catch (e: any) {
    console.error(e);
    return json({ error: String(e?.message || e) }, 500);
  }
}

if (!Deno.env.get("PUSH_TEST")) Deno.serve(safe);
