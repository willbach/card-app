#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

// The bundled document supplies its own offline scanner and editable demo.
// Do not install the Android bridge or expose any native networking API.
@interface FoldViewController : UIViewController <WKNavigationDelegate>
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) NSURL *startURL;
@property(nonatomic,strong) UIView *privacyCover;
@end

@implementation FoldViewController
- (void)viewDidLoad {
    [super viewDidLoad];
    self.view.backgroundColor = [UIColor colorWithRed:1 green:.988 blue:.969 alpha:1];
    self.startURL = [NSBundle.mainBundle URLForResource:@"index" withExtension:@"html"];
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = [WKWebsiteDataStore nonPersistentDataStore];
    config.preferences.javaScriptCanOpenWindowsAutomatically = NO;
    self.web = [[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    self.web.navigationDelegate = self;
    self.web.opaque = NO;
    self.web.backgroundColor = UIColor.clearColor;
    self.web.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    self.web.scrollView.bounces = NO;
    self.web.translatesAutoresizingMaskIntoConstraints = NO;
    [self.view addSubview:self.web];
    UILayoutGuide *safe = self.view.safeAreaLayoutGuide;
    [NSLayoutConstraint activateConstraints:@[
        [self.web.leadingAnchor constraintEqualToAnchor:safe.leadingAnchor],
        [self.web.trailingAnchor constraintEqualToAnchor:safe.trailingAnchor],
        [self.web.topAnchor constraintEqualToAnchor:safe.topAnchor],
        [self.web.bottomAnchor constraintEqualToAnchor:safe.bottomAnchor]
    ]];
    self.privacyCover = [[UIView alloc] initWithFrame:self.view.bounds];
    self.privacyCover.backgroundColor = self.view.backgroundColor;
    self.privacyCover.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    self.privacyCover.hidden = YES;
    [self.view addSubview:self.privacyCover];
    // Single-file access suffices, including offline fonts and OpenCV.
    [self.web loadFileURL:self.startURL allowingReadAccessToURL:self.startURL];
}

- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action
 decisionHandler:(void (^)(WKNavigationActionPolicy))handler {
    BOOL allowed = action.targetFrame.isMainFrame && [action.request.URL isEqual:self.startURL];
    handler(allowed ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView {
    [webView loadFileURL:self.startURL allowingReadAccessToURL:self.startURL];
}
@end

@interface FoldSceneDelegate : UIResponder <UIWindowSceneDelegate>
@property(nonatomic,strong) UIWindow *window;
@property(nonatomic,strong) FoldViewController *viewer;
@end

@implementation FoldSceneDelegate
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    if (![scene isKindOfClass:UIWindowScene.class]) return;
    self.viewer = [FoldViewController new];
    self.window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window.rootViewController = self.viewer;
    [self.window makeKeyAndVisible];
}
- (void)sceneDidEnterBackground:(UIScene *)scene {
    self.viewer.privacyCover.hidden = NO;
}
- (void)sceneWillEnterForeground:(UIScene *)scene {
    self.viewer.privacyCover.hidden = YES;
}
@end

@interface FoldAppDelegate : UIResponder <UIApplicationDelegate>
@end

@implementation FoldAppDelegate
- (UISceneConfiguration *)application:(UIApplication *)application
 configurationForConnectingSceneSession:(UISceneSession *)session
 options:(UISceneConnectionOptions *)options {
    UISceneConfiguration *config = [[UISceneConfiguration alloc] initWithName:@"Preview" sessionRole:session.role];
    config.delegateClass = FoldSceneDelegate.class;
    return config;
}
@end

int main(int argc, char **argv) {
    @autoreleasepool {
        return UIApplicationMain(argc, argv, nil, NSStringFromClass(FoldAppDelegate.class));
    }
}
