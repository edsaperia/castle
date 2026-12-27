# Crew design C: true to the animal

The scripts behind design C of the crew contest (issue #107). `shared.py` has the tools: hand-laid rings of points, colour borders cut as edges, a skeleton with two-bone reach, and the drawing. `fox.py`, `mouse.py`, `bat.py` and `dachshund.py` hold one character each: head, ears, body, costume, expressions, poses and walk. `sheet.py` draws the pictures.

In a virtual environment outside the repository: `pip install bpy pillow numpy scipy`. Then, with `CREW_OUT` set to a folder outside it too:

    python sheet.py animal fox && python sheet.py join fox     # one sheet; CREW_Q=.5 CREW_N=10 for a quick one
    python sheet.py crew; python sheet.py lineup
    python sheet.py game fox (and the others); python sheet.py gamejoin
    python sheet.py gait fox (and the others); python sheet.py gaitjoin
