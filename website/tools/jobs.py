"""Makes the photos of jobs in src/assets/jobs from the originals, which stay on the owner's computer.

    python tools/jobs.py [names] [--originals folder] [--out folder] [--size pixels]

Needs numpy and Pillow. The steps are the ones of a darkroom: straighten and crop, take out noise and dirt, give every
house the same light. What was built is never changed, only the walls and the light around it.
"""

import argparse
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).with_suffix('')))

import numpy as np  # noqa: E402
from darkroom import Print  # noqa: E402
from outlines import BASEMENT, BATTERY, BREAKERS, CORNER, HALLWAY, ROOF, TERMINALS  # noqa: E402

SITE = Path(__file__).parents[1]
# Focal lengths in pixels, calculated from what the cameras say about themselves.
PHONE, PHONE_WIDE, DRONE = 2658, 1502, 2773
# The same light in every house: white cabinets at one brightness, walls at another, in one quiet, warm grey.
CABINET, DARK = 0.7, 0.14
WALL = (0.0015, 0.0085)


def battery(photo):
    """Hidden: a cable duct on the left, a duct and a hanging cable of another system on the right, stains."""
    p = photo('20260902_155439.jpg', PHONE, turn=(14.51, -5.35, -0.38), box=(1120, 480, 3660, 3570)).calm(0.02)
    inverter = p.shape(*BATTERY['inverter'])
    boxes = p.shape(*BATTERY['boxes'])
    store = p.shape(*BATTERY['store'])
    pipes = p.cables(*BATTERY['pipes'])
    cables = p.cables(*BATTERY['cables'])
    # The mask of the thin black cables is not moved to an edge: it would lose them against the dark wall.
    things = np.maximum(p.snap(np.maximum.reduce([inverter, boxes, store, pipes])), cables)
    wall = 1 - things
    p.expose(((2800, 3100), (3400, 3400)), CABINET)
    p.expose(((1480, 700), (1950, 790)), CABINET, p.snap(inverter))
    p.neutral(things)
    p.plaster(wall, *BATTERY['duct'], reach=240)
    p.plaster(wall, *BATTERY['hanging cable'], reach=120)
    p.even(wall, 8, 150)
    p.plaster(wall, *BATTERY['stain'], reach=50, own=True)
    p.plaster(wall, *BATTERY['marks'])
    p.expose(((2700, 900), (3200, 1400)), DARK, wall)
    p.tint(wall, WALL, 0.85)
    p.stops(1 - p.pool((1900, 1500), (2500, 2900)), -0.8)
    return p


def basement(photo):
    """Hidden: a water bottle, old batteries, a crate and a wooden board (cropped), splashes of paint and cracks."""
    p = photo('20260405_115559.jpg', PHONE, turn=(8.7, -17.75, 2.72), box=(830, 1140, 2720, 4062)).calm(0.02)
    inverter = p.shape(*BASEMENT['inverter'])
    boxes = p.shape(*BASEMENT['boxes'])
    store = p.shape(*BASEMENT['store'])
    cables = p.cables(*BASEMENT['cables'])
    switch = p.shape(*BASEMENT['switch'])
    things = np.maximum(p.snap(np.maximum.reduce([inverter, boxes, store])), np.maximum(cables, switch))
    wall = 1 - things
    p.expose(((1300, 1620), (1440, 1720)), CABINET)
    p.neutral(things * (1 - p.shape(((1590, 3060), (1830, 3280)), soft=60)))
    p.expose(((2150, 1858), (2270, 1886)), CABINET * 0.8, p.snap(p.shape(((2105, 1832), (2640, 2233)))))
    p.stops(np.maximum(switch, cables * p.shape(((2210, 2700), (2420, 3900)))), 0.9)
    # Before the wall is evened, or every speck would leave a dark ring.
    for shift in [(70, 45), (-55, 80), (40, -90)]:
        p.specks(wall, 22, 0.07, shift)
    p.plaster(wall, *BASEMENT['cracks'])
    p.even(wall, 5, 160)
    p.even(wall, 160, 800, 0.7)
    p.specks(wall, 7, 0.05)
    p.expose(((2200, 1250), (2560, 1700)), DARK, wall)
    p.tint(wall, WALL, 0.85)
    p.stops(p.snap(store) * p.fade((1700, 3550), (1700, 4062)), 0.7)
    p.stops(1 - p.pool((1700, 1900), (1500, 2300)), -0.9)
    return p


