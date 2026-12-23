import XCTest

final class TodayTests: XCTestCase {
    @MainActor func testScreens() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Harbour Logistics"].waitForExistence(timeout: 8))
        app.buttons["Site instructions"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label BEGINSWITH 'Check in'")).firstMatch.exists)
        for (option, text) in [("Offline","You’re offline"), ("Error","Couldn’t load shifts"), ("Empty","No shifts on this date"), ("Loading","Loading shifts…")] {
            app.buttons["Demo"].firstMatch.tap()
            app.buttons[option].firstMatch.tap()
            XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format:"label CONTAINS %@", text)).firstMatch.waitForExistence(timeout: 3))
            XCTAssertFalse(app.staticTexts["Harbour Logistics"].exists)
        }
        app.buttons["Try again"].tap()
        XCTAssertTrue(app.staticTexts["Harbour Logistics"].waitForExistence(timeout: 2))
    }
}

final class PerformanceUITests: XCTestCase {
    @MainActor func testProfile() {
        let app = XCUIApplication()
        app.launch()
        func capture(_ name: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = name
            shot.lifetime = .keepAlways
            add(shot)
        }
        XCTAssertTrue(app.buttons["My profile"].waitForExistence(timeout: 12))
        app.buttons["My profile"].tap()
        let meaning = "5 stars · Excellent"
        XCTAssertTrue(app.staticTexts[meaning].waitForExistence(timeout:5))
        capture("iOS-History")
        app.buttons["Raise a concern"].firstMatch.tap()
        let input = app.descendants(matching:.any)["review-input"].firstMatch
        XCTAssertTrue(input.waitForExistence(timeout:4))
        XCTAssertTrue(app.staticTexts[meaning].firstMatch.exists)
        capture("iOS-Concern")
        input.tap()
        input.typeText("Please check the shift.")
        app.buttons["Submit demo concern"].tap()
        XCTAssertTrue(app.staticTexts["Under review"].firstMatch.waitForExistence(timeout:4))
        XCTAssertTrue(app.staticTexts["Please check the shift."].waitForExistence(timeout:4))
        let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.78))
        let to = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.52))
        func scroll() {
            from.press(forDuration: 0.12, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.15)
        }
        capture("iOS-Pending")
        // React Native can expose nested static texts with the same label.
        let excluded = app.staticTexts["Excluded from averages"].firstMatch
        let reply = app.staticTexts["The briefing was for a different shift. We’ve excluded this rating."].firstMatch
        // The response is read-only text. Verify its rendered bounds inside the scroll viewport.
        let top = app.buttons["Refresh"].frame.maxY
        let bottom = app.buttons["Profile"].frame.minY
        for _ in 0..<9 {
            if reply.exists && !reply.frame.isEmpty && reply.frame.maxY < bottom { break }
            scroll()
        }
        XCTAssertTrue(excluded.exists)
        XCTAssertTrue(reply.exists)
        XCTAssertFalse(reply.frame.isEmpty)
        XCTAssertGreaterThan(excluded.frame.minY, top)
        XCTAssertLessThan(reply.frame.maxY, bottom)
        capture("iOS-Excluded")
        for _ in 0..<4 where !app.buttons["Demo worker"].isHittable { app.swipeUp() }
        app.buttons["Demo worker"].tap()
        app.buttons["Sam Patel"].tap()
        XCTAssertTrue(app.staticTexts["Checked every pallet before dispatch."].waitForExistence(timeout:4))
        XCTAssertFalse(app.staticTexts["Please check the shift."].exists)
        capture("iOS-Switch")
        app.buttons["Demo worker"].tap()
        app.buttons["Alex Chen"].tap()
        XCTAssertTrue(app.staticTexts["No ratings yet"].waitForExistence(timeout:4))
        capture("iOS-Empty")
        app.buttons["Demo worker"].tap()
        app.buttons["Sign out of demo"].tap()
        XCTAssertTrue(app.staticTexts["Signed out"].waitForExistence(timeout:4))
        XCTAssertFalse(app.staticTexts["Checked every pallet before dispatch."].exists)
    }
}

