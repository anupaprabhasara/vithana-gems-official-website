import { expect, test } from "vitest";
import { emptyGemForm, gemFormLabels, suggestSlug, toGemInput } from "@/lib/gem-form";
import { createGemSchema, slugSchema, updateGemSchema } from "@/lib/gem-input";

const input = (edits: Partial<typeof emptyGemForm>, base = emptyGemForm) =>
  toGemInput(edits, { ...base, ...edits });

test("only edited fields are sent", () => {
  expect(input({})).toEqual({});
  expect(input({ priceUsd: "900.00" })).toEqual({ priceUsd: "900.00" });
  expect(input({ category: "", treatment: "" })).toEqual({ category: null, treatment: null });
});

test("evidence is sent whole, and blank evidence is removed", () => {
  const base = { ...emptyGemForm, originProof: "Seen", originFile: "a".repeat(24) };
  expect(input({ originProof: "Seen again" }, base)).toEqual({
    originEvidence: { note: "Seen again", asset: "a".repeat(24) },
  });
  expect(input({ originProof: " ", originFile: "" }, base)).toEqual({ originEvidence: null });
  // A file alone is refused later, because it does not say what was checked.
  const alone = updateGemSchema.safeParse(input({ originFile: "a".repeat(24) }));
  expect(alone.error?.issues[0]).toMatchObject({ message: "Describe what was checked." });
});

test("the whole form fits the shared schema", () => {
  const all = { ...emptyGemForm, name: "Stone", slug: "stone" };
  expect(Object.keys(gemFormLabels)).toEqual(Object.keys(emptyGemForm));
  const result = createGemSchema.safeParse({ ...toGemInput(all, all), reference: "VG-9" });
  expect(result.error).toBeUndefined();
  expect(result.data).toMatchObject({ carats: null, priceUsd: null, origin: null });
});

test("suggested addresses are always valid", () => {
  expect(suggestSlug("Blue Sapphire", "VG-001")).toBe("blue-sapphire-vg-001");
  expect(suggestSlug("  Rosé “Été” / 2 ct ", "vg-2")).toBe("rose-ete-2-ct-vg-2");
  expect(suggestSlug("නිල් මැණික්", "VG-3")).toBe("vg-3");
  for (const name of ["x".repeat(300), `${"ab ".repeat(60)}`]) {
    expect(slugSchema.safeParse(suggestSlug(name, "R".repeat(40))).success).toBe(true);
  }
});
