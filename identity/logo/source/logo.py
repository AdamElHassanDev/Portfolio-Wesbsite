"""Every version of the logo, put together from the parts in lettering.svg.

lettering.svg is the drawing and opens in Inkscape. Change a letter there and run export.py: all versions follow.
Units are those of the drawing. A dot is 224 x 140, a capital is 700 (five dots), y points down and the writing line is 0.
"""

import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

INK, TILE, GREY, NIGHT, WHITE, BLACK = "#15120F", "#8E3B22", "#CBD0D2", "#17191A", "#FFFFFF", "#000000"

DOT_WIDTH, DOT_HEIGHT, CAPITAL = 224, 140, 700
WIDTH = 5120  # both English lines, and the Arabic line under them, are exactly this wide

# ------------------------------------------------------------------ outlines

NUMBERS_PER_COMMAND = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "Z": 0}


def parse(data):
    """SVG path data as a list of (command, points), using only absolute M, L, C and Z."""
    tokens = re.findall(r"[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?", data)
    segments, index, command = [], 0, None
    x = y = start_x = start_y = 0.0
    while index < len(tokens):
        if tokens[index].isalpha():
            command = tokens[index]
            index += 1
        kind, relative = command.upper(), command.islower()
        count = NUMBERS_PER_COMMAND[kind]
        numbers = [float(token) for token in tokens[index:index + count]]
        index += count
        from_x, from_y = (x, y) if relative else (0, 0)
        if kind == "Z":
            segments.append(("Z", []))
            x, y = start_x, start_y
            continue
        if kind == "H":
            points = [(from_x + numbers[0], y)]
        elif kind == "V":
            points = [(x, from_y + numbers[0])]
        else:
            points = [(from_x + numbers[i], from_y + numbers[i + 1]) for i in range(0, count, 2)]
        x, y = points[-1]
        if kind == "M":
            start_x, start_y = x, y
            command = "l" if relative else "L"  # more pairs after a move are lines
        segments.append(("L" if kind in "HV" else kind, points))
    return segments


def path_data(segments, digits=1):
    number = lambda value: f"{round(value, digits) + 0:g}" if digits < 2 else f"{value:.{digits}f}".rstrip("0").rstrip(".")
    return "".join(command + " ".join(f"{number(x)} {number(y)}" for x, y in points) for command, points in segments)


@dataclass(frozen=True)
class Mark:
    """Letters and dots are kept apart, because only the dots are ever coloured."""

    letters: tuple
    dots: tuple

    def _each_point(self, change):
        apply = lambda part: tuple((command, [change(x, y) for x, y in points]) for command, points in part)
        return Mark(apply(self.letters), apply(self.dots))

    def __add__(self, other):
        return Mark(self.letters + other.letters, self.dots + other.dots)

    def moved(self, dx=0, dy=0, scale=1):
        return self._each_point(lambda x, y: (x * scale + dx, y * scale + dy))

    def pulled(self, at, by):
        """Lengthen the level line of the writing at x = at, the way a cable is pulled. No letter changes shape."""
        return self._each_point(lambda x, y: (x + by if x > at else x, y))

    @property
    def box(self):
        """left, top, right, bottom. Curves have a point at every extreme, so the points are enough."""
        points = [point for part in (self.letters, self.dots) for _, group in part for point in group]
        xs, ys = zip(*points)
        return min(xs), min(ys), max(xs), max(ys)

    @property
    def width(self):
        left, _, right, _ = self.box
        return right - left

    @property
    def height(self):
        _, top, _, bottom = self.box
        return bottom - top


def read_parts():
    drawing = ET.parse(Path(__file__).with_name("lettering.svg")).getroot()
    parts = {}
    for group in drawing:
        paths = [path for path in group if path.get("class") in ("letters", "dots")]
        if paths:
            of = lambda name: tuple(segment for path in paths if path.get("class") == name for segment in parse(path.get("d")))
            parts[group.get("id")] = Mark(of("letters"), of("dots"))
    return parts


PARTS = read_parts()
ICONS = ("solar", "electrical", "networks", "software")  # always in this order

# ------------------------------------------------------------------ versions


