import { useLocalStorage } from "usehooks-ts";

/** Whether the "tap an ayah number" tip has been seen. Picking a range once counts as seeing it. */
export const useRangeTipSeen = () => useLocalStorage<boolean>("rangeTipSeen", false);
