# The fox and the third-person view

Ed, 2026-12-26: "The player is perhaps an anthropomorphic fox; make a model and try third person." Then, at 19:50: "A fox assassin perhaps".

**Since #116 the fox in the game is the storybook fox**, drawn from a model file: what it is and how it plays are in [CREW.md](CREW.md), *An animal from a model file*. What follows on the fox's parts, and the poses in the tables, is the plain fox before it, which is still drawn until the new one's file arrives, and takes its place again by one line of `src/crew/crew.ts`. The size of its body, its paces and facing, the camera, the switch and the prototypes are the same for both.

The plain fox is an upright fox dressed as an assassin, in muted colours so that its orange-red fur and white tail tip still read. It wears a charcoal cloak to the hips with the hood up and its big ears through it, a burgundy scarf drawn up over the muzzle (the eyes, the nose's tip and the ears stay free), a fitted leather jerkin, dark green sleeves and leggings, its dark forearms and shins wrapped in bands of cloth, and soft leather boots. A belt carries two pouches and a dagger at the left hip, and a strap across the chest holds the prototypes' crossbow (#72's own shape) on its back. It is seen from behind and a little above, over its right shoulder; the cog can switch to first person. It can crouch.

The fox was the first of the crew, who share its skeleton and its motion: the rest, and what is shared, are in [CREW.md](CREW.md). What follows is the fox's own, and the motion of them all.

## The parts

| File | What it is |
|---|---|
| `src/crew/fox.ts` | The model, drawn by `figure.ts` beside it (Three.js): rigid low-poly parts on 24 bones, merged into one skinned mesh, crossbow and all, so the fox is **one draw**, and a soft round shadow under it, a second. About 2,000 triangles. Each face is a little lighter or darker than its neighbours, for a painted look, and faces are flat-shaded. |
| `src/crew/motion.ts` | Its motion, and the crew's, as plain numbers: which way it faces, and a **pose** (joint angles) for each picture. |
| `src/player/followCamera.ts` | The camera behind it, as plain numbers over the `Level`. |
| `src/player/settings.ts` | `view: 'first' \| 'third'`, kept on the device with the sensitivities. |
| `src/castlePage.ts` | Puts them together each picture; `src/castle/castleView.ts` draws the fox, or whom the player plays as (`addFigure`) and lights it. |

## Its size

The fox fills the player's body as it was: an upright cylinder 0.5 m across and 1.75 m tall (`measures.ts`), which nothing in the movement changed. Its soles are at the feet, its shoulders at 1.35 m, its eyes about 1.6 m (the first-person eye height) and its ear tips at about 1.9 m. Across, the crossbow on its back is the widest part, 0.6 m. The head is drawn a fifth larger than life. The tail and muzzle stick out of the cylinder, so they can pass into a wall: only the body collides.

## How it moves

- **Facing.** In third person, swipes turn the camera, and the stick moves the player relative to the camera, as before; the fox turns to the way it is going, the short way round, most of the way in a fifth of a second. Standing, it keeps its facing, and turns its head towards where the camera looks, as far as a neck goes. In first person it faces where the player looks. `motion.facing` is that way, as a yaw (0 is −z, growing to the left); `player.yaw` is the camera's.
- **Paces.** The stride goes with how fast the fox really moves over the ground, never faster than its pace, so it does not walk on the spot against a wall (it still turns to face it). A stride (left foot to left foot) is 1.3 m at the walk and 2.2 m at the faster pace, so the feet keep up with the ground. Jogging, the arms bend, the swing is longer and the body leans forward. The body leans into turns.
- **Standing.** It breathes (3.6 s a breath), sways its tail, and flicks one ear back every 2 to 5.5 seconds.
- **Crouching.** C on a keyboard, or the round **Crouch** button on a phone (bottom right; left of the prototypes' buttons when they are on), turns it on and off. Crouched, the pace is 0.9 m/s and never the faster one, the eye comes down 0.3 m (eased, `walk.view().lowered`), and the fox bends at the hips and knees, its hips about 0.22 m lower, leaning forward with its head up, its tail held low and its ears back, taking short strides of 0.9 m. `player.crouching` says so, for the guards: a crouched fox should be harder to see and to hear. The body it collides with is the same, so it cannot get under anything lower.
- **Falling and landing.** Off the ground for more than 0.15 s (not the top of a step) it throws its arms out and its tail up; it lands in a crouch as deep as the fall was hard, and stands again within 0.45 s.
- **Poses from elsewhere.** `motion.pose(overrides)` takes any joints in place of its own, such as both arms forward to aim while the legs go on walking. `fox.attach('handL' | 'handR' | 'back' | 'head')` gives a `THREE.Object3D` that moves with the fox, to hang a crossbow, a hook or a carried thing on; `head` is on top of the hood between the ears, where the crown is worn (PROTOTYPES.md).

## The camera

- It turns about a point 1.55 m over the feet and wants to be 2.8 m behind it along the way the player looks, 0.4 m to the right and 0.45 m above, looking 0.12 rad lower than the player so that the feet are in the picture. Looking down lifts it behind; looking up lowers it.
- **No seeing through walls.** The straight line out from the pivot to that place is tried with the level's own `nearest`, the question the movement asks, every 0.1 m, and the edge found more closely by halves. The camera stops 0.2 m short of anything, far more than the corners of its nearest picture plane. It comes in at once where the line is cut, and eases back out (a twentieth of the way left after a second). It also looks 0.3 s ahead, at where the player is going and how they are turning, and where the line will be cut there it starts in now, gliding, so that a door's jamb does not make it jump (#201).
- **Another place where that line is short, under a roof only.** The first playtests of the heist found stairs hard for want of a view: the head of the fox before the camera, or a jump to its eye and a blank wall. So with less than 1.9 m clear on the usual line, and something overhead within 14 m, the camera tries six more places: over the other shoulder; higher behind; close (1.3 m) and well aside (0.75 m), on the right and on the left; at the shoulder, as when aiming; and just over the head. Each counts by its room, by how far five short looks ahead go before they meet stone, and against it where the animal, drawn whole there, would stand in the line of sight of what is straight ahead. A place on the other side of the player counts for less again, and is not taken at all until the usual line has been short for 1.2 s, so that a doorway's jamb, passed at a walk, does not swing it over; just after crossing, it neither crosses again nor comes back to the usual line for 2 s. It goes to one that is clearly better, gliding (6 m/s at the most), along a line that is tried against the stone in every picture as the usual one is; stays half a second at least; and comes back once the usual line has 2.4 m. One more place is tried every 0.04 s, not all in each picture. In the open, aiming, and with room behind, nothing is changed.
- **It looks ahead (#201).** However it stands, it never looks more than 25° below level unless the player looks down: players had found it tipping steeply down near walls and on stairs, just when they wanted to see the guard or the way. The places that used to look half down over the head are gone.
- **The animal thinned out where it is in the way (#201).** Once the camera has come in from its usual line (from 2.6 m), the animal is drawn by a fine dither, down to a fifth, as far as it would hide what is straight ahead (a patch 0.8 m square, 4 m on); and from 2.2 m in it fades by nearness as well, to nothing at 0.9 m, for a fresh player found a solid head filling a corner of the picture near walls (`FollowView.body`, which the page gives the figure's material as its opacity). On the usual line, out of doors or in a hall, its head covers the foot of that patch as it always has, and it is drawn whole. Past the guards, walked behind the shoulder by its own follow camera, it thins the same way; the scenes' shots and the other minigames draw it whole (`body: 1` in `src/minigames/play.ts`).
- **First person where there is no room in any of them.** With less than 0.7 m clear on the line it has, as with a wall right behind under the open sky, it goes to the animal's eye, gliding in along its line rather than jumping, and the animal is not drawn; it comes back out only with 1 m clear, so it does not flicker at the edge. On a spiral stair the tower's wall holds it in, and it looks up or down the stair from close by the shoulder or just over the head.
- **The scripted walk** (`test/cameraWalk1.test.ts` and `cameraWalk2.test.ts`, with `test/helpers/cameraWalk.ts` and `walkedCastles.ts`): along the ways of the heists of castles 100 to 103 in `npm test`, and 100 to 111 with **`npm run camerawalk`** (some minutes; run it by hand after a change to the camera), at 1.4 m/s, it measures in each picture how far down the camera looks, how much of a patch 0.8 m square 4 m straight ahead is hidden (off the picture, behind the animal as far as it is drawn, or behind stone that the animal itself sees past), how fast it turns beyond the player's own turning, how far it moves about the player, and how often it crosses from one side of the player to the other. It asserts, with a wall close behind, never more than 25° down, a tenth hidden on average and more than half in under 2% of pictures; and in all pictures, turning under 90°/s in 99% of them, jumps (over 17 cm in a picture) in under 0.5%, and fewer crossings than ways.
- **What fresh players said** (three, of #201, past the guards and on a walk with things that can fall): none saw it tip steeply down on foot, nor swing from side to side; the animal hid the guard past the guards, and a solid head filled a corner near walls, both of which have changed since and been played by nobody new. Facing the wall of a spiral stair from close by, there is nothing to see but the wall.
- **The carried light** (#46) is in the fox's hand in third person, ahead of it the way it faces, whichever way the camera looks.
- **Indoors** the fox has 55% of the sky's light, eased in over a few steps, for the scene's sky light does not know about roofs. The castle's lamps do not light it; the carried light does.

## The prototypes in third person

The prototypes (docs/PROTOTYPES.md) were made for first person. In third person, `setUpPrototypes` is given the page's `eyes`:

- **Aiming.** The crosshair is the camera's, so what it is on is found along the camera's look (`Level.cast`), and the fox's own eye is turned to look at that. The bolt, the hook and a throw go from beside the fox's eye to where the player aims.
- **Drawing.** While the fox is drawn, the crossbow before the eye is not (the fox wears it), and the rope and anything held are before the fox, not the camera.
- **Aiming down the sights** (Z held, or the Aim button pressed on): the camera closes in over the right shoulder (1.2 m behind, 0.5 m right, 0.2 m above, looking exactly where the player looks), the view narrows by a third, the fox turns to the aim and raises the crossbow to its shoulder. In first person the bow comes up to the middle of the view. Only on foot with empty paws.
- **Carried things** are drawn between the fox's paws.

## What it does with the prototypes (`src/crew/acts.ts`, `src/play/foxDoing.ts`)

Ed: "Climbing animation?", then "ADS for the crossbow would be good, also a jumping animation". Each act is a pose made from how far through its own cycle it is, blended with the walk by how much of it there is now (eased in and out over about a third of a second, so nothing snaps). `doingOf` reads the prototypes each picture and tells the fox what its paws are doing.

| Act | Pose |
|---|---|
| Climbing a wall | Faces the wall. The paws reach up in turn, a reach every 0.9 m climbed; the knees go out to the sides, frog-like, so they stay off the wall; the head is up and turned; the tail swings for balance. Still when not climbing. |
| Hanging from a ceiling | Paws up, elbows bent so they just touch it; legs drawn up; head ducked and ears flat. Paw over paw as it goes. |
| On the rope | Arms up the rope, paw over paw as it climbs; legs bent together round it; the body leans along the rope as it swings. Pulled in by the hook, the legs trail and the cloak flies. |
| Pulling up over a ledge | Off the wall and up on to its top: paws press down, a knee comes up over the edge, and it rises out of a crouch, in 0.55 s. |
| Aiming | The crossbow comes off the back and into the paws at the right shoulder, raised to the aim's pitch; the head drops to the stock; a kick when the bolt goes. |
| Carrying | Elbows bent, paws together before the chest. |
| Throwing | The right paw back, then over and forward, the body turning with it, in 0.45 s. |
| Jumping | Going up, the legs tuck and the arms come forward; coming down, the arms go out as in any fall; it lands in a crouch. |

The two crossbows (slung and raised) are both in the fox's one mesh; the one not in use is on a bone scaled to nothing, so the fox is still one draw. Not done: a true upside-down cling on a ceiling (the body hangs from the paws, since the prototypes keep it upright), and poses for the hook's throw.

## The switch

*View* in the cog: *First person* or *Third person*. It holds at once and is kept on the device (`castle controls` in local storage). Third person is the default (a call for Ed). In first person nothing of the fox is drawn. *Copy debug info* says which view is on.

## Checks

- `test/followCamera.test.ts`: the camera's place in the open, turned, looking down; pulled in by a wall behind and never through it in any picture while backing towards it; in at once and out gently; first person in a narrow passage, and back out only with room to spare; the animal drawn whole on its usual line in the open and in a hall, where its head covers 2 of 9 points of what is ahead; all the way up a spiral stair inside its tower; and from 300 places in a cluttered room, never within 0.06 of a face nor seen through one, by a check that owes nothing to the camera's (a ray cast and closest-point search over the same triangles).
- `test/crewMotion.test.ts`, `test/crewFigure.test.ts`, on the fox and the rest of the crew: facing, paces, stride lengths, idle life, crouching, falls and landings, overrides; one draw, its size, and attachments. `test/player.test.ts` and `test/controls.test.ts`: the crouching pace, the eye coming down and up, and C and the button.
- `test/cameraIndoors.test.ts`: on the spiral stairs of a castle, 512 ways of standing and looking: at the eye in none of them, and right behind the head with the animal drawn more than half in 16 (64 before #201), where the usual line alone has 248; more than 25° down in none (344 before). In `test/followCamera.test.ts` as well: the usual place in the open sky and with room behind; over the other shoulder and over the head; gliding, half a second at least with each place, never through stone while walking and turning; and aiming from where it always does.
- `test/followCameraSpeed.test.ts` `[timed]`: the camera and the pose together, under 0.5 ms a picture (about 0.15 ms on the build machine).
- `test/crewActs.test.ts`: each act's pose; facing the wall; and, on the drawn, skinned fox, nothing more than a centimetre into the wall through a whole reach of each paw, nor into a ceiling it hangs from (with the paws within 5 cm of it); smooth blends. `test/foxDoing.test.ts`: what the paws are doing, from the prototypes. `test/player.test.ts`: the jump.
- `node test/browser/iphone.ts - views`: on an imitated iPhone, third person to begin with, the fox turning to the way the stick sends it, the Crouch button putting it and the camera down and up again, and the switch to first person kept after a reload. It also runs with the rest of `iphone.ts`.
