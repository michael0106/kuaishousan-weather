import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kuaishousan.weather',
  appName: '快收伞',
  webDir: 'dist/ios',
  ios: {
    scheme: 'Kuaishousan',
  },
};

export default config;