def hallway(photo):
    """Hidden: a light switch, bottles and boxes on the floor (cropped), empty holes and marks on the tiles."""
    p = photo('20260911_205913.jpg', PHONE, turn=(34.87, -5.52, 4.62), box=(2100, 230, 4300, 4165)).calm(0.025)
    inverter = p.shape(*HALLWAY['inverter'])
    boxes = p.shape(*HALLWAY['boxes'])
    store = p.shape(*HALLWAY['store'])
    pipes = p.cables(*HALLWAY['pipes'])
    cables = p.cables(*HALLWAY['cables'])
    things = np.maximum(p.snap(np.maximum.reduce([inverter, boxes, store, pipes])), cables)
    wall = 1 - things
    p.expose(((3100, 3500), (3700, 3700)), CABINET)
    p.expose(((2900, 540), (3400, 620)), CABINET, p.snap(inverter))
    p.neutral(things)
    p.expose(((2320, 2900), (2560, 3400)), DARK, wall)
    # The missing corner of the photo gets tiles from other places, chosen so that the joints between them go on.
    p.plaster(wall, *HALLWAY['missing corner'], reach=240)
    p.plaster(wall, *HALLWAY['holes'])
    p.tint(wall, WALL, 0.85)
    p.stops(p.shape(((3560, 100), (3760, 2310)), soft=20) * p.fade((3680, 1500), (3680, 200)), -1.3)
    p.stops(1 - p.pool((3100, 1900), (1700, 3200)), -0.9)
    return p


def breakers(photo):
    """Hidden: coats and a hinge (cropped), empty shelf pegs. The writing in the lower box cannot be read."""
    p = photo('20261222_210124.jpg', PHONE, turn=(-2.38, 6.04, -0.45), box=(480, 130, 2200, 3150)).calm(0.03)
    upper = p.shape(*BREAKERS['upper'])
    pipes = p.cables(*BREAKERS['pipes'])
    lower = p.shape(*BREAKERS['lower'])
    things = p.snap(np.maximum.reduce([upper, pipes, lower]))
    wall = 1 - things
    p.expose(((900, 600), (1100, 680)), CABINET)
    p.expose(((950, 2860), (1700, 2980)), CABINET * 0.9, p.snap(lower))
    p.neutral(things)
    p.clone(*BREAKERS['pegs'], soft=8)
    p.stops(p.shape(*BREAKERS['last peg'], soft=24), -2)
    p.expose(((1900, 800), (2150, 1500)), DARK, wall)
    p.stops(wall * p.shape(*BREAKERS['shelf']), -0.8)
    p.tint(wall, WALL, 0.85)
    p.stops(1 - p.pool((1340, 1700), (1300, 2300)), -0.9)
    return p


def terminals(photo):
    """Hidden: a damaged wall, a rusty bracket and a dirty cable tray (cropped)."""
    p = photo('20261031_131636.jpg', PHONE, turn=(0.09, 8.01, -0.62), box=(1000, 1080, 2940, 2300)).calm(0.02)
    held = p.cables(*TERMINALS['held'])
    glands = p.shape(*TERMINALS['glands'])
    pipes = p.cables(*TERMINALS['pipes'])
    behind = p.shape(*TERMINALS['behind'])
    wall = behind * (1 - np.maximum.reduce([held, glands, pipes]))
    hand = p.shape(*TERMINALS['hand'], soft=30)
    p.expose(((1300, 1500), (1500, 1560)), CABINET * 0.8)
    p.neutral((1 - wall) * (1 - hand))
    p.stops(hand * (1 - held), 1.3)
    p.expose(((2560, 2200), (2680, 2290)), DARK, wall)
    p.tint(wall, WALL, 0.85)
    p.stops(1 - p.pool((1900, 1750), (1500, 1000)), -1.1)
    return p


