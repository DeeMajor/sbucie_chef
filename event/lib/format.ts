export function formatZAR(cents: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: 0,
  }).format(cents / 100);
}

export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatEventTimeRange(startIso: string, endIso: string | null): string {
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: false };
  const start = new Date(startIso).toLocaleTimeString("en-ZA", opts);
  if (!endIso) return start;
  const end = new Date(endIso).toLocaleTimeString("en-ZA", opts);
  return `${start} – ${end}`;
}
