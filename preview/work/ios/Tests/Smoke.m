#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>
@interface Test : NSObject <WKNavigationDelegate>
@property(nonatomic,strong) NSURL *startURL;
@end
@implementation Test
- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))handler {
    BOOL allowed = action.targetFrame.isMainFrame && [action.request.URL isEqual:self.startURL];
    handler(allowed ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    NSString *js = [NSString stringWithContentsOfFile:@"Tests/smoke.js" encoding:NSUTF8StringEncoding error:nil];
    [webView callAsyncJavaScript:js arguments:@{} inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:^(id value, NSError *error){
        if(error) {NSLog(@"test failed: %@", error.localizedDescription); exit(1);}
        NSLog(@"%@",value);
        exit([value isEqual:@"PASS"] ? 0 : 1);
    }];
}
@end
int main(void){
  @autoreleasepool {
    [NSApplication sharedApplication];
    [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];
    Test *test=[Test new];
    test.startURL=[NSURL fileURLWithPath:@"build/iPhoneOS/FoldKeep.app/index.html"].absoluteURL;
    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    config.websiteDataStore=WKWebsiteDataStore.nonPersistentDataStore;
    WKWebView *web=[[WKWebView alloc] initWithFrame:CGRectMake(0,0,390,844) configuration:config];
    web.navigationDelegate=test;
    [web loadFileURL:test.startURL allowingReadAccessToURL:test.startURL];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,25*NSEC_PER_SEC),dispatch_get_main_queue(),^{NSLog(@"timeout %@",web.title);exit(2);});
    [NSApp run];
    return 3;
  }
}
