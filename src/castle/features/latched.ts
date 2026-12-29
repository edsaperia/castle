// The doors on a heist's ways that are only shut (src/heist/latched.ts), as they are drawn while they are not wholly open: the
// castle's own leaves, each on its hinge. Wide open they are the castle's again, drawn with all the others of their kind.
import * as THREE from 'three';
import { heistInPlay } from '../../heist/live';
import type { LatchedInPlay } from '../../heist/latched';
import { feature } from '../feature';
import { looseLeaf, type LooseLeaf } from '../looseLeaf';
import { hungAt, type Pose } from '../ownLeaves';
import { placeByHand } from './machines';

interface Hung { readonly one: LatchedInPlay; readonly leaves: readonly { readonly leaf: LooseLeaf; readonly shut: Pose; readonly open: Pose }[]; share: number }

export const latched = feature({
  name: 'latched',

  view: ({ materials }) => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Doors to be opened';
    let hung: Hung[] = [];
    let inSight: ReadonlySet<string> = new Set();

    function hang(one: LatchedInPlay): Hung {
      const { door } = one;
      const { models, pieces } = dressed.doors;
      const leaves = hungAt(door).flatMap(({ shut, open }, i) => {
        // As it is drawn with the others, its small door and all.
        const leaf = looseLeaf(materials, dressed, models[pieces[door.leaves[i].piece].model].door!, door.room);
        if (!leaf) return [];
        leaf.object.position.y = door.at[2];
        object.add(leaf.object);
        return [{ leaf, shut, open }];
      });
      return { one, leaves, share: -1 };
    }
    const drop = ({ leaves }: Hung) => { for (const { leaf } of leaves) leaf.dispose(); };
    const show = () => { for (const { one: { door }, leaves } of hung) for (const { leaf } of leaves) leaf.object.visible = inSight.has(door.room) || inSight.has(door.other); };

    return {
      object,
      showFor({ rooms }) {
        inSight = rooms;
        show();
      },
      move() {
        const all = (heistInPlay(dressed)?.latched ?? []).filter(({ share }) => share < 1);
        if (all.length !== hung.length || all.some((one, i) => one !== hung[i].one)) {
          for (const old of hung) if (!all.includes(old.one)) drop(old);
          hung = all.map((one) => hung.find((own) => own.one === one) ?? hang(one));
          show();
        }
        for (const own of hung) {
          if (own.share === own.one.share) continue;
          own.share = own.one.share;
          for (const { leaf: { object: leaf }, shut, open } of own.leaves) {
            leaf.position.set(shut.x + (open.x - shut.x) * own.share, leaf.position.y, -(shut.y + (open.y - shut.y) * own.share));
            leaf.rotation.y = shut.turn + (open.turn - shut.turn) * own.share;
            placeByHand(leaf);
          }
        }
      },
      dispose() {
        for (const own of hung) drop(own);
        hung = [];
      },
    };
  },
});
