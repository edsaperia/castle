"""The houses: whose castle it is, in what colours, with what beast, and how its guard is made."""
import heads
from guard import *

# colours: the two of the stripes; third: garters and plume; panel: a flag's field and its beast. Never one plain colour, as each of the crew wears, nor the crew's own four.
HOUSES = {
    'crumb': dict(third='#f4b62e', plume='#fff3cf', beast='mice', name='Crumb', body=('stout', dict(leg=.30, torso=.38, w=.205, d=.18, belly=1.30, head=.03)), big=1.12, colours=('#4fa8e0', '#fbfaf4'), panel=('#4fa8e0', '#ffffff'), figure='mouse', fur='#f0a79f', head=heads.mouse, behind=heads.mouse_behind, blade='fork', 
                  tail=[(0, .20, .24), (.08, .34, .10), (.26, .42, .07), (.40, .40, .16), (.44, .36, .32), (.36, .34, .42)]),
    'dangle': dict(third='#c8371f', plume='#f6d9ae', beast='bats', name='Dangle', body=('stout', dict(leg=.28, torso=.43, w=.185, d=.155, belly=1.12, head=.05)), big=1.18, colours=('#f28a1e', '#2b2529'), panel=('#f28a1e', '#241d20'), figure='bat', fur='#5a4038', head=heads.bat, behind=heads.bat_behind, blade='wing', shoe='#2b2529'),
    'drool': dict(third='#d8343a', plume='#ffe27a', beast='hounds', name='Drool', body=('tall', dict(leg=.56, torso=.58, w=.180, d=.145, belly=1.12)), big=1.14, colours=('#2f62d9', '#ffd23a'), panel=('#2f62d9', '#ffd23a'), figure='hound', fur='#d3a873', head=heads.hound, behind=heads.hound_behind, blade='axe', 
                  tail=[(0, .20, .55), (.05, .34, .48), (.12, .46, .52), (.16, .54, .66), (.16, .56, .82), (.12, .54, .92)]),
    'honk': dict(third='#2b2730', plume='#f2901f', ruffs=[(.200, .0, 'neck'), (.165, .095, 'neck'), (.135, .185, 'neck2')], beast='geese', name='Honk', body=('stout', dict(leg=.34, torso=.42, w=.195, d=.170, belly=1.20, head=.02, neckup=.30, breeches=1.32)), big=1.22, colours=('#dc2a3c', '#fdfbf4'), panel=('#dc2a3c', '#ffffff'), figure='goose', fur='#fdfbf4', head=heads.goose, behind=heads.goose_behind, blade='axe', bird='web', foot='#f2901f', feather=True),
    'nod': dict(third='#8c2f57', plume='#fff4f2', beast='cats', name='Nod', body=('stout', dict(leg=.29, torso=.43, w=.215, d=.180, belly=1.28, head=.03)), big=1.14, colours=('#e4639a', '#fff4f2'), panel=('#e4639a', '#ffffff'), figure='cat', fur='#8f8a99', head=heads.cat, behind=heads.cat_behind, blade='moon', shoe='#a8527a',
                tail=[(0, .22, .25), (.10, .34, .20), (.24, .42, .24), (.36, .42, .38), (.38, .38, .54), (.32, .34, .66)]),
    'fleece': dict(third='#2b2228', plume='#f7f3e4', beast='sheep', name='Fleece', body=('stout', dict(leg=.32, torso=.44, w=.210, d=.180, belly=1.15, head=.05)), big=1.16, colours=('#2c9a54', '#f7f3e4'), panel=('#2c9a54', '#ffffff'), figure='ram', fur='#4a4048', head=heads.ram, behind=heads.ram_behind, blade='axe', shoe='#2a2228'),
    'hoot': dict(third='#ec8a1c', plume='#fbfaf6', beast='owls', name='Hoot', body=('stout', dict(leg=.27, torso=.46, w=.220, d=.190, belly=1.18, head=.04)), big=1.12, colours=('#fbfaf6', '#2b2932'), panel=('#fbfaf6', '#2b2932'), figure='owl', fur='#a87b52', head=heads.owl, behind=heads.owl_behind, blade='wing', bird='claw', foot='#e8a93a', feather=True),
    'scratch': dict(third='#f7ead0', plume='#e9a92e', beast='bears', name='Scratch', body=('tall', dict(leg=.45, torso=.58, w=.235, d=.185, belly=1.40, arm=.255, head=.03, foot=1.25)), big=1.16, colours=('#eba92c', '#1f5a3c'), panel=('#1f5a3c', '#f0b43a'), figure='bear', fur='#7a4c2c', head=heads.bear, behind=heads.bear_behind, blade='axe', shoe='#3a241a',
                    ruffs=[(.225, .012, 'neck')]),
    'swank': dict(third='#fbf8f3', plume='#c9283c', beast='foxes', name='Swank', body=('tall', dict(leg=.62, torso=.56, w=.145, d=.115, belly=1.0)), big=1.10, colours=('#f0c23e', '#26232c'), panel=('#26232c', '#f4c948'), figure='fox', fur='#3b3846', head=heads.fox, behind=heads.fox_behind, blade='moon', shoe='#26232c',
                  tail=[(0, .20, .62), (.06, .38, .50), (.20, .54, .48), (.36, .60, .60), (.42, .58, .80), (.40, .52, .98)]),
}


def make(key, face='proud', curl=(.75, .75), folds=None, **k):
    hs = HOUSES[key]; B = Body(hs['body'][0], **hs['body'][1]); M = Model(B.rig, folds)
    coat(M, B, hs); buckle(M, B, hs); limbs(M, B, hs, curl, feather=hs.get('feather', False)); [ruff(M, B, r, z, at=w) for r, z, w in hs.get('ruffs', [(.185, .012, 'neck')])]; hs['head'](M, B, hs, heads.face_of(face)); hs['behind'](M, B, hs, **k)
    return M, B, hs


def figure(key, pose=attention, face='proud', make_=None, **k):
    """A guard at his post, with what he holds: finished models for the camera."""
    M, B, hs = make(key, face, **(make_ or {})); p, at = pose(B, hs, tail=hs.get('tail'), **k) if pose is attention else pose(B, hs, **k)
    out = [M.finish(p)]
    for name, fn in (('pole', halberd), ('lamp', lantern)):
        if at.get(name): m = fn(hs); out.append(moved(m.finish(Pose(PROP)), *at[name]))
    return out + at.get('more', [])
