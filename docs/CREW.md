# The crew

Ed, 2026-12-27: "Can you set a builder to make models for a cute mouse, a cute bat, and a cute dachshund?" They are the first of the crew after the fox ([FOX.md](FOX.md)), and only looks: whoever the player plays as, the body that collides, its speed, its reach and its eye's height are the same.

`crew.html` shows them side by side, turning, in any of eleven poses, or as dark shapes. In the castle, *Play as* in the cog changes the player's animal at once, and the device keeps it. The fox is the default.

## Who they are

| | Fox | Mouse | Bat | Dachshund |
|---|---|---|---|---|
| Stands (ears or cap) | 1.88 m | 1.34 m | 1.29 m | 1.48 m |
| Known by | crossbow, hood, brush | very large round ears, long bare tail, whiskers | tall ears, wings folded like a cloak, a ruff | long body on very short legs, long hanging ears, long muzzle |
| Clothes | charcoal and burgundy | teal and cream striped jumper, teal mask, dark blue breeches, a small sack | mustard waistcoat and mask, dark breeches | knitted jumper in two greens, a belt, a flat tweed cap |
| Standing, it | flicks an ear | sniffs, for a second in every four; looks about | shrugs its wings closer | wags, always, and tips its head |
| A stride, walking | 1.3 m | 0.59 m | 0.46 m | 0.46 m |
| Triangles | 2,075 | about 2,800 | about 2,750 | about 2,950 |

The mouse, the bat and the dachshund have big heads and eyes, small bodies and short limbs. None of them carries a weapon, so with the prototypes' crossbow raised they hold up empty paws.

## The parts

| File | What it is |
|---|---|
| `src/crew/crew.ts` | The list. A new animal is a file of its own and a line here. |
| `src/crew/animal.ts` | What an animal is (`Animal`): bones, parts, colours, habits, how it reaches what it holds; and shapes they share (eyes, a mask, stripes, a bending tail). |
| `src/crew/fox.ts`, `mouse.ts`, `bat.ts`, `dachshund.ts` | One animal each. |
| `src/crew/figure.ts` | Draws any of them (Three.js): one skinned mesh, so one draw, and a soft shadow, a second. `createPlayerFigure` is the player's, which can `become` another. |
| `src/crew/motion.ts`, `acts.ts` | The motion and the poses all four share, as plain numbers ([FOX.md](FOX.md), *How it moves*). |
| `src/crew/playAs.ts` | *Play as* in the cog. The name is kept in `src/player/settings.ts` as `playAs`. |
| `src/crew/showing.ts`, `crewPage.ts` | The page's poses, and the page. |

## One skeleton, many animals

Every animal has the fox's bones by name, at its own places, and may add its own (the mouse's snout and three more lengths of tail, the bat's wings). A pose is made once, for the fox's proportions, and each animal takes it as follows:

- **Legs.** The hips go up and down in the pose by the share its legs are of the fox's, so crouched feet stay on the floor. `habits.stride` shortens the stride, so short legs go quickly and the feet do not slide.
- **Habits** (`habits.own`) change the pose of standing, walking and falling, before any act of the paws is blended in.
- **Reach** (`reach`). Their arms are shorter and their heads bigger than the fox's, so its poses would leave their paws short of a wall, a ceiling or the rope. As much as it holds on (`pose.grip`), an animal is moved up or back, and its arms stretch up to twice their length, as a cartoon's do, and go out round its head.
- **Drive** (`drive`) comes last, for its own bones, or another way with a shared one: the dachshund's ears hang and swing out; the mouse's fold back under a ceiling.

**The bat** folds each wing in three panels round its body, hinged like a screen. They swing as it walks, and open and beat when its arms go out in a fall. Under a ceiling it turns over and hangs by its feet, wings about it, stepping along; the others hang by their paws.

## Adding an animal

1. Copy the nearest animal's file in `src/crew/`, and give it its own `name`, `label`, `bones`, `colours` and `parts`.
2. Add its line to `CREW` in `crew.ts`. The page, *Play as* and the tests take it from there.
3. Add its numbers, worked out by hand, to `KNOWN` in `test/crewFigure.test.ts` and `test/crewMotion.test.ts`. Set `reach` until `test/crewActs.test.ts` passes.
4. Look at it on `crew.html` from behind as a dark shape: that is how the player sees it.

## Checks

- `test/foxUnchanged.test.ts`: the fox's corners, colours, bones and twelve acts beside a record made from `main` before the crew. Only a meant change to the fox makes the record again (`RECORD_FOX=1`).
- `test/crewMotion.test.ts`, `test/crewActs.test.ts`, `test/crewFigure.test.ts`: the fox's tests on every animal, one to a test, and besides: arms on the wall, paws at the ceiling (the bat's feet), on the rope and out before the body, feet on the floor at every pace, under 3,000 triangles, and each one's own habits.
- `node test/browser/iphone.ts - views`: *Play as* in the cog, at once and kept after a reload.

## Not done

- Ears, wings and muzzles stick out of the body that collides, as the fox's tail does, so they can pass into a wall beside it. The mouse's ears are 0.8 m across, the body 0.5 m.
- The camera, and the light in the paw, are where they are for the fox, so the smaller animals stand lower in the view.