final class LearningUITests: XCTestCase {
    @MainActor func testLearning() throws {
        let app = XCUIApplication()
        app.launch()
        continueAfterFailure = false
        func button(_ title: String) -> XCUIElement { app.buttons[title].firstMatch }
        func tap(_ title: String) {
            let control = button(title)
            XCTAssertTrue(control.waitForExistence(timeout: 6), title)
            control.tap()
        }
        func capture(_ label: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = "iOS-" + label
            shot.lifetime = .keepAlways
            add(shot)
        }
        func text(_ title: String) {
            XCTAssertTrue(app.staticTexts[title].firstMatch.waitForExistence(timeout: 6), title)
        }
        func startFresh() {
            let entry = app.buttons.matching(NSPredicate(format: "label ENDSWITH 'guided tour'")).firstMatch
            XCTAssertTrue(entry.waitForExistence(timeout: 8))
            if entry.label == "Resume guided tour" {
                entry.tap()
                for _ in 0..<5 where button("Next").exists { tap("Next") }
                tap("Finish")
            }
            entry.tap()
        }
        func finish() {
            for _ in 0..<5 where button("Next").exists { tap("Next") }
            tap("Finish")
            tap("Replay guided tour")
            tap("Save & exit")
        }
        text("2 shifts")
        capture("My-shifts")
        startFresh()
        tap("Next")
        tap("Save & exit")
        app.terminate()
        app.launch()
        tap("Resume guided tour")
        XCTAssertTrue(button("Open instructions").waitForExistence(timeout: 4))
        capture("Two-jobs")
        finish()
        tap("Demo")
        tap("Alex Chen")
        text("No shifts on this date")
        startFresh()
        tap("Next")
        tap("Save & exit")
        tap("Resume guided tour")
        XCTAssertTrue(button("Open profile").waitForExistence(timeout: 4))
        capture("Starter")
        finish()
    }

    @MainActor func testGuides() throws {
        let app = XCUIApplication()
        app.launch()
        continueAfterFailure = false
        func button(_ title: String) -> XCUIElement { app.buttons[title].firstMatch }
        func tap(_ title: String) {
            let control = button(title)
            XCTAssertTrue(control.waitForExistence(timeout: 10), title)
            control.tap()
        }
        func capture(_ label: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = "iOS-" + label
            shot.lifetime = .keepAlways
            add(shot)
        }
        func text(_ title: String) {
            XCTAssertTrue(app.staticTexts[title].firstMatch.waitForExistence(timeout: 6), title)
        }
        tap("Demo")
        tap("Alex Chen")
        tap("More")
        tap("How to use the app")
        let search = app.textFields["Search help"].firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 5))
        search.tap()
        for key in "week ending" { search.typeText(String(key)) }
        if app.keyboards.buttons["Search"].firstMatch.exists { app.keyboards.buttons["Search"].firstMatch.tap() }
        capture("Search")
        XCTAssertEqual(search.value as? String, "week ending")
        XCTAssertTrue(button("Submit hours for multiple jobs").waitForExistence(timeout: 4))
        XCTAssertFalse(button("Availability and leave").exists)
        tap("Submit hours for multiple jobs")
        let chapter = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Play from 17 seconds'")).firstMatch
        XCTAssertTrue(chapter.waitForExistence(timeout: 8))
        chapter.tap()
        let progress = app.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "(1[7-9]|[23][0-9]) of 43 seconds")).firstMatch
        XCTAssertTrue(progress.waitForExistence(timeout: 20))
        tap("Pause video")
        capture("Chapter")
        tap("Play video")
        tap("Demo worker")
        tap("Jamie Lee")
        text("2 shifts")
        XCTAssertFalse(button("Pause video").exists)
        tap("Videos & guides")
        tap("Offers, directions and check-in")
        tap("Play video")
        tap("Close")
        text("2 shifts")
        tap("Demo")
        tap("Offline")
        tap("How to use the app")
        tap("Availability and leave")
        text("Offline. Follow the written steps below.")
        XCTAssertFalse(button("Play video").exists)
        capture("Offline")
        app.terminate()
        app.launchArguments = ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityL"]
        app.launch()
        tap("Videos & guides")
        XCTAssertTrue(app.textFields["Search help"].firstMatch.waitForExistence(timeout: 5))
        capture("Large-text")
        try app.performAccessibilityAudit(for: .sufficientElementDescription)
    }
}

