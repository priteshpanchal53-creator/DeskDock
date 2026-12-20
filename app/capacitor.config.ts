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
    // Use Android WebView's Chromium network stack (matches Chrome LAN routing; CORS/PNA handled by agent).
    CapacitorHttp: {
      enabled: false,
    },
  },
};

export default config;
