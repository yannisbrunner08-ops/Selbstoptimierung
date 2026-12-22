// Supabase Edge Function "push": schickt die Mitteilungen aufs Handy.
// Supabase Cron ruft sie alle 15 Minuten auf. Sie schaut für jedes Abo nach,
// ob gerade eine Mitteilung fällig ist (Tagesplan, Satz, Überraschung oder strenger Antreiber).
// Dazu holt sie für die App den Kalender, den Stundenplan und die Polar-Daten.
// Links und Schlüssel liegen nur in der Tabelle push_config, die nur der Server lesen darf.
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
export type Ev = { id: string; at: number; kind: "fix" | "extra" | "check" | "plan" | "open" | "twice" | "term" | "bed" | "day" | "week"; i: number; task?: string; before?: number };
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
type Task = { id: string; t: string; p?: number; g?: string; m?: number; s?: string };
/** Termin von heute: Name, Beginn, Ende, und wann er losmuss (null: kein Weg nötig) */
type Term = { t: string; a: number; b: number; go?: number | null };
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
  // Hauptziel (Think and Grow Rich): Ziel, Datum, Preis
  const ch = P.chief || null;
  const chief = ch ? (goals.find((g: any) => g.title === ch.t) || (P.goals || [])[ch.gi] || null) : null;
  // Erfolgsglas (Can't Hurt Me) und Pläne/2-Minuten-Versionen (Atomic Habits)
  const jar: string[] = (L.jar || []).map((j: any) => trim(j.t)).filter(Boolean);
  if (A.proud && !jar.includes(trim(A.proud))) jar.unshift(trim(A.proud));
  const plans: Record<string, string> = L.plans || {};
  const minis: Record<string, string> = L.minis || {};
  // Nie zweimal verpassen: War gestern ein Tag mit null Punkten?
  const y = new Date(Date.parse(date + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
  const first = Object.keys(days).sort()[0] || date;
  const yd = days[y];
  const missed = y >= first && !(L.iced || {})[y] && !(yd && (yd.off || (yd.g != null ? yd.g : Object.keys(yd.done || {}).length) > 0));
  // Wochenplanung: Schule/Ferien, Termine, volle Tage
  const dt = new Date(date + "T12:00:00Z"), wdx = (dt.getUTCDay() + 6) % 7;
  const mon = new Date(dt.getTime() - wdx * 864e5).toISOString().slice(0, 10);
  const wp = (L.wp || {})[mon] || {};
  const terms: string[] = wp.ter && wp.ter[wdx] ? String(wp.ter[wdx]).split(/\s*[;,\n]\s*(?=\d|[A-ZÄÖÜ])/).filter(Boolean) : [];
  const te: Term[] | null = Array.isArray(today?.te) ? today.te.filter((x: any) => x && typeof x.a === "number") : null;
  const bz: number[][] = Array.isArray(today?.bz) ? today.bz : []; // Schule
  return { te, bz, wk: typeof today?.wk === "number" ? today.wk : null, A, goals, sent, fav, week, grat, list, done, off: !!today?.off, name: trim(A.name),
    chief: chief && chief.title ? chief : null, price: trim(ch?.price), jar, plans, minis, missed,
    mode: String(wp.mode || ""), busy: Array.isArray(wp.busy) && wp.busy.includes(wdx), terms,
    one: String(today?.one || ""), wdx, bt: today?.bt };
}
type Ctx = ReturnType<typeof context>;

/** Uhrzeit aus einem Wenn-dann-Plan lesen: «16:00», «16.30», «16 Uhr» */
export function planTime(s: string): number | null {
  const m = String(s || "").match(/\b([01]?\d|2[0-3])(?:[:.]([0-5]\d)|\s*uhr)/i);
  if (!m) return null;
  return +m[1] * 60 + (m[2] ? +m[2] : 0);
}
function chiefLine(c: Ctx, date: string) {
  const g: any = c.chief;
  if (!g) return null;
  const n = g.date ? daysLeft(g.date, date) : null;
  const pr = c.price ? ` Dafür gebe ich: ${c.price}.` : "";
  return {
    title: n != null && n >= 0 ? `Hauptziel · noch ${n} ${n === 1 ? "Tag" : "Tage"}` : "Dein Hauptziel",
    body: `${S}, dass ich ${trim(g.title)} geschafft habe.${pr} Lies es laut.`,
  };
}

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

/** Neue Woche oder neuer Monat = frischer Start (Fresh-Start-Effekt, Dai, Milkman & Riis 2014) */
function freshStart(c: Ctx, date: string) {
  if (date.endsWith("-01")) return "Neuer Monat, frischer Start";
  if (c.wdx === 0) return "Neue Woche, frischer Start";
  return null;
}
function morningTitle(c: Ctx, date: string) {
  const f = freshStart(c, date);
  return f ? (c.name ? `${f}, ${c.name}` : f) : c.name ? `Guten Morgen, ${c.name}` : FIX_TITLE[0];
}

export function fixMsg(c: Ctx, i: number, n: number, date: string, uid: string, used: Set<string>): Msg {
  const r = rng(uid + date + "f" + i);
  const last = i === n - 1 && n > 1;
  // Think and Grow Rich: Hauptziel morgens und abends laut lesen
  const ch = chiefLine(c, date);
  if (ch && i === 0) {
    const f = freshStart(c, date);
    return { title: f ? `${f} · ${ch.title}` : c.name ? `Guten Morgen, ${c.name} · ${ch.title}` : ch.title, body: ch.body };
  }
  if (ch && last && r() < 0.5) return { title: "Vor dem Schlafen", body: ch.body.replace("Lies es laut.", "Lies es laut, mit Gefühl, und dann ab ins Bett.") };
  if (last && (c.grat.length || r() < 0.5)) return gratitude(c, r);
  const want = FIX_WANT[Math.min(i, FIX_WANT.length - 2)] || "ich";
  // Selbstgespräch in der Du-Form wirkt stärker als «ich» (Dolcos & Albarracín 2014)
  const DU = c.name ? [`Du schaffst das, ${c.name}.`, `${c.name}, du bist dran. Bleib dran.`, `Du weisst, was zu tun ist, ${c.name}.`, `Zeig heute, wer du bist, ${c.name}.`]
    : ["Du schaffst das.", "Du bist dran. Bleib dran.", "Du weisst, was zu tun ist.", "Zeig heute, wer du bist."];
  const du = r() < 0.6 ? " " + DU[(i + Math.floor(r() * 2)) % DU.length] : "";
  return { title: i === 0 ? morningTitle(c, date) : last ? FIX_TITLE[5] : FIX_TITLE[1], body: sentenceFor(c, want, used, r) + du };
}

export function extraMsg(c: Ctx, i: number, date: string, uid: string, used: Set<string>): Msg {
  const r = rng(uid + date + "x" + i);
  const kind = pick(["satz", "ziel", "dank", "kontrast", "glas", "satz"], r);
  if (kind === "kontrast") {
    // Mental Contrasting (Oettingen) / Huberman: kurz das Scheitern vorstellen, dann der nächste Schritt
    const gs = c.chief ? [c.chief] : c.goals;
    if (gs.length) {
      const g: any = pick(gs, r);
      const fail = trim(g.fail);
      const open = c.list.filter((t) => !c.done[t.id]);
      const nxt = open.length ? ` Also: «${trim(open[0].t)}». Jetzt.` : " Was ist dein nächster Schritt?";
      return { title: "30 Sekunden ehrlich", body: fail
        ? `Stell dir vor, du schaffst ${gname(g)} nicht. ${fail}. Willst du das? Nein.${nxt}`
        : `Stell dir vor, der Tag ist da und du hast ${gname(g)} nicht geschafft. Wie fühlt sich das an?${nxt}` };
    }
  }
  if (kind === "glas" && c.jar.length) {
    return { title: "Aus deinem Erfolgsglas", body: `Du hast schon «${pick(c.jar, r)}» geschafft. Du kannst harte Dinge. Beweis es heute wieder.` };
  }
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
    (b.id === c.one ? 1 : 0) - (a.id === c.one ? 1 : 0) ||
    (b.g === "Ziele" ? 1 : 0) - (a.g === "Ziele" ? 1 : 0) || (b.p || 0) - (a.p || 0));
  // jede Kontrolle nimmt eine andere offene Aufgabe dran (Ziele zuerst), die Nr. 1 des Tages immer zuerst
  if (isLast || (c.one && open[0]?.id === c.one)) k = 0;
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
  // volle Tage: etwas milder; Ferien: keine Ausreden, höhere Messlatte
  const adj = c.busy ? -0.15 : /ferien/i.test(c.mode) ? 0.1 : 0;
  const want = Math.min(0.95, (isLast ? 0.85 : at < 15 * 60 ? 0.35 : 0.6) + adj);
  if (d / n >= want) {
    return { title: `${d} von ${n} erledigt`, body: pick([
      `Okay, du bist im Plan. Aber fertig bist du nicht. Als Nächstes: ${t1}.`,
      `Gut, weiter so. Jetzt nicht chillen. ${t1}, dann sehen wir weiter.`,
    ], r), tag: "check" };
  }
  const body = isLast
    ? pick([
      `Der Tag ist fast vorbei und ${open.length} ${open.length === 1 ? "Aufgabe ist" : "Aufgaben sind"} noch offen. Kein Gejammer. ${t1}${t2 ? " und " + t2 : ""}, dann darfst du ausruhen.`,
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
  // Erfolgsglas: Erinnerung, dass du Hartes schon geschafft hast (Can't Hurt Me)
  const jar = c.jar.length && r() < 0.4 ? ` Du hast schon «${pick(c.jar, r)}» geschafft. Das hier auch.` : "";
  const fer = /ferien/i.test(c.mode) && r() < 0.5 ? " Du hast Ferien. Zeit ist keine Ausrede." : "";
  const twice = c.missed && d === 0 ? " Gestern schon verpasst. Zweimal hintereinander gibt es nicht." : "";
  return { title: d === 0 ? (c.missed ? "Antreiber: Nie zweimal!" : "Antreiber: Null erledigt") : `Antreiber: erst ${d} von ${n}`, body: body + fer + twice + jar, tag: "check" };
}

const startOf = (c: Ctx, id: string) => c.plans[id] ? planTime(c.plans[id]) : null;
/** Lernblöcke und Training, die schon vorbei sein sollten und noch nicht abgehakt sind */
const missedBefore = (c: Ctx, at: number, not: string) =>
  c.list.filter((x) => x.id !== not && isBlock(x) && !c.done[x.id] && (startOf(c, x.id) ?? 9999) + (x.m || 30) <= at);
const isBlock = (t: Task) => /^p:(?!all:)/.test(String(t.id));

/** Ein Block im Plan beginnt: sagen, was jetzt dran ist */
export function planMsg(c: Ctx, task: string, at = 0): Msg | null {
  if (c.off || c.done[task]) return null;
  const t = c.list.find((x) => x.id === task);
  if (!t) return null;
  if (String(t.id).startsWith("p:") && t.m) {
    const o = missedBefore(c, at, task);
    return { title: `Jetzt: ${trim(t.t)}`, body: `${t.m} Minuten${t.s ? ", " + trim(t.s) : ""}. Tippen und anfangen.${o.length ? ` Noch offen: ${trim(o[0].t)}${o.length > 1 ? ` und ${o.length - 1} mehr` : ""}.` : ""}`, tag: "plan" };
  }
  return { title: "Dein Plan: jetzt", body: `Wenn ${lc(trim(c.plans[task]))}, dann «${trim(t.t)}». Es ist so weit. Kein Nachdenken, einfach anfangen.`, tag: "plan" };
}
/** Der Block ist vorbei und nicht abgehakt */
export function openMsg(c: Ctx, task: string): Msg | null {
  if (c.off || c.done[task]) return null;
  const t = c.list.find((x) => x.id === task);
  return t ? { title: `Noch offen: ${trim(t.t)}`, body: "Schon gemacht? Dann hak es ab. Sonst fang jetzt an, der Rest vom Tag rückt nach.", tag: "plan" } : null;
}
/** 60 und 30 Minuten vor einem Termin. left: wie viele Minuten es wirklich noch sind */
export function eventMsg(e: Term, left: number): Msg {
  const n = Math.max(5, Math.round(left / 5) * 5), go = typeof e.go === "number" ? e.go : null, toGo = go == null ? 99 : go - (e.a - left);
  const title = toGo <= 5 ? `Jetzt los: ${trim(e.t)}` : `In ${n === 60 ? "1 Stunde" : n + " Minuten"}: ${trim(e.t)}`;
  return { title, body: `Um ${hhmm(e.a)} Uhr${go == null ? "." : toGo <= 5 ? `, also in ${n} Minuten. Schlüssel, Handy, los.` : `. Geh um ${hhmm(go)} Uhr los.`}`, tag: "term" };
}

/** Termin aus der Wochenplanung: 1 Stunde vorher erinnern */
export function termMsg(c: Ctx, i: number): Msg | null {
  const t = c.terms[i];
  if (!t) return null;
  const at = planTime(t);
  const what = trim(t.replace(/^\s*([01]?\d|2[0-3])(?:[:.][0-5]\d|\s*uhr)\s*/i, "")) || "Termin";
  return { title: `In 1 Stunde: ${what}`, body: `Um ${at != null ? hhmm(at) : ""} Uhr: ${what}. Plan deine Aufgaben drumherum. Was erledigst du vorher noch?`, tag: "term" };
}

/** Der ganze Tag am Morgen. Die App schreibt den Ablauf in days[datum].tl */
export function dayMsg(data: any, date: string): Msg | null {
  const d = data?.days?.[date], tl: string[] = Array.isArray(d?.tl) ? d.tl : [];
  if (!tl.length || d.off) return null;
  if (d.moved) return { title: `Guten Morgen, dein Tag startet um ${Math.floor(d.wk / 60)}:${String(d.wk % 60).padStart(2, "0")}`, body: "Tippe hier: Der Plan ist an deine Aufstehzeit angepasst.", tag: "day" };
  return { title: `Dein Tag steht: ${tl.length} ${tl.length === 1 ? "Sache" : "Sachen"}`, body: tl.slice(0, 12).join("\n") + (tl.length > 12 ? `\nund ${tl.length - 12} mehr` : ""), tag: "day" };
}
/** Sonntag um 17 Uhr: kurz fragen, was die neue Woche Festes bringt. Entfällt, wenn sie schon steht */
export function weekMsg(data: any, date: string): Msg | null {
  const next = new Date(Date.parse(date + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  if (data?.learn?.x?.wo?.[next]) return null;
  return { title: "Nächste Woche in 2 Minuten", body: "Match, Prüfung oder Termin? Sag es kurz der App, den Rest plant sie.", tag: "week" };
}
function wakeTime(data: any, date: string, wd: number, cfg: typeof DEF) {
  const own = data?.days?.[date]?.wk; // von der App berechnet, auch nach dem Ausgang
  if (typeof own === "number") return own;
  const w = data?.profile?.a?.wake || {}, free = data?.days?.[date]?.free ?? wd >= 5;
  const t = free ? w.we : w.school, m = t ? toMin(t) : NaN;
  return isNaN(m) ? Math.max(toMin((cfg.times || DEF.times)[0] || "07:30"), wd >= 5 ? toMin(cfg.weStart || DEF.weStart) : 0) : m;
}

/** Bettzeit aus dem Interview: Vor einem Schultag die Schul-Bettzeit, sonst die vom Wochenende */
export function bedTime(c: Ctx): number | null {
  if (typeof c.bt === "number") return c.bt || null; // 0 heisst Ausgang: keine Erinnerung
  const b = c.A.bed || {};
  const school = c.wdx <= 3 || c.wdx === 6; // So bis Do: morgen ist Schule
  const t = school && !/ferien/i.test(c.mode) ? b.school : (b.we || b.school);
  if (!t) return null;
  const m = toMin(t);
  return isNaN(m) ? null : m;
}
/** 30 Minuten vor dem Schlafen: Handy weg. Schlaf festigt, was du gelernt hast. */
export function bedMsg(c: Ctx, r: () => number): Msg {
  const g = c.chief ? gname(c.chief) : c.goals.length ? gname(pick(c.goals, r)) : null;
  return { title: "In 30 Minuten ins Bett", body: pick([
    `Handy weg, Licht runter. Im Schlaf speichert dein Kopf, was du heute gelernt hast.${g ? ` Das bringt dich näher an ${g}.` : ""}`,
    `Bildschirm aus. Wer genug schläft, lernt und trainiert morgen besser. Morgen wird stark.`,
    `Zeit runterzufahren. Lies noch einmal dein Hauptziel und dann ab ins Bett.`,
  ], r), tag: "bed" };
}

/** Nie zweimal verpassen (Atomic Habits): morgens, wenn gestern null war */
export function twiceMsg(c: Ctx): Msg | null {
  if (c.off || !c.missed || !c.list.length) return null;
  if (c.list.some((t) => c.done[t.id])) return null;
  const t = c.list.find((x) => c.minis[x.id]) || c.list[0];
  const small = c.minis[t.id] ? trim(c.minis[t.id]) : trim(t.t);
  return { title: "Nie zweimal verpassen", body: `Gestern war null. Einmal ist ein Ausrutscher, zweimal ist der Anfang einer schlechten Gewohnheit. Mach jetzt nur das: «${small}». 2 Minuten.`, tag: "twice" };
}

/** Alle Mitteilungen eines Tages (für Tests und für den Lauf) */
export function messagesFor(data: any, uid: string, now: Date) {
  const cfg = { ...DEF, ...(data?.notify || {}) };
  const L = local(now, cfg.tz || DEF.tz);
  const c = context(data, L.date);
  let ev = dayPlan(cfg, L.date, L.wd, uid);
  if (dayMsg(data, L.date)) {
    // Der Tagesplan ersetzt den ersten Satz am Morgen, damit nicht zwei Mitteilungen kommen
    const at = wakeTime(data, L.date, L.wd, cfg);
    ev = ev.filter((e) => !(e.kind === "fix" && Math.abs(e.at - at) < 90));
    ev.push({ id: "d0", at, kind: "day", i: 0 });
    ev.sort((a, b) => a.at - b.at);
  }
  if (L.wd === 6 && weekMsg(data, L.date)) {
    ev = ev.filter((e) => !(e.kind === "fix" && Math.abs(e.at - 1020) < 45));
    ev.push({ id: "w0", at: 1020, kind: "week", i: 0 });
    ev.sort((a, b) => a.at - b.at);
  }
  const inside = (at: number) => (c.te || []).some((t) => at >= t.a - 30 && at < t.b);
  const bt = bedTime(c), night = (at: number) => at < Math.max(300, c.wk ?? 0) || (bt != null && at > Math.max(bt, 1200) - 30);
  const quiet = (at: number) => inside(at) || night(at) || c.bz.some((b) => at >= b[0] && at < b[1]);
  // Jeder Block im Plan meldet sich zu seiner Startzeit
  const own: Ev[] = [];
  for (const t of c.list) {
    const at = startOf(c, t.id);
    if (at != null && !quiet(at)) own.push({ id: "p" + t.id + "@" + at, at, kind: "plan", i: 0, task: t.id });
  }
  // Nicht abgehakt: 15 Minuten nach dem Ende nachfragen. Beginnt dann gerade der nächste Block, steht es dort dabei
  if (cfg.strict !== false) {
    for (const t of c.list.filter(isBlock)) {
      const at = startOf(c, t.id), r = at == null ? 0 : at + (t.m || 30) + 15;
      if (at != null && !quiet(r) && !own.some((e) => e.kind === "plan" && e.at >= r - 15 && e.at <= r + 30)) own.push({ id: "o" + t.id + "@" + at, at: r, kind: "open", i: 0, task: t.id });
    }
  }
  // Termine: 60 und 30 Minuten vorher, immer
  if (c.te) {
    c.te.forEach((t, i) => {
      const n = c.te!.slice(0, i).filter((x) => x.a === t.a).length;
      for (const before of [60, 30]) if (t.a - before >= 0) own.push({ id: "e" + t.a + "-" + before + "-" + n, at: t.a - before, kind: "term", i, before });
    });
  } else {
    c.terms.forEach((t, i) => {
      const at = planTime(t);
      if (at != null && at - 60 >= 6 * 60) own.push({ id: "t" + i + "@" + at, at: at - 60, kind: "term", i });
    });
  }
  if (own.length) {
    // Sätze und Antreiber weichen aus, damit nie zwei Mitteilungen gleichzeitig kommen
    const near = (at: number, d: number) => own.some((e) => Math.abs(e.at - at) < d);
    const busy = own.some((e) => e.kind === "plan" && isBlock({ id: e.task!, t: "" }));
    const last = Math.max(...ev.filter((e) => e.kind === "check").map((e) => e.at));
    ev = ev.filter((e) => !(e.kind === "extra" && (near(e.at, 15) || inside(e.at))) && !(e.kind === "check" && busy && (e.at !== last || inside(e.at))))
      .map((e) => {
        if (e.kind !== "fix" && e.kind !== "check") return e;
        let at = e.at;
        while ((near(at, 10) || inside(at)) && at < e.at + 90) at += 15;
        return { ...e, at };
      }).filter((e) => e.kind !== "fix" || !(near(e.at, 10) || inside(e.at)));
  }
  ev = ev.concat(own);
  if (cfg.strict !== false) {
    if (bt != null && bt - 30 > 18 * 60) ev.push({ id: "b@" + bt, at: bt - 30, kind: "bed", i: 0 });
    if (c.missed) ev.push({ id: "m0", at: Math.max(L.wd >= 5 ? toMin(cfg.weStart || DEF.weStart) + 60 : 0, 10 * 60 + 30), kind: "twice", i: 0 });
  }
  ev.sort((a, b) => a.at - b.at);
  const used = new Set<string>();
  // Sätze neu durchzählen, damit der letzte des Tages der Abendsatz bleibt
  let nFix = ev.some((e) => e.kind === "day") ? 1 : 0;
  ev = ev.map((e) => (e.kind === "fix" ? { ...e, i: nFix++ } : e));
  // Der Antreiber schaut nur auf das, was laut Plan schon dran war
  const check = (e: Ev) => {
    const due = c.list.filter((t) => {
      const at = c.plans[t.id] ? planTime(c.plans[t.id]) : null;
      return at == null || at + 30 <= e.at;
    });
    if (due.length < c.list.length && due.every((t) => c.done[t.id])) return null;
    return checkMsg({ ...c, list: due }, e.at, L.date, uid, e.at === lastCheck, e.i);
  };
  const lastCheck = Math.max(...ev.filter((e) => e.kind === "check").map((e) => e.at));
  return {
    L, cfg,
    list: ev.map((e) => ({
      ...e,
      msg: e.kind === "fix" ? fixMsg(c, e.i, nFix, L.date, uid, used)
        : e.kind === "extra" ? extraMsg(c, e.i, L.date, uid, used)
        : e.kind === "plan" ? planMsg(c, e.task!, e.at)
        : e.kind === "open" ? openMsg(c, e.task!)
        : e.kind === "day" ? dayMsg(data, L.date)
        : e.kind === "week" ? weekMsg(data, L.date)
        : e.kind === "twice" ? twiceMsg(c)
        : e.kind === "term" ? (e.before ? eventMsg(c.te![e.i], L.min >= e.at && L.min < e.at + 30 ? c.te![e.i].a - L.min : e.before) : termMsg(c, e.i))
        : e.kind === "bed" ? bedMsg(c, rng(uid + L.date + "b"))
        : check(e),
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
const CALLBACK = URL_ + "/functions/v1/push";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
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
    const today = local(now, data.notify?.tz || DEF.tz).date;
    const { L, list } = messagesFor(awakeFix(data, await getKey(db, "slp:" + uid), today), uid, now);
    // fällig: in den letzten 30 Minuten (falls ein Lauf etwas später kommt)
    for (const e of list) {
      if (!e.msg || e.at > L.min || e.at <= L.min - 30) continue;
      const slot = L.date + "|" + e.id + (["day", "fix", "extra", "check"].includes(e.kind) ? "" : "|" + e.at); // diese kommen nur einmal am Tag, auch wenn sie ausweichen
      const { error } = await db.from("push_log").insert({ user_id: uid, slot });
      if (error) continue; // schon geschickt
      sent += await send(db, byUser[uid], { ...e.msg, tag: e.msg.tag || e.kind });
    }
  }
  await db.from("push_log").delete().lt("sent_at", new Date(Date.now() - 8 * 864e5).toISOString());
  return sent;
}

/* ---------- Kalender, Stundenplan und Polar ---------- */
const APP = "https://yannisbrunner08-ops.github.io/Selbstoptimierung/";
const getKey = async (db: any, k: string) => {
  const { data } = await db.from("push_config").select("v").eq("k", k).maybeSingle();
  try { return data ? JSON.parse(data.v) : null; } catch (_) { return null; }
};
const setKey = async (db: any, k: string, v: unknown) => {
  const { error } = await db.from("push_config").upsert({ k, v: JSON.stringify(v) });
  if (error) throw new Error("Speichern hat nicht geklappt: " + error.message);
};
const delKey = (db: any, k: string) => db.from("push_config").delete().eq("k", k);
async function userId(db: any, req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data } = await db.auth.getUser(token);
  return data?.user?.id || null;
}

/** Nur normale, öffentliche https-Adressen erlauben */
export function calUrl(raw: string): string | null {
  let u: URL;
  try { u = new URL(String(raw).trim().replace(/^webcals?:/i, "https:").replace(/^http:/i, "https:")); } catch (_) { return null; }
  const h = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || (u.port && u.port !== "443") || u.username || u.password) return null;
  if (!/\.[a-z]{2,}$/.test(h) || /(^|\.)(localhost|local|internal|home|lan|arpa)$/.test(h)) return null;
  return u.href;
}
async function loadCal(raw: string): Promise<{ text?: string; error?: string }> {
  let url = calUrl(raw);
  const stop = AbortSignal.timeout(12000);
  try {
    for (let i = 0; i < 5 && url; i++) {
      const r: Response = await fetch(url, { redirect: "manual", signal: stop, headers: { Accept: "text/calendar, */*" } });
      if (r.status >= 300 && r.status < 400) {
        await r.body?.cancel();
        url = calUrl(new URL(r.headers.get("location") || "", url).href);
        continue;
      }
      if (!r.ok) { await r.body?.cancel(); return { error: "Der Kalender antwortet nicht (" + r.status + "). Ist er noch freigegeben?" }; }
      const rd = r.body!.getReader(), dec = new TextDecoder();
      let text = "", n = 0;
      while (true) {
        const { done, value } = await rd.read();
        if (done) break;
        n += value.length;
        if (n > 4e6) { await rd.cancel(); return { error: "Der Kalender ist zu gross." }; }
        text += dec.decode(value, { stream: true });
      }
      return /^\s*\uFEFF?BEGIN:VCALENDAR/.test(text) ? { text } : { error: "Hinter diesem Link ist kein Kalender." };
    }
    return { error: "Dieser Link geht nicht." };
  } catch (_) {
    return { error: "Der Kalender ist gerade nicht erreichbar." };
  }
}
type Cal = { id: string; name: string; url: string };
/** Beliebig viele Kalender (cals) und ein Stundenplan (school). Gespeichert wird nur, was wirklich ein Kalender ist. */
async function calendars(db: any, uid: string, b: any) {
  const k = "cal:" + uid, st = (await getKey(db, k)) || {};
  // Ein Link aus der ersten Version wird zum ersten Eintrag der Liste
  const cals: Cal[] = Array.isArray(st.cals) ? st.cals : st.cal ? [{ id: "cal", name: "", url: st.cal }] : [];
  const out: any = { cals: [], added: [] };
  const fresh: Record<string, { text?: string; error?: string }> = {};
  let change = false;
  if (typeof b.remove === "string") {
    const i = cals.findIndex((c) => c.id === b.remove);
    if (i >= 0) { cals.splice(i, 1); change = true; }
  }
  if (typeof b.links?.school === "string") {
    if (!b.links.school.trim()) { delete st.school; change = true; }
    else {
      const u = calUrl(b.links.school);
      if (!u) return { error: "Das ist kein gültiger Kalender-Link." };
      const r = await loadCal(u);
      if (r.error) return { error: r.error };
      st.school = u;
      fresh[u] = r;
      change = true;
    }
  }
  if (Array.isArray(b.add)) {
    out.added = await Promise.all(b.add.slice(0, 20).map(async (a: any) => {
      const u = calUrl(a?.url);
      if (!u) return { error: "Das ist kein gültiger Kalender-Link." };
      if (cals.some((c) => c.url === u)) return { error: "Dieser Kalender ist schon verbunden." };
      if (cals.length >= 20) return { error: "Mehr als 20 Kalender gehen nicht." };
      const c = { id: crypto.randomUUID().slice(0, 8), name: String(a?.name || "").trim().slice(0, 40), url: u };
      cals.push(c); // gleich eintragen, damit derselbe Link nicht zweimal durchkommt
      const r = await loadCal(u);
      if (r.error) { cals.splice(cals.indexOf(c), 1); return { error: r.error }; }
      fresh[u] = r;
      change = true;
      return { id: c.id };
    }));
  }
  if (change) await setKey(db, k, st.school ? { cals, school: st.school } : { cals });
  const read = (u: string) => fresh[u] ? Promise.resolve(fresh[u]) : loadCal(u);
  const [list, school] = await Promise.all([
    Promise.all(cals.map(async (c) => ({ id: c.id, name: c.name, ...(await read(c.url)) }))),
    st.school ? read(st.school) : null,
  ]);
  out.cals = list;
  if (school) out.school = school;
  return out;
}

const POLAR = "https://www.polaraccesslink.com/v3";
async function polar(db: any, uid: string, b: any) {
  const k = "polar:" + uid;
  let p = (await getKey(db, k)) || {};
  if (b.off) { await delKey(db, k); return { state: "none" }; }
  if (b.id && b.secret) {
    p = { id: String(b.id).trim(), secret: String(b.secret).trim() };
    await setKey(db, k, p);
  }
  if (!p.id) return { state: "none" };
  if (b.login || !p.token) {
    if (!b.login && !b.id) return { state: "login" };
    const st = crypto.randomUUID() + crypto.randomUUID();
    await setKey(db, "pst:" + st, { uid, at: Date.now() });
    return { state: "login", url: `https://flow.polar.com/oauth2/authorization?response_type=code&scope=accesslink.read_all&client_id=${encodeURIComponent(p.id)}&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${st}` };
  }
  const get = async (path: string) => {
    const r = await fetch(POLAR + path, { headers: { Authorization: "Bearer " + p.token, Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
    if (r.status === 200) return await r.json();
    await r.body?.cancel();
    if (r.status === 401) throw new Error("401");
    return null; // 204 oder 404: keine Daten
  };
  try {
    const [exercises, sleep, recharge] = await Promise.all([get("/exercises"), get("/users/sleep"), get("/users/nightly-recharge")]);
    return { state: "ok", exercises, sleep, recharge };
  } catch (e: any) {
    if (e?.message === "401") { delete p.token; await setKey(db, k, p); return { state: "login" }; }
    return { state: "ok", error: "Polar antwortet gerade nicht." };
  }
}
/** Polar schickt nach der Anmeldung hierher zurück */
async function polarBack(db: any, q: URLSearchParams) {
  const to = (x: string) => new Response(null, { status: 302, headers: { Location: APP + "#polar=" + x } });
  const st = q.get("state") || "", code = q.get("code");
  const s = /^[0-9a-f-]{72}$/.test(st) ? await getKey(db, "pst:" + st) : null;
  if (s) await delKey(db, "pst:" + st);
  if (!s || !code || Date.now() - s.at > 15 * 6e4) return to("abgelaufen");
  const k = "polar:" + s.uid, p = await getKey(db, k);
  if (!p) return to("fehler");
  const r = await fetch("https://polarremote.com/v2/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(p.id + ":" + p.secret), "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: CALLBACK }),
  });
  const t = r.ok ? await r.json() : null;
  if (!t?.access_token) { console.error("polar token", r.status); return to("fehler"); }
  const u = await fetch(POLAR + "/users", { method: "POST", headers: { Authorization: "Bearer " + t.access_token, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ "member-id": s.uid }) });
  await u.body?.cancel();
  if (!u.ok && u.status !== 409) return to(u.status === 403 ? "zustimmung" : "fehler");
  p.token = t.access_token;
  await setKey(db, k, p);
  return to("ok");
}

/* ---------- Schlaf über das Ladekabel ----------
   Zwei Kurzbefehle auf dem iPhone rufen einen geheimen Link auf: e=s beim Einstecken, e=w beim Ausstecken.
   Gespeichert wird pro Nacht (Datum des Morgens): s = eingesteckt, w = wach, u = zuletzt ausgesteckt.
   Alles in Minuten ab Mitternacht dieses Morgens, vor Mitternacht also negativ. */
type Night = { s?: number; w?: number; u?: number };
type Slp = { key: string; nights: Record<string, Night>; last?: { e: string; at: number }; test?: number };
const SLEEP = 495; // 8 Stunden Schlaf und 15 Minuten zum Einschlafen
const LATEST = 660; // nie später als 11 Uhr
/** Freier Tag: 8 Stunden Schlaf, aber nie vor der normalen Zeit (fw) und nie zu spät für den ersten Termin (lt) */
const freeGoal = (d: any, s: number) => Math.min(Math.max(s + SLEEP, typeof d?.fw === "number" ? d.fw : 480), typeof d?.lt === "number" ? d.lt : LATEST, LATEST);
/** Wann soll er an diesem Morgen aufstehen? An Schultagen gilt immer die feste Zeit */
export function wakeGoal(data: any, date: string, wd: number, s: number) {
  const free = data?.days?.[date]?.free ?? wd >= 5;
  if (free) return freeGoal(data?.days?.[date], s);
  const own = toMin(data?.learn?.x?.sleep?.school?.[1] || data?.profile?.a?.wake?.school || "");
  return isNaN(own) ? wakeTime(data, date, wd, { ...DEF, ...(data?.notify || {}) }) : own;
}
/** Ein Signal vom Kabel verarbeiten. Antwort: Minuten bis zum Wecker, 0 heisst kein Wecker */
export function plug(p: Slp, e: string, data: any, now: Date): number {
  const tz = data?.notify?.tz || DEF.tz, L = local(now, tz), m = L.min;
  p.last = { e, at: now.getTime() };
  if (e === "s") {
    if (p.test && now.getTime() < p.test) return 1; // Probelauf: Der Wecker klingelt nach einer Minute
    if (m >= 300 && m < 1245) return 0; // am Tag wird nur geladen
    const M = m >= 720 ? local(new Date(now.getTime() + 864e5), tz) : L, s = m >= 720 ? m - 1440 : m, n = p.nights[M.date];
    // Nur kurz ausgesteckt und wieder zurück: Die Nacht geht weiter, der erste Wecker läuft noch
    if (n?.s != null && n.u != null && s - n.u < 30 && n.u - n.s >= 90) { delete n.w; return 0; }
    p.nights[M.date] = { s };
    for (const k of Object.keys(p.nights).sort().slice(0, -20)) delete p.nights[k];
    return Math.max(1, wakeGoal(data, M.date, M.wd, s) - s);
  }
  const M = m >= 1245 ? local(new Date(now.getTime() + 864e5), tz) : L, n = p.nights[M.date], at = m >= 1245 ? m - 1440 : m;
  if (n?.s == null || n.w != null) return 0;
  n.u = at;
  // Wach zählt erst nach 5 Stunden und zwischen 4 und 14 Uhr, sonst war es nur kurz in der Nacht oder am Tag
  if (at >= 240 && at < 840 && at - n.s >= 300) n.w = at;
  return 0;
}
/** Der Tagesplan am Morgen wartet, bis er wach ist, und nennt die echte Zeit */
export function awakeFix(data: any, p: Slp | null, date: string) {
  const n = p?.nights?.[date], d = data?.days?.[date];
  if (n?.s == null || !d || !d.free) return data;
  const wk = n.w ?? freeGoal(d, n.s);
  return { ...data, days: { ...data.days, [date]: { ...d, wk, moved: typeof d.wk === "number" && Math.abs(wk - d.wk) > 30 } } };
}
async function plugIn(db: any, q: URLSearchParams) {
  const txt = (s: string, c = 200) => new Response(s, { status: c, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
  const [uid, key] = String(q.get("s")).split("~"), e = q.get("e");
  if (!/^[0-9a-f-]{36}$/.test(uid) || !key || (e !== "s" && e !== "w")) return txt("0", 400);
  const p: Slp | null = await getKey(db, "slp:" + uid);
  if (!p || p.key !== key) return txt("0", 403);
  const { data: row } = await db.from("app_state").select("data").eq("user_id", uid).maybeSingle();
  const r = plug(p, e, row?.data || {}, new Date());
  await setKey(db, "slp:" + uid, p);
  return txt(String(r));
}
async function sleepLink(db: any, uid: string, b: any) {
  const k = "slp:" + uid;
  if (b.off) { await delKey(db, k); return { state: "none" }; }
  let p: Slp | null = await getKey(db, k);
  if (!p && !b.on) return { state: "none" };
  if (!p || b.test) {
    p = p || { key: crypto.randomUUID().replace(/-/g, ""), nights: {} };
    if (b.test) p.test = Date.now() + 10 * 6e4;
    await setKey(db, k, p);
  }
  return { state: "ok", link: `${CALLBACK}?s=${uid}~${p.key}&e=`, nights: p.nights, last: p.last || null };
}

async function handler(req: Request) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const db = createClient(URL_, adminKey(), { auth: { persistSession: false } });
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    return q.has("s") ? await plugIn(db, q) : await polarBack(db, q);
  }
  const cfg = await config(db);
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* leer */ }

  if (body.action === "key") return json({ key: cfg.vapid_public });

  if (req.headers.get("x-cron")) {
    if (req.headers.get("x-cron") !== cfg.cron) return json({ error: "nein" }, 401);
    return json({ sent: await runCron(db) });
  }

  if (body.action === "cal" || body.action === "polar" || body.action === "sleep") {
    const uid = await userId(db, req);
    if (!uid) return json({ error: "Nicht angemeldet" }, 401);
    return json(body.action === "cal" ? await calendars(db, uid, body) : body.action === "sleep" ? await sleepLink(db, uid, body) : await polar(db, uid, body));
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
    const kind = body.kind === "check" ? "check" : body.kind === "day" ? "day" : "fix";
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
