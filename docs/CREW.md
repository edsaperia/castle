# The crew

Ed, 2026-12-27: "Can you set a builder to make models for a cute mouse, a cute bat, and a cute dachshund?" They are the first of the crew after the fox ([FOX.md](FOX.md)), and only looks: whoever the player plays as, the body that collides, its speed, its reach and its eye's height are the same.

`crew.html` shows them side by side, turning, in any of its poses, or as dark shapes. In the castle, *Play as* in the cog changes the player's animal at once, and the device keeps it. The fox is the default.

## Who they are

| | Fox | Mouse | Bat | Dachshund |
|---|---|---|---|---|
| Stands (ears or cap) | 1.88 m | 1.34 m | 1.29 m | 1.48 m |
| Known by | brush with a striped sock, big head, short cape with a keyhole | very large round ears, long bare tail, whiskers | tall ears, wings folded like a cloak, a ruff | long body on very short legs, long hanging ears, long muzzle |
| Clothes | teal cape and scarf, dark blue tunic | teal and cream striped jumper, teal mask, dark blue breeches, a small sack | mustard waistcoat and mask, dark breeches | knitted jumper in two greens, a belt, a flat tweed cap |
| Standing, it | looks about; admires its paw | sniffs, for a second in every four; looks about | shrugs its wings closer | wags, always, and tips its head |
| A stride, walking | 1.3 m | 0.59 m | 0.46 m | 0.46 m |
| Triangles | 2,995 (the plain fox 2,075) | about 2,800 | about 2,750 | about 2,950 |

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

## An animal from a model file

The fox is `src/crew/storybook/fox.glb` (480 KB), made by the scripts in [art/storybook](../art/storybook/README.md): one skinned mesh of 2,995 triangles, crossbow and all, on 39 bones, with 29 clips and nine shapes of the face. It stands 1.70 m to the top of its head and 1.88 m to its ears, as the plain fox did, so that its paws reach what the game asks: a wall 0.25 m before it, a ceiling 1.85 m up and a rope from 1.65 m up.

| File in `src/crew/storybook/` | What it is |
|---|---|
| `readModel.ts` | Reads the file, and samples and mixes clips, as plain numbers. |
| `performer.ts` | The **performer**: which clips play and how much of each, the face, where it looks, and what trails (tail, ears, cape, scarf). Plain numbers. |
| `modelFigure.ts` | Draws it (Three.js), with the same `Figure` as the others have. |
| `source.ts` | Fetches the file once. Until it is here, or if it cannot be had, the plain fox is drawn. The service worker keeps it with the rest of the site. |
| `ofGuards.ts` | What guards make it feel. |
| `fox.ts` | The fox: the plain fox's line, with a `model` and its clips. |

- **Clips are heaped.** Each state (ground, jump, fall, wall, ceiling, rope, a played clip) is laid over the last by a weight that grows by degrees, and only what is wholly covered is dropped, so anything may cut into anything. Each clip's turns are written on the side nearer to standing, so a blend never changes its way round in the middle.
- **Paces go with the ground:** walk, run, creep, climb and the rest are played by how far it goes, not by the clock, so feet and paws stay put.
- **Asking for more** (`Doing` in `acts.ts`): `feels` asks for a feeling (`alert`, `sly`, `afraid`, `delighted`, `straining`, `neutral`), and `play` for a clip by name, such as `sit`, whose seat is 0.46 m high. Without them the face acts by itself: it blinks, its eyes go where it looks and its head after them, it strains on a climb, is afraid in a long fall or when chased, pricks up at a guard within 14 m that suspects something, is sly when it creeps, aims or has thrown, and delighted when it picks something up.
- **Poses from elsewhere** still work: any joints given in place of the motion's own are put on the model's bones.

To give another animal a model: make its file as in the art folder's README, and add `model` and `clips` to its line as `storybook/fox.ts` does. Its body plan can be its own; the performer asks only for the clips by name.

## One skeleton, many animals

This is how the plain figures are moved: the mouse, the bat, the dachshund and the plain fox.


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
- `test/storybookFox.test.ts`: the file's size, triangles, draws and loops; every clip played by some state; feet that don't slide or sink; paws on the wall, ceiling and rope; no bone that jumps through a day of everything cutting into everything, at 60 and at 480 pictures a second; the ledge; poses from elsewhere; blinks, feelings and guards; what is drawn before the file comes or if it never does; and `[timed]`, under 0.5 ms a picture.
- `node test/browser/crewFilm.ts`: film strips of anything on `crew.html`, for judging by eye. It asserts nothing.
- `node test/browser/iphone.ts - views`: *Play as* in the cog, at once and kept after a reload.

## Not done

- Only the fox has a model file. The shape `speak`, its mouth open to talk, is in the file, and nothing asks for it yet.
- The game says that something was thrown as it leaves, so the fox can't draw its arm back first.
- The tavern ([TAVERN.md](TAVERN.md)) still has the plain fox at its table. Its seat, softened facets and painted shadows were made for that one, whose hips are 0.9 m up standing; the storybook fox's are 0.59 m up, on shorter legs, and it comes after the figures are fitted. Its clip `sit` is for a seat 0.46 m high.

- Ears, wings and muzzles stick out of the body that collides, as the fox's tail does, so they can pass into a wall beside it. The mouse's ears are 0.8 m across, the body 0.5 m.
- The camera, and the light in the paw, are where they are for the fox, so the smaller animals stand lower in the view.
