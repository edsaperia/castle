# Flags, pennants and banners

Cloth on the outside of the castle, and overhead in its tall halls (Ed, 2026-12-26: "The outside of the castle can have large flags, pennants, banners etc (similar to tapestries)", and "Some of these decorations can also appear inside if you think appropriate"). They are on the walkable castle, and one at a time on `furnishings.html`.

| File | What it does |
|---|---|
| `src/fitting.ts` | How large a banner, flag, pennant or row of streamers fits a space |
| `src/materials/flags.ts` | The three houses of a castle and their arms, and the one sheet that all its cloths are painted on |
| `src/props/cloths.ts` | The shapes, and the wind that moves them |
| `src/props/clothPieces.ts` | One piece by itself, for the furnishings page |
| `src/castle/cloths.ts` | Where they go on a castle, as plain data from the dressed castle |
| `src/castle/clothsView.ts` | Their drawing |

## Sizes

In grid units, 2 m each.

| Piece | Size |
|---|---|
| Banner | 0.4, 0.5, 0.6, 0.8, 1 or 1.2 wide. A square head and a square tail, with whole square middles between, and 0.06 of rod above: so 0.06 + (2 + middles) × width |
| Flag | half as long again as it is high; at most 0.4 of its pole high, so that it clears the ground when limp |
| Pennant | 0.16 as high at its pole as it is long, tapering evenly to an eighth of that |
| Streamers | pennants up to 1 long in a row, 0.5 from the end of one to the next pole |

On a castle, the keep's flag is up to 2.1 long (4.2 m), a tower's 1.35, a spire's pennant 2.2, a pinnacle's 0.65 and a streamer 1. Where the full size would touch something, 0.8 or 0.6 of it is tried, and then none. A banner is as large as its wall allows, from 1.5 to 6 long: three storeys.

## Heraldry

The castle's seed gives three houses: its own, whose arms are on most of its cloths, and two guests'. No two have the same field colour or the same figure. A house has a field, a second colour, a metal, a figure, a way of dividing the field that runs down a banner of any length, and a cut for its banners' tails: forked, pointed or three points. The front of each gate and the keep always show the castle's own.

**One livery** (#213; Ed, 2026-12-27: "We should stick to one livery (flags, banners, etc) for each castle (that of the animal) except where something is used to guide the way"). In a castle that is somebody's (`src/houses.ts`), all three are its house's own arms (`liveryArms`): its colours from `HOUSE_ARMS`, its beast the charge, in three forms so that it is not one picture everywhere: the beast large between two stripes of the second colour, as its guards are striped; the field in two tones of its own colour with four small beasts; and the beast large on the plain field. So are its banners indoors (in two of those forms, deeper, at half the pixels of a seed's own), its shields and trophies, its tabards, the glass of its *House arms* and *Shields* windows, its carpets and runners, and those of its tapestries that tell no story (*Millefleur*, *Heraldic*, *Arms and supporters*). Carpets and tapestries are painted once in the library's dyes, as before, and dyed again for the house (`redye` in `src/materials/livery.ts`): each dye becomes the house's, its field deeper for the ground, light and wear kept. Its bed hangings are the velvets nearest its colour. A castle with no house has the three houses of its seed as before. What guides keeps out of the livery's colours: the signs at the forks are never the paint nearest the house's field, nor near its second colour (`signColoursFor` in `src/heist/signColours.ts`).

## Where they go

- **Flags and pennants** stand on every spire that has room round it: about half the octagon towers have a flag, and the rest a pennant. Small pennants stand on every other pinnacle of a tower.
- **Streamers** stand on the merlons along the wall-walks, at least 2.1 apart, and fly over the heads of those who walk there.
- **Banners** hang first on the front of each gate, in pairs that match to either side of it, or over it. Six long walls in ten are hung along their length in the same way, at least 1.6 apart, and three in ten of a tower's sides.
- **Overhead indoors**, banners hang on cords from the ceilings of rooms two storeys high or more, their feet 2.6 m over the floor and away from the chandeliers. The walls indoors are left to tapestries and paintings.

What each must keep clear of is worked out for every way the wind can blow, from limp to a storm (`REACH` in `src/props/cloths.ts`). A banner has bare wall behind all of it: no window or moulding, way, pier, ledge, battlement or roof. It starts at least 2.1 m over the ground, a walk or a court.

## The wind

`Sky.wind` is how hard it blows, 0 to 1, by the weather: 0.04 in mist, 0.15 in haze, 0.3 in snow, 0.4 when clear, 0.5 when overcast, 0.65 in rain and 1 in a storm. The way it blows is rolled from the castle's seed. Below about 0.6 a flag droops, in a curve that is steeper towards its end, and in mist it hangs nearly limp. Each cloth has its own phase, so no two neighbours move together. Banners only swell out from their walls. Indoors they barely stir.

All of it is worked out for each corner on the graphics chip (`blowInWind`), so it costs nothing on the page's own thread. Every way a corner can move is in its `cloth` attribute: how far along it is, the whole length, the phase, and 0 for a pole, 1 for a cloth on a pole, or 2 and its share of the wind for one that hangs.

## Speed

All that fly outside are one shape, and all the banners on walls are another, so they add two draws however many there are. They are drawn only when the outside is. Each room's own are one more, drawn with the room.

## Known limits

- A flag throws no shadow: the castle's shadows are drawn once, and a flag's would be seen to stand still. Banners throw theirs as they hang at rest.
- The sun shows through a flag even where a tower stands between them.
- Cloths are not met: the player can walk through one, but they hang too high to reach.
