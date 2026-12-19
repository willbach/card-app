const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

// Expo SDK 54 creates the React window in didFinishLaunching. With the iOS
// 27 SDK, UIKit supplies the window scene later, in willConnectTo.
module.exports = config => {
  config = withInfoPlist(config, mod => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [{
          UISceneConfigurationName: 'FoldKeep',
          UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).FoldKeepSceneDelegate',
        }],
      },
    };
    return mod;
  });
  return withAppDelegate(config, mod => {
    const file = mod.modResults;
    if (file.contents.includes('class FoldKeepSceneDelegate')) return mod;
    const start = file.contents.indexOf('    window = UIWindow(frame: UIScreen.main.bounds)');
    const end = file.contents.indexOf('#endif', start);
    if (file.language !== 'swift' || start < 0 || end < 0) {
      throw Error('Review the Expo AppDelegate before applying the iOS scene plugin.');
    }
    file.contents = file.contents.slice(0,start) + '    self.initialOptions = launchOptions\n' +
      file.contents.slice(end);
    file.contents = file.contents.replace('var window: UIWindow?', `var window: UIWindow?
  var initialOptions: [UIApplication.LaunchOptionsKey: Any]?`);
    file.contents += `
final class FoldKeepSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  private var app: AppDelegate? { UIApplication.shared.delegate as? AppDelegate }

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
             options connection: UIScene.ConnectionOptions) {
    guard let scene = scene as? UIWindowScene, let app,
          let factory = app.reactNativeFactory else { return }
    let root = UIWindow(windowScene: scene)
    window = root
    app.window = root
    var options = app.initialOptions ?? [:]
    app.initialOptions = nil
    if let url = connection.urlContexts.first?.url { options[.url] = url }
    factory.startReactNative(withModuleName: "main", in: root, launchOptions: options)
    root.makeKeyAndVisible()
  }

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    for context in contexts {
      _ = app?.application(.shared, open: context.url, options: [:])
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    _ = app?.application(.shared, continue: userActivity, restorationHandler: { _ in })
  }

  func sceneDidBecomeActive(_ scene: UIScene) { app?.applicationDidBecomeActive(.shared) }
  func sceneWillResignActive(_ scene: UIScene) { app?.applicationWillResignActive(.shared) }
  func sceneWillEnterForeground(_ scene: UIScene) { app?.applicationWillEnterForeground(.shared) }
  func sceneDidEnterBackground(_ scene: UIScene) { app?.applicationDidEnterBackground(.shared) }
}
`;
    return mod;
  });
};
