"use client";

import { useEffect } from "react";
import { MessagePage } from "@/components/message-page";
import { RetryMessage } from "@/components/ui/feedback";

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
      <RetryMessage
        message="We could not load this page. Please try again."
        onRetry={() => retry()}
      />
    </MessagePage>
  );
}
