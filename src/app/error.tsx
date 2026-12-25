"use client";

import { useEffect } from "react";
import { MessagePage } from "@/components/message-page";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessagePage title="Something went wrong">
      <p role="alert">We could not load this page. Please try again.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="cursor-pointer bg-gold px-6 py-3 font-semibold text-navy"
      >
        Try again
      </button>
    </MessagePage>
  );
}
