# Hifz Helper

## Web audio on a locked phone

The web player must keep sounding while the phone is locked. That took a lot of trial and error to get working, so treat it as protected behaviour:

- **The merged file stays.** `buildConcatenatedAudio.ts` merges ayat into one audio file, so playback never stops between tracks. Phones stop a locked page that changes its audio source for every ayah. Ask the user before changing how merging works or how long a piece is (`chunks.ts`).
- **Android: playback never looks finished until the listener stops it.** Chrome drops its media service when an `<audio>` ends, Android 17 refuses to restart it on a locked phone, and then mutes the page while `currentTime` keeps advancing. `useAndroidKeepAlive.ts` loops silence beside the recitation to prevent that. Pause the silence before the recitation, or the lock-screen controls disappear.
- **iOS: decode through `OfflineAudioContext`.** An `AudioContext` opened during playback switches iOS from its media session to an ambient one, which a locked iPhone mutes in the same way.
- **Playback logic runs on timers and audio events.** A locked phone draws no frames, so anything in `requestAnimationFrame` stops. Repeating each ayah (`useAudioElementEvents.ts`) failed that way.

After changing anything under `src/components/hooks/quranPlayer/` or `useWebQuranPlayer.ts`, check with the screen locked, since unit tests and desktop browsers can't show these failures: a range longer than 20 ayat past the end of its first piece, a short range on repeat, each ayah repeated across the end of a piece, and pause then play from the lock screen.

- **Android 17+ emulator:** detach DevTools before locking. `adb logcat` must show no `startForegroundService() not allowed` for Chrome, and `adb shell dumpsys audio` no new `AudioHardening` line. The emulator only logs the mute; it stays audible.
- **iOS simulator:** WebKit's log (`subsystem == "com.apple.WebKit"`) must show no `setting category = AmbientSound`.
