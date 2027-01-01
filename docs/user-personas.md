# Who uses Hifz Helper, and how

Four people use this app, and often they are the same person at different times of the day. Each has a goal, a path through the screens and something that must not go wrong. Use this page to decide where a feature belongs, and whether a change helps one of them at the cost of another.

| Persona | Wants to | Sound | Main controls |
| :-- | :-- | :-- | :-- |
| [Reader](#the-reader) | Read the Quran | Off | Surah, Text and appearance, Focus |
| [Listener](#the-listener) | Hear chosen ayahs | On, often with the phone locked | Range, Play, reciter, playlists, offline |
| [Hafiz](#the-hafiz) | Memorize by repetition | On, for a long time | Repeat, speed, Memorize |
| [Reviser](#the-reviser) | Know what is solid and fix what is not | Mostly off | Memorized, Revise, word and letter marks, To revise, Backup |

## The reader

Reads without listening: a page after prayer, a surah on Friday, or a juz a day.

**Path**

1. Open the app, where the last surah is still there.
2. Pick another surah if needed, by name, number or meaning.
3. Read, as a list with a translation or as printed mushaf pages.
4. Tap Focus to hide the controls.

**Must hold**

- Nothing plays and no recitation downloads until Play is pressed.
- The text works offline, and never jumps while it is read.
- On mushaf pages, reading on into the next surah takes the surah field along.
- Text size, layout, script and dark mode are remembered.

**Not there yet:** a note of how far they got in a daily reading, and a way to go straight to a page or juz while reading.

## The listener

Picks ayahs and listens: in the car, on a walk, or before sleep. The phone is usually locked or in a pocket.

**Path**

1. Choose ayahs, with From and To or by tapping the first and last one. Or choose a playlist or a juz.
2. Choose a reciter, once.
3. Press Play and put the phone away.
4. Use the lock screen, headphones or car to pause and to move between ayahs.

**Must hold**

- The sound goes on with the screen locked. See "Web audio on a locked phone" in [CLAUDE.md](../CLAUDE.md).
- The lock screen names the ayah that is playing.
- A saved surah plays with no connection.
- While it plays, a tap on an ayah moves there. While it is stopped, a tap only selects.

**Not there yet:** a sleep timer, and going on to the next surah by itself.

## The hafiz

Memorizes by hearing the same ayahs many times. There are two ways, and the app serves both.

**Passively**, with the recitation in the background:

1. Choose a short range.
2. Open Repeat and set the range to "Until I stop".
3. Press Play, and go on with something else.

**Actively**, reciting along and then alone:

1. Set each ayah to repeat, for example 3 times, and the whole range 5 times.
2. Follow the text while it plays.
3. Switch to Memorize, which hides the ayahs.
4. Recite one, then show it to check.

**Must hold**

- Pausing and going on keeps the place and the count of repeats.
- Changing the repeats does not stop the recitation.
- A hidden ayah keeps its space on the screen, and its translation is hidden too, so nothing prompts the memory.

**Not there yet:** a silent gap after each ayah to recite it back, and speeds below 1×.

## The reviser

Keeps a record: what is memorized, what needs revision, and exactly which words or letters go wrong. They may recite to themselves, or mark for a child or a student.

**Path**

1. Open Memorize on a surah, a juz or a revision playlist.
2. Recite an ayah, then show it.
3. Mark it **Memorized** or **Revise**.
4. Tap a word that was wrong. Hold it to choose the letter or the haraka.
5. Come back later and tap ↻, beside Show all. It lists everything marked Revise and every mistake, in all surahs.
6. Tap an ayah there. It opens hidden, ready to recite.
7. Now and then, back up: **Text and appearance → Back up or restore**.

**Must hold**

- The marks are the most valuable thing on the device. An update, a damaged setting or a reset of the settings never loses them.
- Marking an ayah Memorized clears its mistakes, and Undo brings them back.
- A mark belongs to the ayah, so it shows wherever that ayah does.
- Restoring a backup only adds. Where an ayah is marked differently in the backup, the reader chooses which stays.

**Not there yet:**

- Backups are made by hand, so marks made since the last one can still be lost, and two devices do not follow each other. That would need accounts and a server. After 30 new marks, To revise suggests a backup.
- Marks have no date, so the app cannot say what is due for revision.

## Everyone, the first time

A new reader does not know what the icons mean. The tour opens the first time the app is used. It is hands-on: the reader taps the real buttons, and the surah, mushaf and reciter they pick on the way are kept. It has five parts, Read, Listen, Words, Memorize and Plan, and any part can be skipped. Its last card shows where to find it again: **Text and appearance → Take the tour**. Someone who used the app before the tour existed is not interrupted by it.

When a control is added or moved, update its step in `src/components/tour/tourSteps.ts`.

## How this is tested

`src/components/journeys.test.tsx` goes through the app as each of the four. When a path on this page changes, change its test too.
