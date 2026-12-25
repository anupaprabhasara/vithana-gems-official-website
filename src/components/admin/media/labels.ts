import type { AssetState } from "@/lib/media";

export const stateLabels: Record<AssetState, string> = {
  pending: "Upload not finished",
  quarantined: "Waiting for your review",
  approved: "Approved",
  rejected: "Refused",
  withdrawn: "Withdrawn",
  deleting: "Being deleted",
};
