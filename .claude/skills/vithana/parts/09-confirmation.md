Vithana Gems | Part 09 of 26 | Confirm requests without email

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

The site sends no email, because that would need an outside service. Do not add one, and do not promise the visitor an email anywhere. If the owner asks for email later, explain the options and costs first, then wait for approval.

After a quotation request or message is saved, show a confirmation on the page with its reference, ask the visitor to keep it, and say that the seller will reply personally. Never invent a response deadline. Show it only once the request is saved, and move the focus to it.

Give the administrator a private list of requests, newest first, and a page for each one with every detail needed to reply. Part 10 turns this into the full inbox. Keep personal details out of logs, page titles and addresses.

Verify the confirmation, the reference, escaped input in the private pages, a visitor without a session, and that a failed save shows no confirmation.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
