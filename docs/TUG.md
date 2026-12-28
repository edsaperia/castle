# Dog's tug

A minigame (`src/minigames/tug/`, `?minigame=tug&round=1..5`), from the tug of war ([issue #222](https://github.com/edsaperia/castle/issues/222)): Dog and a guard on the chain of a portcullis, which is down in the doorway behind him. The chain comes out over the arch to his paw and on to her teeth, so every pace she hauls him in from the doorway lifts it. **Rough:** being tried in heists; nothing about it has been ruled on by Ed.

**The thumb** is that of all Dog's barging games ([BARGE.md](BARGE.md)), with the button alone: held, she digs in and is wound up; let go, she heaves.

## The rules (`tug.ts`)

- He goes by turns: he **rests**, he shows that he is about to pull (red spots fill over him), and he **pulls**.
- Dug in when he pulls, she hardly moves; loose, or only just dug in, she is dragged. So she digs in as the spots fill, and holds through it.
- Letting go as he rests is a **heave**, worth more the more she was wound up, and worth nothing for a tap: mashing the button wins nothing. While the spots fill it is worth half. In the middle of a pull it costs her ground.
- She can't dig in for ever: after three seconds her paws slip.
- From round 3 he sometimes only makes as if to pull; from round 2 he sometimes pulls twice.
- **How far up the gate is** shows how it stands between them: it rises as he is hauled in, and sinks as he has the ground back. Nothing is painted on the floor.
- Hauled in 1.15 m, with the gate well over half up, he loses his temper, and pulls with all he has: four spots. Then she **lets go of it**, and he goes backwards under it with the chain in his paw, which runs it right up. Held on to, or let go of too soon, he has a quarter of the ground back.
- Dragged to his feet, she loses a moment and some ground, and takes hold again. Nobody is out. After nearly twice the par he tires, and what he takes is worth a third.

## Where it can be (`place.ts`)

Indoors, before a doorway that a portcullis fits, with 5.4 m of clear floor in from it, half that far to the side for the camera, and a metre beyond. The camera is wherever both of them, from one end of the tug to the other, are in sight and in the picture and largest, with the grille in sight too where it can be, up to the head of its arch where there is room, so that the chain is seen to go to it. He stands turned a little towards it. It stops every few milliseconds as it looks.

**In a heist** (`src/heist/games/tug.ts`): in a room that Dog's way goes through, at the doorway it goes on by. `?heist&try=tug&seed=1` begins just before one; with `&house=scratch` it is a bear. **It stands in the castle** ([BARGE.md](BARGE.md), *It stands in the hall*): the portcullis is the castle's own iron (`props/doors.ts`), down in that doorway with its chain hanging from when the heist's plan is made, and nobody goes through it; it is never put where somebody goes that way in a beat before. **What it leaves:** the portcullis up, for whoever comes after. He is asleep beyond it for as long as the minigame lasts.

He is drawn as the castle's guards are. A house's guard holds the chain in an outstretched paw; a plain one only leans back.

## A stranger in a heist

They won it in 55 s, and the best of it was his flight through the gateway. What was mended for them: the gate was edge on, a dark sliver, and no heave was seen to raise it, so the camera stands further round behind her, for as much of the gate's face as can be had with the two of them clear of each other; what is said is at the foot of the picture; the button says *Let go* and not *Heave* where letting go is what heaves; and a good heave is worth a sixth, a seventh and a ninth more in the first three rounds, for eight of them were too many.

## Not yet

- The drawbridge's own chain (a mill's sluice has its own now: [MINIGAMES.md](MINIGAMES.md), *The sluice*), once the gate has its treadwheel (#263).
- In *Only walk* no portcullis stands down for it: it would shut a way.
- He is nobody in the heist: not one of its guards, and gone once she is through.
- A movement of the guards' own for pulling, and one of Dog's for being dragged.
