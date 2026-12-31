import { Capacitor } from "@capacitor/core";
import { isNativePlatform } from "../../_main/platform";
import type { TrackUrl } from "../../_main/types";
import { getLocalPaths } from "../../native-audio/downloadManager";
import { fetchAudio } from "../../native-audio/fetchAudio";

/** An ayah's recording, decoded to one channel. */
export type AyahSound = { samples: Float32Array; sampleRate: number };

/** What phones play at. */
const SAMPLE_RATE = 48_000;

/** One ayah's recording, from the device when it is saved there. */
export const loadAyahSound = async (trackUrl: TrackUrl, signal: AbortSignal): Promise<AyahSound> => {
  const saved = isNativePlatform() ? (await getLocalPaths()).get(trackUrl) : undefined;
  // On the web, saved ayat come from the service worker's cache at the same address.
  const file = await fetchAudio(saved ? Capacitor.convertFileSrc(saved) : trackUrl, signal);
  // Never an AudioContext: on iOS it turns the page's sound into one a locked iPhone mutes.
  const decoder = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await decoder.decodeAudioData(await file.arrayBuffer());
  const samples = new Float32Array(decoded.length);
  for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
    decoded.getChannelData(channel).forEach((sample, i) => (samples[i] += sample / decoded.numberOfChannels));
  }
  return { samples, sampleRate: decoded.sampleRate };
};
