# The game's music

A caper film's score played by a mediaeval band, made entirely by code: the tunes, the players and the instruments' sounds. Ed, 2026-12-27: "Let's have a builder make some mediaeval heist music". The brief is on [issue #94](https://github.com/edsaperia/castle/issues/94#issuecomment-8109211359).

**So far:** three themes to choose from, on `music.html`. The castle itself has no music yet; the theme Ed picks goes in next, following the heist's plan.

There are no recordings or samples. The tunes were written for this game and quote no other.

## The three themes

| Theme | Mode and metre | Led by | What it is |
|---|---|---|---|
| **On Soft Paws** | D Dorian, four to the bar, lazily swung | lute | The tiptoe. The bass creeps down by the smallest steps (d, c, b, b♭, a), fingers snap on the back of the beat, and the lute comes in late |
| **Nimble Fingers** | G Mixolydian, six quick steps to the bar | recorder | The dance. An *estampie*: each tune is played twice, with an open ending and then a closed one. Then a *hocket* up the stairs, a silence, and a run for it |
| **The Crooked Stair** | E Phrygian, seven to the bar (2 + 2 + 3) | bombard | The limp. A grumbling low reed over a step that always lands late |

Each begins with two to four players, ends with the whole band, and stops dead before it goes round again.

## In the heist: tension and the crew's tunes

Ed, 2026-12-27: "It should have a few different levels of tension depending how far ahead/behind you are and maybe themes for each character". `music.html` plays each theme this way under *Play the heist*, with a slider from ahead to behind. In `src/music/game/`:

- **Eight bars go round**, on one bass and one set of chords. Over them the fox has a tune on the lute (sly and smooth) and the mouse one on the recorder (quick, nervous, in small steps). Either can take over at any bar, and both fit together. The bat's and the dachshund's follow once a theme is picked (`tunes.ts`).
- **Five levels** (`tension.ts`), whose edges are shares of the time that blows the plan (`HEIST.blownAfter`, 30 s now), so they move with it:

| Level | From | Pace | What changes (`atLevel.ts`) |
|---|---|---|---|
| Swagger | ahead by more than 15 s | 0.97 | the tune full of ornaments, the drums light |
| On plan | up to 15 s ahead | 1 | as written |
| Slipping | 5 s behind | 1.06 | busier drums, the bass's steps doubled, each phrase broken off early |
| Nearly blown | 15 s behind | 1.13 | scraps of the tune over a fast drum and a drone that climbs |
| Blown | 30 s behind | 1.27 | two bars in which it all falls down, then the whole tune at a scramble |

- The levels are made from the written tunes **by rule**, so a new character's tune can be played at every level without writing it five times.
- **A change waits for the bar line** and carries on from the same place in the eight bars. Coming back down needs 2 s past the edge, so it does not flicker (`programme.ts`).

## From tune to sound

| Part of `src/music/` | What it is |
|---|---|
| `themes/`, `themes.ts` | The tunes and parts, written by hand as short text (`notation.ts` says how to read it): `-:1 a4':1 d5>:2` is a rest, a short a and an accented d. Every bar has to add up, or it is refused |
| `theme.ts` | What a theme is: its mode, its added notes, its metre, speed and swing, and its **sections**, each with a part for whoever plays in it |
| `pitch.ts` | Pitches, in Pythagorean tuning: every fifth is pure, so tunes sit still over a drone |
| `band.ts` | The 14 players: range, loudness, seat (left to right), share of the room, and how loosely they keep time |
| `perform.ts` | A theme and a seed to a **performance**. The seed chooses the ornaments and the drums' extra strokes, and how each player strays from the beat by a few thousandths of a second. It never changes the tune |
| `sound/` | The instruments. `plucked.ts` adds up a string's overtones, each as strong as the place it is plucked allows and dying at its own speed, through a body. `sustained.ts` has bows, breath, reeds and the wheel: a source that repeats at the note's pitch, shaped by the body or bore, never quite still. `drums.ts` has skins, discs and snaps. `room.ts` is a small stone hall |
| `player.ts`, `soundWorker.ts` | Plays in the browser a bar at a time, asking before each what comes next. The sounds are made on another thread, in the order they are needed, and handed to the browser's mixer just before they are due. A part can be brought in or taken out softly |
| `solos.ts` | A phrase for each player alone |
| `mix.ts`, `measure.ts` | The same mix as a file, and what can be measured of it. No page loads them |

**Added notes:** a theme may use a note from outside its mode only if it is listed with its reason, as mediaeval singers added them (*musica ficta*): c♯ leading up to d, b♭ falling to a.

**On a phone:** sound starts only after a tap, stops while the page is hidden, and plays even when the phone is on silent. A phone's speaker gives little below 200 Hz, so the bass and drums are made to be heard by their overtones. A theme's sounds take 23 to 32 MB while it plays; the heist's, with every level ready, 22 to 36 MB.

## Checking it without ears

It was made by an agent that cannot hear. Nothing here says that it *sounds* good, only that it measures as it should:

- `test/music.test.ts`: every note is in the mode or a listed added note, and within its instrument's reach; the same seed gives the same music; the tune survives any seed; each instrument is in tune, starts and ends in silence, and has the overtones its kind has; the themes are equally loud (about -17.5 LUFS) with 2 dB of room above; the tune stands out of the band; it goes round without a seam.
- `test/musicGame.test.ts`: the fox's and the mouse's tunes never sound a semitone apart from each other or from the bass, at any level; each level is busier than the one before; changes come at the bar and the collapse comes once; every level is about as loud as the rest.
- `node test/music/heist.ts <folder> <theme> [seed]` makes files of the characters and of the way through the levels.
- `node test/music/render.ts <folder> [seed] [theme or all] [parts]` makes the WAV files and prints the loudness of each section and part.
- `node test/music/instruments.ts` prints each instrument's loudness, overtones and decay.
- `node test/browser/music.ts [folder for pictures, or -]` plays the built page in a real browser and measures what comes out. CI does not run it.
