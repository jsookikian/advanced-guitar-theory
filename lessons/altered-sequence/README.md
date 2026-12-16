# Lick Study: Altered Sequence

A sequence down A altered over A7(alt), across all six strings, taught in root position (frets 4 to 8, the R on string 6 at fret 5). Source: `src/lessons/altered-sequence/` (`lesson.tsx` for the words, `lick.ts` for the notes and the shapes, `main.tsx`); the screen is the shared Lick engine in `src/shared/lick/`. Built page `lessons/altered-sequence/index.html` + `app.js` (committed). All text and diagrams are our own.

## The line

Jordan's sequence, every move counted in notes of the scale (A B♭ C D♭ E♭ F G), not frets. A cell is four notes: a start, up a 4th, down a 3rd, down a 3rd. One scale step down from the cell's last note is the next start, so the starts fall by 3rds and every note of the scale starts one cell. Seven cells, straight 16ths, a cell a beat; the last note is held to fill two bars. No resolution: it loops over A7(alt).

Jordan wrote it at frets 9 to 13 from the ♯9 (C, string 2 fret 13; `SOURCE` in `lick.ts`). That top note is above root position, so the lesson teaches the same sequence a scale step lower, in root position: from the ♭7 (G, string 2 fret 8) down to the R on string 6 fret 5. Its cells start G E♭ C A F D♭ B♭ (♭7 ♭5 ♯9 R ♭13 3 ♭9), and the three falling notes of each are a triad of the scale played from the top: F D♭+ B♭- G° E♭ C- A° (the triads of B♭ melodic minor).

## Sequence A and Sequence B

The starts fall by 3rds, so they skip every other note. In root position Sequence A starts on the ♭7 (G, string 2 fret 8): ♭7 ♭5 ♯9 R ♭13 3 ♭9. Sequence B is the same line one scale step lower, from the ♭13 (F, string 2 fret 6): ♭13 3 ♭9 ♭7 ♭5 ♯9 R, the starts Sequence A skips. Same seven cells, in a new order. In every shape B uses the same hand position as A. Its next note would fall below the position, so B stops a note early: 27 notes, the last cell three notes, its last note held (the ♭9 on string 6 fret 6 in root position). `alt.lick` and `alt.groups` give the engine B's own notes and pieces (`LICK_B`, `GROUPS_B`). Tabs over the board switch between them (`alt` in the Lick config, `LOWER` in `lick.ts`).

## Shapes

Seven shapes, numbered up the neck from root position, each starting one scale note higher: G 4-8 (Shape 1, root position, the home shape the Scale and Lick steps show; its ♭5 is on string 3 fret 8, not string 2 fret 4, so the hand stays at frets 5-8 apart from the 3 on string 5 fret 4), A 6-10, B♭ 8-12, C 9-13 (Shape 4, the line as written), D♭ 11-15, E♭ 13-17, F 14-18 (the F shape at frets 2-6, an octave up, so the set starts at root position). Shapes 1 to 3 are an octave below the written line. No position has more than three scale notes on a string (four is too many to teach from); no note of either sequence falls outside its position.

## Steps

| # | Chip | Beats | Teaches |
|---|---|---|---|
| 1 | Scale | 6 | The scale in root position, frets 5-8, root on string 6 fret 5, the 3 on string 5 fret 4 (all, chord tones, altered notes, which with the ♭7 are E♭ major pentatonic); up a 4th diatonically (♭7 R ♭9 ♯9, numbered; from the ♭5 it is a tritone); the cell and its F triad |
| 2 | Lick | 8 | The whole line, then built up cell 1 to cell 7 (earlier cells stay half lit, `buildUp`), each with its intervals and its triad (own words for each sequence) |
| 3 | Shapes | 7 | Each shape: start, end, frets |
| 4 | Explore | 1 | Shape tabs, Sequence A / B, arrows, and how to make your own cells |

Scale beats that walk a line light only those notes (`at`), numbered, and Hear plays them; `frets` can show the scale somewhere other than the home shape. The pieces are named `cell 1` to `cell 7` (`pieceNames`) and the chunk chips are numbered by cell.

## Tests

- `tests/altered-sequence-theory.js`: the frets as given, pitches and intervals, each cell up a 4th and down two 3rds in scale steps, each start one step below the last note and a 3rd below the last start, the triads, the rhythm, root position as the home shape (starts, ends on the R), Shape 4 as written, Shape 7 as the F shape an octave up, and every shape (start note, frets, span, one place per pitch, no octave moves), three notes per string at most, and Sequence B (one step lower in each position, 27 notes inside the position, ending on the ♭9 in root position, its starts interleaving with A's).
- `tests/metadata.js`: the share card (`share.png`, made with `ONLY=altered-sequence` by `tests/make-share-cards.js`; `card.lick` names the lick lesson).
