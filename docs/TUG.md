# Dog's tug

A minigame (`src/minigames/tug/`, `?minigame=tug&round=1..5`), from the tug of war ([issue #222](https://github.com/edsaperia/castle/issues/222)): Dog on one end of a ham, a guard on the other, and a barricaded doorway behind him. **Rough:** being tried in heists; nothing about it has been ruled on by Ed.

**The thumb** is that of all Dog's barging games ([BARGE.md](BARGE.md)), with the button alone: held, she digs in and is wound up; let go, she heaves.

## The rules (`tug.ts`)

- He goes by turns: he **rests**, he shows that he is about to pull (red spots fill over him), and he **pulls**.
- Dug in when he pulls, she hardly moves; loose, or only just dug in, she is dragged. So she digs in as the spots fill, and holds through it.
- Letting go as he rests is a **heave**, worth more the more she was wound up, and worth nothing for a tap: mashing the button wins nothing. While the spots fill it is worth half. In the middle of a pull it costs her ground.
- She can't dig in for ever: after three seconds her paws slip.
- From round 3 he sometimes only makes as if to pull; from round 2 he sometimes pulls twice.
- Pulled over the **gold line**, he loses his temper, and pulls with all he has: four spots. Then she **lets go of it**, and he goes backwards through the barricade. Held on to, or let go of too soon, he has some of the ground back.
- Dragged to his feet, she loses a moment and some ground, and takes hold again. Nobody is out. After nearly twice the par he tires, and what he takes is worth a third.

## Where it can be (`place.ts`)

Indoors, before a doorway with 5.4 m of clear floor in from it, half that far to the side for the camera, and a metre beyond. The camera is wherever both of them, from one end of the tug to the other, are in sight and in the picture and largest, with the barricade in sight too where it can be. It stops every few milliseconds as it looks.

**In a heist** (`src/heist/games/tug.ts`): in a room that Dog's way goes through, at the doorway it goes on by. `?heist&try=tug&seed=1` begins just before one; with `&house=scratch` it is a bear. **What it leaves:** the way is clear, and he is asleep beside it, for as long as the minigame lasts.

He is drawn as the castle's guards are. A house's guard holds the ham in an outstretched paw; a plain one only leans back.

## Not yet

- He is nobody in the heist: not one of its guards, and gone once she is through.
- A movement of the guards' own for pulling, and one of Dog's for being dragged.
