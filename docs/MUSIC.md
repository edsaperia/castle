# The game's music

A caper film's score played by a mediaeval band, made entirely by code: the tunes, the players and the instruments' sounds. Ed, 2026-12-27: "Let's have a builder make some mediaeval heist music". The brief is on [issue #94](https://github.com/edsaperia/castle/issues/94#issuecomment-8109211359).

The castle plays *On Soft Paws* during a heist (Ed, 2026-12-27, for now: he had not yet listened). The other two themes are kept, and all three can be heard on `music.html`.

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

- **Eight bars go round**, on one bass and one set of chords. Over them each of the crew has a tune on their own instrument: the fox's on the lute (sly and smooth), the mouse's on the recorder (quick, nervous, in small steps), the bat's on the vielle (long notes and sudden drops) and the dachshund's on the bombard (low, dogged, dignified). Any can take over at any bar, and any of them fit together. *On Soft Paws* has all four; the other themes have the fox's and the mouse's (`tunes.ts`).
- **Five levels** (`tension.ts`), whose edges are shares of the time that blows the plan (`HEIST.blownAfter`, 30 s now), so they move with it:

| Level | From | Pace | What changes (`atLevel.ts`) |
|---|---|---|---|
| Swagger | ahead by more than 15 s | 0.97 | the tune full of ornaments, the drums light |
| On plan | up to 15 s ahead | 1 | as written |
| Slipping | 5 s behind | 1.06 | busier drums, the bass's steps doubled, each phrase broken off early |
| Nearly blown | 15 s behind | 1.13 | scraps of the tune over a fast drum and a drone that climbs |
| Blown | 30 s behind | 1.27 | two bars in which it all falls down, then the whole tune at a scramble |

- **The last nine seconds** of the countdown, after its warning at ten, have a knock each, on wood and skin, in time with the bar; the last three with the drum's rattle and a low note (`knockAt`).
- The levels are made from the written tunes **by rule**, so a new character's tune can be played at every level without writing it five times.
- **A change waits for the bar line** and carries on from the same place in the eight bars. Coming back down needs 2 s past the edge, so it does not flicker (`tension.ts`).

## In the castle

`heistMusic.ts` watches the heist (`src/heist/play.ts`) from outside, once a picture, and says what the band should play. Without a heist there is no music. The one being played as (*Play as*) has the tune.

| Where the heist is | Scene (`game/scenes.ts`) | What is heard |
|---|---|---|
| before the gate | *The road* | a drone, and one player who thinks about it between phrases |
| the clock running | the five levels | as above, by how far behind the plan |
| in the crown room for the last beat | *The crown room* | a hush: no drum and no tune, only something that glitters. Not when nearly blown |
| the plan blown | *It all falls down* | the collapse, over the scramble and the guard's hand on the collar, and the band stops dead as the picture does (`stops`). A blown plan is over in some four seconds (#161), which the two bars outlast, so the chase at a scramble is no longer reached; should they ever end first, it is the chase that follows, never the finale (`isBlown` on `HeistToHear`) |
| done | *Done* | everyone's tune at once with the whole band, twice round, then nothing |

- **What comes next** is decided bar by bar in `game/score.ts`.
- **Cues** (`game/cues.ts`) are short sounds that begin on the next step of the bar and take their notes from what the bass has there. The music itself plays *taken* and *beat done*. The page plays the rest, by `heistMusic.cue(name)`, as the heist tells of them: *stage done* and *wrong way* (`heist-cue`), and one for each film cut: *wipe*, *iris* and *straight cut* (`heist-cut`).
- **At a cut between the crew** one thing is heard at a time: the cut's own cue as it begins, in place of *beat done*, and then the next one's tune from the next bar. Something taken is always heard, and nearly always with a straight cut, whose drum falls under its first note. `node test/music/cuts.ts <folder>` makes a file of a heist's cuts.
- **Still to come, with those parts of the heist:** a lift for each round, a held moment at the offer between rounds, and music for the way out. Each is a scene to add: its theme in `scenes.ts`, and when it is heard in `score.ts`.
- **In the cog:** *Music, in a heist* and its volume, kept on the device under `castle music`. While Fox speaks it goes down by 9 decibels ([NARRATOR.md](NARRATOR.md)).
- **On a phone:** nothing is made, and no sound asked for, until a heist is on and the page is tapped. It keeps quiet when an iPhone's silent switch is on, and stops while the page is hidden. The sounds are made on another thread and take about 40 MB, those of the darker instruments at half the browser's sampling rate.

## The opening: the tavern and the flight

Whoever shows the tavern and the flight says so to `heistMusic.opening` (`heistMusic.ts`), and the music (`game/opening.ts`) does the rest. `tavern.html` plays the first of them.

| Call | When | What is heard |
|---|---|---|
| `tavern({ flight })` | the tavern is shown | the theme as a small band in the corner would play it: slow, swung and ornamented, dull and from the left. The lute leads, then the recorder, the vielle, and the lute with the bombard, round and round. Under it the fire, on the right, and a few people talking. It is all made at once, and heard from the first tap |
| `candleOut()` | the candle is blown out | a breath, and the band stops dead. The fire goes on |
| `cough()` | they are back at the table with a plan that will not do | somebody coughs |
| `flight(seconds)` | the flight begins | everybody runs up the scale as the band comes out of its corner, then the tune by the whole band. **Its last hit falls just as the fox is on the wall**, 7 to 12 s on. Give `tavern` the same length, or its sounds have to be made as it starts |
| `landed()` | the fox is on the wall, or the flight was skipped | nothing more, or straight to the hit; then the road, and the heist's music takes over with no gap |
| `end()` | the tavern is left with no heist | it dies away |

- **The corner** is an effect on the whole band (`PLACES` in `player.ts`): nothing above 1,900 Hz, quieter, and from one side.
- **The fire and the voices** are loops of 17 and 23 s made by code (`src/sounds/air.ts`). The voices are in the next room, dulled by the wall, for nobody but the crew is in this one ([TAVERN.md](TAVERN.md)). The voices are six people whose vowels and pauses are drawn by chance, so no word is ever said. They have the *Sounds* switch, not the music's ([SOUNDS.md](SOUNDS.md)).
- **One way out:** `src/sounds/speaker.ts` holds the page's only sound context, for the music and everything else, and opens it at the first tap. The tavern, the flight and the castle have to be on one page, or the sound breaks between them.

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

**On a phone:** sound starts only after a tap, and stops while the page is hidden. On `music.html` it plays even with the silent switch on. A phone's speaker gives little below 200 Hz, so the bass and drums are made to be heard by their overtones. A theme's sounds take at most some 30 MB there.

## Checking it without ears

It was made by an agent that cannot hear. Nothing here says that it *sounds* good, only that it measures as it should:

- `test/music.test.ts`: every note is in the mode or a listed added note, and within its instrument's reach; the same seed gives the same music; the tune survives any seed; each instrument is in tune, starts and ends in silence, and has the overtones its kind has; the themes are equally loud (about -17.5 LUFS) with 2 dB of room above; the tune stands out of the band; it goes round without a seam.
- `test/musicGame.test.ts`: the fox's and the mouse's tunes never sound a semitone apart from each other or from the bass, at any level; each level is busier than the one before; changes come at the bar and the collapse comes once; every level is about as loud as the rest.
- `test/heistMusic.test.ts`: every scene for each of the crew is in the mode, in reach and as loud as it should be; what follows what; the cues are never a semitone from the bass; and what the heist's clock makes the band do.
- `test/opening.test.ts`: the flight's last hit is on time for any length and nothing comes after it; the corner is small and dull; the fire crackles, the voices murmur, and both go round without a seam.
- `node test/browser/opening.ts` plays the opening through on the built `tavern.html`.
- `node test/music/castle.ts <folder>` makes files of the opening, a whole heist, the crew's tunes and the cues.
- `node test/browser/heistMusic.ts [folder for pictures, or -] [short]` plays a heist through in the real castle and measures what is heard.
- `node test/music/heist.ts <folder> <theme> [seed]` makes files of the characters and of the way through the levels.
- `node test/music/render.ts <folder> [seed] [theme or all] [parts]` makes the WAV files and prints the loudness of each section and part.
- `node test/music/instruments.ts` prints each instrument's loudness, overtones and decay.
- `node test/browser/music.ts [folder for pictures, or -]` plays the built page in a real browser and measures what comes out. CI does not run it.
