// BUILD NUMBER — Fixed for this release (7.1.2 / build 2612130123)
// Format: YYMMDDHHMM — always unique and always increasing.
//
// IMPORTANT: Increment BUILD_NUMBER and VERSION_CODE before each new build
// to avoid rejection by Apple App Store or Google Play.
//
// NOTE: marketing version bumped 7.1.1 -> 7.1.2 because Apple closed the 7.1.1
// train (errors 90062 / 90186 — CFBundleShortVersionString must be higher than
// the previously approved 7.1.1).
//
// Current values set for: 2026-12-13 01:23 UTC
// iOS buildNumber: "2612130123"
// Android versionCode: 26121300 (YYMMDDHH format — max allowed by Google Play is 2,100,000,000)

const BUILD_NUMBER = "2612130123";
const VERSION_CODE = 26121301;

export default {
  expo: {
    name: "Tzotzil Bible",
    slug: "tzotzil-bible",
    version: "7.1.6",
    scheme: "com.chyrris.tzotzilbible",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#0a0e14",
    },
    // Solo lo que la app usa de verdad: con "**/*" viajaban ~300 MB de JSON
    // y bases viejas. La Biblia incluida es assets/bible.db (generada por
    // scripts/data/build_data.py); los libros EGW se sirven del backend.
    assetBundlePatterns: [
      "assets/bible.db",
      "assets/data-manifest.json",
      "assets/icon.png",
      "assets/splash-icon.png",
      "assets/adaptive-icon.png",
      "assets/favicon.png",
      "assets/nevin-icon.png",
      "assets/feature-graphic.png",
      "assets/bible_books.json",
      "assets/timeline_data/**/*",
      "assets/reading_plans/**/*",
      // 7.1.4: los paquetes de versiones viajan DENTRO de la app (ya no
      // se descarga nada). Son los .db que antes servía el backend.
      "assets/server-packs/*.db",
    ],
    platforms: ["ios", "android", "web"],
    ios: {
      supportsTablet: true,
      requireFullScreen: false,
      appleTeamId: "UW276ZH5Q7",
      bundleIdentifier: "com.chyrris.tzotzilbible",
      buildNumber: BUILD_NUMBER,
      infoPlist: {
        CFBundleDisplayName: "Tzotzil Bible",
        UIBackgroundModes: [],
        UIDeviceFamily: [1, 2], // 1 = iPhone, 2 = iPad
      },
      config: {
        usesNonExemptEncryption: false,
      },
      // App Group compartido con el widget de MAYORDOMO (la app escribe
      // el devocional de hoy; el widget lo lee). @bacons/apple-targets
      // refleja este mismo grupo en el target del widget.
      entitlements: {
        'com.apple.security.application-groups': [
          'group.com.chyrris.tzotzilbible',
        ],
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#0a0e14",
      },
      package: "com.chyrris.tzotzilbible",
      versionCode: VERSION_CODE,
      permissions: ["android.permission.INTERNET"],
      compileSdkVersion: 35,
      targetSdkVersion: 35,
      minSdkVersion: 21,
      blockedPermissions: [
        "android.permission.RECORD_AUDIO",
        "android.permission.MODIFY_AUDIO_SETTINGS",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.SYSTEM_ALERT_WINDOW",
      ],
    },
    web: {
      favicon: "./assets/favicon.png",
      bundler: "metro",
      output: "single",
    },
    extra: {
      eas: {
        projectId: "df16967f-65d9-4e6f-857a-ee208dfad9d8",
      },
    },
    plugins: [
      // Listed FIRST so its entitlements mod runs LAST (Expo mods execute in
      // reverse registration order). Removes the unused aps-environment (remote
      // push) entitlement that expo-notifications adds; app uses only local
      // notifications, so the provisioning profile needs no push capability.
      "./plugins/withoutPushEntitlement.js",
      "expo-font",
      "@react-native-community/datetimepicker",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#0a0e14",
          image: "./assets/splash-icon.png",
          dark: {
            backgroundColor: "#0a0e14",
            image: "./assets/splash-icon.png",
          },
          imageWidth: 200,
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/icon.png",
          color: "#00f3ff",
          defaultChannel: "reading-plan",
        },
      ],
      [
        "expo-secure-store",
        {
          configureAndroidBackup: true,
          faceIDPermission: "Allow $(PRODUCT_NAME) to access your Face ID biometric data.",
        },
      ],
      // Widget iOS de MAYORDOMO (targets/mayordomo-widget): target
      // WidgetKit nativo generado en prebuild por @bacons/apple-targets.
      "@bacons/apple-targets",
      [
        "expo-media-library",
        {
          photosPermission: "Permite guardar la imagen de tu devocional en Fotos para ponerla como fondo de pantalla.",
          savePhotosPermission: "Permite guardar la imagen de tu devocional en Fotos para ponerla como fondo de pantalla.",
          isAccessMediaLocationEnabled: false,
        },
      ],
      // expo-clipboard does NOT have an app.plugin.js — no plugin entry needed.
      // Sentry: solo reporta si EXPO_PUBLIC_SENTRY_DSN está definida al
      // compilar; sin DSN la app corre igual y no envía nada.
      "@sentry/react-native/expo",
    ],
    updates: {
      fallbackToCacheTimeout: 0,
    },
    runtimeVersion: {
      policy: "sdkVersion",
    },
  },
};
