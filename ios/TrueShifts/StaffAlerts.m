#import <React/RCTBridgeModule.h>
#import <UserNotifications/UserNotifications.h>
#import <UIKit/UIKit.h>

@interface StaffAlerts : NSObject <RCTBridgeModule>
@end

@implementation StaffAlerts
RCT_EXPORT_MODULE()
+ (BOOL)requiresMainQueueSetup { return NO; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }

RCT_EXPORT_METHOD(permission:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  [UNUserNotificationCenter.currentNotificationCenter getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings *s) {
    resolve(@(s.authorizationStatus == UNAuthorizationStatusAuthorized || s.authorizationStatus == UNAuthorizationStatusProvisional));
  }];
}

RCT_EXPORT_METHOD(request:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  [UNUserNotificationCenter.currentNotificationCenter requestAuthorizationWithOptions:UNAuthorizationOptionAlert | UNAuthorizationOptionSound
    completionHandler:^(BOOL allowed, NSError *error) { resolve(@(allowed && !error)); }];
}

RCT_EXPORT_METHOD(preview:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  UNMutableNotificationContent *content = [UNMutableNotificationContent new];
  content.title = @"True Shifts";
  content.body = @"Open your inbox for an update.";
  content.categoryIdentifier = @"STAFF_INBOX";
  UNNotificationRequest *req = [UNNotificationRequest requestWithIdentifier:@"staff-preview" content:content trigger:nil];
  [UNUserNotificationCenter.currentNotificationCenter addNotificationRequest:req withCompletionHandler:^(NSError *error) {
    resolve(@(!error));
  }];
}

RCT_EXPORT_METHOD(takeTap:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  NSUserDefaults *defaults = NSUserDefaults.standardUserDefaults;
  BOOL open = [defaults boolForKey:@"staffOpenInbox"];
  [defaults removeObjectForKey:@"staffOpenInbox"];
  resolve(@(open));
}

// Registration is invoked only by a provisioned, authenticated provider adapter.
RCT_EXPORT_METHOD(token:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  __block id observer = nil;
  NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
  observer = [center addObserverForName:@"staffAPNs" object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *event) {
    [center removeObserver:observer];
    observer = nil;
    resolve(event.object);
  }];
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 15 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
    if (observer) { [center removeObserver:observer]; observer = nil; resolve(nil); }
  });
  [UIApplication.sharedApplication registerForRemoteNotifications];
}
RCT_EXPORT_METHOD(disable) {
  [UNUserNotificationCenter.currentNotificationCenter removeAllPendingNotificationRequests];
  [UNUserNotificationCenter.currentNotificationCenter removeAllDeliveredNotifications];
  [NSUserDefaults.standardUserDefaults removeObjectForKey:@"staffOpenInbox"];
  [UIApplication.sharedApplication unregisterForRemoteNotifications];
}
@end

#import <React/RCTUtils.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <UIKit/UIKit.h>

@interface EvidencePicker : NSObject <RCTBridgeModule, UIDocumentPickerDelegate>
@property(nonatomic, copy) RCTPromiseResolveBlock pending;
@end

@implementation EvidencePicker
RCT_EXPORT_MODULE()
+ (BOOL)requiresMainQueueSetup { return NO; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }
RCT_EXPORT_METHOD(pick:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  UIViewController *host = RCTPresentedViewController();
  if (!host || self.pending) { reject(@"busy", @"Picker unavailable", nil); return; }
  self.pending = resolve;
  UIDocumentPickerViewController *picker = [[UIDocumentPickerViewController alloc]
    initForOpeningContentTypes:@[UTTypeJPEG, UTTypePNG, UTTypePDF] asCopy:NO];
  picker.delegate = self;
  picker.modalPresentationStyle = UIModalPresentationFullScreen;
  [host presentViewController:picker animated:YES completion:nil];
}
- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)controller {
  if (self.pending) self.pending(nil);
  self.pending = nil;
}
- (void)documentPicker:(UIDocumentPickerViewController *)controller didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls {
  RCTPromiseResolveBlock resolve = self.pending;
  self.pending = nil;
  if (!resolve) return;
  NSURL *url = urls.firstObject;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    BOOL scoped = [url startAccessingSecurityScopedResource];
    NSFileHandle *handle = [NSFileHandle fileHandleForReadingFromURL:url error:nil];
    NSData *bytes = [handle readDataUpToLength:5242881 error:nil];
    [handle closeFile];
    if (scoped) [url stopAccessingSecurityScopedResource];
    resolve(bytes.length && bytes.length <= 5242880 ? [bytes base64EncodedStringWithOptions:0] : @"");
  });
}
@end
