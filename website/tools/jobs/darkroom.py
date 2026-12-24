"""A small darkroom for the photos of jobs: straighten, repair, light and colour, all by hand and all repeatable.

Places are always given in the straightened picture, in pixels of the original, never in pixels of the result.
"""

from functools import cached_property

import numpy as np
from PIL import Image, ImageDraw, ImageOps

from optics import (
    LUMINANCE,
    P3_TO_SRGB,
    blur,
    blur_within,
    corners,
    curve,
    follow,
    from_lab,
    lens_blur,
    mean,
    resample,
    step,
    to_lab,
    to_linear,
    to_screen,
    turn_matrix,
)

# Masks are drawn this many times larger, for clean edges.
FINE = 3


class Print:
    """One picture on the table. Masks choose a part of it, every other method changes it and returns it."""

    def __init__(self, file, lens, turn, box, size):
        """`lens` is the focal length in pixels, `turn` straightens the camera, `box` is the crop: left, top, right,
        bottom. `size` is the longest side of the result, which is never larger than the original.
        """
        original = ImageOps.exif_transpose(Image.open(file))
        wide = original.info.get('icc_profile') is not None
        light = to_linear(np.asarray(original.convert('RGB'), np.float32) / 255)
        if wide:
            light = light @ P3_TO_SRGB.T
        height, width = light.shape[:2]
        left, top, right, bottom = box
        self.box = box
        self.scale = min(1, size / max(right - left, bottom - top))
        self.size = round((right - left) * self.scale), round((bottom - top) * self.scale)
        camera = np.array([[lens, 0, width / 2], [0, lens, height / 2], [0, 0, 1]])
        # Drawn at the size of the original first and made smaller after that, so fine lines stay clean.
        fine = max(1, round(1 / self.scale))
        place = np.array([[1 / self.scale / fine, 0, left], [0, 1 / self.scale / fine, top], [0, 0, 1]])
        back = camera @ turn_matrix(*turn).T @ np.linalg.inv(camera) @ place
        big = self.size[0] * fine, self.size[1] * fine
        drawn = [resample(light[..., c], big, back / back[2, 2]) for c in range(3)]
        self.light = np.stack([resample(c, self.size) if fine > 1 else c for c in drawn], -1).astype(np.float32)

    # Choosing a part of the picture. Every mask is a number from 0 to 1 for each pixel.

    @cached_property
    def _places(self):
        x = self.box[0] + (np.arange(self.size[0]) + 0.5) / self.scale
        y = self.box[1] + (np.arange(self.size[1]) + 0.5) / self.scale
        return x[None, :], y[:, None]

    def shape(self, *outlines, soft=2):
        """The inside of outlines. Two points are the corners of a box. `soft` is the width of the edge."""
        return self._drawn(soft, lambda draw, at: [draw.polygon(at(corners(o)), 255) for o in outlines])

    def cables(self, *paths, soft=2):
        """Cables and pipes drawn by hand: first the thickness, then points along the middle."""

        def lay(draw, at):
            for width, *points in paths:
                radius = width / 2 * self.scale * FINE
                line = at(curve(points))
                draw.line(line, 255, round(radius * 2))
                for x, y in line:
                    draw.ellipse([x - radius, y - radius, x + radius, y + radius], 255)

        return self._drawn(soft, lay)

    def _drawn(self, soft, lay):
        canvas = Image.new('L', (self.size[0] * FINE, self.size[1] * FINE))
        left, top = self.box[:2]
        zoom = self.scale * FINE
        lay(ImageDraw.Draw(canvas), lambda points: [((x - left) * zoom, (y - top) * zoom) for x, y in points])
        return blur(np.asarray(canvas.resize(self.size, Image.BOX), np.float32) / 255, soft * self.scale / 2)

    def snap(self, mask, reach=8):
        """Moves the edge of a mask drawn by hand onto the real edge in the picture, and a hair inside it."""
        light = to_lab(np.maximum(self.light, 0))[..., 0]
        return step(0.2, 0.95, follow(light, mask, max(2, reach * self.scale), 0.03)).astype(np.float32)

    def fade(self, start, end):
        """0 at one point, 1 at the other, soft between them and constant to the sides."""
        x, y = self._places
        dx, dy = end[0] - start[0], end[1] - start[1]
        return step(0, 1, ((x - start[0]) * dx + (y - start[1]) * dy) / (dx * dx + dy * dy)).astype(np.float32)

    def pool(self, middle, reach, inner=0.35):
        """Light as from one window: 1 around the middle, 0 at the distance `reach` (across, down)."""
        x, y = self._places
        far = np.hypot((x - middle[0]) / reach[0], (y - middle[1]) / reach[1])
        return (1 - step(inner, 1, far)).astype(np.float32)

    def average(self, spot):
        (x0, y0), (x1, y1) = [[round((v - start) * self.scale) for v, start in zip(at, self.box)] for at in spot]
        return np.median(self.light[y0:y1, x0:x1].reshape(-1, 3), 0)

    # Repairs

    def clone(self, *parts, soft=12):
        """Covers dirt with clean parts of the same picture: first the way there, then the outlines of the dirt."""
        for shift, *outlines in parts:
            patch = self._moved(self.light, shift)
            for outline in outlines:
                mask = self.shape(outline, soft=soft)[..., None]
                ring = np.clip(self.shape(outline, soft=soft * 6) - self.shape(outline, soft=soft / 2), 0, 1)
                gain = [(self.light[..., c] * ring).sum() / max((patch[..., c] * ring).sum(), 1e-6) for c in range(3)]
                self.light = self.light * (1 - mask) + patch * np.array(gain, np.float32) * mask
        return self

    def plaster(self, wall, *parts, reach=60, own=False, soft=20):
        """Renews dirty parts of a wall: first the way to a clean part of the same wall, then the outlines of the dirt.
        The surface comes from the clean part, the light from around the dirt (`reach` is how far to look), or from the
        dirty part itself with own=True.
        """
        dirty = self.shape(*[outline for _, *outlines in parts for outline in outlines], soft=2)
        seen = wall if own else wall * (1 - dirty)
        for shift, *outlines in parts:
            self._renew(self.shape(*outlines, soft=soft) * wall, seen, wall, shift, reach, 25)
        return self

    def specks(self, wall, size, limit=0.06, shift=(70, 45)):
        """Takes splashes of paint off a wall: whatever is lighter than its surroundings and smaller than `size`."""
        near = blur_within(self.light, wall, size * self.scale * 1.5)
        rise = (self.light @ LUMINANCE) / np.maximum(near @ LUMINANCE, 1e-4) - 1
        found = step(limit * 0.5, limit, blur(rise, 1)) * wall
        found = np.clip(blur(found, size * self.scale * 0.35) * 2.5, 0, 1) * wall
        return self._renew(found, wall * (1 - found) + 1e-5, wall, shift, size, size)

    def _renew(self, cover, seen, wall, shift, reach, grain):
        light = blur_within(self.light, seen, reach * self.scale)
        surface = np.clip(self.light / np.maximum(blur_within(self.light, wall, grain * self.scale), 1e-4), 0.5, 2)
        # Where the other part is not clean wall, a cabinet for example, nothing is taken from it.
        clean = step(0.95, 1, self._moved(np.minimum(seen, blur(seen, 6 * self.scale)), shift))[..., None]
        cover = cover[..., None]
        self.light = self.light * (1 - cover) + light * (1 + (self._moved(surface, shift) - 1) * clean) * cover
        return self

    def _moved(self, v, shift):
        dx, dy = round(shift[0] * self.scale), round(shift[1] * self.scale)
        rows = np.clip(np.arange(self.size[1]) + dy, 0, self.size[1] - 1)
        columns = np.clip(np.arange(self.size[0]) + dx, 0, self.size[0] - 1)
        return v[rows][:, columns]

    def even(self, mask, fine, coarse, amount=1.0, lying=0.0):
        """Takes stains out of a wall and keeps its texture: evens everything between the sizes `fine` and `coarse`.
        `lying` marks thin things on the wall. They change together with the wall around them, so they have no seam.
        """
        near = blur_within(self.light, mask * (1 - lying), fine * self.scale)
        far = blur_within(self.light, mask * (1 - lying), coarse * self.scale)
        change = np.clip(far / np.maximum(near, 1e-4), 0.2, 5) ** (amount * mask[..., None])
        self.light = self.light * change
        return self

    def calm(self, amount, reach=4):
        """Takes the noise of the camera out: every pixel becomes the average of the pixels nearby that have the same
        surroundings, so edges and fine lines stay sharp. `amount` is how strong the noise is.
        """
        v = np.cbrt(np.maximum(self.light, 0))
        grey = v @ LUMINANCE
        total, weight = v.copy(), np.ones_like(grey)
        for down in range(reach + 1):
            for across in range(-reach, reach + 1):
                if (down, across) <= (0, 0):
                    continue
                here = np.s_[: grey.shape[0] - down, max(0, -across) : grey.shape[1] - max(0, across)]
                there = np.s_[down:, max(0, across) : grey.shape[1] - max(0, -across)]
                apart = (grey[here] - grey[there]) ** 2
                alike = np.exp(-mean(mean(apart, 1, 0), 1, 1) / amount**2)
                for a, b in [(here, there), (there, here)]:
                    total[a] += v[b] * alike[..., None]
                    weight[a] += alike
        self.light = (total / weight[..., None]) ** 3
        return self

    # Light

    def expose(self, spot, level, mask=1.0):
        """Makes one spot neutral and gives it this brightness, so cabinets and walls match in every photo."""
        gain = level / np.maximum(self.average(spot), 1e-4)
        self.light = self.light * (gain ** np.asarray(mask, np.float32)[..., None]).astype(np.float32)
        return self

    def stops(self, mask, amount):
        """Darker (below 0) or lighter by stops, as with a hand under the enlarger."""
        self.light = self.light * (2.0 ** (amount * mask))[..., None].astype(np.float32)
        return self

    def quiet(self, mask, level, strength=0.8):
        """Sinks bright, busy things into the shadow around them. What is darker than `level` stays as it is."""
        grey = np.maximum(blur(self.light @ LUMINANCE, 4 * self.scale), 1e-4)
        gain = np.minimum(level / grey, 1) ** strength
        self.light = self.light * (1 - mask + mask * gain)[..., None].astype(np.float32)
        return self

    def soften(self, mask, radius):
        """Puts a part out of focus. The light at its very edge belongs to what stands in front, so it is left out."""
        radius = radius * self.scale
        source = (step(0.9, 1, blur(mask, 3 * self.scale)) * mask)[..., None]
        far = lens_blur(self.light * source, radius) / np.maximum(lens_blur(np.repeat(source, 3, -1), radius), 1e-3)
        self.light = self.light * (1 - mask[..., None]) + far * mask[..., None]
        return self

    def neutral(self, mask, cast=0.05):
        """Takes a cast of light off white cabinets. Logos, lamps and cables are far more colourful and stay."""
        lab = to_lab(np.maximum(self.light, 0))
        chroma = np.hypot(lab[..., 1], lab[..., 2]) / np.maximum(lab[..., 0], 0.05)
        keep = step(cast * 0.4, cast * 1.6, blur(chroma, 1))
        lab[..., 1:] *= (1 - np.asarray(mask, np.float32) * (1 - keep))[..., None]
        self.light = from_lab(lab)
        return self

    def tint(self, mask, colour, amount):
        """Moves the colour of a part towards one colour (a, b in OKLab) and keeps its lightness."""
        lab = to_lab(np.maximum(self.light, 0))
        goal = np.array(colour, np.float32) * lab[..., :1] / 0.5
        share = (np.asarray(mask, np.float32) * amount)[..., None]
        lab[..., 1:] = lab[..., 1:] * (1 - share) + goal * share
        self.light = from_lab(lab)
        return self

    def develop(self, contrast=1.35, colour=0.72, black=0.006):
        """The last step, the same for the whole series: a dark, calm print with muted colours and soft blacks."""
        light = np.maximum(self.light, 0)
        grey = np.maximum(light @ LUMINANCE, 1e-5)
        # White stays where it is, the tones below it sink; the shoulder keeps lamps and screens from burning out.
        toned = 0.80 * (grey / 0.80) ** contrast
        toned = np.where(toned > 0.7, 0.7 + 0.3 * np.tanh((toned - 0.7) / 0.3), toned)
        toned = black + (1 - black) * toned
        lab = to_lab(np.maximum(light * (toned / grey)[..., None], 0))
        # In the deepest shadows a phone records more noise than colour, so they turn grey, as on film.
        lab[..., 1:] *= colour * step(0.12, 0.36, blur(lab[..., 0], 1))[..., None]
        self.light = from_lab(lab)
        return self

    def sharpen(self, amount=0.25, radius=1):
        lab = to_lab(np.maximum(self.light, 0))
        lab[..., 0] += amount * (lab[..., 0] - blur(lab[..., 0], radius))
        self.light = from_lab(lab)
        return self

    def picture(self):
        """The finished picture. It is new, so nothing of the original file is in it: no place, no phone, no date."""
        return Image.fromarray((to_screen(self.light) * 255 + 0.5).astype(np.uint8))
