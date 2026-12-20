# Hifz Helper

## Web audio on a locked phone

The web player must keep sounding while the phone is locked. That took a lot of trial and error to get working, so treat it as protected behaviour:

- **The merged file stays.** `buildConcatenatedAudio.ts` merges ayat into one audio file, so playback never stops between tracks. Phones stop a locked page that changes its audio source for every ayah. Ask the user before changing how merging works or how long a piece is (`chunks.ts`).
- **The `<audio>` element is the page's only audio output.** Decode through `OfflineAudioContext`. An `AudioContext` opened during playback switches iOS from its media session to an ambient one, which a locked iPhone mutes while `currentTime` keeps advancing.

After changing anything under `src/components/hooks/quranPlayer/` or `useWebQuranPlayer.ts`, check a range longer than 20 ayat with the screen locked, past the end of the first piece. Unit tests and desktop browsers can't show this failure. In an iOS simulator, WebKit's log (`subsystem == "com.apple.WebKit"`) must show no `setting category = AmbientSound`.
