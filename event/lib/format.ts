export function formatZAR(cents: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: 0,
  }).format(cents / 100);
}

const SA_TZ = "Africa/Johannesburg";

export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: SA_TZ,
  });
}

export function formatEventTimeRange(startIso: string, endIso: string | null): string {
  const opts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: SA_TZ,
  };
  const start = new Date(startIso).toLocaleTimeString("en-ZA", opts);
  if (!endIso) return start;
  const end = new Date(endIso).toLocaleTimeString("en-ZA", opts);
  return `${start} – ${end}`;
}
