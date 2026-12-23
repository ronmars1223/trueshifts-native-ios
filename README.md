# True Shifts staff for iOS

React Native 0.84.1 with JavaScript. Edit `App.js` and the files in `src/`. The Swift host starts React Native. Each app repository installs and runs independently. Keep changes to the matching JS files, fixtures and tests in sync between repositories.

## Current app · build 7

This internal preview offers two separate ways to test.

- **Open web backup** launches the Test Company worker site in the external browser. Activate invitations separately. Use the browser to sign in and sign out. The app never receives the browser password or session. Native account access still requires agreement with the backend owner on session handling.
- **Open local shifts** reads the fictional Atlas Staffing worker roster from the local True Shifts server. Start the web repository with Node 22.14+ and `npm ci` on a clean checkout, then `npm run dev` with demo settings. Use the iPhone Simulator on the same Mac. A physical iPhone can use the hosted browser backup, but its loopback address does not reach your Mac.

Use http://127.0.0.1:4178/roster on the Mac to check results. The app uses http://127.0.0.1:4179/api/workspace, accepts or declines one offered shift at a time and reads the roster again. Use **Refresh** on the other device. An uncertain response triggers a read only. The worker ID comes from the local, unsecured worker response only. Never point this adapter at a hosted workspace or add a database key. No local writes are copied to Test Company.

The older login component remains the fallback outside the preview configuration. The staff fixture is still for Jest only. The full native staff workflow and push delivery are not connected to hosted accounts. Run `npm test` for regression coverage.

## Find a page

Start in [src/pages](src/pages). The two apps use the same folder names. Each folder contains the screen and any controls or logic used only by that feature.

| Feature | Main file |
| --- | --- |
| Preview and local schedule | [Login/Preview.js](src/pages/Login/Preview.js) and [Login/localWorker.js](src/pages/Login/localWorker.js) |
| Staff sign in | [Login/Login.js](src/pages/Login/Login.js) |
| My shifts, offers, swaps and changes | [Shifts/Today.js](src/pages/Shifts/Today.js) |
| Week selector and shift menu | [Shifts/WeekPanel.js](src/pages/Shifts/WeekPanel.js) and [Shifts/ShiftMenu.js](src/pages/Shifts/ShiftMenu.js) |
| Open work and travel | [Shifts/OpenWork.js](src/pages/Shifts/OpenWork.js) and [Shifts/Travel.js](src/pages/Shifts/Travel.js) |
| Hours and history | [Hours/HoursScreen.js](src/pages/Hours/HoursScreen.js) and [Hours/HoursHistory.js](src/pages/Hours/HoursHistory.js) |
| Inbox | [Inbox/InboxScreen.js](src/pages/Inbox/InboxScreen.js) |
| My profile and performance | [Profile/Profile.js](src/pages/Profile/Profile.js) |
| Onboarding and renewals | [Onboarding/Onboarding.js](src/pages/Onboarding/Onboarding.js) |
| Internal hours | [InternalHours/InternalHours.js](src/pages/InternalHours/InternalHours.js) |
| Training | [Training/Training.js](src/pages/Training/Training.js) |
| Experience and skills passport | [Experience/Experience.js](src/pages/Experience/Experience.js) |
| Expenses | [Expenses/Expenses.js](src/pages/Expenses/Expenses.js) |
| Weekly earnings | [WeeklyEarnings/Earnings.js](src/pages/WeeklyEarnings/Earnings.js) |
| Availability and leave | [AvailabilityLeave/Periods.js](src/pages/AvailabilityLeave/Periods.js) |
| Pay enquiries | [Pay/Pay.js](src/pages/Pay/Pay.js) |
| Site actions, documents and forms | [SiteActions/Site.js](src/pages/SiteActions/Site.js) |
| Incident reports | [IncidentReports/Incident.js](src/pages/IncidentReports/Incident.js) |
| Guides and tour | [Help/Help.js](src/pages/Help/Help.js) and [Help/Tour.js](src/pages/Help/Tour.js) |
| Open web backup | [WebBackup/BackupSheet.js](src/pages/WebBackup/BackupSheet.js) |

In the test fixture, [Today.js](src/pages/Shifts/Today.js) manages the active route and More menu. [Navigation](src/navigation) contains the tab bar, More screen layout and approval demo page registry.

Use [components](src/components) for reusable UI and motion, [shared](src/shared) for rules used by multiple screens, [services](src/services) for session, storage and notification helpers, and [demo](src/demo) for fictional data and simulated services. Tests live in [__tests__](__tests__).