final class RosterUITests: XCTestCase {
    @MainActor func testRoster() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        func tap(_ label: String) {
            let control = app.buttons[label].firstMatch
            XCTAssertTrue(control.waitForExistence(timeout: 8), label)
            control.tap()
        }
        func text(_ label: String) {
            XCTAssertTrue(app.staticTexts[label].firstMatch.waitForExistence(timeout: 6), label)
        }
        func capture(_ label: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = "iOS-" + label
            shot.lifetime = .keepAlways
            add(shot)
        }
        text("2 shifts")
        text("Harbour Logistics")
        text("Northline Events")
        capture("Today")
        app.swipeUp()
        capture("Two-clients")
        app.swipeDown()
        tap("Site instructions")
        text("On-site contact")
        app.swipeUp()
        capture("Arrival")
        app.swipeDown()
        tap("Sunday, 20 December, 1 shift")
        text("22:00 – 06:00 (+1 day)")
        capture("Overnight")
        tap("Shift views")
        XCTAssertTrue(app.buttons["Offers"].waitForExistence(timeout: 5))
        capture("Shift-views")
        tap("Offers")
        tap("Accept shift")
        text("Shift confirmed")
        capture("Accepted")
        tap("Decline shift")
        tap("Confirm decline shift")
        text("Shift declined")
        text("No offers awaiting a reply")
        capture("Declined")
        tap("Demo")
        tap("Roster")
        tap("Demo")
        tap("Fill next offer elsewhere")
        tap("Accept shift")
        text("This shift changed or is no longer available. Roster refreshed.")
        capture("Filled")
        tap("Demo")
        tap("Cancel next offer")
        text("Shift cancelled")
        text("No offers awaiting a reply")
        XCTAssertFalse(app.buttons["Accept shift"].firstMatch.exists)
        capture("Cancelled")
        tap("Shift views")
        tap("Changes")
        text("Offer filled elsewhere")
        capture("Changes")
        tap("Shift views")
        tap("Open work")
        tap("Request shift")
        tap("Confirm request shift")
        text("Sent for review")
        capture("Open-work")
        tap("Shift views")
        tap("Swaps")
        tap("Accept swap")
        tap("Confirm accept swap")
        text("Shift confirmed")
        capture("Swaps")
    }
}

final class HoursUITests: XCTestCase {
    @MainActor func testHours() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        func tap(_ label: String) {
            let button = app.buttons[label].firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 10), label)
            button.tap()
        }
        func text(_ label: String) {
            XCTAssertTrue(app.staticTexts[label].firstMatch.waitForExistence(timeout: 8), label)
        }
        func capture(_ name: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = "iOS-Hours-" + name
            shot.lifetime = .keepAlways
            add(shot)
        }
        tap("Hours")
        text("Harbour Logistics")
        tap("Demo")
        tap("Reset demo hours")
        tap("Clear demo hours")
        tap("Scan QR")
        tap("Use demo QR")
        capture("QR")
        tap("Review job 2701 · Forklift Operator")
        tap("Confirm check in")
        text("In 06:00 · On shift")
        capture("Clock")
        tap("Check out")
        tap("Confirm check out")
        tap("Demo")
        tap("Finish demo day")
        tap("Demo")
        tap("Drop next reply")
        tap("Log hours")
        tap("30 min")
        text("Worked · 7h 30m")
        capture("Break")
        tap("Submit hours")
        text("Waiting for receipt")
        capture("Pending")
        app.terminate()
        app.launch()
        tap("Hours")
        text("Waiting for receipt")
        capture("Restart")
        tap("Reconnect")
        text("7h 30m in review")
        tap("Log hours")
        tap("Submit hours")
        text("11h 00m in review")
        tap("Agency review")
        text("2 timesheets · 2 receipts")
        capture("Review")
        tap("Return for correction")
        text("Returned for correction")
        capture("Return")
        tap("Correct hours")
        tap("45 min")
        tap("Submit hours")
        text("10h 45m in review")
        capture("Corrected")
    }
}

