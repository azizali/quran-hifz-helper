import { useRef, useState, type ChangeEvent } from "react";
import { Sheet, SheetBody, SheetHeader, SheetSectionLabel, sheetPrimaryButton, sheetSecondaryButton } from "../ui/Sheet";
import { countWork, describeWork, isNone, mergeWork, readSavedWork, type Backup, type Keep } from "./backup";
import { useBackup } from "./useBackup";

const dayOf = (time: number) => new Date(time).toLocaleDateString(undefined, { dateStyle: "medium" });

/** "Not backed up yet" or "Last backup: 23 Dec 2026". */
const describeLastBackup = (time: number | null) =>
  time === null ? "Not backed up yet" : `Last backup: ${dayOf(time)}`;

type Message = { text: string; isProblem?: boolean };

type ReviewProps = { backup: Backup; onRestore: (keep: Keep) => void; onCancel: () => void };

/** What a chosen file holds and what restoring it would do, before anything is changed. */
const Review = ({ backup, onRestore, onCancel }: ReviewProps) => {
  const { added, different } = mergeWork(readSavedWork(), backup.work, "device");
  const differing = [
    different.ayat > 0 && `${different.ayat} ${different.ayat === 1 ? "ayah is" : "ayahs are"} marked differently`,
    different.playlists > 0 && `${different.playlists} ${different.playlists === 1 ? "playlist is" : "playlists are"} not the same`,
  ].filter(Boolean);
  const nothingNew = isNone(added) && differing.length === 0;

  return (
    <div role="group" aria-label="Chosen backup" className="rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
      <p className="font-semibold text-slate-900">Backup from {dayOf(backup.savedAt)}</p>
      <p className="mt-0.5">{describeWork(countWork(backup.work)) || "It has nothing in it"}.</p>
      {backup.unreadable > 0 && (
        <p className="mt-2 text-red-700">
          {backup.unreadable} {backup.unreadable === 1 ? "entry" : "entries"} in it can't be read and will be left out.
        </p>
      )}
      {nothingNew ? (
        <p className="mt-2">Everything in it is on this device already.</p>
      ) : (
        <p className="mt-2">{isNone(added) ? "Nothing new to add." : `This adds ${describeWork(added)}.`}</p>
      )}
      {differing.length > 0 && (
        <p className="mt-2 font-semibold text-slate-900">
          {differing.join(" and ")} here and in the backup. Which should stay?
        </p>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {differing.length > 0 ? (
          <>
            <button type="button" className={sheetPrimaryButton} onClick={() => onRestore("device")}>
              Keep this device's
            </button>
            <button type="button" className={sheetSecondaryButton} onClick={() => onRestore("backup")}>
              Use the backup's
            </button>
          </>
        ) : (
          !nothingNew && (
            <button type="button" className={sheetPrimaryButton} onClick={() => onRestore("device")}>
              Restore
            </button>
          )
        )}
        <button type="button" className={sheetSecondaryButton} onClick={onCancel}>
          {nothingNew ? "Close this backup" : "Cancel"}
        </button>
      </div>
    </div>
  );
};

const BackupContent = () => {
  const { lastBackup, backUp, openBackup, restore } = useBackup();
  const fileInput = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Backup | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const work = countWork(readSavedWork());

  const save = async () => {
    setMessage(null);
    setIsSaving(true);
    try {
      const result = await backUp();
      if (result === "downloaded") setMessage({ text: "Saved to your downloads. Keep a copy somewhere other than this device." });
      if (result === "shared") setMessage({ text: "Backup made." });
    } catch (error) {
      console.error("The backup was not made:", error);
      setMessage({ text: "The backup could not be made. Please try again.", isProblem: true });
    } finally {
      setIsSaving(false);
    }
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setMessage(null);
    setChosen(null);
    try {
      const reading = await openBackup(file);
      if (reading.ok) setChosen(reading.backup);
      else setMessage({ text: reading.problem, isProblem: true });
    } catch (error) {
      console.error("The file could not be opened:", error);
      setMessage({ text: "This file could not be opened. If it is in the cloud, download it first.", isProblem: true });
    } finally {
      input.value = ""; // so the same file can be chosen again
    }
  };

  const onRestore = (keep: Keep) => {
    if (!chosen) return;
    try {
      restore(chosen, keep);
      setMessage({ text: "Your backup is restored." });
    } catch (error) {
      console.error("The backup was not restored:", error);
      setMessage({ text: "There is not enough room on this device to restore it. Nothing was changed.", isProblem: true });
    }
    setChosen(null);
  };

  return (
    <>
      <section className="mb-5">
        <SheetSectionLabel>Back up</SheetSectionLabel>
        <p className="px-1 text-sm text-slate-700">
          Your marks, mistakes, bookmarks and playlists are only on this device. Save them in a file, and keep it
          somewhere else: your cloud drive, or a message to yourself.
        </p>
        <p className="mt-2 px-1 text-xs text-slate-500">
          {isNone(work) ? "Nothing to back up yet" : describeWork(work)} · {describeLastBackup(lastBackup)}
        </p>
        <button type="button" onClick={save} disabled={isSaving || isNone(work)} className={`${sheetPrimaryButton} mt-3 w-full`}>
          Back up
        </button>
      </section>

      <section>
        <SheetSectionLabel>Restore</SheetSectionLabel>
        {chosen ? (
          <Review backup={chosen} onRestore={onRestore} onCancel={() => setChosen(null)} />
        ) : (
          <>
            <p className="px-1 text-sm text-slate-700">
              Adds what is in a backup file to this device. You see what it holds before anything changes.
            </p>
            <button type="button" onClick={() => fileInput.current?.click()} className={`${sheetSecondaryButton} mt-3 w-full`}>
              Choose a backup file
            </button>
          </>
        )}
        {/* Any file can be chosen, since phones often mistake its type; what it holds is checked. */}
        <input ref={fileInput} type="file" hidden aria-label="Backup file" onChange={choose} />
      </section>

      <p role="status" className={`mt-4 min-h-5 px-1 text-sm font-semibold ${message?.isProblem ? "text-red-700" : "text-slate-900"}`}>
        {message?.text}
      </p>
    </>
  );
};

type BackupSheetProps = { open: boolean; onClose: () => void };

/** Saves the reader's work to a file, and adds one back. */
export const BackupSheet = ({ open, onClose }: BackupSheetProps) => (
  <Sheet open={open} onClose={onClose}>
    <SheetHeader title="Backup" />
    <SheetBody>
      <BackupContent />
    </SheetBody>
  </Sheet>
);

export default BackupSheet;
