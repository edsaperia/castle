// The great door of a vault, for whoever plays at it from the room before it (src/castle/strongroom.ts): where its face is,
// and the brass wheel on that. In the drawing's coordinates.
import { FACE, hungAt } from '../castle/ownLeaves';
import type { DressedCastle } from '../castle/dressCastle';
import { strongroomIn } from '../castle/strongroom';
import type { Vec } from '../play/vec';
import type { Level } from '../player/level';
import { BOSS, STRONG_DOOR } from '../props/strongroomDoor';
import { metres } from '../scale';

export interface GreatDoor {
  /** The room before it. */
  readonly room: string;
  readonly into: string;
  /** The middle of its foot, on the floor there, and how far its face is from the middle of the wall. */
  readonly at: Vec;
  readonly face: number;
  /** The level way out from it, and to the right of whoever stands before it. */
  readonly out: { readonly x: number; readonly z: number };
  readonly right: { readonly x: number; readonly z: number };
  readonly width: number;
  /** On which side its hinges are, for them: 1 on the right. */
  readonly hinges: 1 | -1;
}

/** The door of a vault that is the family's, which the crew open by hand; nothing in any other castle. */
export function familysDoor(dressed: DressedCastle, level: Pick<Level, 'surfaceBelow'>): GreatDoor | undefined {
  const place = dressed.storeys.plan.recipe.strongroom === 'family' ? strongroomIn(dressed) : undefined;
  if (!place) return undefined;
  const { door, room, before } = place;
  const [hung] = hungAt(door);
  const { at: [x, y, high], out: [ox, oy], half } = door;
  const [out, right] = [{ x: ox, z: -oy }, { x: -oy, z: -ox }];
  const foot = level.surfaceBelow(x + out.x, -y + out.z, high + metres(0.5), high - metres(0.5));
  if (!hung || foot === undefined) return undefined;
  // It opens to one side of the wall, with its back there; its face to the other is its own thickness on.
  const opensHere = Math.cos(hung.shut.turn) * oy - Math.sin(hung.shut.turn) * ox > 0;
  const runs = hung.run[0] * right.x - hung.run[1] * right.z;
  return { room: before, into: room, at: { x, y: foot, z: -y }, face: opensHere ? FACE : STRONG_DOOR.thick - FACE, out, right, width: half * 2, hinges: runs > 0 ? -1 : 1 };
}
/** The middle of its wheel, and that one's radius. */
export const wheelOf = ({ at, face, out, width }: GreatDoor): { readonly middle: Vec; readonly radius: number } =>
  ({ middle: { x: at.x + out.x * (face + BOSS.proud), y: at.y + BOSS.up, z: at.z + out.z * (face + BOSS.proud) }, radius: Math.min(BOSS.radius, width * 0.36) });
