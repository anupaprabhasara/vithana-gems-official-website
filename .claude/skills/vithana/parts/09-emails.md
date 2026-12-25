Vithana Gems | Part 09 of 26 | Deliver confirmation emails and recover failures

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Connect Resend to the saved enquiry tasks. Produce polished Vithana Gems HTML and plain-text templates. The buyer gets an email receipt with a reference, a summary of the request, gem details when applicable, the original currency, listed price and optional offer. Clarify that the request is awaiting a personal reply. The seller receives an alert and a link to the protected enquiry. General messages use separate wording. Never invent a response deadline. Keep private notes, raw submitted HTML and personal information out of subjects and logs.

Claim each recipient task atomically with a short lease and bounded retries. Use a stable provider idempotency key for that task and the same payload on each retry. Distinguish a saved request, provider acceptance, delivery and bounce. Verify webhook authenticity before changes and deduplicate events. Recover from an interrupted worker. Reconcile uncertain outcomes before retrying outside the provider’s idempotency window. Never resend the successful recipient’s message when the other fails.

Attempt prompt delivery after saving. Implement a protected Next.js task invoked by Vercel Schedules to recover pending work. Document credentials, sender-domain verification, scheduler configuration and local invocation. Use a non-delivering capture transport locally and only allow controlled recipients in previews. Keep real mail disabled in tests. Do not send live customer messages during development.

Verify rendering, expected amounts, escaped input, timeout, duplicate events, crash recovery, one failure out of two and an attempted unauthorised scheduler invocation. Demonstrate that a mail outage leaves the saved enquiry intact and visible to the seller.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
