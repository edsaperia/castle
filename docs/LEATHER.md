# Leather and brass

Ed, 2026-12-29 ([issue #612](https://github.com/edsaperia/castle/issues/612)), of three looks for the buttons and words over the castle: "I like a, leather and brass."

`src/leather.css` has the colours, the shades and the lettering as CSS variables, and nothing else has them: a new button or box takes its look from there. `walkPage.css` brings it to every page that is walked in.

| For | Take |
|---|---|
| A box of words | `--leather-sheet`, `--box-rim` as its `box-shadow` (it takes no room), `--cream`, `--engraved` |
| A round button | `--leather-round`, a border of `--brass-bright`, `--round-rim` |
| One pressed, or that stands out | `--brass-face` if it is round, or `--brass-sheet`, with `--ink` on it |
| A meter | `--groove`, filled with `--gold`; `--low` at the last |
| Good news, bad news, the last seconds | `--well`, `--badly`, `--low-sheet` |

- **Two letterings.** `--hand` is the map's own, Fell's italic: for 17 px and up, as it is small for its size (about a quarter larger than another says as much in the same room). `--upright` is for what is smaller, and for the clock. The hand's figure 1 is an I, and it has no …, —, “ ”, × or é: `unicode-range` leaves those to the upright, without anybody having to look.
- **Legible over anything:** a dark line (`--edge`) goes round every rim, for pale stone; the brass is for the dark.
- **Cheap to draw:** no picture files, no `filter`, no wide shadow.
- **Not in it:** the map, the tavern's menu and the plan between scenes have their own look; the words as large as the picture (*Caught!*, the plan blown) too.
