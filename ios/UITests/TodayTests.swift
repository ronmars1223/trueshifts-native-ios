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
        let top = app.buttons["Demo worker"].frame.maxY
        let bottom = app.frame.height * 0.94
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
        for _ in 0..<4 where !app.buttons["Demo worker"].isHittable { app.swipeDown() }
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
