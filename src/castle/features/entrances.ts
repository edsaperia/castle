// What stands before each of the castle's gates: gatehouses, drawbridges, barbicans and porches (docs/ENTRANCES.md).
import { buildEntrance } from '../entranceStone';
import { entrancesOf } from '../entrances';
import { feature } from '../feature';
import { isGateWound } from '../machines/wheelPlace';

export const entrances = feature({
  name: 'entrances',

  make({ storeys, outsideAt }) {
    for (const entrance of entrancesOf(storeys.plan)) buildEntrance(outsideAt(entrance.at), entrance, entrance.isFront && isGateWound(storeys));
  },
});
