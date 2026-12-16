# Lick Study: Altered Dominant

An altered line from the middle of Robben Ford's solo on "Help the Poor", over A7(alt) resolving to D-7. Source: `src/lessons/altered-lick/` (`lesson.tsx` for the words, `lick.ts` for the tab and the shapes, `main.tsx`); the screen is the shared Lick engine in `src/shared/lick/`. Built page `lessons/altered-lick/index.html` + `app.js` (committed). All text and diagrams are our own.

## The lick

Transcribed from Jordan's tab at frets 5 to 8 on strings 4 to 1 (`SOURCE` in `lick.ts`): a two-16th pickup, a bar of 16ths over A7(alt), then four 16ths and a half note over D-7 ending on its root. Every note over A7 is in A altered (R ♭9 ♯9 3 ♭5 ♭13 ♭7, the notes of B♭ melodic minor). The written-out transposition Jordan also sent (`WRITTEN_UP`, frets 13 to 17) is the same A7 bar two notes down the scale and an octave up; the test checks that note for note.

## Shapes

Seven shapes, one per note of the scale, all on strings 4 to 1 (D to high E), each in one hand position with each pitch in one place. Shape n moves the whole lick n - 1 notes up its scales: the A7(alt) bar through the altered scale, the D-7 bar through D natural minor (the key's one flat); the chromatic approach into D-7 stays a half step below the note it leads to. Frets: 5-8, 5-9, 8-11, 9-13, 11-15, 13-17, 14-18; they land on D-7's R, 9, ♭3, 11, 5, ♭13, ♭7. Shape 6's A7 bar is the written transposition.

## Steps

| # | Chip | Beats | Teaches |
|---|---|---|---|
| 1 | Scale | 6 | Where the lick comes from; the chord tones R 3 ♭7; the altered notes (both 9s, ♭5 and ♭13); with the ♭7 they are E♭ major pentatonic; the seven notes as B♭ melodic minor; where the tension goes on D-7 |
| 2 | Lick | 7 | The whole lick first, then the pickup, beats 1 to 4 and the D-7 bar, numbered in playing order |
| 3 | Shapes | 7 | Each shape: where it starts, its frets, where it lands on D-7 |
| 4 | Explore | 1 | Shape tabs, arrows up and down the neck, Names / Intervals |

On the board, notes over A7 are named from A (the only red root); notes played only over D-7 are dotted rings named over D; grey rings are scale notes the shape does not use. Under the board: chunks (tap a beat, drag across beats), the note walker (‹ › and a slider, the current note ringed), Hear it (from the ringed note), Loop (always the whole chunk), Tempo (20 to 140 bpm, live, remembered) and Click (metronome volume, remembered).

## Tests

- `tests/altered-lick-theory.js`: the transcription (pitches, intervals, rhythm, ends on D), moving through the scales, the written transposition, and every shape (frets, start notes, landings, strings 4 to 1, span, no octave moves, one place per pitch).
- `tests/metadata.js`: the share card (`share.png`, made with `ONLY=altered-lick` by `tests/make-share-cards.js`).
