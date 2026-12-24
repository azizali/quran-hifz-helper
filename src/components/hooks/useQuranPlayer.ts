import { isNativePlatform } from "../../_main/platform";
import useNativeQuranPlayer from "./useNativeQuranPlayer";
import useWebQuranPlayer from "./useWebQuranPlayer";

/** What the app asks of a player. The web's is the measure; the apps' has to offer the same. */
export type QuranPlayer = ReturnType<typeof useWebQuranPlayer>;

const useQuranPlayer: () => QuranPlayer = isNativePlatform() ? useNativeQuranPlayer : useWebQuranPlayer;

export default useQuranPlayer;
