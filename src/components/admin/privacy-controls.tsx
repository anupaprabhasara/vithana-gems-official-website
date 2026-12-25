"use client";

import { useState } from "react";
import {
  applyRetention,
  eraseEnquiry,
  eraseTestimonialHistory,
} from "@/app/admin/(signed-in)/privacy/actions";
import { erasureReasonLabels } from "@/lib/privacy";
import { buttonStyles } from "../ui/button";
import { SelectField } from "../ui/form";
import { useTask } from "./media/use-task";

const FOR_GOOD = "This cannot be undone.";

function Removal({
  label,
  question,
  work,
}: {
  label: string;
  question: string;
  work: Parameters<ReturnType<typeof useTask>["run"]>[0];
}) {
  const { pending, error, run } = useTask();
  return (
    <div className="mt-4 flex flex-col items-start gap-4">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (window.confirm(`${question} ${FOR_GOOD}`)) run(work);
        }}
        className={buttonStyles.secondary}
      >
        {label}
      </button>
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function RetentionControls({ references }: { references: string[] }) {
  const these = references.length === 1 ? "this request" : `these ${references.length} requests`;
  return (
    <Removal
      label={`Remove the details in ${these}`}
      question={`Remove the personal details in ${these}?`}
      work={() => applyRetention({ references, confirmed: true })}
    />
  );
}

export function TestimonialHistoryControls({ revision }: { revision: number }) {
  return (
    <Removal
      label="Delete the earlier versions"
      question="Delete every earlier version of the testimonials?"
      work={() => eraseTestimonialHistory({ revision, confirmed: true })}
    />
  );
}

export function ErasureForm({ reference }: { reference: string }) {
  const [reason, setReason] = useState("requested");
  return (
    <div className="max-w-xl">
      <p className="mb-4">
        Removes the name, contact details, country, message, subject and your notes. The stone,
        prices, status and dates stay for the reports.
      </p>
      <SelectField
        label="Reason"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        options={(["requested", "unwanted"] as const).map((value) => ({
          value,
          label: erasureReasonLabels[value],
        }))}
      />
      <Removal
        label="Remove personal details"
        question={`Remove the personal details in ${reference}?`}
        work={() => eraseEnquiry({ reference, reason, confirmed: true })}
      />
    </div>
  );
}
