import XCTest

final class LoginTests: XCTestCase {
    @MainActor func testSignedOutLaunch() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.buttons["Open web backup"].waitForExistence(timeout: 20))
        XCTAssertFalse(app.secureTextFields.firstMatch.exists)
        XCTAssertFalse(app.staticTexts["Jamie Morgan"].exists)
        let local = app.buttons["Open local shifts"]
        if !local.isHittable { app.swipeUp() }
        local.tap()
        XCTAssertTrue(app.buttons["Refresh"].waitForExistence(timeout: 5))
        let loaded = app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Worksite times'")).firstMatch
        let offline = app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Cannot load'")).firstMatch
        if loaded.waitForExistence(timeout: 12) {
            print("Local schedule loaded")
        } else {
            XCTAssertTrue(offline.exists)
            XCTAssertTrue(app.buttons["Open web backup"].exists)
            print("Local schedule unavailable")
        }
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.name = "iOS-Worker-Preview"
        shot.lifetime = .keepAlways
        add(shot)
    }
}
