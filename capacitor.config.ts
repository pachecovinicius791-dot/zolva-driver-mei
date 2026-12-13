import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.zolva.driver',
  appName: 'Zolva Driver MEI',
  webDir: 'dist',
  server: {
    url: 'https://driver.zolva.com.br',
    androidScheme: 'https',
  },
};

export default config;
