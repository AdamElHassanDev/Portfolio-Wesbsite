# The logo

ElHassan Services, خدمات الحسن. Approved by the owner on 2026-12-24.

The full guide is `private/identity/ElHassan-Services-visual-identity.pdf`. It stays out of the repository because it shows the phone number and email.

## The idea: the last dot

Write a name by hand and the letters come first, the dots last, in Arabic as in English. When the last dot is on, the word is finished. A careful installer works the same way: when a connection is tight it gets a mark of paint. So the dots are the only part in colour.

- The full name has five dots: one in Services, four in خدمات الحسن. Five dots on top of each other are exactly as tall as the capitals and the tall Arabic letters.
- The English l and the Arabic ل share one form.
- Every letter was drawn for this name. No font has them, so the logo is never typed.

## Which file

| For | Folder |
|---|---|
| Print shop | `pdf/` (CMYK shapes, any size) |
| Sign maker, vinyl, engraving, embroidery, website | `svg/` |
| Word, email, chat | `png/` (clear background) |
| Profile pictures, browser tab, phone app icon | `screen/` |
| One service, always next to its word | `icons/` |

The browser tab has no room for a name. Its icon is the house of the website with its light on, and the window is the dot.

Files are named `logo-<version>-<colour>`.

| Version | Use |
|---|---|
| `english`, `arabic` | The main logo, on two lines. Each one works on its own. |
| `both` | Three lines, for small places that need both languages, such as the sticker. |
| `long` | One line, for places read from close up: website header, letterhead, strip on a rack. |
| the same names with `-services` | With the four icons, where people may not know the business yet: van, shop sign, flyer. |

`colour` goes on white and light grey, `white` on the red, `black` where there is only one ink.

## Colours

| | Screen | CMYK | Nearest standard number |
|---|---|---|---|
| Roof tile | `#8E3B22` | 25, 84, 94, 30 | Pantone 7526 C, RAL 8004 |
| Light grey | `#CBD0D2` | 19, 13, 13, 0 | |
| Black | `#15120F` | 0, 0, 0, 100 | |
| Dark pages, screen only | `#17191A` | | |

The CMYK values are a starting point: approve a printed proof before a large order. Compare a real Pantone or RAL sample before ordering paint or vinyl.

Text around the logo is IBM Plex Sans and IBM Plex Sans Arabic, SemiBold for headings and Regular for text.

## Smallest widths

| Version | Print | Screen |
|---|---|---|
| English | 10 mm | 64 px |
| Arabic | 10 mm | 40 px |
| Both | 16 mm | 88 px |
| Long | 60 mm | 480 px |
| English, Arabic or both, with icons | 40 mm | 160 px |
| Long with icons | 100 mm | 480 px |

Below 5 mm in height, use `solar-small` for the panel icon. Keep empty space around the logo of at least two dots, which is 0.4 of the height of the capital E.

## Rules

- Only the dots are red. On the red, everything is white.
- No white Arabic on black: it looks like a flag. On black, use the English logo in white.
- الحسن never stands without خدمات. On its own it is also a religious name.
- No badge or sign made from one letter, in either language. Some Arabic letters have become political signs.
- The services keep one order: solar, electrical, networks, software. In Arabic it starts from the right.
- No stretching, gradients, shadows or full stop.

## Changing it

`source/lettering.svg` is the one drawing behind every file. Open it in Inkscape, keep the names of the shapes, then run:

```
PYTHONDONTWRITEBYTECODE=1 ~/.local/venvs/brand/bin/python identity/logo/source/export.py
```

After that, run `stationery.py` and then `visual_identity.py`, both in `private/identity/source/`, so the card, the sticker and the guide use the new drawing.

`../website-header/header.html` is the working header: English, Arabic and French, light and dark. It is a reference for the website, not production code.

## Tried and dropped

So nobody spends time on them again: joined EH initials, single letters as a sign (H, خ, ت, م), a round seal, arches, spirit-level tiles, three parallel cables, a hole through the card, copper on near-black, dots that count the services.

## Still open

- No trademark search has been done, only a web search.
- Nothing has been printed yet. The small sizes were tested on screen and in a print simulation.
- It has not been shown to people who don't know the business. Ask a few of them to read it before a large print run.
