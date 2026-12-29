# Prototypes of player abilities

Ed (2026-12-26): "Make prototypes for: shooting a crossbow, a grappling hook, climbing walls and ceilings, picking up and
putting down objects." The game itself is undecided. These are prototypes to try in the real castle. None of the numbers
below has been ruled on by Ed: they are first guesses (`src/play/measures.ts`).

## Turning them on

They are **off** by default, and the walkable castle is then exactly as it was. They are turned on by **Prototypes** in the
castle's cog, which the device remembers, or by `?play` in the address, for that visit. The page has one prototype mode,
shared with the guards (`src/prototypes/mode.ts`, agreed with the guards builder): each prototype asks `isOn()` and listens.

## Controls

| | Computer | Phone, held sideways |
|---|---|---|
| Shoot the crossbow; with something in the hands, throw it gently | click (once the mouse is locked), or G | **Fire** |
| Throw the grappling hook; press again to let go of the rope | Q | **Hook** |
| Grab a wall or a ceiling, and climb | hold Space (a tap jumps) | **Jump**: it jumps and takes hold of what the paws can reach; pressed again, it lets go (Ed, 2026-12-26: "jump is also climb") |
| Aim down the crossbow's sights | hold Z | **Aim**: pressed on, and pressed again to lower it |
| Pick up what the crosshair is on, or a bolt; put down what is held | E, or the right mouse button | **Use** |

On a phone the four round buttons (Hook, Aim, Use, Fire), 56 px across, sit in the bottom right corner, below and right
of most of the half of the screen that a swipe looks round with, with Crouch and Jump to their left. A touch that lands
on a button never turns the view. A hold taken by Jump stays from one press to the next because the thumb that would
hold it is the one that looks round. It lets go by itself once a climb is over, or just after a jump that caught
nothing. Aim stays on the same way, so the looking thumb can steady the aim. The move stick moves the player while they climb, hang or cling, as it does on foot. A crosshair is in the middle,
and a short sign under it says what was refused ("Out of reach", "Nothing to hold", "Too low", "Nothing to pick up",
"No bolts left: pick some up", "Too tired to hold on"). The bolts left, and the stamina while it is short of full, are
at the top.

## The crossbow (`bolts.ts`)

- A bolt leaves at **55 m/s** and falls under gravity. Its flight is worked out in steps of 1/120 s, each exact for a
  steady pull. Each step is a line tried against the castle's level (its stone, the blocks of its furniture and its
  land) and against any targets.
- It is aimed at whatever the crosshair is on, from where the bow is held, a little right of and below the eye.
- In stone it **sticks**, 5 cm in. Off anything else it falls, and lies where it lands.
- The bow takes **1.1 s** to span again. The player has a quiver of **12**. **Use** on a stuck or lying bolt puts it
  back in the quiver.
- At most **32** bolts are in the world at once, drawn together as one shape many times. Past that the oldest that is not
  flying goes.

### Hits, for other parts of the game

What a bolt can hit besides stone is in the page's one list of targets, `TARGETS` in `src/prototypes/hits.ts` (agreed with
the guards builder). At each step of its flight a bolt finds how far the stone is along its line and calls
`TARGETS.shoot({ from, way }, stoneDistance)`. That asks each target `hitAlong(ray, far)` and calls `strike(ray, along)`
on the nearest. A target struck makes the bolt fall from it. `capsuleTarget(feet, radius, height, strike)` in
`src/play/hits.ts` makes a target of an upright body. Anything else that cares about every hit, stone included, listens:

```ts
import { capsuleTarget, hits } from '../play/hits';
import { TARGETS } from '../prototypes/hits';

const remove = TARGETS.add(capsuleTarget(() => guard.feet, metres(0.3), metres(1.8), () => stun(guard)));
const stop = hits.onHit((struck, point, hit) => { if (struck === 'stone') chips(point, hit.normal); });
```

`onHit(struck, point, hit)`: `struck` is `'stone'` or `'target'`; `point` is where; `hit` has the bolt's direction `way`,
its `speed`, the surface's `normal` (stone only) and who shot it. `TARGETS.add` and `onHit` each give back a function
that undoes them.

## The grappling hook (`grapple.ts`)

