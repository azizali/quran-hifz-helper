import { useStoredValue } from "../hooks/useStoredValue";
import { backupTimeSchema } from "../savedData";
import {
  backupFileName,
  countWork,
  createBackup,
  isNone,
  mergeWork,
  readBackup,
  readSavedWork,
  writeSavedWork,
  type Backup,
  type BackupReading,
  type Keep,
} from "./backup";
import { saveTextFile } from "./saveTextFile";
import { useChangesSinceBackup } from "./useChangesSinceBackup";

/** About a session or two of marking: enough to be sorry to lose. */
const CHANGES_WORTH_A_BACKUP = 30;
/** Far more than a mark on every word. A larger file is something else, picked by mistake. */
const LARGEST_BACKUP_BYTES = 20_000_000;

export const useBackup = () => {
  const [lastBackup, setLastBackup] = useStoredValue("lastBackup", backupTimeSchema, null);
  const { changes, forgetChanges } = useChangesSinceBackup();

  const backUp = async () => {
    const now = new Date();
    const result = await saveTextFile(backupFileName(now), createBackup(readSavedWork(), now));
    if (result !== "cancelled") {
      setLastBackup(now.getTime());
      forgetChanges();
    }
    return result;
  };

  const openBackup = async (file: File): Promise<BackupReading> =>
    file.size > LARGEST_BACKUP_BYTES ? readBackup("") : readBackup(await file.text());

  const restore = (backup: Backup, keep: Keep) => {
    const device = readSavedWork();
    writeSavedWork(mergeWork(device, backup.work, keep).work);
    // On a new device everything now here is in that file, so there is nothing to back up yet.
    if (isNone(countWork(device))) {
      setLastBackup(backup.savedAt);
      forgetChanges();
    }
  };

  /** Enough new marks to suggest a backup. */
  const isDue = (markedAyat: number) =>
    changes >= CHANGES_WORTH_A_BACKUP || (lastBackup === null && markedAyat >= CHANGES_WORTH_A_BACKUP);

  return { lastBackup, isDue, backUp, openBackup, restore };
};
