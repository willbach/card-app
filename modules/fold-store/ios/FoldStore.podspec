Pod::Spec.new do |s|
  s.name = 'FoldStore'
  s.version = '1.0.0'
  s.summary = 'StoreKit membership for Fold & Keep'
  s.description = s.summary
  s.homepage = 'https://card-keeper.justinetien.com'
  s.license = 'Proprietary'
  s.author = 'William Galebach'
  s.platforms = { :ios => '15.1' }
  s.source = { :git => 'https://github.com/willbach/card-app.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'StoreKit'
  s.source_files = '**/*.swift'
  s.swift_version = '5.9'
end
