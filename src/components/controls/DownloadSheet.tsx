import { useMemo, useRef, useState } from "react";
import { isNativePlatform } from "../../_main/platform";
import { fullCacheClear } from "../../utils/cacheUtils";
import type { DownloadProgress } from "../../native-audio/offlineDownloads";
import { Sheet, SheetBody, SheetHeader, sheetDangerButton, sheetPrimaryButton, sheetSecondaryButton } from "../ui/Sheet";

// Surahs up to this many ayat get the one-button view first.
const SHORT_SURAH_MAX = 30;

type DownloadSheetProps = {
  open: boolean;
  onClose: () => void;
  surahName: string;
  numberOfAyats: number;
  ayatRange: [number, number];
  downloaded: Set<number>;
  avgBytes: number;
  progress: DownloadProgress | null;
  error: string | null;
  onDownload: (ayatNumbers: number[]) => void;
  onCancel: () => void;
  onRemove: (ayatNumbers: number[]) => void;
};

const formatSize = (bytes: number) => {
  const mb = bytes / (1024 * 1024);
  return mb < 0.1 ? "under 0.1 MB" : `${mb.toFixed(1)} MB`;
};

/** How far the download has got, filling up behind the words, and the way to stop it. */
const Downloading = ({ progress, onCancel }: { progress: DownloadProgress; onCancel: () => void }) => (
  <div className="flex gap-2">
    <div className="relative grid min-h-11 flex-1 place-items-center overflow-hidden rounded-lg bg-indigo-400 px-4 font-semibold text-on-primary" role="status">
      <span
        className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
        style={{ width: `${(progress.loaded / Math.max(progress.total, 1)) * 100}%` }}
        aria-hidden="true"
      />
      <span className="relative tabular-nums">
        Downloading {progress.loaded}/{progress.total}
      </span>
    </div>
    <button type="button" className={sheetSecondaryButton} onClick={onCancel} aria-label="Cancel the download">
      Cancel
    </button>
  </div>
);

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const DownloadSheet = ({
  open,
  onClose,
  surahName,
  numberOfAyats,
  ayatRange,
  downloaded,
  avgBytes,
  progress,
  error,
  onDownload,
  onCancel,
  onRemove,
}: DownloadSheetProps) => {
  const isShort = numberOfAyats <= SHORT_SURAH_MAX;
  const [picking, setPicking] = useState(!isShort);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const drag = useRef<{ start: number; adding: boolean; base: Set<number> } | null>(null);

  // Start fresh each time the sheet opens (or opens on another surah), set
  // during render so the sheet never shows the last visit's state. A range you
  // narrowed down is preselected; the whole surah is not.
  const opening = open ? numberOfAyats : null;
  const [openedFor, setOpenedFor] = useState<number | null>(null);
  if (opening !== openedFor) {
    setOpenedFor(opening);
    if (open) {
      setConfirmReset(false);
      setResetError(null);
      setPicking(!isShort);
      const isWholeSurah = ayatRange[0] === 1 && ayatRange[1] === numberOfAyats;
      setSelected(isShort || isWholeSurah ? new Set() : new Set(range(ayatRange[0], ayatRange[1])));
    }
  }

  const toGet = useMemo(() => [...selected].filter((n) => !downloaded.has(n)).sort((a, b) => a - b), [selected, downloaded]);
  const toRemove = useMemo(() => [...selected].filter((n) => downloaded.has(n)).sort((a, b) => a - b), [selected, downloaded]);
  const missing = useMemo(() => range(1, numberOfAyats).filter((n) => !downloaded.has(n)), [numberOfAyats, downloaded]);
  const busy = progress !== null;

  // Skip building the ayah grid while closed.
  if (!open) return null;

  const cellFromPoint = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const n = el?.dataset?.ayat;
    return n ? Number(n) : null;
  };

  const paint = (to: number) => {
    const d = drag.current;
    if (!d) return;
    const next = new Set(d.base);
    const [lo, hi] = [Math.min(d.start, to), Math.max(d.start, to)];
    for (let n = lo; n <= hi; n++) {
      if (d.adding) next.add(n);
      else next.delete(n);
    }
    setSelected(next);
  };

  const quick = (ayat: number[]) => setSelected(new Set(ayat));
  const nextBatch = () => {
    const batch = missing.filter((n) => n >= ayatRange[0]).slice(0, 20);
    quick(batch.length ? batch : missing.slice(0, 20));
  };

  return (
    <Sheet open={open} onClose={onClose} size={isShort && !picking ? "auto" : "tall"}>
      <SheetHeader title={`${surahName} offline`} />
      <SheetBody className="flex flex-col gap-3">
        <p className="-mt-1 text-xs text-slate-500">
          {downloaded.size} of {numberOfAyats} ayahs saved on this device
        </p>

        {isShort && !picking ? (
          <>
            <div className="rounded-xl border border-slate-200 bg-surface p-3">
              <div className="font-semibold">Whole surah</div>
              <div className="text-sm text-slate-500">
                {numberOfAyats} ayahs · about {formatSize(numberOfAyats * avgBytes)}
              </div>
            </div>
            {progress ? (
              <Downloading progress={progress} onCancel={onCancel} />
            ) : downloaded.size < numberOfAyats ? (
              <button type="button" className={sheetPrimaryButton} onClick={() => onDownload(range(1, numberOfAyats))}>
                Download surah
              </button>
            ) : (
              <button
                type="button"
                className={sheetDangerButton}
                onClick={() => onRemove(range(1, numberOfAyats))}
              >
                Remove from device
              </button>
            )}
            <button type="button" className="min-h-11 text-sm font-semibold text-primary" onClick={() => setPicking(true)}>
              Choose specific ayahs
            </button>
          </>
        ) : (
          <>
            <div className="h-2 overflow-hidden rounded bg-slate-100" aria-hidden="true">
              <div className="flex h-full">
                {range(1, numberOfAyats).map((n) => (
                  <i
                    key={n}
                    className={`block h-full flex-1 ${
                      selected.has(n) ? "bg-primary" : downloaded.has(n) ? "bg-emerald-600" : ""
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="flex items-center gap-1"><i className="inline-block h-3 w-3 rounded border border-emerald-600 bg-emerald-100" />On device</span>
              <span className="flex items-center gap-1"><i className="inline-block h-3 w-3 rounded border border-slate-300 bg-surface" />Streams</span>
              <span className="flex items-center gap-1"><i className="inline-block h-3 w-3 rounded border border-primary bg-primary" />Selected</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Next 20", run: nextBatch },
                { label: `Range ${ayatRange[0]}–${ayatRange[1]}`, run: () => quick(range(ayatRange[0], ayatRange[1])) },
                { label: "All missing", run: () => quick(missing) },
                { label: "Whole surah", run: () => quick(range(1, numberOfAyats)) },
                { label: "Clear", run: () => quick([]) },
              ].map(({ label, run }) => (
                <button key={label} type="button" className="min-h-9 rounded-full border border-slate-200 px-3 text-xs font-medium hover:border-primary hover:text-primary" onClick={run}>
                  {label}
                </button>
              ))}
            </div>
            <div className="min-h-[9rem] flex-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
              <div
                className="grid select-none grid-cols-7 gap-1"
                style={{ touchAction: "pan-y" }}
                role="group"
                aria-label={`Ayahs 1 to ${numberOfAyats}`}
                onPointerDown={(e) => {
                  const n = cellFromPoint(e.clientX, e.clientY);
                  if (!n || busy) return;
                  drag.current = { start: n, adding: !selected.has(n), base: new Set(selected) };
                  paint(n);
                }}
                onPointerMove={(e) => {
                  if (!drag.current) return;
                  const n = cellFromPoint(e.clientX, e.clientY);
                  if (n) paint(n);
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              >
                {range(1, numberOfAyats).map((n) => {
                  const isSelected = selected.has(n);
                  const isSaved = downloaded.has(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      data-ayat={n}
                      aria-pressed={isSelected}
                      aria-label={`Ayah ${n}${isSaved ? ", on device" : ""}`}
                      disabled={busy}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected((cur) => {
                            const next = new Set(cur);
                            if (next.has(n)) next.delete(n);
                            else next.add(n);
                            return next;
                          });
                        }
                      }}
                      className={`relative h-9 rounded-md border-[1.5px] text-xs tabular-nums ${
                        isSelected
                          ? "border-primary bg-primary text-on-primary"
                          : isSaved
                            ? "border-emerald-600 bg-emerald-100 text-emerald-900"
                            : "border-slate-300 bg-surface"
                      }`}
                    >
                      {n}
                      {isSaved && (
                        <span className={`absolute right-[3px] top-[3px] h-1.5 w-1.5 rounded-full ${isSelected ? "bg-surface" : "bg-emerald-600"}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="text-center text-xs text-slate-500">Tap to select · drag across to select a range</div>
            <div className="flex flex-col gap-1.5">
              {progress ? (
                <Downloading progress={progress} onCancel={onCancel} />
              ) : selected.size === 0 ? (
                <button type="button" className={sheetPrimaryButton} disabled>
                  Select ayahs
                </button>
              ) : (
                <>
                  {toGet.length > 0 && (
                    <button
                      type="button"
                      className={sheetPrimaryButton}
                      onClick={() => {
                        onDownload(toGet);
                        setSelected(new Set());
                      }}
                    >
                      Download {toGet.length} ayah{toGet.length > 1 ? "s" : ""} · {formatSize(toGet.length * avgBytes)}
                    </button>
                  )}
                  {toRemove.length > 0 && (
                    <button
                      type="button"
                      className={`${sheetDangerButton} ${toGet.length ? "text-sm" : ""}`}
                      onClick={() => {
                        onRemove(toRemove);
                        setSelected(new Set());
                      }}
                    >
                      Remove {toRemove.length} from device · frees {formatSize(toRemove.length * avgBytes)}
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )}
        {error && (
          <div className="rounded bg-red-50 p-2 text-xs text-red-800" role="alert">
            Download stopped: {error}. Ayahs already saved were kept. Select the rest and try again.
          </div>
        )}
        {!isNativePlatform() && (
          <div className="border-t border-slate-100 pt-2 text-center text-xs text-slate-500">
            {confirmReset ? (
              <div className="flex flex-col items-center gap-2">
                <span>This deletes all saved audio and the app&apos;s cached files, then reloads the page.</span>
                <span className="flex gap-4">
                  <button
                    type="button"
                    className="font-semibold text-red-700"
                    onClick={() =>
                      fullCacheClear().catch((err) =>
                        setResetError(err instanceof Error ? err.message : String(err))
                      )
                    }
                  >
                    Reset app
                  </button>
                  <button type="button" className="font-semibold text-primary" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </button>
                </span>
                {resetError && (
                  <span role="alert" className="text-red-700">
                    Reset failed: {resetError}
                  </span>
                )}
              </div>
            ) : (
              <button type="button" className="underline" onClick={() => setConfirmReset(true)}>
                Something wrong? Reset app
              </button>
            )}
          </div>
        )}
      </SheetBody>
    </Sheet>
  );
};

export default DownloadSheet;
