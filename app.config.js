module.exports = {
  expo: {
    name: "Card Keeper",
    slug: "card-app",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    scheme: "card-app",
    splash: {
      image: "./assets/splash.png",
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
      icon: "./assets/icon.png",
      adaptiveIcon: {
        foregroundImage: "./assets/icon.png",
        backgroundColor: "#FFF9F5"
      },
      edgeToEdgeEnabled: true,
      versionCode: 1,
      package: "com.cardkeeper.app"
    },
    web: {
      favicon: "./assets/favicon.png",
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
      "expo-image-picker"
    ]
  }
};
