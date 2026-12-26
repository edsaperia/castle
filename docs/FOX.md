# The fox and the third-person view

Ed, 2026-12-26: "The player is perhaps an anthropomorphic fox; make a model and try third person."

Work in progress (PR for the fox). The plan:

- **The fox** (`src/player/foxRig.ts`, plain numbers; `src/player/foxModel.ts`, Three.js): an upright fox in a hooded tunic and short cloak, one skinned mesh of rigid parts on a few bones, flat-shaded with vertex colours. About the player's own size: the body cylinder (0.5 m across, 1.75 m tall) holds it, ears to the top.
- **Its motion** (`src/player/foxMotion.ts`, plain numbers): which way it faces (it turns to the way it walks), the stride for walk and jog, breathing, tail sway and an ear twitch when still, a fall and a landing. A pose is a list of joint angles; the model only applies them.
- **The camera** (`src/player/followCamera.ts`, plain numbers over the `Level`): behind and a little above, over the right shoulder, turned by swipes as now. It is pulled in when the level is behind it, using the same collision the player walks with, and goes to the eye (first person) when there is no room, as on a spiral stair.
- **The switch**: *View: first person / third person* in the cog, kept on the device with the other control settings.
