import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.azizali.quran',
  appName: 'Hifz Helper',
  webDir: 'dist',
  ios: {
    // Only the ayat list scrolls; the web view itself must not bounce and drag
    // the Play row with it.
    scrollEnabled: false,
  },
};

export default config;
