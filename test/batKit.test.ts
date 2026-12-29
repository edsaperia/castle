// Bat's kit (src/minigames/roofs/kit.ts), on a yard of plain boxes. In grid units (2 m each); up is y.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { startKit, whirled, type Kit, type KitAsked } from '../src/minigames/roofs/kit';
import { KIT } from '../src/minigames/roofs/measures';
import { drawnReach, isReaching } from '../src/minigames/roofs/words';
import { askedFor } from '../src/minigames/names';
import { createMeshLevel } from '../src/player/meshLevel';
import { createRopes, lieOf } from '../src/ropes/ropes';
import { metres } from '../src/scale';

const TICK = 1 / 60;
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const ground = box(-200, -0.5, -200, 200, 0, 200);
const yard = (...boxes: THREE.BufferGeometry[]) => createMeshLevel([ground.clone(), ...boxes]);
/** Looking and going along -z unless told otherwise. */
const asks = (more: Partial<KitAsked> = {}): KitAsked => ({ right: 0, up: 1, isHeld: false, yaw: 0, ...more });
function go(kit: Kit, seconds: number, more: Partial<KitAsked> | ((kit: Kit) => Partial<KitAsked>) = {}, until: (kit: Kit) => boolean = () => false) {
  for (let t = 0; t < seconds - 1e-9 && !until(kit); t += TICK) kit.tick(TICK, asks(typeof more === 'function' ? more(kit) : more));
  return kit;
}
/** Lets go of the button first: a press is a new one. */
const press = (kit: Kit, more: Partial<KitAsked> = {}) => { kit.tick(TICK, asks({ ...more, isHeld: false })); kit.tick(TICK, asks({ ...more, isHeld: true })); };
const at = (x: number, y: number, z: number, yaw = 0) => ({ x, y, z, yaw });
const kinds = (kit: Kit) => kit.happenings.map(({ kind }) => kind);

describe('on his feet', () => {
  it('runs at his pace, leaps a gap from one roof to the next, and runs on', () => {
    // Two roofs 6 m up and 4 m apart.
    const kit = startKit(yard(box(-3, 0, -5, 3, 3, 1), box(-3, 0, -13, 3, 3, -7)), at(0, 3, 0));
    go(kit, 4, {}, ({ at: { z } }) => z < -4.7);
    expect(Math.hypot(kit.velocity.x, kit.velocity.z)).toBeCloseTo(KIT.run.speed, 2);
    press(kit);
    go(kit, 2, {}, ({ doing }) => doing === 'runs');
    expect(kit.at.y).toBeCloseTo(3, 3);
    expect(kit.at.z).toBeLessThan(-7);
  });

  it('goes over a parapet by himself without stopping, and on to what is broader', () => {
    const kit = startKit(yard(box(-3, 0, -3.15, 3, metres(1), -3), box(-3, 0, -9, 3, metres(1.1), -6)), at(0, 0, 0));
    let slowest = Infinity;
    go(kit, 0.5);
    go(kit, 4, {}, ({ at: { z } }) => { slowest = Math.min(slowest, Math.hypot(kit.velocity.x, kit.velocity.z)); return z < -4; });
    expect(kinds(kit)).toContain('vaults');
    expect(slowest).toBeGreaterThan(KIT.run.speed * 0.8);
    expect(kit.at.y).toBeCloseTo(0, 2);
    go(kit, 2, {}, ({ at: { z } }) => z < -7);
    expect(kit.at.y).toBeCloseTo(metres(1.1), 2);
  });
});

