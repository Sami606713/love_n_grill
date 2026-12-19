/**
 * Opening hours and "can people order online right now?".
 * Pure functions, used by the server (to refuse orders) and the browser (to explain why).
 * Times are Pakistan time (UTC+5, no daylight saving).
 */

export type DayHours = { closed: boolean; open: string; close: string };
/** Seven days, Monday first. */
export type WeekHours = DayHours[];

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const DEFAULT_HOURS: WeekHours = DAYS.map(() => ({ closed: false, open: "10:00", close: "01:00" }));

const PK_OFFSET = 5 * 60 * 60 * 1000;
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** "13:30" → "1:30 pm" */
export function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 || 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

/** Pakistan day (0 = Monday) and minute of the day. */
function pkNow(now: Date) {
  const d = new Date(now.getTime() + PK_OFFSET);
  return { day: (d.getUTCDay() + 6) % 7, minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

/** close at or before open means the day runs past midnight (e.g. 12:00 → 01:00). */
const overnight = (h: DayHours) => toMin(h.close) <= toMin(h.open);

export function openState(week: WeekHours, now: Date): { open: boolean; label: string } {
  const { day, minute } = pkNow(now);
  const today = week[day];
  const yesterday = week[(day + 6) % 7];

  // Still open from last night?
  if (!yesterday.closed && overnight(yesterday) && minute < toMin(yesterday.close)) {
    return { open: true, label: `Open until ${formatTime(yesterday.close)}` };
  }
  if (!today.closed && minute >= toMin(today.open) && (overnight(today) || minute < toMin(today.close))) {
    return { open: true, label: `Open until ${formatTime(today.close)}` };
  }
  if (!today.closed && minute < toMin(today.open)) return { open: false, label: `Opens today at ${formatTime(today.open)}` };
  for (let i = 1; i <= 7; i++) {
    const d = week[(day + i) % 7];
    if (!d.closed) return { open: false, label: `Opens ${i === 1 ? "tomorrow" : DAYS[(day + i) % 7]} at ${formatTime(d.open)}` };
  }
  return { open: false, label: "Closed" };
}

/** "Mon – Thu · 12 pm – 1 am · Fri – Sun · 12 pm – 2 am", or "Mon – Sun · …" when every day matches. */
export function summarizeHours(week: WeekHours) {
  const key = (d: DayHours) => (d.closed ? "closed" : `${d.open}-${d.close}`);
  const parts: string[] = [];
  for (let i = 0; i < 7; ) {
    let j = i;
    while (j + 1 < 7 && key(week[j + 1]) === key(week[i])) j++;
    const days = i === j ? SHORT[i] : `${SHORT[i]} – ${SHORT[j]}`;
    const d = week[i];
    parts.push(`${days} · ${d.closed ? "Closed" : `${formatTime(d.open)} – ${formatTime(d.close)}`}`);
    i = j + 1;
  }
  return parts.join(" · ");
}

export type OrderingSettings = { acceptingOrders: boolean; pausedUntil: string | null; openingHours: WeekHours | null };

/** Whether the website takes orders now, and what to tell the customer if not. Table QR orders are not affected. */
export function onlineOrdering(s: OrderingSettings, now: Date): { open: true } | { open: false; reason: string } {
  if (!s.acceptingOrders) return { open: false, reason: "Online ordering is paused right now. Please call us to order." };
  if (s.pausedUntil && new Date(s.pausedUntil) > now) {
    const at = new Date(s.pausedUntil).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" });
    return { open: false, reason: `We're very busy right now. Online orders open again at ${at}.` };
  }
  if (s.openingHours) {
    const st = openState(s.openingHours, now);
    if (!st.open) return { open: false, reason: `We're closed right now. ${st.label}.` };
  }
  return { open: true };
}