- It reaches **18 m**, along the crosshair.
- It **holds** on anything overhead (a vault's rib, a beam, a ceiling), on any top at least 1 m above the feet, and on a
  wall only where a top is within 0.9 m above where it hits: a hook catches on an edge, and slides down a smooth wall.
  Otherwise it is refused, with a sign.
- The rope **pulls** the player straight towards the hold at 5 m/s, stopped by what is in the way. At a top the player
  is put over its edge, standing, and the rope is let go. Overhead, or where the pull is stopped, they **hang**.
- Hanging, forward on the stick climbs up the rope and back lets it out, at 1.2 m/s, and its sides swing. Once the feet
  are on the ground the rope is let go. **Jump** (Space) while hanging takes a ceiling or wall within reach.

## Climbing (`climb.ts`)

- **Grab** takes a wall the player faces (within about 65°) and can reach: 35 cm beyond the body's side, between the
  chest and the head. Otherwise it takes a ceiling within 60 cm of the head. Holding Grab while walking into a wall takes
  it as soon as it is reached.
- On a wall, forward climbs up and back down, at **0.7 m/s**, and the sides go along the wall. The body keeps to the wall
  as it curves. Past the wall's top the player is put on the top if it is near enough and they fit there. At the foot of
  the wall they stand. Climbed up into a ceiling, the hands go on to it.
- On a ceiling the stick moves as walking does, at 0.6 m/s, and the body follows the ceiling up and down as a vault
  curves. Where the ceiling ends, the player drops.
- **Stamina**: holding a wall uses it up in 14 s, and moving on it in about 9 s; a ceiling in 7 s, or about 5 s moving.
  It comes back in 3 s on the ground. When it runs out the hands let go. Any stone can be climbed: the castle is mostly
  smooth ashlar, so a rule of rough stone only would leave little to climb.
- The camera stays as it is on foot: it turns with the look, never rolls, and is held between 85° up and down.
- Climbing goes anywhere, so it can get round the routes the generator keeps honest. That is allowed only because this is
  a prototype mode. Nothing in the generator or its tests changes.

## Picking up and putting down (`carry.ts`, `startingThings.ts`)

- Goblets, books, candlesticks, chess kings and pawns. Five stand on the ground 3 m before the player at the start, and
  six on each of up to ten of the castle's long tables.
- **Use** picks up the one the crosshair is on, within the hands' reach of 2.2 m. It is held before the eye. **Use**
  again puts it down on the top that the crosshair is on, if one is in reach, or else drops it.
- **Fire** with something in the hands throws it gently: 4.5 m/s along the look, and 1.5 m/s up. Things fall, rest on
  what they land on, and bounce off walls with 30% of their pace.
- Furniture and the castle's own props stay put. The things to carry are the prototypes' own, laid when they are first
  turned on in a castle.

## The crown (`carry.ts`, `startingThings.ts`)

Ed (2026-12-26): "You can pick up the crown, which puts it on your head."

- What is on the stand in the top room, the castle's great prize, is one of the things to carry. Only Foxhall's is a crown (`?castle=foxhall`, or `hoard=foxhall` in the address of any other; [heist/prizes.md](heist/prizes.md)): the others are held as anything else is, and go back to the stand as it does. **Use** on the crown puts it on the head, which leaves
  the hands free: the crossbow still shoots, and other things can be carried. It can be reached inside the block that
  its stand is met as.
- It stays on while climbing, hanging, running and being chased.
- **Use** with nothing to pick up takes it off into the hands, and **Use** again puts it down, as anything else held.
  **Fire** throws it.
- Starting again, or being caught by a guard, sends it back to its stand, whether it was worn or held. Where it was put
  down, it stays.
- In **third person** it sits on the fox's head between the ears, at 40% of its size on the stand (18 cm across), on the
  fox's `head` attachment (`src/crew/figure.ts`). In **first person** it sits round the eye as a crown on a head would,
  so only a thin gold sliver of its band's front shows at the top of the view, wherever the player looks.
- While it is on its stand the castle draws its own crown there. Once it is taken, the castle's is hidden
  (`playStage.crownOnStand`) and the prototypes draw it wherever it is.

## The code

| File | |
|---|---|
| `src/play/measures.ts` | Every number above |
| `vec.ts`, `body.ts` | Points as plain numbers; the body moved up, down and level, stopped as walking is |
| `bolts.ts`, `hits.ts` | Bolts and their flight; who is told of hits, and a target for an upright body |
| `src/prototypes/mode.ts`, `src/prototypes/hits.ts` | Shared with the guards: whether the prototypes are on, and the list of targets |
| `grapple.ts`, `climb.ts`, `carry.ts` | The hook and rope; climbing and clinging; things to carry |
| `abilities.ts` | All of them together, as presses in and a tick for the walk out. No browser and no drawing |
| `playControls.ts`, `play.css` | The switch, the buttons, the keys and mouse, the crosshair and the signs |
| `playView.ts`, `stage.ts`, `src/props/playThings.ts` | Their drawing, and its shapes |
| `startingThings.ts` | Where the things to carry are at first |
| `prototypes.ts` | All of that in the castle's page |
| `src/castle/features/prototypes.ts` | The feature that gives them somewhere to draw in each castle |

The rest of the page knows of them in four lines of `castlePage.ts`: the shared mode, and the abilities set up, given each castle and advanced. The player's own code gained three things for them:
`Level.cast`, a line tried against the level (`meshLevel.ts`, and `bothLevels` in `createCastle.ts`); `walk.advance(seconds,
wish, own)`, where `own` moves the player in each tick in place of walking; and `pushOut`, exported from `movement.ts`.

## What they cost

- **Off:** nothing is made or drawn. Each picture costs one more function call, and the castle has one more empty group.
- **On**, measured in Chromium on a computer with no graphics chip: about 6 more draws and 1,000 more triangles at the
  start (the bow, the things in sight, each kind of thing drawn at once), and none for bolts until one is shot. Moving
  bolts and things takes 0.002 ms a picture when nothing moves, and 0.5 ms with 32 bolts flying and all 65 things falling
  at once. A phone is slower: not measured on one.

## Known limits

- Things to carry are not solid: the player walks through them. A bolt does not knock them over.
- Putting a thing on a long table puts it on the table's block, which is a few centimetres above the cloth.
- The body is an upright cylinder throughout: climbing round an outside corner loses the wall.
- On the rope the body swings as one point at the chest. It does not wrap round edges.
- Nothing is saved: a new castle, or the page loaded again, starts afresh.
