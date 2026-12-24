import type { SURAH } from "../../_main/types";
import { canSaveOffline, useOfflineAyahs } from "../hooks/useOfflineAyahs";
import CloudIcon from "../icons/CloudIcon";
import DownloadSheet from "./DownloadSheet";
import type { QariKey } from "./qari";
import { buttonFieldClass } from "./selectStyles";

type OfflineStatusProps = {
  surah: SURAH;
  qariKey: QariKey;
  ayatRange: [number, number];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Boxed icon button showing how much of the surah is saved; opens the download sheet. */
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
      <button
        type="button"
        data-tour="offline"
        onClick={() => onOpenChange(true)}
        aria-label={`Offline: ${label}. Manage downloads.`}
        title={label}
        className={`${buttonFieldClass} shrink-0 text-[11px] font-semibold tabular-nums ${
          shortLabel ? "!w-auto min-w-11 px-1.5" : ""
        } ${complete ? "!text-emerald-700" : progress ? "!text-primary" : ""}`}
      >
        {/* The box is narrow: while a count shows, it replaces the cloud and the box widens to fit it. */}
        {shortLabel ? <span>{shortLabel}</span> : <CloudIcon checked={complete} />}
      </button>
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
        onCancel={offline.cancel}
        onRemove={offline.remove}
      />
    </>
  );
};

export default OfflineStatus;
