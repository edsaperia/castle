// The shot in somebody else's scene: the crossbow is Fox's, and he comes with it (#553). A stranger walked into a hall as the
// mouse, was suddenly aiming a crossbow, and never knew who was shooting. So the picture cuts to him, who takes it up, with
// whoever's scene it is behind him; then it is aimed over his shoulder; and at its end it cuts back to them, where they stood.
import type { OpenCastle } from '../../castle/createCastle';
import type { CrewName } from '../../heist/ask';
import { clearTo, FACE, viewOf } from '../../heist/scenes/shots';
import { fits } from '../../play/body';
import { metres } from '../../scale';
import type { Playing, Seen, Spot } from '../minigame';
import { shot } from './onPage';
import { BROUGHT } from './words';

/** Seconds that he is seen from before him, of which so many first with the bow down; how far off, from how high, and how far round from his face. */
const FILM = { lasts: 2.6, down: 1.1, far: metres(2.1), high: 0.06, aside: [0.45, -0.45, 0.2, -0.2, 0.8, -0.8] } as const;
/** Where the other of them stands: so far behind him and to a side. */
const BEHIND = [[1.1, 0.7], [1.1, -0.7], [0.8, 1], [0.8, -1], [1.6, 0.4], [1.6, -0.4], [0.4, 1.1], [0.4, -1.1]] as const;

/** `who` is whose scene it is. */
export function broughtBy(castle: OpenCastle, round: Parameters<typeof shot.begin>[1], seed: number, room: string | undefined, who: CrewName): Playing | undefined {
  const own = shot.begin(castle, round, seed, room);
  if (!own) return undefined;
  const { level } = castle;
  const { x, y, z, yaw } = own.body;
  const about = { x, y: y + FACE.fox * 0.85, z };
  const [seenFrom] = FILM.aside.map((aside) => ({ aside, far: clearTo(level, about, yaw + aside, FILM.high, FILM.far) })).sort((a, b) => b.far - a.far);
  const clearOf = (at: Spot) => Math.abs((at.x - x) * Math.cos(yaw + seenFrom.aside) - (at.z - z) * Math.sin(yaw + seenFrom.aside));
  const beside: Spot | undefined = BEHIND.map(([back, aside]): Spot => ({ x: x + Math.sin(yaw) * metres(back) + Math.cos(yaw) * metres(aside), y, z: z + Math.cos(yaw) * metres(back) - Math.sin(yaw) * metres(aside), yaw }))
    .filter((at) => { const floor = level.surfaceBelow(at.x, at.z, y + metres(0.3), y - metres(0.3)); return floor !== undefined && Math.abs(floor - y) < metres(0.05) && fits(level, at); })
    // Not hidden behind him, as he is seen from before.
    .sort((a, b) => clearOf(b) - clearOf(a))[0];
  let film = 0;
  const isFilm = () => film < FILM.lasts;
  const front = (): Seen => ({ ...viewOf({ about, round: yaw + seenFrom.aside * (1 - 0.25 * (film / FILM.lasts)), high: FILM.high, far: seenFrom.far }), body: 1 });
  // All of the shot's own, but for these.
  return Object.create(own, Object.getOwnPropertyDescriptors({
    who: 'fox',
    isCutTo: true,
    // Said aloud, all of it; and on the page first that he is here, and then what for.
    told: `${BROUGHT} ${own.intro}`,
    get intro() { return isFilm() ? BROUGHT : own.intro; },
    tick(seconds: number, asked: Parameters<Playing['tick']>[1]) {
      if (isFilm()) {
        film += seconds;
        // A press has no wish to wait.
        if (asked.press && film > FILM.down) film = FILM.lasts;
        return;
      }
      own.tick(seconds, asked);
    },
    get body() { return isFilm() && film < FILM.down ? { ...own.body, doing: {} } : own.body; },
    camera: (seconds: number) => (isFilm() ? front() : own.camera(seconds)),
    get says() { return isFilm() ? { task: own.says.task, now: BROUGHT } : own.says; },
    get button() { return isFilm() ? '' : own.button; },
    // At the foot of the picture while his face is in it.
    get saysLow() { return isFilm() ? true : undefined; },
    get aim() { return isFilm() ? undefined : own.aim; },
    ...(beside && { friends: [{ who, at: beside, doing: {} }], ends: beside }),
  })) as Playing;
}
