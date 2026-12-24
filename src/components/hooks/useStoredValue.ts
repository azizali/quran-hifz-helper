import { useMemo } from "react";
import { useLocalStorage } from "usehooks-ts";
import type { ZodMiniType } from "zod/mini";

/**
 * A value saved on this device, checked against its schema as it is read (see
 * savedData.ts). One that doesn't fit is ignored, with a warning in the
 * console, and the initial value takes its place. The schema has to be made
 * outside the component.
 */
export const useStoredValue = <T>(key: string, schema: ZodMiniType<T>, initial: T | (() => T)) => {
  // useLocalStorage falls back to the initial value when this throws.
  const options = useMemo(() => ({ deserializer: (raw: string): T => schema.parse(JSON.parse(raw)) }), [schema]);
  return useLocalStorage<T>(key, initial, options);
};
