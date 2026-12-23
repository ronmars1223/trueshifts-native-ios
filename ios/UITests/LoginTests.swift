import XCTest

final class LoginTests: XCTestCase {
    @MainActor func testSignedOutLaunch() {
        let app = XCUIApplication()
        app.launch()
        let signIn = app.buttons["Sign in"]
        XCTAssertTrue(signIn.waitForExistence(timeout: 15))
        XCTAssertFalse(app.buttons["Demo"].exists)
        XCTAssertFalse(app.staticTexts["Harbour Logistics"].exists)
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.name = "iOS-Login"
        shot.lifetime = .keepAlways
        add(shot)
        signIn.tap()
        XCTAssertTrue(app.staticTexts["Enter a valid email address."].waitForExistence(timeout: 3))
        app.buttons["Forgot password?"].tap()
        XCTAssertTrue(app.buttons["Done"].waitForExistence(timeout: 3))
        app.buttons["Done"].tap()
        XCTAssertTrue(signIn.waitForExistence(timeout: 3))
    }
}
