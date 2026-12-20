import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.deskdock.companion',
  appName: 'DeskDock',
  webDir: 'dist',
  android: {
    path: '../android',
    allowMixedContent: true,
    backgroundColor: '#14161A',
  },
  server: {
    // Allow local-network HTTP/WS strictly for LAN PC pairing (no cloud traffic).
    androidScheme: 'http',
    cleartext: true,
  },
  plugins: {
    // Route fetch() through native Android HTTP to avoid WebView CORS / PNA blocks on LAN IPs.
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
