Pod::Spec.new do |s|
  s.name           = 'AppGroupBridge'
  s.version        = '1.0.0'
  s.summary        = 'App Group container bridge for the MAYORDOMO widget'
  s.description    = 'Exposes the iOS App Group container path and WidgetKit timeline reloads to the app.'
  s.author         = 'Chyrris Technologies'
  s.homepage       = 'https://chyrris.com'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.swift_version = '5.4'
end