describe('on a wall', () => {
  it('runs along it held, up a little and then down, and leaps off it let go', () => {
    const kit = startKit(yard(box(0.4, 0, -30, 1, 6, 5)), at(0, 0, 0));
    const slant = { yaw: -0.5 };
    go(kit, 0.35, slant);
    press(kit, slant);
    go(kit, 0.6, { ...slant, isHeld: true }, ({ doing }) => doing === 'along a wall');
    expect(kit.doing).toBe('along a wall');
    const from = kit.at;
    let highest = 0;
    go(kit, 0.8, { ...slant, isHeld: true }, ({ at: { y } }) => { highest = Math.max(highest, y); return false; });
    expect(kit.doing).toBe('along a wall');
    expect(from.z - kit.at.z).toBeGreaterThan(KIT.wall.speed * 0.7);
    expect(highest).toBeGreaterThan(from.y + 0.2);
    kit.tick(TICK, asks(slant));
    expect(kit.doing).toBe('leaps');
    expect(kit.velocity.x).toBeLessThan(-metres(2));
    expect(kit.velocity.y).toBeGreaterThan(metres(3));
  });

  it('is off it by itself in the end, however long the button is held', () => {
    const kit = startKit(yard(box(0.4, 0, -60, 1, 9, 5), box(-1, 0, -1.4, 0.4, 4, 5)), at(0, 4, 0));
    go(kit, 0.1, { yaw: -0.5 });
    press(kit, { yaw: -0.5 });
    const first = go(kit, 0.6, { yaw: -0.5, isHeld: true }, ({ doing }) => doing === 'along a wall').time;
    expect(kit.doing).toBe('along a wall');
    go(kit, 4, { isHeld: true }, ({ doing }) => doing !== 'along a wall');
    expect(kit.time - first).toBeGreaterThan(KIT.wall.takes - 0.1);
    expect(kit.time - first).toBeLessThan(KIT.wall.takes + 0.2);
  });

  it('goes up a wall he faces and over the top of it', () => {
    const kit = startKit(yard(box(-3, 0, -8, 3, 4, -2)), at(0, 0, 0));
    go(kit, 1);
    press(kit);
    expect(kit.doing).toBe('climbs');
    go(kit, 6, { isHeld: true }, ({ doing }) => doing === 'runs');
    expect(kinds(kit)).toContain('over the top');
    expect(kit.at.y).toBeCloseTo(4, 2);
  });
});