def english():
    return PARTS["elhassan"] + PARTS["services"].moved(dy=850)


def arabic():
    return PARTS["khadamat"] + PARTS["hasan-wide"].moved(dy=852)


def both():
    khadamat = PARTS["khadamat"]
    arabic_line = PARTS["hasan"] + khadamat.moved(dx=WIDTH - khadamat.width)
    return english() + arabic_line.moved(dy=1750)


LINE_SPACE = 300  # between ElHassan and Services on one line, and between the two Arabic words
LONG_ENGLISH_LEFT = 2322.3  # where the English name starts in the long version
LONG_ENGLISH_WIDTH = (2 * WIDTH + LINE_SPACE) / 2  # it stands there at half size


def long():
    """The line of الحسن is pulled out after ال, and the English name stands on it at half size."""
    hasan, khadamat = PARTS["hasan"], PARTS["khadamat"]
    english_line = (PARTS["elhassan"] + PARTS["services"].moved(dx=WIDTH + LINE_SPACE)).moved(scale=0.5)
    pull = LONG_ENGLISH_WIDTH + 2 * DOT_WIDTH + 64
    name = hasan.pulled(at=1960, by=pull)
    return name + khadamat.moved(dx=hasan.width + pull + LINE_SPACE) + english_line.moved(dx=LONG_ENGLISH_LEFT, dy=-231)


def icon_row(left, right, line, height, right_to_left=False):
    """The four services, first and last flush with the logo above them."""
    order = reversed(ICONS) if right_to_left else ICONS
    icons = [PARTS[name].moved(scale=height / CAPITAL) for name in order]
    space = (right - left - sum(icon.width for icon in icons)) / 3
    row, x = Mark((), ()), left
    for icon in icons:
        row += icon.moved(dx=x - icon.box[0], dy=line)
        x += icon.width + space
    return row


def with_icons(mark, space, height, right_to_left=False):
    left, _, right, bottom = mark.box
    return mark + icon_row(left, right, bottom + space + height, height, right_to_left)


def long_with_icons():
    return long() + icon_row(LONG_ENGLISH_LEFT, LONG_ENGLISH_LEFT + LONG_ENGLISH_WIDTH, 790, 570)


MARKS = {
    "english": english(),
    "arabic": arabic(),
    "both": both(),
    "long": long(),
    "english-services": with_icons(english(), 300, 640),
    "arabic-services": with_icons(arabic(), 190, 330, right_to_left=True),
    "both-services": with_icons(both(), 300, 640),
    "long-services": long_with_icons(),
}

LABELS = {"english": "ElHassan Services", "arabic": "خدمات الحسن"}
BOTH_NAMES = "ElHassan Services، خدمات الحسن"


def label(name):
    return LABELS.get(name.removesuffix("-services"), BOTH_NAMES)


# ------------------------------------------------------------------ svg


def paths(mark, letters=INK, dots=TILE, digits=1):
    return f'<path fill="{letters}" d="{path_data(mark.letters, digits)}"/><path fill="{dots}" d="{path_data(mark.dots, digits)}"/>'


def svg(mark, letters=INK, dots=TILE, title="", size=""):
    """A complete SVG, cropped to the mark. size is extra attributes such as width="80mm"."""
    left, top, right, bottom = mark.box
    moved = mark.moved(dx=-left, dy=-top)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" {size} viewBox="0 0 {right - left:.1f} {bottom - top:.1f}" role="img" aria-label="{title}">'
        f"<title>{title}</title>{paths(moved, letters, dots)}</svg>"
    )


def placed(mark, x, y, width=None, height=None, letters=INK, dots=None, align="left", valign="top"):
    """A mark at x, y inside another drawing, sized by its width or its height."""
    left, top, _, _ = mark.box
    scale = width / mark.width if width else height / mark.height
    across = {"left": 0, "centre": 0.5, "right": 1}[align] * mark.width * scale
    down = {"top": 0, "middle": 0.5, "bottom": 1}[valign] * mark.height * scale
    at = f"translate({x - across - left * scale:.4f} {y - down - top * scale:.4f}) scale({scale:.6f})"
    return f'<g transform="{at}">{paths(mark, letters, dots or letters)}</g>'
