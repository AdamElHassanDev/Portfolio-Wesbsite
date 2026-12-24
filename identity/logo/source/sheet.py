"""A sheet of artwork in millimetres, made of shapes only, so nothing depends on a font being installed.

svg() is the screen version. write_pdf() is the print version: CMYK, 3 mm bleed, trim box, and the cut line as the spot colour "CutContour".
Needs fonttools and uharfbuzz.
"""

import io
import zlib
from functools import lru_cache
from pathlib import Path

import uharfbuzz
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

from logo import BLACK, GREY, INK, TILE, WHITE, path_data

FONTS = Path(__file__).resolve().parents[2] / "fonts"
ARABIC_FILES = {400: "Regular", 500: "Medium", 600: "SemiBold"}

# Starting values for the press. A printed proof decides.
CMYK = {
    TILE: (0.25, 0.84, 0.94, 0.30),
    GREY: (0.19, 0.13, 0.13, 0),
    INK: (0, 0, 0, 1),
    BLACK: (0, 0, 0, 1),
    WHITE: (0, 0, 0, 0),
}
POINTS_PER_MM = 72 / 25.4
CIRCLE = 0.5522847498  # curve handle that turns a corner into a quarter circle


# ------------------------------------------------------------------ text as outlines


class SegmentPen(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.segments = []

    def _moveTo(self, point):
        self.segments.append(("M", [point]))

    def _lineTo(self, point):
        self.segments.append(("L", [point]))

    def _curveToOne(self, *points):
        self.segments.append(("C", list(points)))

    def _closePath(self):
        self.segments.append(("Z", []))


@lru_cache
def typeface(arabic, weight):
    if arabic:
        font = TTFont(FONTS / f"ibmplexsansarabic/IBMPlexSansArabic-{ARABIC_FILES[weight]}.ttf")
    else:
        variable = TTFont(FONTS / "ibmplexsans/IBMPlexSans[wdth,wght].ttf")
        font = instancer.instantiateVariableFont(variable, {"wght": weight, "wdth": 100})
    data = io.BytesIO()
    font.save(data)
    return font, uharfbuzz.Font(uharfbuzz.Face(data.getvalue()))


def is_arabic(text):
    return any("\u0600" <= letter <= "\u06ff" for letter in text)


def outline(text, size, weight=400):
    """Shape a line of text. Returns its outlines, starting at x = 0 on the writing line, and its width."""
    arabic = is_arabic(text)
    font, shaper = typeface(arabic, weight)
    buffer = uharfbuzz.Buffer()
    buffer.add_str(text)
    buffer.guess_segment_properties()
    buffer.direction = "rtl" if arabic else "ltr"
    uharfbuzz.shape(shaper, buffer, {"kern": True, "liga": True})

    glyphs, names, scale = font.getGlyphSet(), font.getGlyphOrder(), size / font["head"].unitsPerEm
    segments, x = [], 0
    for info, position in zip(buffer.glyph_infos, buffer.glyph_positions):
        pen = SegmentPen(glyphs)
        glyphs[names[info.codepoint]].draw(pen)
        dx, dy = x + position.x_offset * scale, -position.y_offset * scale
        segments += [(command, [(dx + px * scale, dy - py * scale) for px, py in points]) for command, points in pen.segments]
        x += position.x_advance * scale
    return segments, x


# ------------------------------------------------------------------ the sheet


def round_rect(x, y, width, height, radius=0):
    right, bottom = x + width, y + height
    if not radius:
        return [("M", [(x, y)]), ("L", [(right, y)]), ("L", [(right, bottom)]), ("L", [(x, bottom)]), ("Z", [])]
    r = min(radius, width / 2, height / 2)
    k = r * (1 - CIRCLE)
    return [
        ("M", [(x + r, y)]), ("L", [(right - r, y)]),
        ("C", [(right - k, y), (right, y + k), (right, y + r)]), ("L", [(right, bottom - r)]),
        ("C", [(right, bottom - k), (right - k, bottom), (right - r, bottom)]), ("L", [(x + r, bottom)]),
        ("C", [(x + k, bottom), (x, bottom - k), (x, bottom - r)]), ("L", [(x, y + r)]),
        ("C", [(x, y + k), (x + k, y), (x + r, y)]), ("Z", []),
    ]


class Sheet:
    def __init__(self, width, height, ground=None, corner=0, bleed=0, cut_line=False):
        self.width, self.height, self.ground, self.corner = width, height, ground, corner
        self.bleed, self.cut_line = bleed, cut_line
        self.shapes = []  # (outlines, colour)

    def shape(self, segments, colour):
        self.shapes.append((segments, colour))

    def box(self, x, y, width, height, colour, radius=0):
        self.shape(round_rect(x, y, width, height, radius), colour)

    def mark(self, mark, x, y, width=None, height=None, letters=INK, dots=None, align="left"):
        """Place a logo or an icon with its top at y, and its left or right edge at x."""
        left, top, _, _ = mark.box
        scale = width / mark.width if width else height / mark.height
        x -= mark.width * scale if align == "right" else 0
        placed = mark.moved(dx=x - left * scale, dy=y - top * scale, scale=scale)
        self.shape(placed.letters, letters)
        self.shape(placed.dots, dots or letters)

    def text(self, x, y, text, size, weight=400, colour=INK, align="left"):
        """One line of text with its writing line at y."""
        segments, width = outline(text, size, weight)
        x -= {"left": 0, "centre": width / 2, "right": width}[align]
        self.shape([(command, [(px + x, py + y) for px, py in points]) for command, points in segments], colour)

    # -------------------------------------------------------------- screen

    def svg(self, size="", extra=""):
        ground = f'<path fill="{self.ground}" d="{path_data(round_rect(0, 0, self.width, self.height, self.corner), 3)}"/>' if self.ground else ""
        shapes = "".join(f'<path fill="{colour}" d="{path_data(segments, 4)}"/>' for segments, colour in self.shapes)
        return f'<svg xmlns="http://www.w3.org/2000/svg" {size} viewBox="0 0 {self.width:g} {self.height:g}">{ground}{shapes}{extra}</svg>'

    # -------------------------------------------------------------- print

    def _pdf_path(self, segments):
        place = lambda x, y: f"{(x + self.bleed) * POINTS_PER_MM:.4f} {(self.height + self.bleed - y) * POINTS_PER_MM:.4f}"
        operator = {"M": " m", "L": " l", "C": " c", "Z": "h"}
        return "\n".join(" ".join(place(x, y) for x, y in points) + operator[command] for command, points in segments)

    def pdf_content(self):
        shapes = list(self.shapes)
        if self.ground:
            ground = round_rect(-self.bleed, -self.bleed, self.width + 2 * self.bleed, self.height + 2 * self.bleed)
            shapes.insert(0, (ground, self.ground))
        lines = [("%.3f %.3f %.3f %.3f k\n" % CMYK[colour]) + self._pdf_path(segments) + " f" for segments, colour in shapes]
        if self.cut_line:
            lines.append("/CutContour CS 1 SCN 0.25 w\n" + self._pdf_path(round_rect(0, 0, self.width, self.height, self.corner)) + " S")
        return "\n".join(lines).encode()


def write_pdf(file, sheets, title):
    """One page per sheet."""
    objects = []

    def add(body):
        objects.append(body if isinstance(body, bytes) else body.encode("latin-1"))
        return len(objects)

    catalogue, pages = add(""), add("")
    tint = add("<</FunctionType 2/Domain[0 1]/C0[0 0 0 0]/C1[0 1 0 0]/N 1>>")
    spot = add(f"[/Separation/CutContour/DeviceCMYK {tint} 0 R]")
    kids = []
    for sheet in sheets:
        content = zlib.compress(sheet.pdf_content())
        stream = add(b"<</Length %d/Filter/FlateDecode>>stream\n" % len(content) + content + b"\nendstream")
        width = (sheet.width + 2 * sheet.bleed) * POINTS_PER_MM
        height = (sheet.height + 2 * sheet.bleed) * POINTS_PER_MM
        bleed = sheet.bleed * POINTS_PER_MM
        page_box = f"[0 0 {width:.4f} {height:.4f}]"
        trim_box = f"[{bleed:.4f} {bleed:.4f} {width - bleed:.4f} {height - bleed:.4f}]"
        resources = f"<</ColorSpace<</CutContour {spot} 0 R>>>>" if sheet.cut_line else "<<>>"
        kids.append(add(f"<</Type/Page/Parent {pages} 0 R/MediaBox{page_box}/BleedBox{page_box}/TrimBox{trim_box}/Resources{resources}/Contents {stream} 0 R>>"))
    info = add(f"<</Title({title})/Trapped/False>>")
    objects[catalogue - 1] = f"<</Type/Catalog/Pages {pages} 0 R>>".encode()
    objects[pages - 1] = f"<</Type/Pages/Count {len(kids)}/Kids[{' '.join(f'{kid} 0 R' for kid in kids)}]>>".encode()

    output, offsets = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", []
    for number, body in enumerate(objects, 1):
        offsets.append(len(output))
        output += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    start = len(output)
    output += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1) + b"".join(b"%010d 00000 n \n" % offset for offset in offsets)
    output += b"trailer<</Size %d/Root %d 0 R/Info %d 0 R>>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, catalogue, info, start)
    Path(file).write_bytes(output)
