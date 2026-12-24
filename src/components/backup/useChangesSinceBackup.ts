import { useCallback } from "react";
import { useStoredValue } from "../hooks/useStoredValue";
import { countSchema } from "../savedData";

/** How many marks were made or changed since the last backup, to know when to suggest another. */
export const useChangesSinceBackup = () => {
  const [changes, setChanges] = useStoredValue("changesSinceBackup", countSchema, 0);
  const countChange = useCallback(() => setChanges((n) => n + 1), [setChanges]);
  const forgetChanges = useCallback(() => setChanges(0), [setChanges]);
  return { changes, countChange, forgetChanges };
};
