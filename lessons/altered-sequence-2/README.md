# Lick Study: Altered Sequence 2

A second sequence down A altered over A7(alt), from notes 8 to 13 of the first altered lick, taught in root position (frets 4 to 8, the R on string 6 at fret 5). Source: `src/lessons/altered-sequence-2/` (`lesson.tsx` for the words, `lick.ts` for the notes, rhythm and shapes, `main.tsx`); the screen is the shared Lick engine in `src/shared/lick/`. Built page `lessons/altered-sequence-2/index.html` + `app.js` (committed). All text and diagrams are our own.

## The line

The cell is notes 8 to 13 of the first altered lick: ♯9 ♭7 ♯9 R ♭13 ♭5 (C G C A F E♭, string 1 fret 8 to string 3 fret 8). Counted in notes of the scale: down a 4th, back up, down a 3rd, a 3rd and a step; notes 3 to 5 are a triad of the scale from the top. It takes turns with a cell that leaps a 3rd: down a 3rd, back up, down a step, a 3rd and a 3rd (the second is ♭7 ♭5 ♭7 ♭13 3 ♭9). Each cell starts a 4th below the last, so the starts fall by 4ths: ♯9 ♭7 3 R. Four cells, from string 1 down to string 6, ending on the ♯9 at string 6 fret 8. Each cell holds a triad of the scale from the top (notes 3 to 5 of the 4th cell, 4 to 6 of the 3rd cell): F, B♭-, G°, C-. No resolution: it loops over A7(alt).

It follows the first altered lick, so there is no Scale step (the engine leaves it out when `scale` is not given): the lesson opens on the line.

## Rhythm

"Ba ba-da-da-da-da": each cell is a 16th, a 16th rest, five 16ths and a 16th rest, so a cell fills half a bar and the four cells make two bars, the last note held to the end.

## Sequence A and Sequence B

Sequence B is the line one scale step lower, from the ♭9 (string 1 fret 6): its cells start ♭9 ♭13 ♯9 ♭7, a step below Sequence A's. Its last two cells are Sequence A's first two an octave lower, ending on the ♭9 at string 6 fret 6. It fits every hand position as it is.

## Shapes

Seven shapes, numbered up the neck from root position, each starting one scale note higher: ♯9 4-8 (Shape 1, root position, the home shape; its ♭5 is on string 3 fret 8), 3 6-10, ♭5 8-12, ♭13 9-13, ♭7 11-15, R 13-17, ♭9 14-18. The same hand positions as the first sequence. At most three notes on a string, in the line and in its scale box.

## Steps

| # | Chip | Beats | Teaches |
|---|---|---|---|
| 1 | Lick | 5 | The whole line, then built up cell 1 to cell 4 (earlier cells half lit), each with its moves and its triad (own words for each sequence) |
| 2 | Shapes | 7 | Each shape: start, end, frets |
| 3 | Explore | 1 | Shape tabs, Sequence A / B, arrows, and how to make your own |

## Tests

- `tests/altered-sequence-2-theory.js`: cell 1 is notes 8 to 13 of the first lick, pitch for pitch and (in root position) fret for fret; the cells take turns, the 4th leap then the 3rd leap, each starting a 4th below the last, and cell 2 is ♭7 ♭5 ♭7 ♭13 3 ♭9; the triads; the rhythm (a cell every half bar, two bars); every shape (start note, frets, span, all six strings, one place per pitch, three notes a string) and Sequence B in each.
- `tests/metadata.js`: the share card (`share.png`, made with `ONLY=altered-sequence-2` by `tests/make-share-cards.js`).
