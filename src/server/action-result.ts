import "server-only";
import { updateTag } from "next/cache";
import { CATALOGUE_TAG } from "./catalogue-cache";
import { StorageUnavailableError } from "./media/storage";
import { InventoryError, type Problem } from "./operations";

export type Failure = {
  ok: false;
  message: string;
  /** Beside which field each message belongs. */
  problems: Problem[];
  /** Somebody saved a newer version first. */
  conflict: boolean;
};
export type Result<T = null> = { ok: true; value: T } | Failure;

/**
 * For server actions, after their own `requireAdmin()`. Turns a refusal into a
 * message; any other failure stays in the server log.
 */
export async function attempt<T>(
  work: () => Promise<T>,
  redraw = true,
): Promise<Result<T>> {
  const fail = (message: string, problems: Problem[] = [], conflict = false): Failure => ({
    ok: false,
    message,
    problems,
    conflict,
  });
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof InventoryError) {
      return fail(error.message, error.problems, error.code === "conflict");
    }
    if (error instanceof StorageUnavailableError) return fail(error.message);
    console.error("An administrator action failed.", error);
    return fail("Something went wrong. Please try again.");
  } finally {
    // Refreshes public pages and redraws the current one. Also after a failure,
    // because a withdrawal can hide a file and then fail to delete it.
    if (redraw) updateTag(CATALOGUE_TAG);
  }
}
