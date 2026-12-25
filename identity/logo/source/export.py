"""Write every logo file from the drawing.

    ~/.local/venvs/brand/bin/python identity/logo/source/export.py

svg/     for screens, sign makers and anyone with a design program
pdf/     for print shops: CMYK shapes, any size
png/     for Word, email and chat, with a clear background
icons/   the four service icons, in the same three formats
screen/  profile pictures, browser tab icon, phone app icons
"""

import subprocess
import tempfile
from pathlib import Path

from logo import BLACK, ICONS, INK, MARKS, PARTS, TILE, WHITE, label, placed, svg
from sheet import Sheet, write_pdf

ROOT = Path(__file__).resolve().parents[1]
VERSIONS = {"colour": (INK, TILE), "black": (BLACK, BLACK), "white": (WHITE, WHITE)}
PRINT_WIDTH = 80  # millimetres. The PDF is made of shapes, so it can be used at any size
LONG_FACTOR = 2  # the long version is wider than the rest, so it is exported wider
LAMP = "#FFD8A1"  # the light in the window of the browser tab icon
LIGHT_TILE = "#C2583A"  # its roof on a dark browser bar


def write_mark(folder, name, mark, title, print_width, png_width):
    """One mark in its three colour versions. Returns the PNG exports for Inkscape."""
    exports = []
    for version, (letters, dots) in VERSIONS.items():
        file = f"{name}-{version}"
        drawing = folder / "svg" / f"{file}.svg"
        drawing.write_text(svg(mark, letters, dots, title), encoding="utf-8")
        sheet = Sheet(print_width, print_width * mark.height / mark.width)
        sheet.mark(mark, 0, 0, width=print_width, letters=letters, dots=dots)
        write_pdf(folder / "pdf" / f"{file}.pdf", [sheet], file)
        exports.append((drawing, folder / "png" / f"{file}.png", png_width))
    return exports


def picture(content, ground=None):
    square = f'<rect width="100" height="100" fill="{ground}"/>' if ground else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{square}{content}</svg>'


def tab_icon(style=""):
    """There is no room for a name: the house with its light on, as on the website. Its window is the dot.

    At 16, 32 and 48 pixels all straight edges fall on whole pixels.
    """
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">{style}'
        f'<path class="roof" d="M4 1h8l4 6H0z" fill="{TILE}"/>'
        f'<path class="wall" d="M1 8h14v7H1z" fill="{INK}"/>'
        f'<rect class="light" x="5" y="9.7" width="6" height="3.6" rx="1.8" fill="{LAMP}"/></svg>'
    )


def write_screen_pictures(folder, drafts):
    after_dark = f".roof{{fill:{LIGHT_TILE}}}.wall{{fill:{WHITE}}}.light{{fill:{TILE}}}"
    follows_theme = f"<style>@media (prefers-color-scheme:dark){{{after_dark}}}</style>"
    (folder / "tab-icon.svg").write_text(tab_icon(follows_theme), encoding="utf-8")
    name_on_tile = lambda name, width, y: picture(placed(MARKS[name], 50, y, width=width, letters=WHITE, align="centre", valign="middle"), TILE)
    sources = {
        "tab": tab_icon(),
        "profile-arabic": name_on_tile("arabic", 67, 51.2),
        "profile-english": name_on_tile("english", 78, 50),
        "app": name_on_tile("arabic", 76, 51.2),
    }
    for name, content in sources.items():
        (drafts / f"{name}.svg").write_text(content, encoding="utf-8")
    sizes = [("tab", "tab-icon", 16), ("tab", "tab-icon", 32), ("tab", "tab-icon", 48), ("app", "app-icon", 180), ("app", "app-icon", 512)]
    exports = [(drafts / f"{source}.svg", folder / f"{name}-{size}.png", size) for source, name, size in sizes]
    exports += [(drafts / f"profile-{script}.svg", folder / f"profile-picture-{script}.png", 1080) for script in ("arabic", "english")]
    return exports


def export_png(exports):
    """Inkscape opens every SVG and exports it, which also proves that the files open in a design program."""
    steps = []
    for drawing, target, width in exports:
        steps += [f"file-open:{drawing}", "export-area-page", "export-type:png", f"export-width:{width}", f"export-filename:{target}", "export-do", "file-close"]
    command = ["flatpak", "run", f"--filesystem={ROOT}", "org.inkscape.Inkscape", "--shell"]
    subprocess.run(command, input="\n".join(steps + ["quit"]) + "\n", text=True, capture_output=True, check=True)
    missing = [target.name for _, target, _ in exports if not target.exists()]
    if missing:
        raise SystemExit(f"Inkscape did not write: {', '.join(missing)}")


def main():
    icons, screen = ROOT / "icons", ROOT / "screen"
    for folder in [parent / kind for parent in (ROOT, icons) for kind in ("svg", "pdf", "png")] + [screen]:
        folder.mkdir(parents=True, exist_ok=True)

    exports = []
    for name, mark in MARKS.items():
        factor = LONG_FACTOR if name.startswith("long") else 1
        exports += write_mark(ROOT, f"logo-{name}", mark, label(name), PRINT_WIDTH * factor, 2400 * factor)
    for name in (*ICONS, "solar-small"):
        icon = PARTS[name]
        exports += write_mark(icons, name, icon, name.removesuffix("-small").capitalize(), 10 * icon.width / icon.height, round(800 * icon.width / icon.height))
    with tempfile.TemporaryDirectory(dir=ROOT) as drafts:
        exports += write_screen_pictures(screen, Path(drafts))
        export_png(exports)
    print(f"{len(MARKS)} logos and {len(ICONS) + 1} icons in {len(VERSIONS)} colour versions, {len(exports)} PNG files")


if __name__ == "__main__":
    main()
