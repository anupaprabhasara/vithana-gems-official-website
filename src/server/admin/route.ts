import "server-only";
import { AdminAccessError, requireAdmin } from "./access";

/**
 * Every administrator address goes through here: the check comes first, and a
 * stranger gets a plain refusal. Each operation behind it still checks for itself.
 */
export function adminRoute<Context>(
  answer: (request: Request, context: Context) => Promise<Response>,
) {
  return async (request: Request, context: Context): Promise<Response> => {
    try {
      await requireAdmin();
    } catch (error) {
      if (!(error instanceof AdminAccessError)) throw error;
      return new Response("Please sign in", { status: 401 });
    }
    return answer(request, context);
  };
}
