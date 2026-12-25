const format = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Colombo",
});

/** "25 December 2026 at 10:15", on the seller's clock wherever the server is. */
export const sriLankanTime = (date: Date) => format.format(date);

const dayParts = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Colombo",
});

/** The date in Sri Lanka at that moment, such as "2026-12-25". */
export const sriLankanDay = (date: Date) => dayParts.format(date);

/** The moment that day begins in Sri Lanka, or the day after it with `later`. */
export const startOfDay = (day: string, later = 0) =>
  new Date(Date.parse(`${day}T00:00:00+05:30`) + later * 86_400_000);

const dayFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

/** "2026-12-25" as "25 December 2026". */
export const dayText = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));
