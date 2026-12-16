# Lick Study: Altered Sequence

A sequence down A altered over A7(alt), across all six strings at frets 9 to 13. Source: `src/lessons/altered-sequence/` (`lesson.tsx` for the words, `lick.ts` for the notes and the shapes, `main.tsx`); the screen is the shared Lick engine in `src/shared/lick/`. Built page `lessons/altered-sequence/index.html` + `app.js` (committed). All text and diagrams are our own.

## The line

Jordan's sequence, every move counted in notes of the scale (A B♭ C D♭ E♭ F G), not frets. A cell is four notes: a start, up a 4th, down a 3rd, down a 3rd. One scale step down from the cell's last note is the next start (B♭ to A is a half step, the other joins are whole steps), so the starts fall by 3rds: C A F D♭ B♭ G E♭, every note of the scale once. Seven cells, straight 16ths, a cell a beat, from string 2 fret 13 down to string 6 fret 9; the last note (D♭, the 3) is held to fill two bars. No resolution: it loops over A7(alt).

It is two sequences at once: the falling 3rds inside each cell, and the cells falling by 3rds. The three falling notes of each cell are a triad of the scale played from the top: B♭- G° E♭ C- A° F D♭+ (the triads of B♭ melodic minor).

## Shapes

Seven shapes, one per scale note, each on all six strings in one hand position with each pitch in one place. Shape n starts the sequence n - 1 notes higher (`transposeIn`). Shapes 1 to 4 climb (frets 9-13, 11-15, 13-17, 14-18); Shapes 5 to 7 are an octave down (4-8, 5-9, 7-11), so they stay on the neck and climb back to Shape 1.

## Steps

| # | Chip | Beats | Teaches |
|---|---|---|---|
| 1 | Scale | 6 | Same scale, one idea down it; scale steps not frets; the cell; the triad in it; the next cell; two sequences |
| 2 | Lick | 8 | The whole line, then cell 1 to cell 7, each with its intervals and its triad |
| 3 | Shapes | 7 | Each shape: start, end, frets |
| 4 | Explore | 1 | Shape tabs, arrows, and how to make your own cells |

The pieces are named `cell 1` to `cell 7` (`pieceNames` in the config) and the chunk chips are numbered by cell.

## Tests

- `tests/altered-sequence-theory.js`: the frets as given, pitches and intervals, each cell up a 4th and down two 3rds in scale steps, each start one step below the last note and a 3rd below the last start, the triads, the rhythm, and every shape (start note, frets, span, one place per pitch, no octave moves).
- `tests/metadata.js`: the share card (`share.png`, made with `ONLY=altered-sequence` by `tests/make-share-cards.js`; `card.lick` names the lick lesson).
