// Capacitor configuration for building Monk as a native Android APK/AAB (no Electron).
// GitHub Actions installs @capacitor/cli and @capacitor/android during the Android build job
// so the web workspace stays lean while compiling a full Android Studio / Gradle project.
const config = {
  appId: 'io.monksynth.app',
  appName: 'Monk',
  webDir: 'dist',
  backgroundColor: '#0d0c0b',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
