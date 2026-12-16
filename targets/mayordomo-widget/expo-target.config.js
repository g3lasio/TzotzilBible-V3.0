/**
 * Widget iOS de MAYORDOMO (WidgetKit) — generado por @bacons/apple-targets
 * en `expo prebuild`. Familia crema/dorada del devocional:
 * mediano «MAYORDOMO · VERSÍCULO DEL DÍA», chico, grande con enlace al
 * devocional de hoy y accesorio de pantalla bloqueada (solo NVI).
 * Lee devocional-widget.json del App Group que escribe la app.
 */
/** @type {import('@bacons/apple-targets').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'MayordomoWidget',
  displayName: 'MAYORDOMO',
  bundleIdentifier: '.mayordomo-widget',
  // Las familias accessory* (pantalla bloqueada) exigen iOS 16+.
  deploymentTarget: '16.0',
  frameworks: ['WidgetKit', 'SwiftUI'],
  colors: {
    $accent: '#b07d2b',
    $widgetBackground: '#fbf7ee',
  },
  entitlements: {
    'com.apple.security.application-groups':
      (config.ios && config.ios.entitlements &&
        config.ios.entitlements['com.apple.security.application-groups']) ||
      ['group.com.chyrris.tzotzilbible'],
  },
});
