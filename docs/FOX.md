# The fox and the third-person view

Ed, 2026-12-26: "The player is perhaps an anthropomorphic fox; make a model and try third person."

The player is an upright fox in a slate-blue tunic, a brown belt with a pouch, and a short moss-green capelet with its hood down. It has orange-red fur, a white muzzle, cheeks, bib and tail tip, dark forelegs, shins and paws, big ears and a full brush. It is seen from behind and a little above, over its right shoulder; the cog can switch to first person.

## The parts

| File | What it is |
|---|---|
| `src/player/foxModel.ts` | The model (Three.js): rigid low-poly parts on 24 bones, merged into one skinned mesh, so the fox is **one draw**, and a soft round shadow under it, a second. About 1,200 triangles. Each face is a little lighter or darker than its neighbours, for a painted look, and faces are flat-shaded. |
| `src/player/foxMotion.ts` | Its motion, as plain numbers: which way it faces, and a **pose** (joint angles) for each picture. |
| `src/player/followCamera.ts` | The camera behind it, as plain numbers over the `Level`. |
| `src/player/settings.ts` | `view: 'first' \| 'third'`, kept on the device with the sensitivities. |
| `src/castlePage.ts` | Puts them together each picture; `src/castle/castleView.ts` draws the fox (`addFigure`) and lights it. |

## Its size

The fox fills the player's body as it was: an upright cylinder 0.5 m across and 1.75 m tall (`measures.ts`), which nothing in the movement changed. Its soles are at the feet, its shoulders at 1.35 m, its eyes about 1.6 m (the first-person eye height) and its ear tips at about 1.9 m. The head is drawn a fifth larger than life. The tail and muzzle stick out of the cylinder, so they can pass into a wall: only the body collides.

## How it moves

- **Facing.** In third person, swipes turn the camera, and the stick moves the player relative to the camera, as before; the fox turns to the way it is going, the short way round, most of the way in a fifth of a second. Standing, it keeps its facing, and turns its head towards where the camera looks, as far as a neck goes. In first person it faces where the player looks. `motion.facing` is that way, as a yaw (0 is −z, growing to the left); `player.yaw` is the camera's.
- **Paces.** The stride goes with how fast the fox really moves over the ground, never faster than its pace, so it does not walk on the spot against a wall (it still turns to face it). A stride (left foot to left foot) is 1.3 m at the walk and 2.2 m at the faster pace, so the feet keep up with the ground. Jogging, the arms bend, the swing is longer and the body leans forward. The body leans into turns.
- **Standing.** It breathes (3.6 s a breath), sways its tail, and flicks one ear back every 2 to 5.5 seconds.
- **Falling and landing.** Off the ground for more than 0.15 s (not the top of a step) it throws its arms out and its tail up; it lands in a crouch as deep as the fall was hard, and stands again within 0.45 s.
- **Poses from elsewhere.** `motion.pose(overrides)` takes any joints in place of its own, such as both arms forward to aim while the legs go on walking. `fox.attach('handL' | 'handR' | 'back')` gives a `THREE.Object3D` that moves with the fox, to hang a crossbow, a hook or a carried thing on.

## The camera

- It turns about a point 1.55 m over the feet and wants to be 2.8 m behind it along the way the player looks, 0.4 m to the right and 0.45 m above, looking 0.12 rad lower than the player so that the feet are in the picture. Looking down lifts it behind; looking up lowers it.
- **No seeing through walls.** The straight line out from the pivot to that place is tried with the level's own `nearest`, the question the movement asks, every 0.1 m, and the edge found more closely by halves. The camera stops 0.2 m short of anything, far more than the corners of its nearest picture plane. It comes in at once and eases back out (a twentieth of the way left after a second), so it does not jump about by doorways.
- **First person where there is no room.** With less than 0.7 m clear on the line, as with a wall right behind or in a narrow passage, it is at the fox's eye, and the fox is not drawn; it comes back out only with 1 m clear, so it does not flicker at the edge. On a spiral stair it is held in by the tower's wall, about a metre behind.
- **The carried light** (#46) is in the fox's hand in third person, ahead of it the way it faces, whichever way the camera looks.
- **Indoors** the fox has 55% of the sky's light, eased in over a few steps, for the scene's sky light does not know about roofs. The castle's lamps do not light it; the carried light does.

## The switch

*View* in the cog: *First person* or *Third person*. It holds at once and is kept on the device (`castle controls` in local storage). Third person is the default (a call for Ed). In first person nothing of the fox is drawn. *Copy debug info* says which view is on.

## Checks

- `test/followCamera.test.ts`: the camera's place in the open, turned, looking down; pulled in by a wall behind and never through it in any picture while backing towards it; in at once and out gently; first person in a narrow passage, and back out only with room to spare; all the way up a spiral stair inside its tower; and from 300 places in a cluttered room, never within 0.06 of a face nor seen through one, by a check that owes nothing to the camera's (a ray cast and closest-point search over the same triangles).
- `test/foxMotion.test.ts`, `test/foxModel.test.ts`: facing, paces, stride lengths, idle life, falls and landings, overrides; one draw, its size, and attachments.
- `test/followCameraSpeed.test.ts` `[timed]`: the camera and the pose together, under 0.5 ms a picture (about 0.15 ms on the build machine).
- `node test/browser/iphone.ts - views`: on an imitated iPhone, third person to begin with, the fox turning to the way the stick sends it, and the switch to first person kept after a reload. It also runs with the rest of `iphone.ts`.