describe('his hook', () => {
  // A beam across, 9 m up, 8 m ahead, and a roof 5 m up to leap from.
  const beam = () => yard(box(-3, 0, -1, 3, 2.5, 3), box(-3, 4.4, -4.6, 3, 4.6, -4));
  const swung = () => {
    const kit = startKit(beam(), at(0, 2.5, 1));
    go(kit, 4, {}, ({ at: { z } }) => z < -0.7);
    press(kit);
    go(kit, 0.25);
    return kit;
  };

  it('is what the button does where there is something to hold, and he swings on it past where it holds, and lets go', () => {
    const kit = swung();
    expect(kit.next).toBe('hook');
    press(kit);
    expect(kit.doing).toBe('swings');
    const { anchor, long } = kit.rope!;
    expect(anchor.y).toBeGreaterThan(4);
    let furthest = 0;
    go(kit, 2.5, { isHeld: true }, ({ at: { x, y, z } }) => { furthest = Math.max(furthest, Math.hypot(x - anchor.x, y + KIT.chest - anchor.y, z - anchor.z)); return z < anchor.z - 1; });
    expect(kit.doing).toBe('swings');
    expect(kit.at.z).toBeLessThan(anchor.z - 0.9);
    // The rope draws him in to its length, and he is never on the ground by it.
    expect(Math.hypot(kit.at.x - anchor.x, kit.at.y + KIT.chest - anchor.y, kit.at.z - anchor.z)).toBeLessThan(long + 0.05);
    expect(furthest).toBeLessThan(KIT.hook.most);
    kit.tick(TICK, asks());
    expect(kit.doing).toBe('leaps');
    expect(-kit.velocity.z).toBeGreaterThan(metres(4));
  });

  it('gives him no speed that he did not fall for', () => {
    const kit = swung();
    press(kit);
    const all = () => { const { x, y, z } = kit.velocity; return (x * x + y * y + z * z) / 2 + KIT.hook.falls * kit.at.y; };
    go(kit, 0.5, { up: 0, isHeld: true });
    const first = all();
    let most = 0;
    go(kit, 6, { up: 0, isHeld: true }, () => { most = Math.max(most, all()); return false; });
    expect(kit.doing).toBe('swings');
    expect(most).toBeLessThan(first * 1.05);
  });

  it('takes the top of a tower beside his way, and swung at a wall he goes on up it or along it', () => {
    // From a roof 5 m up to a tower ahead, 16 m high.
    const kit = startKit(yard(box(-3, 0, -1, 3, 2.5, 3), box(-2, 0, -9, 2, 8, -5)), at(0, 2.5, 1));
    go(kit, 4, {}, ({ at: { z } }) => z < -0.7);
    press(kit);
    go(kit, 0.25);
    expect(kit.next).toBe('hook');
    expect(kit.hold!.y).toBeCloseTo(8, 2);
    press(kit);
    expect(kit.doing).toBe('swings');
    go(kit, 4, { isHeld: true }, ({ doing }) => doing !== 'swings');
    expect(['climbs', 'along a wall']).toContain(kit.doing);
    go(kit, 8, { isHeld: true }, ({ doing }) => doing === 'runs');
    expect(kit.at.y).toBeCloseTo(8, 1);
  });

  it('needs no press of its own for his wings: held on from the leap, they open as he begins to fall', () => {
    const kit = startKit(yard(box(-3, 0, -1, 3, 8, 3)), at(0, 8, 0));
    press(kit);
    go(kit, 0.2, { isHeld: true });
    expect(kit.doing).toBe('leaps');
    go(kit, 1, { isHeld: true }, ({ doing }) => doing === 'glides');
    expect([kit.doing, kinds(kit).at(-1)]).toEqual(['glides', 'opens his wings']);
    // Let go of as he leaps, they stay shut.
    const other = startKit(yard(box(-3, 0, -1, 3, 8, 3)), at(0, 8, 0));
    press(other);
    go(other, 1);
    expect(kinds(other)).not.toContain('opens his wings');
  });

  it('is not thrown where there is nothing over him: there he opens his wings', () => {
    const kit = startKit(yard(box(-3, 0, -1, 3, 12, 3)), at(0, 12, 1));
    go(kit, 4, {}, ({ at: { z } }) => z < -0.7);
    press(kit);
    go(kit, 0.3);
    expect([kit.hold, kit.next]).toEqual([undefined, 'glide']);
    press(kit);
    expect(kit.doing).toBe('glides');
  });

  it('is out of his paws, and he is on his feet, once he is set down again where he began', () => {
    const kit = swung();
    press(kit);
    go(kit, 0.5, { isHeld: true });
    expect(kit.doing).toBe('swings');
    kit.goBack();
    expect([kit.doing, kit.rope, kit.at]).toEqual(['runs', undefined, { x: 0, y: 2.5, z: 1 }]);
    go(kit, 0.5, { up: 0 });
    expect(kit.at.y).toBeCloseTo(2.5, 5);
  });

  it('is offered for a way down over a battlement, and not over a wall that he could not vault', () => {
    const behind = (high: number) => { const kit = startKit(yard(box(-3, 0, -1, 3, 8, 3), box(-3, 8, -1, 3, 8 + metres(high), -0.7)), at(0, 8, -0.2)); go(kit, 0.05, { up: 0 }); return kit; };
    expect(behind(2).downAt).toBeUndefined();
    const kit = behind(0.9);
    expect(kit.downAt).toBeDefined();
    kit.goDown();
    expect(kit.rope!.anchor.y).toBeGreaterThan(8 + metres(0.9));
    go(kit, 6, { up: 0, isHeld: true }, ({ doing }) => doing === 'runs');
    expect(kit.at.y).toBeCloseTo(0, 1);
    expect(kit.at.z).toBeLessThan(-1);
  });

  it('takes him down from an edge, stops when it is let go of, and is left hanging', () => {
    const ropes = createRopes();
    const kit = startKit(yard(box(-3, 0, -1, 3, 8, 3)), at(0, 8, -0.7), ropes);
    go(kit, 0.05, { up: 0 });
    expect(kit.downAt).toBeDefined();
    kit.goDown();
    go(kit, 0.5, { up: 0, isHeld: true });
    const { y } = kit.at;
    expect(y).toBeLessThan(6.5);
    go(kit, 0.5, { up: 0 });
    expect(kit.at.y).toBeCloseTo(y, 5);
    go(kit, 6, { up: 0, isHeld: true }, ({ doing }) => doing === 'runs');
    expect(kit.at.y).toBeCloseTo(0, 2);
    const [{ ends: [high, low], stands }] = ropes.all;
    expect([high.by, low.by, lieOf(ropes.all[0])]).toEqual(['hook', 'nothing', 'hangs']);
    expect(high.at.y).toBeGreaterThan(8);
    expect(stands!.top.y).toBeCloseTo(8, 5);
  });

  it('is climbed again from its foot, and gone down again from its top without another being left', () => {
    const ropes = createRopes();
    const kit = startKit(yard(box(-3, 0, -1, 3, 8, 3)), at(0, 8, -0.7), ropes);
    go(kit, 0.05, { up: 0 });
    kit.goDown();
    go(kit, 6, { up: 0, isHeld: true }, ({ doing }) => doing === 'runs');
    go(kit, 0.3, { up: 0 });
    expect(kit.next).toBe('climb');
    press(kit, { up: 0 });
    expect(kit.doing).toBe('on a rope');
    go(kit, 1, { up: 0, isHeld: true });
    const { y } = kit.at;
    expect(y).toBeGreaterThan(1);
    go(kit, 0.5, { up: 0 });
    expect(kit.at.y).toBe(y);
    go(kit, 12, { up: 0, isHeld: true }, ({ doing }) => doing === 'runs');
    expect(kinds(kit).at(-1)).toBe('up the rope');
    go(kit, 0.2, { up: 0 });
    expect(kit.at.y).toBeCloseTo(8, 3);
    expect(kit.downAt).toBeDefined();
    kit.goDown();
    go(kit, 8, { up: 0, isHeld: true }, ({ doing }) => doing === 'runs');
    expect(kit.at.y).toBeCloseTo(0, 2);
    expect(ropes.all.length).toBe(1);
  });
});

