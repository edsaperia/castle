"""Which of an animal's five outfits it is made in: 1 rags, 2 patched, 3 leather, 4 hard leather, 5 banded mail. Each animal has a wardrobe
(`fox_rogue.py` and the rest) from one kit of clothes (`rogue.py`), and a head from `faces.py`."""
import importlib

STEPS = ('rags', 'patched', 'leather', 'hard leather', 'banded mail')
OWN = 3         # the one in an animal's own file, with its clips


def dressed(F, step=OWN):
    """Has an animal's `make` give it this outfit. The faces go with it, for they are made the same way."""
    F.make = importlib.import_module(f"{F.__name__.split('_')[0]}_rogue").make(F, step)
