# Chord Study: Quartal Voicings

The fourth lesson of the Advanced Guitar Theory site. Source: `src/lessons/quartal-chords/` (`lesson.tsx`, `theory.ts`, `main.tsx`); built page `lessons/quartal-chords/index.html` + `app.js` (committed). It reuses the shared Drop `Board` (it only draws `Voice[]`), the sus lesson's screen layout, and `ui`, `notation`, `pip`, `Tutorial`, `share` and `audio`. All text and diagrams are our own.

## What it teaches

A quartal chord here is four notes of the mode, each a scale 4th above the one below (scale steps 1, 4, 7, 3 from the bottom note). In A Dorian there are seven of them, one per degree; six are all perfect 4ths except the one that contains the tritone C to F♯ (at the bottom, in the middle or at the top, depending on the chord).

The lesson follows how Jordan plays them on the top four strings, as fret shapes:

| Shape | Notes | Frets (strings 6 to 1) |
|---|---|---|
| 1st ("root position") | G C F♯ B | x x 5 5 7 7 |
| 2nd | A D G C | x x 7 7 8 8 |
| chromatic passing chord | B♭ E♭ A♭ D♭ | x x 8 8 9 9 |
| 3rd | B E A D | x x 9 9 10 10 |
| then | C F♯ B E, D G C F♯, E A D G, F♯ B E A, G C F♯ B an octave up | x x 10 11 12 12, 12 12 13 14, 14 14 15 15, 16 16 17 17, 17 17 19 19 |

The chromatic chord is the second shape slid up one fret (all perfect 4ths, so the whole shape moves). It is taught as an idea in the Vamp step, between Shape 2 and Shape 3, not in the Walk. `theory.ts` computes every grip from the key; the frets above are what the A Dorian test pins. The lesson never prints fret strings like "x x 5 5 7 7"; they are only in this table and the tests.

## Steps

| # | Chip | Beats | Teaches |
|---|---|---|---|
| 1 | Stack | 7 | Two words-only beats say why: quartal chords are ambiguous (no 3rd, neither major nor minor), the open modal sound of jazz like Bill Evans on So What, used as chord stabs in a vamp; one shape fits over many bass notes, and the Naming step shows it. Then opens on the whole A Dorian scale in one position (frets 4 to 8, all seven notes, root red; one fret below the chord so the 6 and the 2 sit on the D and G strings). Then the first chord is picked out of it note by note with the rest of the position greyed out behind: G (the ♭7), a 4th up to C, another to F♯ (the tritone), one more to B. Ends on x x 5 5 7 7. The scale dots never move between these beats (`scaleBox` in `theory.ts`); only their brightness changes |
| 2 | Walk | 7 | Slide every note up to the next note of the scale, Shape 1 to Shape 7 and back to Shape 1 an octave up; the tritone's place is named on the shapes that have one. The CAGED shape of the scale that holds each chord is greyed in behind it |
| 3 | Vamp | 5 | Shape 1 and Shape 2 over a low A (Hear it plays the A pedal), then the chromatic idea (Shape 2 slid up a fret, then Shape 3), then Shape 6: what each sounds like against the root |
| 4 | Naming | 8 | Opens by saying the names barely matter when you play these as chord stabs in a vamp. Then a shape (Shape tabs, starts on Shape 1, G C F♯ B) is named over each of the seven notes of the mode in the bass (Bass tabs: A to G). Shape 2 (A D G C) gives Am7(11), Bm7(♭9,♭13), C6(9), D7sus4, Em7(11,♭13), F♯m(♭5,♭9,♭13), Gsus4(add9). The dots and the red root are counted from the bass note; its lowest root in the scale shape is a dashed red ring (a chord note's own dot is solid and haloed). Hear it plays that bass low |
| 5 | Explore | 1 | String set tabs, Shape tabs, Bass note tabs (a note of the mode, the key's own note to start: the chord is named over it and the dots are counted from it), arrows up and down the neck, Names / Intervals. Changing string set keeps the chord and lands on the nearest pitch |

The dots are labelled by interval from the key's root (A is the red R), so G C F♯ B reads ♭7 ♭3 6 2. The title is the shape's number, in order up the mode from the first one ("Shape 1" is G C F♯ B; "Chromatic" for the passing chord). The grey scale behind every chord is the CAGED shape that holds it (`cagedWindow` in `theory.ts`: five-fret windows that start -3, -1, +1, +4 and +6 frets from where the parent major's root sits on the low E string; 4-8, 7-11, 9-13, 12-16, 14-18 in A Dorian), with each pitch drawn once.

## Decisions worth knowing

- Names: the chords are titled "Shape 1" to "Shape 7". Chord names appear only when a bass note is picked (Naming and Explore), and the Naming step prefaces them as unimportant when vamping. They come from `chordSuffix` in `theory.ts`, a rule-based namer on the semitones above the bass (quality, 6th/7th, sus, extensions), so it works for every shape, bass note and key.
- The walk starts at Shape 1 (xx5577, the 7th-degree chord), the shape Jordan calls root position, not on the A chord. A walk is cut short where the neck runs out (keys that start high).
- Explore lists every quartal chord of the mode on the chosen strings with no open string; the chromatic chord is only in the Walk.

## Tests

`node tests/quartal-theory.js` (no browser): all 12 keys and the three string sets: four notes of the mode, each a 4th apart, fretted on four neighbouring strings within two frets of each other, names match pitches, the walk starts on the 7th degree, the chromatic chord is the shape slid one fret and lands one fret below the next, every grip sits inside its CAGED shape and the scale box shows each pitch once, and the A Dorian walk matches the table above.

Not yet written for this lesson: the browser tests the Drop lessons have (circles, constant height, overflow at 320, share PNG, fonts). Constant card height, no sideways scroll and the phone fit (every step, no scroll at 390x700) were checked by hand; see the Quartal Voicings section of `LESSON-AUTHORING.md` for what Jordan's iPhone showed. `chordSuffix` has no test yet (brute force it over shapes and bass notes).
