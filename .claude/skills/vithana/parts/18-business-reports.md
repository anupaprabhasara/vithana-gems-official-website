Vithana Gems | Part 18 of 26 | Build dashboard reporting and follow-up views

Read the local instructions, docs/vithana/BRIEF.md and docs/vithana/PROGRESS.md. Inspect the existing code and Git changes. Implement this part directly in the same full-stack Next.js project. Preserve prior features and unrelated edits. Resolve missing local prerequisites first. Keep secrets private and demo data isolated.

Finish the admin dashboard and /admin/reports. Start with new and overdue enquiries, available/reserved/sold counts, missing publication items and recently changed inventory. Link each total to a matching filtered view. Make dates, empty states and last updates clear.

Without any analytics service, count privacy-conscious aggregate views in MongoDB for published stones and categories. Keep production figures separate from test, preview and admin activity. Use isolated test aggregates in development. Do not collect customer names, email addresses, message content or full IP addresses in analytics. Keep contact data inside authorised workflows. Honour any applicable owner-approved tracking and consent settings. Use bounded summaries for larger date ranges.

Provide date-filtered charts with text equivalents for most viewed stones, popular categories, enquiries by status and country, first response time, quote outcomes and mobile/desktop performance. Use Asia/Colombo for reporting boundaries while storing timestamps consistently. Define response time from submission to the first recorded seller contact. Distinguish contact messages from quotation requests. Calculate quotes per 100 detail views and Won divided by Won plus Lost for closed quotes. Show “No data” when a denominator is zero. Never label proposed or listed prices as realised revenue.

Collect performance with the web vitals hook built into Next.js and store only totals in MongoDB, record sample size and distinguish field readings from lab runs. Avoid invented trends and dummy dashboard numbers. Use an accessible table when a chart is unnecessary.

Verify against deterministic fixtures, including 200 views, 10 quotations, 3 Won and 2 Lost. Expect 5 quotations per 100 views and 60% of closed quotations won. Test empty periods and timezone boundaries. Confirm no analytics request contains personal form values.

Run relevant tests and the project checks. Fix regressions. Record changed paths, commands, actual results and pending external checks in docs/vithana/PROGRESS.md. Report the outcome and stop here. Do not push to Git, deploy the site or change production services.
