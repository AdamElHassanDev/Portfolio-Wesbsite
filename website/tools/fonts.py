# Makes the font files of the site from the originals in identity/fonts:
#   ~/.local/venvs/brand/bin/python tools/fonts.py
# With paths of other fonts it prints how to scale each of them until its lines are as long as ours.
# Those are the stand-ins in src/styles/fonts.css, visible until our own font has arrived:
#   ~/.local/venvs/brand/bin/python tools/fonts.py Arial.ttf Roboto-Bold.ttf NotoNaskhArabic.ttf
#
# The licence (OFL) reserves the name of the original for unchanged files, so the smaller ones have a name of their own.
import re
import sys
from io import BytesIO
from pathlib import Path

import uharfbuzz
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT.parent / "identity" / "fonts"
TARGET = ROOT / "src" / "assets" / "fonts"

# English and French, with the letters of their neighbours for names typed by visitors.
LATIN = [*range(0x20, 0x7F), *range(0xA0, 0x100), 0x152, 0x153, 0x178]
PUNCTUATION = [0x2009, 0x2010, 0x2011, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x202F, 0x20AC]
# Arabic letters, the four that Lebanese names borrow (پ چ ڤ گ), vowel marks and punctuation. Numbers stay Western.
ARABIC = [0x60C, 0x61B, 0x61F, *range(0x621, 0x63B), *range(0x640, 0x653), 0x67E, 0x686, 0x6A4, 0x6AF, 0x200C, 0x200D]
# The word for "Arabic" in Arabic. Other pages need these letters for one link.
NAME = [ord(letter) for letter in "العربية"]

FEATURES = ["ccmp", "locl", "kern", "mark", "mkmk", "liga", "rlig", "calt", "init", "medi", "fina", "isol", "curs", "rvrn"]
# Copyright, licence and address of the licence stay in the file.
KEPT_NAMES = {0, 13, 14}


def cut(font: TTFont, characters: list[int]) -> TTFont:
    options = subset.Options(layout_features=FEATURES, hinting=False, name_IDs=["*"], notdef_outline=True)
    options.drop_tables += ["meta"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=characters)
    subsetter.subset(font)
    return font


def save(font: TTFont, file: str, family: str, style: str) -> None:
    names = font["name"]
    names.names = [record for record in names.names if record.nameID in KEPT_NAMES and record.platformID == 3]
    full = f"{family} {style}"
    for number, text in {1: family, 2: style, 3: full, 4: full, 6: full.replace(" ", ""), 16: family, 17: style}.items():
        names.setName(text, number, 3, 1, 0x409)
    if "STAT" in font:
        # It lists the weights of the original, by names that are gone.
        del font["STAT"]
    font.flavor = "woff2"
    font.save(TARGET / file)
    print(f"{file}: {(TARGET / file).stat().st_size / 1000:.1f} kB, {len(font.getBestCmap())} characters")


def latin(weight: int) -> TTFont:
    """One weight of the original, which holds all of them. One file for both is smaller, but iPhones show its bold letters thin."""
    font = TTFont(SOURCE / "ibmplexsans" / "IBMPlexSans[wdth,wght].ttf")
    return instancer.instantiateVariableFont(font, {"wdth": 100, "wght": weight}, updateFontNames=False)


def arabic(weight: str) -> TTFont:
    return TTFont(SOURCE / "ibmplexsansarabic" / f"IBMPlexSansArabic-{weight}.ttf")


def make() -> None:
    TARGET.mkdir(parents=True, exist_ok=True)
    for style, weight in (("Regular", 400), ("SemiBold", 600)):
        save(cut(latin(weight), LATIN + PUNCTUATION), f"eh-sans-{weight}.woff2", "EH Sans", style)
        save(cut(arabic(style), LATIN + PUNCTUATION + ARABIC), f"eh-sans-arabic-{weight}.woff2", "EH Sans Arabic", style)
    save(cut(arabic("Regular"), NAME), "eh-sans-arabic-name.woff2", "EH Sans Arabic Name", "Regular")
    (TARGET / "OFL.txt").write_text((SOURCE / "ibmplexsans" / "OFL.txt").read_text())


LANGUAGES = {"eh-sans-{weight}.woff2": ("en", "fr"), "eh-sans-arabic-{weight}.woff2": ("ar",)}


def sample(languages: tuple[str, ...]) -> str:
    """All guides in these languages. In a single sentence one font is longer than the other by chance."""
    files = [file for name in languages for file in sorted((ROOT / "src" / "content" / "guides" / name).glob("*.md"))]
    texts = [file.read_text().split("---\n", 2)[2] for file in files]
    # Without addresses, the numbers of the sources, and the signs for tables, lists and headings.
    return " ".join(re.sub(r"\]\([^)]*\)|\[\d+\]|[^\w\s.,:;?!،؛؟'’%()/]", " ", " ".join(texts)).split())


def length(font: TTFont, text: str, weight: int) -> float:
    """Length of a line in ems, with joined letters."""
    font.flavor = None
    file = BytesIO()
    font.save(file)
    shaper = uharfbuzz.Font(uharfbuzz.Face(file.getvalue()))
    if "fvar" in font:
        shaper.set_variations({"wght": weight})
    buffer = uharfbuzz.Buffer()
    buffer.add_str(text)
    buffer.guess_segment_properties()
    uharfbuzz.shape(shaper, buffer)
    return sum(glyph.x_advance for glyph in buffer.glyph_positions) / font["head"].unitsPerEm


def compare(path: str) -> None:
    other = TTFont(path)
    for file, languages in LANGUAGES.items():
        whole = sample(languages)
        # For the rest, such as the numbers in some Arabic fonts, the browser takes yet another one.
        text = "".join(letter for letter in whole if ord(letter) in other.getBestCmap())
        if len(text) < 0.9 * len(whole):
            continue
        for weight in (400, 600) if "fvar" in other else (600 if "Bold" in path else 400,):
            ours = TTFont(TARGET / file.format(weight=weight))
            ratio = length(ours, text, weight) / length(other, text, weight)
            lines, em = ours["hhea"], ours["head"].unitsPerEm
            print(
                f"{Path(path).stem} for {file.format(weight=weight)} at {weight}: size-adjust {ratio:.1%}, "
                f"ascent-override {lines.ascent / em / ratio:.1%}, descent-override {-lines.descent / em / ratio:.1%}"
            )


if __name__ == "__main__":
    if len(sys.argv) > 1:
        for font_path in sys.argv[1:]:
            compare(font_path)
    else:
        make()
