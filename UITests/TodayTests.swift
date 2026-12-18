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
