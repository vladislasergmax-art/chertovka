const WEEKDAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"] as const;

export function formatKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + amount);
  return next;
}

export function startOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function weekdayLabel(date: Date): string {
  const day = date.getDay();
  return WEEKDAYS[day === 0 ? 6 : day - 1] ?? "";
}

export function formatLong(date: Date): string {
  const text = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatWeekRange(start: Date): string {
  const end = addDays(start, 6);
  const month = new Intl.DateTimeFormat("ru-RU", { month: "long" }).format(start);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${month}`;
  }
  const endMonth = new Intl.DateTimeFormat("ru-RU", { month: "long" }).format(end);
  return `${start.getDate()} ${month} – ${end.getDate()} ${endMonth}`;
}

export function daysWord(count: number): string {
  const n10 = count % 10;
  const n100 = count % 100;
  if (n10 === 1 && n100 !== 11) return "день";
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return "дня";
  return "дней";
}

export function currentStreak(done: Set<string>, todayKey: string): number {
  let cursor = done.has(todayKey) ? parseKey(todayKey) : addDays(parseKey(todayKey), -1);
  let count = 0;
  while (done.has(formatKey(cursor))) {
    count += 1;
    cursor = addDays(cursor, -1);
    if (count > 5000) break;
  }
  return count;
}
