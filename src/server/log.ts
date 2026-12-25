import "server-only";

/**
 * For failures around private data. Database errors can quote what was being
 * saved, so only the kind of error and the places in the code are logged.
 */
export function logFailure(what: string, error: unknown): void {
  const { name, code, message, stack } = (error ?? {}) as Partial<Error> & { code?: unknown };
  const at = (stack ?? "")
    .replace(message || "\0", "")
    .split("\n")
    .filter((line) => /^ {4}at .+:\d+:\d+\)?$/.test(line))
    .slice(0, 8)
    .map((line) => line.trim());
  console.error(what, { name, code, at });
}
