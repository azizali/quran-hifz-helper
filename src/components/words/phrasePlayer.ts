import { Directory, Filesystem } from "@capacitor/filesystem";
import { appName } from "../../_main/config";
import { isNativePlatform } from "../../_main/platform";
import { NativeQuranAudio } from "../../native-audio";
import { borrowAudio } from "../hooks/audioBorrower";

/** A phrase's clip, ready to loop. */
export type Clip = { wav: ArrayBuffer; title: string; album: string; rate: number };

/**
 * Loops one clip until told to stop, also while the phone is locked. The clip
 * never ends, so the phone never takes playback for finished. While it is held
 * the recitation has given up the sound; release gives it back.
 */
export type PhrasePlayer = {
  /**
   * Rejects with an AbortError when paused before it began.
   * On the web this has to be called within the tap that asked for it, or iOS refuses.
   */
  start: (clip: Clip) => Promise<void>;
  resume: () => Promise<void>;
  pause: () => void;
  release: () => void;
};

type Listener = (playing: boolean) => void;

const createWebPlayer = (onPlaying: Listener): PhrasePlayer => {
  const audio = new Audio();
  audio.loop = true;
  const session = "mediaSession" in navigator ? navigator.mediaSession : null;
  let url = "";
  let before: MediaMetadata | null = null;
  let giveBack: (() => void) | null = null;
  const report = (playing: boolean) => {
    onPlaying(playing);
    if (session) session.playbackState = playing ? "playing" : "paused";
  };
  audio.addEventListener("play", () => report(true));
  audio.addEventListener("pause", () => report(false));

  return {
    start: ({ wav, title, album, rate }) => {
      if (!giveBack) {
        before = session?.metadata ?? null;
        giveBack = borrowAudio({ play: () => void audio.play().catch(console.error), pause: () => audio.pause() });
      }
      URL.revokeObjectURL(url);
      url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
      audio.src = url;
      audio.defaultPlaybackRate = rate; // a new src goes back to this
      audio.playbackRate = rate;
      if (session) session.metadata = new MediaMetadata({ title, album, artist: appName });
      return audio.play();
    },
    resume: () => audio.play(),
    pause: () => audio.pause(),
    release: () => {
      if (!giveBack) return;
      audio.pause();
      // Unloaded, not just paused, or the browser would keep showing its notification.
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
      if (session) session.metadata = before;
      giveBack();
      giveBack = null;
    },
  };
};

const toBase64 = (buffer: ArrayBuffer): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the clip"));
    reader.readAsDataURL(new Blob([buffer]));
  });

const stopped = () => new DOMException("Paused before it began", "AbortError");

/** The apps' own player takes files, so the clip is written to one. Two take turns: the other may still be playing. */
const FILES = ["repeated-words-a.wav", "repeated-words-b.wav"];
let filesWritten = 0;

const createNativePlayer = (onPlaying: Listener): PhrasePlayer => {
  let giveBack: (() => void) | null = null;
  let released = false;
  let starts = 0;
  const listening = NativeQuranAudio.addListener("playbackState", ({ isPlaying }) => {
    if (giveBack) onPlaying(isPlaying);
  });
  const resume = () => NativeQuranAudio.play();
  const pause = () => {
    starts++; // a clip on its way stays silent too
    NativeQuranAudio.pause().catch(console.error);
  };

  return {
    start: async ({ wav, title, album, rate }) => {
      const thisStart = ++starts;
      giveBack ??= borrowAudio({ play: () => void resume().catch(console.error), pause });
      const path = FILES[filesWritten++ % FILES.length];
      const { uri } = await Filesystem.writeFile({ path, directory: Directory.Cache, data: await toBase64(wav) });
      if (released || starts !== thisStart) throw stopped();
      const localPath = decodeURI(uri.replace(/^file:\/\//, ""));
      await NativeQuranAudio.setRepeat({ enabled: true });
      await NativeQuranAudio.setQueue({
        tracks: [{ id: `words:${path}`, url: uri, localPath, title, album, artist: appName }],
        playbackRate: rate,
      });
      if (released || starts !== thisStart) throw stopped();
      await resume();
    },
    resume,
    pause,
    release: () => {
      released = true;
      listening.then((handle) => handle.remove());
      if (!giveBack) return;
      pause();
      giveBack();
      giveBack = null;
    },
  };
};

export const createPhrasePlayer = (onPlaying: Listener): PhrasePlayer =>
  isNativePlatform() ? createNativePlayer(onPlaying) : createWebPlayer(onPlaying);