## Run on macOS

Use Node.js 22.11+ and npm. Install Xcode with an iOS 17+ simulator and CocoaPods. Use the workspace at `ios/TrueShifts.xcworkspace` when opening Xcode.

Run these commands in this repository's root on a fresh checkout.

```sh
npm ci
npm run pods
npm test
npm run ios
```

To pick a simulator, use `npm run ios -- --simulator "iPhone 17e"` with a name installed in Xcode. Run `bash ci.sh` for the bundled simulator UI tests. Set `IOS_SIMULATOR_ID` to select a specific simulator.

The CLI normally opens Metro. If needed, run `npm start` in a separate terminal in this repository. Stop Metro with Control-C before switching repositories, since both use port 8081. The preview uses `example.trueshifts.preview` and build 7. Use a test device for development.

<details>
<summary>Archived staff workflows from the previous demo</summary>

These steps and [review notes](NATIVE-REVIEW.md) describe the old fictional workspace. The current app has no demo menu or worker selector.

## Native 03 · TS-ACA643CFFE9B

The preview starts on Jamie's fictional Saturday, 19 December 2026. Use the shift view menu beside the bell to switch between My week, Upcoming, Offers, Open work, Swaps and Changes. **My week** groups shifts by the worksite start date. Tap **Site instructions** for entrance details, directions and any shared contact. Directions open the system handler for Apple Maps or Google Maps. Demo contacts are fictional.

- Check both Saturday clients and Sunday's overnight job. Use the arrows for seven-day jumps and **Today** to return.
- In **Offers**, accept Tuesday's shift and decline Thursday's. Confirm the decline, then check **Upcoming** and **Changes**.
- Choose **Demo → Roster** to reset. Choose **Demo → Fill next offer elsewhere** and tap **Accept shift** on the first offer to exercise conflict recovery. Choose **Demo → Cancel next offer** to remove the remaining action. **Change next shift** updates the start time.
- **Open work** supports requesting, withdrawing and accepting urgent cover. **Swaps** includes incoming invitations and requests for eligible confirmed shifts. Requesting a swap leaves the original assignment in place.
- Resetting, changing demo workers or relaunching resets roster state. Use the Demo menu for Loading, Empty, Offline and Error screens.

`src/demo/rosterDemo.js` simulates the worker service. `src/pages/Shifts/rosterStore.js` accepts a worker workspace and an async transport. The command builder uses the reviewed offer ID, swap revision or publication and request IDs. A stale or uncertain response triggers a single workspace read. No automatic write retries run. Native 02 approval and authenticated worker sessions are required for hosted use.

## Native 04 · TS-442A46C548EE

Open **My shifts → Hours** as Jamie. This is a fictional clock and a local agency simulation. No Test Company credentials are used. Run npm ci and npm run pods after pulling dependency changes, then rebuild the app.

1. Start with **Hours → Demo → Reset demo hours** only if you want to clear this demo worker’s saved entries and review history. Open **Scan QR → Use demo QR** or scan a matching site code. Review the assigned job before confirming check-in. Camera access is optional and check-in uses no location permission.
2. Check out. The demo records the scheduled start and finish. **Demo → Finish demo day** enables logging for other finished assignments. Enter actual local times, unpaid break minutes and notes. Choose **Save draft** to keep an editable copy.
3. Choose **Demo → Drop next reply**, submit the first job with a 30-minute break and restart. Reopen Hours. **Reconnect** retries the original submission ID. Submit the second job with zero break. **Agency review** should show 11 hours, two jobs and two receipts.
4. Return the first job and correct the break to 45 minutes. The total becomes 10 hours 45 minutes. This new submission gets a third receipt. The other job and its receipt stay unchanged.

The demo vault uses react-native-keychain per workspace and worker. Hours intentionally survive restart, unlike the roster fixtures. Pending copies are immutable and retry when Hours opens online, reconnects or the worker retries. Drafts and validation errors require review. Clock events require connectivity. QR input is matched in memory against the test worker origin, booking and day. No QR payload is sent to a navigation target.

The HoursUITests scenario terminates the simulator app and relaunches it to check recovery. The UI test resets the selected fictional worker’s hours. Use a dedicated preview device.

## Native 05 · TS-EE92938FEC63

Tap **Inbox** on My shifts. Read the site briefing and acknowledge it explicitly. Marking notices read leaves required confirmations pending.