describe('a rope across, for somebody else', () => {
  // Two towers 8 high, 5 apart, with a low battlement on the one he is on.
  const towers = (...more: THREE.BufferGeometry[]) => yard(box(-3, 0, -1, 3, 8, 3), box(-3, 8, -1, 3, 8.4, -0.8), box(-3, 0, -9, 3, 8.4, -6), ...more);
  const aiming = (ropes = createRopes()) => {
    const kit = startKit(towers(), at(0, 8, -0.3), ropes);
    go(kit, 1.5, { up: 0 }, ({ acrossTo }) => acrossTo !== undefined);
    expect(kit.acrossTo).toBeDefined();
    kit.goAcross();
    go(kit, 0.3, { up: 0 });
    expect([kit.next, kit.downAt]).toEqual(['throw', undefined]);
    return kit;
  };
  /** Whirls the hook until it reaches, and lets go. */
  const throwsIt = (kit: Kit) => { go(kit, 3, { up: 0, isHeld: true }, isReaching); go(kit, 0.05, { up: 0 }); };
  const thrown = (ropes = createRopes()) => {
    const kit = aiming(ropes);
    throwsIt(kit);
    expect(kit.doing).toBe('throws across');
    go(kit, 1, { up: 0 }, ({ doing }) => doing === 'pulls tight');
    expect(kit.next).toBe('pull');
    return kit;
  };

  it('is offered only where there is something level to hold it beyond a drop', () => {
    const kit = startKit(yard(box(-3, 0, -1, 3, 8, 3)), at(0, 8, -0.3));
    go(kit, 2, { up: 0 });
    expect(kit.acrossTo).toBeUndefined();
    kit.goAcross();
    expect(kit.doing).toBe('runs');
  });

  it('is thrown as the button is let go, holds once it is pulled tight, and stays in the castle with a place to stand at each end', () => {
    const ropes = createRopes();
    const kit = thrown(ropes);
    go(kit, 6, { up: 0, isHeld: true }, ({ across }) => across!.tight >= KIT.across.tight);
    expect(ropes.all.length).toBe(0);
    go(kit, 0.05, { up: 0 });
    expect(kinds(kit).at(-1)).toBe('is tight, level');
    expect([kit.doing, kit.across]).toEqual(['runs', undefined]);
    const [rope] = ropes.all;
    expect(lieOf(rope)).toBe('level');
    expect(rope.ends.map(({ by }) => by)).toEqual(['hook', 'hook']);
    expect([rope.stands!.top.z, rope.stands!.foot.z].sort((a, b) => a - b)[0]).toBeLessThan(-6);
    // It is no way up: at its end he can only leap, and one from there is enough.
    expect(kit.next).toBe('leap');
    go(kit, 2, { up: 0 });
    expect(kit.acrossTo).toBeUndefined();
  });

  it('slopes to a lower tower, and he slides down it as anybody does, to where one stands at its far end', () => {
    // The far tower 4 m lower: 4 m down over some 12 m across is steeper than a walk, so it slopes.
    const ropes = createRopes();
    const kit = startKit(yard(box(-3, 0, -1, 3, 8, 3), box(-3, 8, -1, 3, 8.4, -0.8), box(-3, 0, -9, 3, 6.4, -6)), at(0, 8, -0.3), ropes);
    go(kit, 1.5, { up: 0 }, ({ acrossTo }) => acrossTo !== undefined);
    kit.goAcross();
    go(kit, 0.3, { up: 0 });
    throwsIt(kit);
    go(kit, 1, { up: 0 }, ({ doing }) => doing === 'pulls tight');
    go(kit, 6, { up: 0, isHeld: true }, ({ across }) => across!.tight >= KIT.across.tight);
    go(kit, 0.05, { up: 0 });
    expect(kinds(kit).at(-1)).toBe('is tight, sloping');
    const [rope] = ropes.all;
    expect(lieOf(rope)).toBe('slopes');
    // Where he stands, at its top, it takes him down.
    expect(kit.downAt).toBeDefined();
    kit.goDown();
    expect([kit.doing, kinds(kit).at(-1), kit.next]).toEqual(['slides', 'slides down', 'slide']);
    let lowest = Infinity;
    go(kit, 10, { up: 0 }, ({ doing, at: { y } }) => { lowest = Math.min(lowest, y); return doing === 'runs'; });
    expect([kit.doing, kinds(kit).at(-1), kit.sliding]).toEqual(['runs', 'stands', undefined]);
    expect(kit.at).toEqual(rope.stands!.foot);
    // Hanging under it all the way: his feet as far under the paws as he is tall, below the far tower's top as he comes to it.
    expect(lowest).toBeLessThan(6.4);
  });

  it('goes slack again if it is let go of too soon, and comes off if it is pulled too hard', () => {
    const ropes = createRopes();
    const kit = thrown(ropes);
    go(kit, 0.6, { up: 0, isHeld: true });
    const { tight } = kit.across!;
    go(kit, 0.5, { up: 0 });
    expect(kit.across!.tight).toBeLessThan(tight);
    go(kit, 5, { up: 0, isHeld: true }, ({ doing }) => doing !== 'pulls tight');
    expect([kit.doing, kinds(kit).at(-1), ropes.all.length]).toEqual(['aims across', 'slips', 0]);
  });

  it('comes too short where it is let go of too soon or too late, and he draws it in and throws again', () => {
    const ropes = createRopes();
    const kit = aiming(ropes);
    // Its reach swells to the far tower and sinks back, again and again.
    for (const held of [0.3, KIT.whirl.takes * 0.85, KIT.whirl.takes * 1.1]) {
      go(kit, held, { up: 0, isHeld: true });
      expect(isReaching(kit)).toBe(false);
      go(kit, 3, { up: 0 }, ({ doing }) => doing === 'draws in');
      expect([kinds(kit).at(-1), kit.next, ropes.all.length]).toEqual(['too short', 'throw', 0]);
      go(kit, KIT.across.draws + 0.1, { up: 0 });
      expect([kit.doing, kit.across!.reach]).toEqual(['aims across', undefined]);
    }
    throwsIt(kit);
    go(kit, 1, { up: 0 }, ({ doing }) => doing === 'pulls tight');
    expect(kinds(kit).at(-1)).toBe('holds across');
  });

  it('catches still where it is let go of a little after it reached, and is whirled at once by one who holds as it comes in', () => {
    const kit = aiming();
    go(kit, 3, { up: 0, isHeld: true }, isReaching);
    go(kit, 3, { up: 0, isHeld: true }, (one) => !isReaching(one));
    go(kit, KIT.whirl.late - 0.08, { up: 0, isHeld: true });
    expect(isReaching(kit)).toBe(false);
    go(kit, 1, { up: 0 }, ({ doing }) => doing === 'pulls tight');
    expect(kinds(kit).at(-1)).toBe('holds across');

    const other = aiming();
    go(other, 0.3, { up: 0, isHeld: true });
    go(other, 1, { up: 0 }, ({ doing }) => doing === 'draws in');
    go(other, 3, { up: 0, isHeld: true }, isReaching);
    go(other, 1, { up: 0 }, ({ doing }) => doing === 'pulls tight');
    expect(kinds(other).at(-1)).toBe('holds across');
  });

  it('is drawn touching the ring only while it would catch', () => {
    for (let t = 0; t < KIT.whirl.takes; t += 1 / 60) {
      const reach = whirled(t);
      if (reach >= KIT.whirl.catches) expect(drawnReach(reach)).toBe(1);
      else expect(drawnReach(reach)).toBeLessThan(0.85);
    }
  });

  it('is aimed by a swipe as well as by the stick', () => {
    const [kit, other] = [aiming(), aiming()];
    const before = kit.yaw;
    for (let i = 0; i < 10; i++) kit.tick(TICK, asks({ up: 0, swiped: 0.02 }));
    expect(kit.yaw - before).toBeCloseTo(0.2, 6);
    go(other, 0.2, { up: 0 });
    expect(other.yaw).toBeCloseTo(before, 6);
  });

  it('reaches for long enough to be let go of by hand, and not at once', () => {
    const reaches = Array.from({ length: Math.round(KIT.whirl.takes * 60) }, (_, k) => whirled(k / 60) >= KIT.whirl.catches);
    expect(reaches.indexOf(true) / 60).toBeGreaterThan(0.5);
    expect(reaches.filter(Boolean).length / 60).toBeGreaterThan(0.4);
  });

  it('is not thrown where he has turned from it, and can be left', () => {
    const kit = aiming();
    go(kit, 1.2, { up: 0, right: 1 });
    expect(kit.across).toBeUndefined();
    press(kit, { up: 0 });
    kit.tick(TICK, asks({ up: 0 }));
    expect([kit.doing, kinds(kit).at(-1)]).toEqual(['aims across', 'falls short']);
    kit.goAcross();
    expect(kit.doing).toBe('runs');
  });
});

