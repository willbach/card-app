module.exports = {
  expo: {
    name: "Fold & Keep",
    slug: "card-app",
    version: "1.0.0",
    orientation: "default",
    icon: "./assets/fold/app-icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    scheme: "card-app",
    splash: {
      image: "./assets/fold/app-icon.png",
      resizeMode: "contain",
      backgroundColor: "#FFF9F5"
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.cardkeeper.app",
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false
      },
      buildNumber: "1"
    },
    android: {
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
      icon: "./assets/fold/app-icon.png",
      adaptiveIcon: {
        foregroundImage: "./assets/fold/app-icon.png",
        backgroundColor: "#FFF9F5"
      },
      // Calendar composer only. Never grant the preview direct calendar access.
      blockedPermissions: ["android.permission.READ_CALENDAR", "android.permission.WRITE_CALENDAR"],
      edgeToEdgeEnabled: true,
      versionCode: 1,
      package: "com.cardkeeper.app"
    },
    web: {
      favicon: "./assets/fold/app-icon.png",
      bundler: "metro",
      output: "single",
      build: {
        babel: {
          include: ["@expo/vector-icons"]
        }
      }
    },
    extra: {
      eas: {
        projectId: "e50e2e6b-3a7c-47c2-ba5d-44d6918873e3"
      }
    },
    plugins: [
      "expo-router",
      "expo-secure-store",
      "expo-notifications",
      "expo-image-picker",
      ["expo-calendar", { calendarPermission: false, remindersPermission: false }]
    ]
  }
};
