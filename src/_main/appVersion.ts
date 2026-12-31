import { App } from "@capacitor/app";
import { useEffect, useState } from "react";
import { isNativePlatform } from "./platform";

/** The web app has no version numbers: it is known by the commit it was built from (see vite.config.ts). */
const WEB_VERSION = `Web version ${import.meta.env.VITE_WEB_VERSION ?? "in development"}`;

/** "Version 1.1 (135)" as the store knows the installed app, or "Web version 2026-12-31 (60c5c12)". */
export const useAppVersion = () => {
  const [version, setVersion] = useState(isNativePlatform() ? "" : WEB_VERSION);
  useEffect(() => {
    if (!isNativePlatform()) return;
    App.getInfo().then(
      (info) => setVersion(`Version ${info.version} (${info.build})`),
      () => {}
    );
  }, []);
  return version;
};
