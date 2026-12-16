Pod::Spec.new do |s|
  s.name           = 'FondNative'
  s.version        = '0.1.0'
  s.summary        = 'Native iOS Liquid Glass UITabBarController with detached Quick Actions button, window metrics, and haptics for Fond.'
  s.description    = 'Native iOS Liquid Glass UITabBarController with detached Quick Actions button, window metrics, and haptics for Fond.'
  s.author         = 'Fond'
  s.homepage       = 'https://github.com/eggdev/fond'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'HealthKit'

  s.swift_version = '5.9'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,swift}'
end
