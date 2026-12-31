import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { surahs } from "../../_main/config";
import type { QariKey } from "../controls/qari";
import type { PlayTarget, SelectionChip } from "../hooks/useAyahSelection";
import { useSurahText, useWordTimings } from "../hooks/useSurahText";
import { wordsOfAyah } from "../memorize/letters";
import type { AyahPlace } from "../memorize/shownAyat";
import type { QuranScript } from "../quranText";
import { getTracksToPlay } from "../utils";
import { usePhrasePlayer } from "./usePhrasePlayer";
import { chooseWord, isChoosingIn, phraseOf, type ChoosingWords, type WordChoice } from "./wordChoice";
import { spanOfPhrase } from "./wordTimings";

type Params = {
  qariKey: QariKey;
  /** The script on the screen, whose words are tapped. */
  script: QuranScript;
  playbackRate: number;
  /** The recitation is playing or on its way. */
  isReciting: boolean;
  /** Quiets the recitation. */
  stopReciting: () => void;
  /** A change (a new surah, playlist or mode) ends it. */
  resetKey: string;
};

/**
 * Choosing words of an ayah to repeat, the way ayat are chosen for a range: a
 * tap on the first word, then one on the last, in the text itself. What is
 * chosen is said in the chip above Play, and Play loops it until paused.
 *
 * While it is on, taps on the ayat are all for it: another ayah moves it there,
 * and in Memorize mode no word is marked wrong. Clear ends it, and so does the
 * recitation starting.
 */
export const useWordSelection = ({ qariKey, script, playbackRate, isReciting, stopReciting, resetKey }: Params) => {
  const [choice, setChoice] = useState<WordChoice | null>(null);
  // What Play was tapped for before its recording was there.
  const [wanted, setWanted] = useState<{ choice: WordChoice; qariKey: QariKey } | null>(null);

  // Checked during render, so nothing of it is drawn on another list.
  const [seen, setSeen] = useState({ resetKey, isReciting });
  if (seen.resetKey !== resetKey || seen.isReciting !== isReciting) {
    setSeen({ resetKey, isReciting });
    if (seen.resetKey !== resetKey || isReciting) {
      setChoice(null);
    }
  }

  const text = useSurahText(choice?.surah ?? null, script)?.[(choice?.ayah ?? 1) - 1];
  const timings = useWordTimings(choice?.surah ?? null, qariKey)?.[(choice?.ayah ?? 1) - 1];
  const wordCount = useMemo(() => (text ? wordsOfAyah(text).length : 0), [text]);
  const isKnown = timings !== undefined && wordCount > 0;
  const isUntimed = isKnown && !spanOfPhrase(timings, wordCount, { from: 0, to: 0 });

  const phrase = choice && !isUntimed ? phraseOf(choice, wordCount) : null;
  // With no word tapped the whole recording plays, which needs no timings.
  const span = phrase ? spanOfPhrase(timings, wordCount, phrase) : { start: 0 };

  const player = usePhrasePlayer({
    trackUrl: choice && getTracksToPlay([choice.ayah, choice.ayah], choice.surah, qariKey)[0].trackUrl,
    rate: playbackRate,
    onTakeSound: stopReciting,
  });

  const words = phrase && {
    shown: phrase.from === phrase.to ? `word ${phrase.from + 1}` : `words ${phrase.from + 1}–${phrase.to + 1}`,
    spoken: phrase.from === phrase.to ? `word ${phrase.from + 1}` : `words ${phrase.from + 1} to ${phrase.to + 1}`,
  };

  const isReady = player.status === "ready" && span !== null;
  const start = () => {
    if (!choice || !span) return;
    const { name } = surahs[choice.surah - 1];
    player.play(span, `${name} ${choice.ayah}${words ? `, ${words.shown}` : ""}`, name);
  };
  const play = () => {
    if (isReady) return start();
    if (player.status === "failed") player.retry();
    if (choice) setWanted({ choice, qariKey });
  };
  const isWanted = choice !== null && wanted?.choice === choice && wanted.qariKey === qariKey;
  const startWanted = useEffectEvent(start);
  useEffect(() => {
    if (isWanted && isReady) startWanted();
  }, [isWanted, isReady]);

  // Another speed is heard at once, as it is in the recitation.
  const followRate = useEffectEvent(() => {
    if (player.isPlaying) start();
  });
  useEffect(() => followRate(), [playbackRate]);

  const change = (next: WordChoice | null) => {
    player.pause();
    setChoice(next);
  };
  /** Starts on an ayah, or moves to it; from one of its words when that is known. */
  const open = (place: AyahPlace, first: number | null = null) => {
    if (first === null && isChoosingIn(choice, place)) return;
    if (isReciting) stopReciting();
    change({ ...place, first, last: null });
  };
  const onTapWord = (word: number) => {
    if (choice && !isUntimed) change(chooseWord(choice, word));
  };
  /** Ends it, with the sound given back at once so that a recitation may start next. */
  const leave = () => {
    player.release();
    setChoice(null);
  };

  let chip: SelectionChip | undefined;
  let playTarget: PlayTarget | undefined;
  if (choice) {
    const { ayah, first, last } = choice;
    const step = !phrase
      ? { label: `Ayah ${ayah}`, next: "Tap the first word" }
      : last === null
        ? { label: `From word ${first! + 1}`, next: "Tap the last word" }
        : { label: words!.shown.replace("w", "W"), next: `of ayah ${ayah}` };
    chip = {
      ...step,
      next:
        player.status === "failed"
          ? "Could not load the audio. Tap Play to try again."
          : isUntimed
            ? "This reciter's words are not timed here. Try another reciter."
            : step.next,
      clearLabel: "Clear: stop choosing words",
      onClear: leave,
    };
    playTarget = {
      text: words?.shown ?? `${ayah}`,
      spoken: `${words ? `${words.spoken} of ` : ""}ayah ${ayah}, on repeat`,
      play,
    };
  }

  /** For the ayat on the screen; undefined while no words are being chosen. */
  const choosing: ChoosingWords | undefined = choice ? { choice, onTapWord } : undefined;

  return {
    choosing,
    isOn: (place: AyahPlace) => isChoosingIn(choice, place),
    open,
    leave,
    chip,
    playTarget,
    isPlaying: player.isPlaying,
    /** Play was tapped, and the recording is still on its way. */
    isLoading: isWanted && !isReady && player.status !== "failed",
    cancelLoading: () => setWanted(null),
    pause: player.pause,
  };
};
