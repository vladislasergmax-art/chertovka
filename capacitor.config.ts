import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.cherta.habits",
  appName: "Черта",
  webDir: "dist-mobile",
  bundledWebRuntime: false,
  backgroundColor: "#f3eee6",
  android: {
    allowMixedContent: false,
  },
};

export default config;