final class InboxUITests: XCTestCase {
    @MainActor func testInbox() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        func tap(_ label: String) {
            let button = app.buttons[label].firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 8), label)
            button.tap()
        }
        func text(_ label: String) {
            XCTAssertTrue(app.staticTexts[label].firstMatch.waitForExistence(timeout: 9), label)
        }
        func capture(_ name: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = "iOS-Inbox-" + name
            shot.lifetime = .keepAlways
            add(shot)
        }
        let job = "Job 2701 · Harbour Logistics"
        func send(_ body: String) {
            let input = app.textViews.firstMatch
            XCTAssertTrue(input.waitForExistence(timeout: 6))
            input.tap()
            input.typeText(body)
            tap("Send")
        }
        tap("Inbox")
        XCTAssertTrue(app.buttons["Open Site briefing"].waitForExistence(timeout: 6))
        capture("Notices")
        tap("Open Site briefing")
        tap("Acknowledge announcement")
        text("Acknowledged")
        capture("Acknowledged")
        tap("Back")
        tap("Chats")
        tap("Start job chat")
        tap(job + " · 2 crew")
        send("Meet at dispatch")
        tap("Demo worker")
        tap("Sam Patel")
        tap("Chats")
        capture("Unread")
        tap(job)
        text("Meet at dispatch")
        send("On my way")
        tap(job)
        tap("Demo worker")
        tap("Agency reply")
        text("Thanks, your message reached the agency.")
        capture("Crew")
        tap("Demo worker")
        tap("Alex Chen")
        tap("Chats")
        tap("Start job chat")
        text("No eligible jobs. At least two confirmed crew members are required.")
        capture("Unassigned")
        tap("Demo worker")
        tap("Replace Sam with Alex")
        tap(job + " · 2 crew")
        XCTAssertFalse(app.staticTexts["Meet at dispatch"].exists)
        capture("Replacement")
        tap("Alerts")
        text("Private alerts")
        capture("Alerts")
    }
}

final class ReviewUITests: XCTestCase {
    @MainActor func testReview() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments += ["-AppleInterfaceStyle","Dark","-UIPreferredContentSizeCategoryName","UICTContentSizeCategoryXL"]
        app.launch()
        func tap(_ label: String) {
            let button = app.buttons[label].firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 8), label)
            for _ in 0..<5 where !button.isHittable { app.swipeUp() }
            button.tap()
        }
        func text(_ label: String) {
            XCTAssertTrue(app.staticTexts[label].firstMatch.waitForExistence(timeout: 9), label)
        }
        func capture(_ name: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = "iOS-Review-" + name
            shot.lifetime = .keepAlways
            add(shot)
        }
        tap("My profile")
        text("Rating history")
        capture("Performance")
        tap("Back")
        tap("Inbox")
        XCTAssertTrue(app.buttons["Open Site briefing"].waitForExistence(timeout: 6))
        capture("Inbox")
        tap("Back")
        tap("More")
        tap("Weekly earnings")
        capture("Earnings")
        tap("Back")
        tap("More")
        tap("Availability")
        capture("Availability")
        tap("Submit availability")
        text("Unavailable · Awaiting review")
        capture("AvailabilitySent")
        tap("Back")
        tap("More")
        tap("Leave")
        capture("Leave")
        tap("Submit request")
        text("Annual holiday · Awaiting review")
        capture("LeaveSent")
        tap("Back")
        tap("More")
        tap("Pay")
        capture("Pay")
        tap("Back")
        tap("More")
        tap("Site actions")
        tap("Yes")
        capture("Required")
        tap("Submit form")
        tap("Open document")
        tap("I have read this version")
        tap("Open equipment")
        tap("Confirm equipment receipt")
        capture("Read")
        tap("Back")
        tap("More")
        tap("Incident reports")
        text("Draft · Not submitted")
        capture("Incident")
        tap("Back")
        tap("Demo")
        tap("Overnight travel")
        tap("Running late")
        tap("45 min")
        capture("Travel")
        tap("Share status")
        text("Travel update shared")
        capture("Shared")
        app.swipeUp()
        capture("ETA")
        tap("Clear update")
        tap("Confirm clear")
        text("Travel update cleared")
    }
}

