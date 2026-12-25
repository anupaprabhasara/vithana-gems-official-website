/** Why personal details were removed. Kept on record, so it must not name anyone. */
export const erasureReasons = ["requested", "retention", "unwanted"] as const;
export type ErasureReason = (typeof erasureReasons)[number];

export const erasureReasonLabels: Record<ErasureReason, string> = {
  requested: "The person asked for it",
  retention: "The retention period had passed",
  unwanted: "Trial or unwanted request",
};