describe('his wings', () => {
  const tower = () => yard(box(-2, 0, -2, 2, 15, 2));
  const gliding = () => {
    const kit = startKit(tower(), at(0, 15, 0));
    go(kit, 4, {}, ({ at: { z } }) => z < -1.7);
    press(kit);
    go(kit, 0.3);
    press(kit);
    return kit;
  };

  it('carry him far: from 30 m up, more than 100 m, and he lands running', () => {
    const kit = gliding();
    go(kit, 40, { up: 0, isHeld: true }, ({ doing }) => doing === 'runs');
    expect(kit.doing).toBe('runs');
    expect(-kit.at.z).toBeGreaterThan(metres(100));
    expect(Math.hypot(kit.velocity.x, kit.velocity.z)).toBeGreaterThan(metres(4));
  });

  it('turn him by the stick, dive forward faster, and rise back only while he has the speed', () => {
    const kit = gliding();
    go(kit, 1, { up: 0, right: 1, isHeld: true });
    expect(kit.yaw).toBeLessThan(-0.8);
    const before = Math.hypot(kit.velocity.x, kit.velocity.y, kit.velocity.z);
    go(kit, 1.2, { up: 1, isHeld: true });
    expect(Math.hypot(kit.velocity.x, kit.velocity.y, kit.velocity.z)).toBeGreaterThan(before * 1.2);
    const low = kit.at.y;
    let highest = low;
    go(kit, 6, { up: -1, isHeld: true }, ({ at: { y } }) => { highest = Math.max(highest, y); return false; });
    expect(highest).toBeGreaterThan(low + 0.3);
    expect(kit.at.y).toBeLessThan(highest);
  });

  it('catch him however far he falls', () => {
    const kit = startKit(tower(), at(0, 15, 0));
    go(kit, 4, {}, ({ at: { z } }) => z < -2.6);
    let fastest = 0;
    go(kit, 10, { up: 0 }, ({ at: { y }, velocity, doing }) => { if (y < 0.4) fastest = Math.max(fastest, -velocity.y); return doing === 'runs'; });
    expect(kinds(kit)).toContain('is caught');
    expect(kit.doing).toBe('runs');
    expect(fastest).toBeLessThan(KIT.caught.faster);
  });
});

it('is asked for by ?bat, and a minigame asked for by name comes before it', () => {
  expect(askedFor('?bat&seed=8')?.name).toBe('roofs');
  expect(askedFor('?bat&minigame=swing')?.name).toBe('swing');
  expect(askedFor('?seed=8')).toBeUndefined();
});
