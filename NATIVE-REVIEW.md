# True Shifts staff review · iOS and Android

> Historical review of fictional data. Build 6 opens only the signed-out login page. See [README](README.md) for current tests.

Local preview 0.1.0 (4) · 19 December 2026 · Test Company fictional fixtures

Both projects use the same React Native JavaScript. The [worker handover](https://github.com/ashleytrice2006/trueshifts/blob/c69cf0511dbc0fa979f215a6070e7d4d004bc415/NATIVE-HANDOVER.md) and [worker routes](https://github.com/ashleytrice2006/trueshifts/blob/c69cf0511dbc0fa979f215a6070e7d4d004bc415/public/worker-app.js) at c69cf05 are the reference. Operations-upgrade deployment is unconfirmed. All six tickets remain open for hosted or physical acceptance. No credentials or production data belong in this build.

## Try the changes

- **05 · TS-EE92938FEC63** — Inbox contains notices, confirmations, reminders and Chats. Start a job conversation as Jamie, switch to Sam and reply. Verify that Alex has no access before reassignment. Try the local generic notification from Alerts. The crew list, simulated agency and unread counts live on each device. No SMS is involved.
- **07 · TS-F35183E6453F** — More → Availability or Leave. Compare a 13:00–14:00 part day in Auckland and Sydney on 19 December on a fresh demo. Existing assignments remain in place. Available time is approved automatically. Use the demo controls to review pending requests. More → Hours history reads this worker’s protected demo timesheets. More → Pay offers a fictional earning, a question, Demo payroll reply and follow-up. Switch to Alex to verify Pay is absent.
- **08 · TS-06AC6F3DD138** — More → Site actions. Answer No to require details. Open the induction before acknowledging it. Confirm the vest receipt. Demo → Require vest for offer shows the placement gate before the vest has been received. Hours → Check in for the second job requires its item checklist. Unrelated paperwork does not block other jobs.
- **08 continued** — More → Incident reports. Use fictional details, a local JPEG, PNG or PDF and Save incident draft. Reopen, choose Demo interrupt next reply and send. An unconfirmed report stays locked to the original key and files until Retry report succeeds. A local receipt proves only the simulated exchange. Up to three files and 5 MB total. Leave no sensitive information on test devices.
- **10 · TS-F0A23FC1287B** — My profile → Shift performance. Compare Jamie and Sam. Check all five labels, an excluded rating, one pending concern and a completed agency decision. Averages remain numeric and management fields are excluded from the worker projection.
- **12 · TS-65A0448AF7D1** — My shifts → Weekly earnings, also in More. Use one hourly rate and a total break or separate inputs per shift. The screen discards the entries on exit, account change or a change in the eligible jobs. Demo → Overnight travel sets fictional time to 21:30, before the 22:00 job. Try On my way, Running late with 45 min, then Clear update. The expected site ETA is 22:15. The actions never ask for GPS or change attendance. Existing saved demo hours may remove today’s completed shifts. Demo → Roster returns to the standard demo clock.

## Native 09 · TS-D958CBCB2871 · Route inventory

This covers the browser workerViews array, the timesheet alias and support actions. Preview means a local flow exists. Partial includes specific unimplemented browser functionality.

| Browser route or action | Native entry | Coverage and remaining work |
| --- | --- | --- |
| upcoming | My shifts | Preview for roster, offers, swaps, changes, travel and earnings. Hosted updates, calendar export and site access checks still need verification. |
| available | Open work | Preview for requesting, urgent cover and withdrawal. Confirm matching and equipment rules on hosted responses. |
| availability | More → Availability | Partial. Local periods, site conflict display, automatic approval and cancellation. Usual days are fictional. Missing offline availability outbox and agreed backend interpretation of Australian wall times. |
| leave | More → Leave | Partial. Full and part days, conflicts, decisions and withdrawals. Live decisions and dashboard reconciliation pending. |
| past / hours | Hours and Hours history | Partial. Per-assignment drafts, corrections, mock review and receipt replay. Confirm dashboard history, multiple work periods and filters. |
| internal-hours | None | Internal office time and weekly approval are outstanding. |
| onboarding | None | Native 06 dependency for personal details, renewals and agency review. |
| equipment | Site actions and Hours | Partial. Vest receipt, replacement, required issue and arrival checks. Full catalogue, return and history flows remain. |
| training | None | Invitations, completion and renewals require Native 06. |
| experience | None | Experience, feedback and skills passport are gated in the browser. Sharing and revoking links remain outstanding. |
| safety | Incident reports | Partial. Local protected draft, attachment selection, interrupted reply and retry. Hosted upload, incident history, agency questions and follow-ups remain. |
| documents | Site actions | Partial. Read and acknowledge a versioned demo document. Hosted files, agreements and version replacement remain. |
| inbox | Inbox | Preview for notices and crew conversations. Native registration helpers need an approved server transport and signed hardware verification. |
| forms | Site actions | Partial. A schema-driven required form supports conditional fields, choices, text, numbers, dates, times, signatures and files. Needs full assignment feed, library, returned history and live uploads. Form files currently use the picker’s 5 MB per-file limit. |
| pay | More → Pay | Preview only when pay history is supplied by the demo worker. Hosted records, line rendering and access revocation need verification. |
| expenses | None | Expense claims, evidence, decisions and reimbursement history remain. |
| profile | My profile | Partial. Shift performance and concerns are present. Profile completion, base location and device queue summary remain. |
| help | More → How to use the app | Tour, searchable guides and text fallback exist. Verify hosted video playback and support links. |
| privacy | None | Confirm current privacy notice, retention and access request route with the owner before distribution. |
| account deletion | None | The browser support flow requests deletion. Confirm authenticated support routing and acknowledgement. No automatic deletion is implemented. |

## Reproduce the checks

From either project with dependencies installed, run `npm test -- --watchman=false`. Use Node 24 for `node scripts/check-worker-contracts.cjs /path/to/local/c69cf05-checkout`. The checkout needs its own dependencies. This script calls the browser domain functions directly using fictional data. It verifies availability receipt replay, leave approval, private pay follow-up, incident replay, travel client/site isolation and a published form. It does not authenticate or access a hosted environment.

The app uses in-memory worker fixtures plus protected device storage for hours and incident drafts. The local approvals, chat and travel examples reset on relaunch. Never assume a successful preview updated another device. Do not supply credentials or upload real worker documents. Screenshots and test logs are kept separately from these projects.

## Release controls

1. Agree the mobile worker session exchange with the backend owner. Obtain fresh invitations, verify expiry and revoked access, and use two confirmed fictional workers plus an unassigned third. Check sign-out, account change, old responses arriving late and draft isolation. Confirm operations-upgrade deployment.
2. Agree authenticated registration, atomic replacement on rotation, device and session revocation, and worker-scoped agency dispatch. Use provisioned APNs and FCM test identities. Authenticate again on tap and fetch current content. Test foreground, background, terminated, denied permission, removal and reassignment on physical phones.
3. Provision application identifiers, signing, version numbers and internal tester groups. Use a signed archive for TestFlight and a signed Android App Bundle for Play internal testing. The local simulator and debug-signed emulator artifacts cannot go to those channels. Obtain Ashley’s approval before public release.
4. Verify VoiceOver, TalkBack, largest text, slow and lost network, restart after a lost response, changed assignments and two-worker privacy on the signed builds. Record OS, model, build, case, result and sanitized evidence. Capture fresh dashboard outcomes. Keep tickets open until the owner can inspect the evidence and both PRs.

## Crash privacy and rollback

No crash collector was added. Keep replay and automatic breadcrumbs disabled for private screens. Retain only app version, platform, a stable error category and redacted stack frames. Exclude URLs and fragments, headers, request bodies, tokens, IDs, payroll, rates, messages, location, photos, file metadata and free text. Exercise a synthetic failure and inspect both raw device logs and any outgoing crash event before enabling reporting. Keep symbols and signing material private.

If rollout fails, pause the affected internal track, stop new dispatch and revoke invalid device bindings. Disable arrival controls by withholding the eligibility flag. Restore the last verified source and publish a newly numbered signed build after checking encrypted storage compatibility. Keep unsent hours, incident draft keys and receipts intact. Never replay travel or silently clear drafts. Verify sign-in isolation and dashboard receipts before resuming distribution.
