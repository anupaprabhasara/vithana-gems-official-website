const format = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Colombo",
});

/** "25 December 2026 at 10:15", on the seller's clock wherever the server is. */
export const sriLankanTime = (date: Date) => format.format(date);
