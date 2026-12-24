module.exports = {
  expo: {
    name: "Fold & Keep",
    slug: "card-app",
    version: "1.0.1",
    orientation: "default",
    icon: "./assets/fold/app-icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    scheme: "card-app",
    splash: {
      image: "./assets/fold/splash-card.png",
      resizeMode: "contain",
      backgroundColor: "#FFF9F5"
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.williamgalebach.foldandkeep",
      appleTeamId: "QA5Q4KR5J5",
      usesAppleSignIn: true,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        NSCameraUsageDescription: "Photograph your cards and artwork with the camera.",
        NSPhotoLibraryUsageDescription: "Choose cards, artwork and photos for your collection."
      },
      version: "1.0.2",
      buildNumber: "1"
    },
    android: {
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
      icon: "./assets/fold/app-icon.png",
      adaptiveIcon: {
        foregroundImage: "./assets/fold/app-icon.png",
        backgroundColor: "#B35157"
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
      "./plugins/android-adaptive-icon",
      "./plugins/ios-minimum",
      "./plugins/ios-scene",
      "expo-router",
      "expo-secure-store",
      "expo-notifications",
      "expo-font",
      "expo-apple-authentication",
      ["expo-image-picker", { photosPermission: "Choose cards, artwork and photos for your collection.", cameraPermission: "Photograph your cards and artwork with the camera.", microphonePermission: false }],
      ["expo-calendar", { calendarPermission: "Add a card occasion to your calendar when you choose to save it.",
        remindersPermission: "Help you remember when to send a card." }]
    ]
  }
};
