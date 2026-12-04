import type { SURAH } from "../../_main/types";
import { canSaveOffline, useOfflineAyahs } from "../hooks/useOfflineAyahs";
import CloudIcon from "../icons/CloudIcon";
import DownloadSheet from "./DownloadSheet";
import type { QariKey } from "./qari";
import { buttonFieldClass, buttonLabelClass } from "./selectStyles";

type OfflineStatusProps = {
  surah: SURAH;
  qariKey: QariKey;
  ayatRange: [number, number];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Boxed button showing how much of the surah is saved; opens the download sheet. */
export const OfflineStatus = ({ surah, qariKey, ayatRange, open, onOpenChange }: OfflineStatusProps) => {
  const offline = useOfflineAyahs(surah.number, qariKey);

  if (!canSaveOffline()) return null;

  const { downloaded, progress } = offline;
  const total = surah.numberOfAyats;
  const complete = downloaded.size >= total;
  const label = progress
    ? `Saving ${progress.loaded}/${progress.total}`
    : downloaded.size === 0
      ? "Not offline"
      : `${downloaded.size}/${total} offline`;

  const shortLabel = progress
    ? `${progress.loaded}/${progress.total}`
    : downloaded.size === 0 || complete
      ? null
      : `${downloaded.size}/${total}`;

  return (
    <>
      <div className="flex shrink-0 flex-col gap-0.5">
        <span className={buttonLabelClass} aria-hidden="true">
          Offline
        </span>
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label={`Offline: ${label}. Manage downloads.`}
          title={label}
          className={`${buttonFieldClass} text-[11px] font-semibold tabular-nums ${
            complete ? "!text-emerald-700" : progress ? "!text-primary" : ""
          }`}
        >
          {/* The box is narrow: while a count shows, it replaces the cloud. */}
          {shortLabel ? <span>{shortLabel}</span> : <CloudIcon checked={complete} />}
        </button>
      </div>
      <DownloadSheet
        open={open}
        onClose={() => onOpenChange(false)}
        surahName={surah.name}
        numberOfAyats={total}
        ayatRange={ayatRange}
        downloaded={downloaded}
        avgBytes={offline.avgBytes}
        progress={progress}
        error={offline.error}
        onDownload={offline.download}
        onRemove={offline.remove}
      />
    </>
  );
};

export default OfflineStatus;
