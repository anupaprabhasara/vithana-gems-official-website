---
name: vithana
description: Build the Vithana Gems website from the 26-part prompt pack bundled with this skill. Use when the user wants to start, continue, resume, check, verify or repair the Vithana Gems build, or names a part number, e.g. "next part", "do part 7", "where are we", "fix the failed part".
argument-hint: "[next | 1-26 | status | resume | verify | repair]"
---

# Vithana Gems build

Requested action: `$ARGUMENTS` (if empty, take it from the user's message; otherwise use `next`)

The project root is the folder that contains `.claude/skills/vithana/`. The session may have started in a subfolder, so locate the root first and run everything from there. `docs/` paths below are relative to the project root. `parts/`, `workflows/` and `START-HERE.md` are relative to this skill folder, `.claude/skills/vithana/`.

The files in `parts/` and `workflows/` are the source of truth, and `START-HERE.md` is the index. Read the relevant file in full each time. Do not work from memory or from the summary here, and do not edit them during a build.

## Actions

| Action | What to do |
| --- | --- |
| `next` | Read and follow `workflows/continue.md`. If `docs/vithana/PROGRESS.md` does not exist, run Part 01 instead. |
| a number, 1-26 | Run that part from `parts/NN-*.md` (two digits). Check its prerequisites first, as described below. |
| `status` | Read-only. Compare `docs/vithana/PROGRESS.md` with the actual code. Report verified, partial and blocked parts, pending external checks, owner decisions still open, and the next part. Change nothing. |
| `resume` | Read and follow `workflows/resume.md`. |
| `verify` | Read and follow `workflows/verify.md`. Read-only. |
| `repair` | Read and follow `workflows/repair.md`. |

If `docs/vithana/PROGRESS.md` is missing, no part has been recorded yet: for `status`, `resume`, `verify` or `repair`, say so, report what is actually in the folder, and suggest `/vithana next`.

## Running a part

1. Read `docs/vithana/BRIEF.md` and `docs/vithana/PROGRESS.md` (Part 01 creates them), then the part's file in full.
2. Check the actual code, not only the log. If the user named a part and an earlier one it depends on is unfinished or broken, say which and ask whether to do that one first. An external check that is merely pending (missing credentials, database or host not set up) does not block later parts.
3. Implement that part only, including its tests.
4. Run the checks the part asks for. Fix failures at their cause.
5. Update `docs/vithana/PROGRESS.md` with changed paths, commands, actual results and pending external checks. Mark the part verified, partial or blocked according to the evidence.
6. Stop. Do not begin the next part in the same turn.

For Part 01, `.claude/` is the prompt pack: a folder holding only `.claude/` and system files such as `.DS_Store` is an empty project. Scaffold in place and preserve `.claude/`.

## Architecture limits

- Next.js, MongoDB and Vercel Blob are the whole stack. MongoDB holds records, sign-in sessions and limits; Vercel Blob holds photographs and reports. They are the only approved outside services.
- Do not add another service (sign-in, email, scheduling, analytics, monitoring and so on). If a part cannot be done without one, stop, explain why and what it would cost, and ask the user. Integrate it only after an explicit yes.
- Prefer built-in features of Next.js, React, Node.js and the browser over a new package. Name any package you add, and why, in the closing report.
- Choose the simplest design that keeps the required behaviour and security. If a part's text asks for more machinery than that, say so and build the simple version.

## Release limits

- Do not push, deploy, change DNS, buy services or touch production data unless the part allows it and the user has explicitly authorised that action. Running this skill, including `/vithana 25`, is not authorisation. Without it, follow the part's PENDING path.
- Never ask for secret values in chat. Name the variable and have the user set it in the ignored local environment file or the hosting settings.
- Never invent gemstones, prices, testimonials, contact details, certificates or policies. Record what is missing for the owner.

## Closing report

Keep it short and in plain English: what now works and how to see it, check results including failures and skips, anything the user must supply, and the next command to type.
