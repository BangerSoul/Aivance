import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aivance.careeros',
  appName: 'AiVance',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: { allowMixedContent: false, adjustMarginsForEdgeToEdge: 'auto' },
};

export default config;
