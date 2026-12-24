import { registerSW } from "virtual:pwa-register";
import { isNativePlatform } from "./_main/platform";
import { reloadUnlessInUse } from "./utils/reloadUnlessInUse";

if (!isNativePlatform()) {
  registerSW({ onNeedReload: reloadUnlessInUse() });
}
