import { useState } from "react";
import { surahs } from "../../_main/config";
import SurahSelector from "../controls/SurahSelector";
import { selectFieldChevronClass, selectFieldClass, selectLabelClass } from "../controls/selectStyles";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { PlusIcon } from "../icons/ControlIcons";
import { RowList, RowListEmpty, RowText, rowListBody } from "../ui/RowList";
import { SheetBody, SheetHeader, SheetHeaderButton, SheetSectionLabel, sheetPrimaryButton } from "../ui/Sheet";
import {
  DAY_LETTERS,
  DAY_NAMES,
  describePlaylist,
  itemAyahCount,
  itemLabel,
  wholeSurah,
  type Playlist,
  type PlaylistItem,
} from "./playlists";

type PlaylistEditorProps = {
  draft: Playlist;
  isNew: boolean;
  /** The player's surah and range, offered as a one-tap passage. */
  currentSelection: PlaylistItem;
  onSave: (playlist: Playlist) => void;
  onCancel: () => void;
};

const numbers = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

type FieldSelectProps = {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  children: React.ReactNode;
  className?: string;
};

const FieldSelect = ({ id, label, value, onChange, children, className = "" }: FieldSelectProps) => (
  <label htmlFor={id} className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
    <span className={selectLabelClass}>{label}</span>
    <span className="relative flex items-center">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        className={`${selectFieldClass} tabular-nums`}
      >
        {children}
      </select>
      <ChevronDownIcon className={selectFieldChevronClass} />
    </span>
  </label>
);

