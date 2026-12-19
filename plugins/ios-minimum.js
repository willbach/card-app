const { withPodfile } = require('expo/config-plugins');

// Xcode 27 rejects resource bundles whose deployment target predates iOS 15.
module.exports = config => withPodfile(config, mod => {
  const podfile = mod.modResults;
  const marker = 'post_install do |installer|';
  if (!podfile.contents.includes(marker)) throw Error('Missing CocoaPods post_install');
  if (!podfile.contents.includes('# FoldKeep deployment target')) {
    podfile.contents = podfile.contents.replace(marker, marker + `
    # FoldKeep deployment target
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build|
        minimum = build.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if minimum && Gem::Version.new(minimum) < Gem::Version.new('15.1')
          build.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'
        end
      end
    end`);
  }
  return mod;
});