final class RedesignUITests: XCTestCase {
    @MainActor func testDestinationsAndFilters() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        func tap(_ name: String) {
            let button = app.buttons[name].firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 6), name)
            button.tap()
        }
        func capture(_ name: String) {
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = "Redesign-" + name
            shot.lifetime = .keepAlways
            add(shot)
        }
        XCTAssertTrue(app.staticTexts["2 shifts"].waitForExistence(timeout: 12))
        capture("01-My-shifts")
        tap("Shift views")
        tap("Open work")
        XCTAssertTrue(app.buttons["Request shift"].waitForExistence(timeout: 5))
        capture("02-Open-work")
        tap("Filter")
        tap("Apply filter")
        tap("Nearby")
        XCTAssertFalse(app.buttons["Accept cover"].exists)
        XCTAssertTrue(app.buttons["Request shift"].exists)
        tap("Inbox")
        tap("All notices")
        tap("All types")
        let choices = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Shifts'"))
        XCTAssertTrue(app.buttons["Apply filter"].waitForExistence(timeout: 4))
        // The sheet shares a label with the underlying Shifts tab.
        let choice = choices.allElementsBoundByIndex.first { $0.isHittable && $0.frame.midY < app.frame.height * 0.9 }
        XCTAssertNotNil(choice)
        choice?.tap()
        capture("03-Inbox-filter")
        tap("Apply filter")
        XCTAssertTrue(app.buttons["Open Shift confirmed"].waitForExistence(timeout: 4))
        XCTAssertFalse(app.buttons["Open Site briefing"].exists)
        tap("Hours")
        XCTAssertTrue(app.buttons["Scan QR"].waitForExistence(timeout: 6))
        capture("04-Hours")
        tap("More")
        tap("Availability")
        XCTAssertTrue(app.buttons["Unavailable"].isSelected)
        capture("05-Availability")
        tap("More")
        tap("Site actions")
        XCTAssertFalse(app.buttons["Submit form"].isEnabled)
        capture("06-Site-actions")
        tap("Profile")
        XCTAssertTrue(app.staticTexts["Rating history"].waitForExistence(timeout: 5))
        capture("07-Profile")
        tap("More")
        tap("How to use the app")
        XCTAssertTrue(app.buttons["Finish your profile"].waitForExistence(timeout: 5))
        capture("08-Help")
        tap("Shifts")
        XCTAssertTrue(app.buttons["Request shift"].waitForExistence(timeout: 4))
    }
}

final class ApprovalDemoTests: XCTestCase {
    @MainActor func testReviewPages() {
        let app = XCUIApplication()
        app.launch()
        continueAfterFailure = false
        func tap(_ name: String) {
            let control = app.buttons[name].firstMatch
            XCTAssertTrue(control.waitForExistence(timeout: 10), name)
            for _ in 0..<4 where !control.isHittable { app.swipeUp() }
            control.tap()
        }
        func capture(_ page: String) {
            let attachment = XCTAttachment(screenshot: app.screenshot())
            attachment.name = "iOS-" + page
            attachment.lifetime = .keepAlways
            add(attachment)
        }
        for (page, heading) in [("Onboarding","My details"), ("Internal hours","Record internal hours"),
                                ("Training","Training invitations"), ("Experience","Skills and feedback"),
                                ("Expenses","Placement expenses")] {
            tap("More")
            tap(page)
            XCTAssertTrue(app.staticTexts[heading].firstMatch.waitForExistence(timeout: 5), page)
            capture(page)
        }
        tap("Shifts")
        tap("Open web backup")
        XCTAssertTrue(app.buttons["Open Test Company in browser"].waitForExistence(timeout: 5))
        capture("Backup")
        tap("Back to demo")
    }
}
