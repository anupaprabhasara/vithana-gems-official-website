import "server-only";
import mongoose, { type ClientSession } from "mongoose";
import type { z } from "zod";
import { connectDatabase } from "./database";

export type Problem = { field: string; message: string };

/** A refusal that is safe to show to the administrator. */
export class InventoryError extends Error {
  constructor(
    readonly code: "invalid" | "duplicate" | "conflict" | "not-found",
    readonly problems: Problem[],
  ) {
    super(
      problems.length === 1
        ? problems[0].message
        : problems.map(({ message }) => message.replace(/[^.!?]$/, "$&.")).join(" "),
    );
    this.name = "InventoryError";
  }
}

export const refuse = (
  code: InventoryError["code"],
  field: string,
  message: string,
) => new InventoryError(code, [{ field, message }]);

export function parse<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new InventoryError(
    "invalid",
    result.error.issues.map((issue) => ({
      field: String(issue.path[0] ?? ""),
      message: issue.message,
    })),
  );
}

export async function inTransaction<T>(
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  await connectDatabase();
  try {
    return await mongoose.connection.withSession((session) =>
      session.withTransaction(() => work(session)),
    );
  } catch (error) {
    const duplicate = error as { code?: number; keyPattern?: object };
    if (duplicate.code !== 11000) throw error;
    const field = Object.keys(duplicate.keyPattern ?? {})[0] ?? "";
    throw refuse("duplicate", field, `This ${field} is already in use.`);
  }
}