In **Chats**, start a job chat as Jamie, then switch to Sam using the name menu and reply. From the open room choose **Agency reply** to simulate a foreground update. Keep typing while it arrives. Choose Alex to see the unassigned case. Choose **Replace Sam with Alex** to simulate reassignment. Sam loses access and Alex gets a new conversation with no inherited posts. Relaunching resets the fictional mail service.

Drafts live in memory within the account and conversation. Foreground checks run every four seconds while Inbox is visible. The preview uses a local service with the browser payloads for chat and notice actions. Delivery errors never automatically resend messages.

**Alerts** supports explicit notification permission and a generic local test. No remote tokens are registered by this preview. Real delivery needs the approved Native 02 session, provider provisioning, server registration and dispatch. The demo account chooser on notification entry must be replaced by the verified worker flow before release. Use a test install and never enter real staff data.

## Native 10 · TS-F0A23FC1287B

Tap your initials on My shifts to open **My profile → Shift performance**. Jamie has five entries. Four count overall (3.5 / 5), three in the last 30 days (4.0 / 5). November 20 is day 30 and November 19 falls outside. Excluded ratings stay visible with the agency response. Review a rating, enter a concern up to 600 UTF-16 units and submit once. Use **Demo worker** to switch profiles to Sam, Alex without ratings, or sign out. The active demo worker also controls the My shifts roster. Relaunching resets the in-memory shifts and concerns.

[Browser reference](https://github.com/ashleytrice2006/trueshifts/blob/622a66f/public/performance.js) · [Server rules](https://github.com/ashleytrice2006/trueshifts/blob/622a66f/shift-ratings.mjs)

## Native 11 · TS-5D735D7AC664

On **My shifts** tap **Start guided tour** or **Videos & guides**. Both are also available in **More → How to use the app**. The tour is optional. Exit saves the current step. Opening a highlighted destination saves the next step. Finish enables replay.

1. Start with Jamie Lee on Saturday and check the two separate client jobs. Exit at Site instructions, relaunch and resume. Finish and replay. Tuesday has a fictional offer. Touring must leave it unchanged.
2. Choose **Demo → Alex Chen** for a new starter without shifts. The tour skips shift details. Exit, switch back and check that each worker has separate progress.
3. Search for “week ending” and choose the multiple jobs lesson. Play from the 17 second cue. Try **All topics**, **Close** and **Demo worker** during playback. Test at large text sizes and with VoiceOver enabled.
4. Choose **Demo → Offline → How to use the app** for a text-only preview. A failed video also leaves the guide and transcript available.

[Browser release 97ded76](https://github.com/ashleytrice2006/trueshifts/commit/97ded76) supplies the five staff articles and three sets of cues in `src/pages/Help/staff-guides.json`. Only a selected video loads from the Test Company worker origin in `src/pages/Help/learning.js`. Staff articles cover availability, timesheets and Inbox. Add dedicated tour stops for those screens when the native controls exist.

Tour storage contains a step ID or `done` per workspace and worker. The preview uses the fictional workspace `test-company`. On live integration, pass the verified workspace and worker IDs to the keyed screen and use the approved worker origin. The demo menu is for testing only.

</details>

## Live integration still required

The test fixture uses fictional data in `src/demo/demo.js` and `src/demo/rosterDemo.js`. No hosted sign-in, live worker data or agency submissions are enabled. For Native 04, replace `src/demo/hourDemo.js` with the approved worker transport and server snapshots. Use verified workspace and worker scope, the server draft binding and authoritative clock events. Recheck current eligibility and sheet revisions. Keep the demo review and time controls out of live builds.

- When Native 02 is ready, connect the login form to the agreed session exchange and route only verified workers to their own records. Bind `createProfile().connect(workerId, send)` in `src/pages/Profile/performance.js` to the authenticated worker. The async transport accepts method, path and optional body and returns `{status, data}`.
- Use the worker and server date from `GET /api/workspace`. Send only `id` and `concern` to `POST /api/ratings/concern`. Reconcile conflicts or uncertain delivery with one GET. Never automatically replay a concern.
- Clear all worker state on logout, workspace change or loss of access. Revalidate on resume. Keep private data out of logs, disk caches, saved navigation state and notifications.
- Verify two Test Company workers on the same assignment, agency responses, duplicate prevention, privacy after switching and VoiceOver on a physical device before closing the ticket.