def corner(photo):
    """Hidden: the floor, stained walls and half a breaker box (cropped), marks on the walls."""
    p = photo('20260405_151725.jpg', PHONE_WIDE, turn=(-0.83, -14.93, -3.22), box=(300, 980, 3300, 2560)).calm(0.03)
    inverter = p.shape(*CORNER['inverter'])
    boxes = p.shape(*CORNER['boxes'])
    black = p.shape(*CORNER['black'], soft=1)
    between = p.shape(*CORNER['between'], soft=1)
    cables = p.cables(*CORNER['cables'], soft=1)
    # White cables on the white wall sink into the dark together with it.
    white = p.cables(*CORNER['white'])
    things = np.maximum.reduce([p.snap(np.maximum(inverter, boxes)), black * (1 - between), cables])
    wall = 1 - things
    p.expose(((1200, 1700), (1450, 1900)), CABINET)
    p.expose(((2500, 1900), (2900, 2200)), CABINET * 0.9, p.snap(p.shape(*CORNER['store'])))
    p.neutral(things)
    p.tint(p.shape(*CORNER['label'], soft=4), (0, 0), 0.5)
    p.clone(*CORNER['scuffs'], soft=16)
    # The right wall lies in the shadow of the corner.
    left = p.shape(*CORNER['left wall'], soft=10)
    for side, spot, level in [
        (wall * left, ((400, 1200), (800, 1700)), DARK),
        (wall * (1 - left), ((2800, 1100), (3200, 1300)), DARK * 0.7),
    ]:
        p.even(side, 5, 160, lying=white)
        p.even(side, 160, 800, 0.7, lying=white)
        p.expose(spot, level, side)
    p.tint(wall, WALL, 0.85)
    p.stops(1 - p.pool((1800, 1800), (2100, 1300)), -0.9)
    return p


def roof(photo, box=(-980, 1262, 2085, 2520), light=900):
    """Hidden: neighbours' houses, water tanks, bare walls and debris on the roof."""
    file = 'dji_fly_20261224_132354_773_1798111454914_photo_optimized.jpg'
    p = photo(file, DRONE, turn=(-25.43, -17.61, -8.51), box=box)
    panels = p.shape(*ROOF['panels'])
    # The beam under the first group and the clamps that hold it. Between them one looks through to a garden.
    beam = p.shape(*ROOF['beam'])
    sharp = np.maximum(panels, beam)
    around = 1 - sharp
    # First the bright things lose their light, then everything behind the panels goes out of focus.
    houses = p.shape(*ROOF['houses'], soft=30)
    tanks = p.shape(*ROOF['tanks'], soft=20)
    walls = p.shape(*ROOF['walls'], soft=20)
    p.stops(around * houses, -2.6)
    p.stops(around * tanks, -2.2)
    p.stops(around * walls, -1.9)
    p.soften(around, 20)
    p.stops(around, -0.9)
    p.stops(sharp, 1.5)
    p.quiet(sharp, 0.3, 0.7)
    p.stops(1 - p.pool((light, 1800), (2400, 1100), 0.2), -0.8)
    return p


def roof_tall(photo):
    """The same for phones: closer, where the three groups of panels meet."""
    return roof(photo, box=(-632, 1262, 626, 2520), light=100)


JOBS = [roof, roof_tall, battery, hallway, basement, breakers, terminals, corner]


def main():
    options = argparse.ArgumentParser(description=__doc__)
    options.add_argument('names', nargs='*', help='only these photos')
    options.add_argument('--originals', type=Path, default=SITE.parent / 'Solar')
    options.add_argument('--out', type=Path, default=SITE / 'src/assets/jobs')
    options.add_argument('--size', type=int, default=2200, help='longest side in pixels')
    chosen = options.parse_args()
    chosen.out.mkdir(parents=True, exist_ok=True)

    def photo(file, lens, turn, box):
        return Print(chosen.originals / file, lens, turn, box, chosen.size)

    for job in JOBS:
        if not chosen.names or job.__name__ in chosen.names:
            file = chosen.out / f'{job.__name__.replace("_", "-")}.webp'
            picture = job(photo).develop().sharpen().picture()
            picture.save(file, quality=92, method=6)
            print(file, picture.size, f'{file.stat().st_size // 1000} kB')


if __name__ == '__main__':
    main()