/** Adds one passage: a surah and a range of its ayahs (the whole surah to start with). */
const AddAyahs = ({ onAdd }: { onAdd: (item: PlaylistItem) => void }) => {
  const [surahNumber, setSurahNumber] = useState(1);
  const total = surahs[surahNumber - 1].numberOfAyats;
  const [range, setRange] = useState<[number, number]>([1, total]);
  const [from, to] = range;

  return (
    <div className="flex flex-col gap-2">
      <SurahSelector
        id="add-surah"
        label="Surah"
        surahNumber={surahNumber}
        onSurahChange={(n) => {
          setSurahNumber(n);
          setRange([1, surahs[n - 1].numberOfAyats]);
        }}
      />
      <div className="flex items-end gap-2">
        <FieldSelect id="add-from" label="From ayah" value={from} onChange={(f) => setRange([f, Math.max(f, to)])} className="flex-1">
          {numbers(1, total).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </FieldSelect>
        <FieldSelect id="add-to" label="To ayah" value={to} onChange={(t) => setRange([from, t])} className="flex-1">
          {numbers(from, total).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </FieldSelect>
      </div>
      <button
        type="button"
        onClick={() => onAdd({ surahNumber, ayatRange: range })}
        className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-primary font-semibold text-primary hover:bg-indigo-50"
      >
        <PlusIcon />
        Add {itemLabel({ surahNumber, ayatRange: range })}
      </button>
    </div>
  );
};

/** Adds a run of whole surahs at once, e.g. 67 to 77 for a revision day. */
const AddSurahs = ({ onAdd }: { onAdd: (items: PlaylistItem[]) => void }) => {
  const [from, setFrom] = useState(78);
  const [to, setTo] = useState(114);
  const count = to - from + 1;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-2">
        {/* Picking one end past the other moves the other with it. */}
        <SurahSelector
          id="add-surah-from"
          label="From surah"
          surahNumber={from}
          onSurahChange={(f) => {
            setFrom(f);
            setTo(Math.max(f, to));
          }}
        />
        <SurahSelector
          id="add-surah-to"
          label="To surah"
          surahNumber={to}
          onSurahChange={(t) => {
            setTo(t);
            setFrom(Math.min(from, t));
          }}
        />
      </div>
      <button
        type="button"
        onClick={() => onAdd(numbers(from, to).map(wholeSurah))}
        className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-primary font-semibold text-primary hover:bg-indigo-50"
      >
        <PlusIcon />
        Add {count === 1 ? surahs[from - 1].name : `${count} surahs`}
      </button>
    </div>
  );
};

/** Create or change one of the user's playlists. Nothing is saved until Save. */
export const PlaylistEditor = ({ draft, isNew, currentSelection, onSave, onCancel }: PlaylistEditorProps) => {
  const [name, setName] = useState(draft.name);
  const [days, setDays] = useState<number[]>(draft.days);
  const [items, setItems] = useState<PlaylistItem[]>(draft.items);
  const [addMode, setAddMode] = useState<"ayahs" | "surahs">("ayahs");
  const preview: Playlist = { ...draft, name, days, items };

  const add = (added: PlaylistItem[]) => setItems((current) => [...current, ...added]);
  const move = (from: number, to: number) =>
    setItems((current) => {
      if (to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  const remove = (index: number) => setItems((current) => current.filter((_, i) => i !== index));
  const toggleDay = (day: number) =>
    setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort()));

  const canSave = items.length > 0;

  return (
    <>
      <SheetHeader
        title={isNew ? "New playlist" : "Edit playlist"}
        leading={<SheetHeaderButton onClick={onCancel}>Cancel</SheetHeaderButton>}
        trailing={
          <SheetHeaderButton primary disabled={!canSave} onClick={() => onSave({ ...preview, name: name.trim() || "My playlist" })}>
            Save
          </SheetHeaderButton>
        }
      />

      <SheetBody className={rowListBody}>
        <label htmlFor="playlist-name" className="flex flex-col gap-0.5">
          <span className={selectLabelClass}>Name</span>
          <input
            id="playlist-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Monday revision"
            autoFocus={isNew}
            className="h-11 rounded-lg border border-slate-300 bg-surface px-3 text-base text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-indigo-200"
          />
        </label>

        <fieldset className="mt-4">
          <legend className={selectLabelClass}>Planned days (optional)</legend>
          <p className="mb-2 pl-1 text-xs text-slate-500">
            On these days the Playlist tab is flagged and this playlist is listed first, under Planned for today.
          </p>
          <div className="flex gap-1.5">
            {DAY_LETTERS.map((letter, day) => {
              const on = days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  aria-pressed={on}
                  aria-label={DAY_NAMES[day]}
                  title={DAY_NAMES[day]}
                  className={`h-11 flex-1 rounded-lg text-sm font-semibold ${
                    on ? "bg-primary text-on-primary" : "border border-slate-200 bg-surface text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </fieldset>

        <section className="mt-5" aria-labelledby="playlist-items-heading">
          <div className="flex items-baseline justify-between">
            <SheetSectionLabel className="!px-0">
              <span id="playlist-items-heading">Passages</span>
            </SheetSectionLabel>
            {items.length > 0 && <span className="text-xs text-slate-500">{describePlaylist(preview)}</span>}
          </div>
          {items.length === 0 ? (
            <RowListEmpty>Nothing yet. Add surahs or ranges of ayahs below; they play in this order.</RowListEmpty>
          ) : (
            <RowList
              numbered
              ariaLabel="Passages"
              items={items}
              getKey={(item, index) => `${index}-${item.surahNumber}-${item.ayatRange.join("-")}`}
              getLabel={itemLabel}
              onMove={move}
              onRemove={(_, index) => remove(index)}
              renderItem={(item) => (
                <RowText
                  title={itemLabel(item)}
                  detail={`${itemAyahCount(item)} ${itemAyahCount(item) === 1 ? "ayah" : "ayahs"}`}
                />
              )}
            />
          )}
        </section>

        <section className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3" aria-label="Add passages">
          <button
            type="button"
            onClick={() => add([currentSelection])}
            className={`${sheetPrimaryButton} mb-3 w-full text-sm`}
          >
            <PlusIcon />
            <span className="truncate">Add current selection: {itemLabel(currentSelection)}</span>
          </button>
          <div className="mb-3 flex gap-0.5 rounded-lg bg-slate-200/70 p-0.5" role="group" aria-label="What to add">
            {(
              [
                ["ayahs", "Surah or ayahs"],
                ["surahs", "Several surahs"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setAddMode(value)}
                aria-pressed={addMode === value}
                className={`min-h-9 flex-1 rounded-md px-3 text-xs font-semibold ${
                  addMode === value ? "bg-surface text-primary shadow-xs" : "text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {addMode === "ayahs" ? <AddAyahs onAdd={(item) => add([item])} /> : <AddSurahs onAdd={add} />}
        </section>
      </SheetBody>
    </>
  );
};

export default PlaylistEditor;
