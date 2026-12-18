# True Shifts staff • iOS

SwiftUI, iOS 17 or newer. Open `TrueShifts.xcodeproj`, choose the shared **TrueShifts** scheme and an iPhone simulator, then press **⌘R**. Press **⌘U** to run the roster unit tests and Today UI test. No third-party packages or signing team are required for simulator builds.

## Continuous integration

The pull request workflow runs `bash ci.sh` on a Mac with Xcode and an iPhone simulator. To select a specific device, set `IOS_SIMULATOR_ID` to its simulator UDID. The script picks an available iPhone by default. Review CI permissions and runner costs with the owner before pushing.

## What to try

Use **Demo → Roster** to reset the fictional week. Tap **Site instructions** to expand an assignment. Saturday 19 December has two clients, Sunday 20 has an overnight job, Monday 21 is empty and Tuesday 22 has an offer. Accept or decline locally. The preview starts fresh after relaunch. **Demo** also lets you force Loading, Empty, Offline and Error. No private data, credentials or network access are needed.

## Boundaries

Version 0.1.0, build 1. The temporary identifier is `example.trueshifts.preview`. The fixture models a small subset of the browser worker workspace at platform commit `c029ea1`. It is intentionally fixed in Auckland time. This is a review build for Native 01. It simulates connection states and decisions. It does not activate accounts, deliver notifications, keep offline submissions or update the agency. Sign-in requires an agreed worker session contract first.

Keep this repository private under the company account. Confirm the final app ID, signing owner and CI permissions with Ashley before distribution. Never commit invitation links, worker snapshots, passwords, service credentials or signing assets. Use fictional Test Company accounts only. Reference [Native handover](https://github.com/ashleytrice2006/trueshifts/blob/c029ea1/NATIVE-HANDOVER.md), `public/worker.html`, `public/worker-app.js`, `public/worker-schedule.js` and `server.mjs`. Pair each change with its other-platform PR, build number and device evidence in the [True Shifts queue](https://dashboard.smartroads.co.nz/support/bug-tickets?tab=true-shifts).
