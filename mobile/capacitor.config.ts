import type { CapacitorConfig } from '@capacitor/cli'

/**
 * SOMA as an Android app. The web build is copied from ../app/dist into
 * ./www by build-apk.sh; Capacitor serves it from https://localhost inside
 * the system WebView. Do not change `appId`, `androidScheme` or `hostname`
 * after the first install: the app's data is stored per origin and per
 * package id.
 */
const config: CapacitorConfig = {
  appId: 'app.soma.personal',
  appName: 'SOMA',
  webDir: 'www',
  backgroundColor: '#000000',
  server: {
    androidScheme: 'https',
    hostname: 'localhost',
  },
  android: {
    backgroundColor: '#000000',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SystemBars: {
      // The page declares viewport-fit=cover and pads with env(safe-area-inset-*).
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      // Light icons on the black interface.
      style: 'DARK',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_soma',
      iconColor: '#C8FF2E',
    },
  },
}

export default config
