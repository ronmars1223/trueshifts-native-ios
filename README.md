# True Shifts staff for iOS

React Native 0.84.1 with JavaScript. Edit `App.js` and the files in `src/`. The Swift host starts React Native. Each app repository installs and runs independently. Keep changes to the matching JS files, fixtures and tests in sync between repositories.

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

The CLI normally opens Metro. If needed, run `npm start` in a separate terminal in this repository. Stop Metro with Control-C before switching repositories, since both use port 8081. The preview uses `example.trueshifts.preview` and build 4. Use a test device for development.

## My shifts

The Demo menu lets you reset the roster or try Loading, Empty, Offline and Error. Expand Site instructions. Saturday 19 December has two clients, Sunday an overnight job, Monday no jobs and Tuesday a local offer.

## Native 10 · TS-F0A23FC1287B

Tap your initials on My shifts to open **My profile → Shift performance**. Jamie has five entries. Four count overall (3.5 / 5), three in the last 30 days (4.0 / 5). November 20 is day 30 and November 19 falls outside. Excluded ratings stay visible with the agency response. Review a rating, enter a concern up to 600 UTF-16 units and submit once. Use **Demo worker** to switch profiles to Sam, Alex without ratings, or sign out. The active demo worker also controls the My shifts roster. Relaunching resets the in-memory shifts and concerns.

[Browser reference](https://github.com/ashleytrice2006/trueshifts/blob/622a66f/public/performance.js) · [Server rules](https://github.com/ashleytrice2006/trueshifts/blob/622a66f/shift-ratings.mjs)

## Native 11 · TS-5D735D7AC664

On **My shifts** tap **Start guided tour** or **Videos & guides**. Both are also available in **More → How to use the app**. The tour is optional. Exit saves the current step. Opening a highlighted destination saves the next step. Finish enables replay.

1. Start with Jamie Lee on Saturday and check the two separate client jobs. Exit at Site instructions, relaunch and resume. Finish and replay. Tuesday has a fictional offer. Touring must leave it unchanged.
2. Choose **Demo → Alex Chen** for a new starter without shifts. The tour skips shift details. Exit, switch back and check that each worker has separate progress.
3. Search for “week ending” and choose the multiple jobs lesson. Play from the 17 second cue. Try **All topics**, **Close** and **Demo worker** during playback. Test at large text sizes and with VoiceOver enabled.
4. Choose **Demo → Offline → How to use the app** for a text-only preview. A failed video also leaves the guide and transcript available.

[Browser release 97ded76](https://github.com/ashleytrice2006/trueshifts/commit/97ded76) supplies the five staff articles and three sets of cues in `src/staff-guides.json`. Only a selected video loads from the Test Company worker origin in `src/learning.js`. Staff articles cover availability, timesheets and Inbox. Add dedicated tour stops for those screens when the native controls exist.

Tour storage contains a step ID or `done` per workspace and worker. The preview uses the fictional workspace `test-company`. On live integration, pass the verified workspace and worker IDs to the keyed screen and use the approved worker origin. The demo menu is for testing only.

## Live integration still required

The preview uses fictional data in `src/demo.js`. No hosted sign-in, live worker data or agency submissions are enabled.

- When Native 02 is ready, replace the demo selector and service with a verified session. Bind `createProfile().connect(workerId, send)` in `src/performance.js` to the authenticated worker. The async transport accepts method, path and optional body and returns `{status, data}`.
- Use the worker and server date from `GET /api/workspace`. Send only `id` and `concern` to `POST /api/ratings/concern`. Reconcile conflicts or uncertain delivery with one GET. Never automatically replay a concern.
- Clear all worker state on logout, workspace change or loss of access. Revalidate on resume. Keep private data out of logs, disk caches, saved navigation state and notifications.
- Verify two Test Company workers on the same assignment, agency responses, duplicate prevention, privacy after switching and VoiceOver on a physical device before closing the ticket.
