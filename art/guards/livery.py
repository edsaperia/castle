"""Writes the houses' arms for the site: python livery.py ../../src/materials/houseArms.ts
Their colours and beasts are those of houses.py and arms.py, so a change there is a change on every flag and shield."""
import base64, sys
import numpy as np
from PIL import Image, ImageDraw
from houses import HOUSES
from arms import FIGURES

SIZE = 72
rgb = lambda h: '[' + ', '.join(str(int(h[i:i + 2], 16)) for i in (1, 3, 5)) + ']'


def bits(figure):
    big = 8; im = Image.new('L', (SIZE * big, SIZE * big), 0); d = ImageDraw.Draw(im); at = lambda p: ((p[0] / 1.04 + 1) / 2 * SIZE * big, (1 - p[1] / 1.04) / 2 * SIZE * big)
    for poly, tone in FIGURES[figure]: d.polygon([at(p) for p in poly], fill=255 if tone else 0)
    on = np.asarray(im.resize((SIZE, SIZE), Image.BOX)) > 127; return base64.b64encode(np.packbits(on).tobytes()).decode()


lines = ["// The arms of the houses that hold the castles: made by art/guards/livery.py from the guards' own colours and beasts, so change them there.",
         "// `beast` is a picture of " + f"{SIZE} by {SIZE} dots, a bit each, from its top left.", "import type { HouseName } from '../houses';", "import type { Colour } from './surface';", "",
         f"export const BEAST_SIZE = {SIZE};",
         "export const HOUSE_ARMS: Readonly<Record<HouseName, { readonly field: Colour; readonly second: Colour; readonly metal: Colour; readonly beast: string }>> = {"]
for key, hs in HOUSES.items():
    field, metal = hs['panel']; second = next(c for c in (*hs['colours'], '#26232c') if c != field)
    lines.append(f"  {key}: {{ field: {rgb(field)}, second: {rgb(second)}, metal: {rgb(metal)}, beast: '{bits(hs['figure'])}' }},")
open(sys.argv[1], 'w').write('\n'.join(lines + ['};', '']))
