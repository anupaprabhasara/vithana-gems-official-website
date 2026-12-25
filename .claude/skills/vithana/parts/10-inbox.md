Vithana Gems | Part 10 of 26 | Complete the enquiry inbox and first sales demo

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Implement /admin/enquiries with separate quotation and general contact views. Add reference and gem search, date and status filtering, paging, detail views, private timestamped notes, next follow-up date, preferred contact details, owner-only mail status and safe retry for the failed recipient. Link dashboard counts for new, overdue and failed items to filtered lists. Protect private views and mark private responses uncacheable.

Track quotes from New to Contacted, Quoted and Won or Lost. Track contact messages from New to Replied and Closed. Keep a dated transition history, first-contact time and immutable original price and offer. Provide convenient links for the owner to initiate an external reply. Never send or negotiate on the owner’s behalf. When marking Won, offer a separate confirmation to mark the stone Sold. Handle already-sold items and concurrent edits without rewriting prior quotes.

Run the first end-to-end demo using Playwright and a test database. Publish VG-001 at USD 850 and LKR 265,000. On a phone-sized browser switch to LKR, offer LKR 250,000 and submit twice in rapid succession. Verify one record, one reference and two correct captured emails. Update the current LKR price. Confirm the old amounts remain intact in the inbox. Record the outcome, mark Sold and check that the page stays visible, the form disappears and a new quote is refused by the server. Also submit a general contact enquiry.

Save this as a repeatable automated regression with evidence. List any managed-service checks that still need credentials separately from locally passing tests. Repair integration defects in Parts 01-10 before moving beyond this checkpoint.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
