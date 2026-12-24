"""Light, colour and blur as plain functions on pictures. The numbers are linear light: twice the number is twice the
light, so blurring and brightening behave as in a camera.
"""

import numpy as np
from PIL import Image

# Phones store Display P3, screens on the web expect sRGB.
P3_TO_SRGB = np.array([[1.22494, -0.22494, 0], [-0.04206, 1.04206, 0], [-0.01964, -0.07864, 1.09827]], np.float32)
RGB_TO_LMS = np.array(
    [
        [0.4122214708, 0.5363325363, 0.0514459929],
        [0.2119034982, 0.6806995451, 0.1073969566],
        [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    np.float32,
)
LMS_TO_LAB = np.array(
    [
        [0.2104542553, 0.7936177850, -0.0040720468],
        [1.9779984951, -2.4285922050, 0.4505937099],
        [0.0259040371, 0.4072456426, -0.4329576134],
    ],
    np.float32,
)
LUMINANCE = np.array([0.2126, 0.7152, 0.0722], np.float32)


def to_linear(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).astype(np.float32)


def to_screen(v):
    v = np.clip(v, 0, 1)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


def to_lab(rgb):
    """OKLab: lightness, green to red, blue to yellow, spaced the way eyes see them."""
    return np.cbrt(rgb @ RGB_TO_LMS.T) @ LMS_TO_LAB.T


def from_lab(lab):
    return (lab @ np.linalg.inv(LMS_TO_LAB).T.astype(np.float32)) ** 3 @ np.linalg.inv(RGB_TO_LMS).T.astype(np.float32)


def corners(outline):
    if len(outline) > 2:
        return outline
    (left, top), (right, bottom) = outline
    return [(left, top), (right, top), (right, bottom), (left, bottom)]


def curve(points, steps=12):
    """A smooth line through all points."""
    p = np.array([points[0], *points, points[-1]], np.float64)
    t = np.linspace(0, 1, steps, endpoint=False)[:, None]
    parts = [
        ((-a + 3 * b - 3 * c + d) * t**3 + (2 * a - 5 * b + 4 * c - d) * t**2 + (c - a) * t + 2 * b) / 2
        for a, b, c, d in zip(p, p[1:], p[2:], p[3:])
    ]
    return [tuple(q) for q in np.concatenate([*parts, p[-1:]])]


def step(low, high, v):
    """0 below low, 1 above high, a soft curve between them."""
    t = np.clip((v - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mean(v, radius, axis):
    """The average of the pixels up to `radius` before and after each one, in one direction."""
    count = v.shape[axis]
    total = np.cumsum(np.insert(v, 0, 0, axis), axis, dtype=np.float64)
    high = np.minimum(np.arange(count) + radius + 1, count)
    low = np.maximum(np.arange(count) - radius, 0)
    size = (high - low).reshape([-1 if a == axis else 1 for a in range(v.ndim)])
    return ((total.take(high, axis) - total.take(low, axis)) / size).astype(np.float32)


def blur(v, radius):
    """A soft blur of any size. `radius` is close to one standard deviation."""
    radius = round(radius)
    if radius < 1:
        return v
    for _ in range(3):
        v = mean(mean(v, radius, 0), radius, 1)
    return v


def blur_within(v, weight, radius):
    """A blur that only sees the pixels with weight, so a white cabinet never bleeds into the wall."""
    return blur(v * weight[..., None], radius) / np.maximum(blur(weight, radius), 1e-7)[..., None]


def follow(guide, v, radius, detail=0.02):
    """Smooths v but keeps the edges of the guide, so that a mask drawn by hand finds the edges in the picture."""
    mean_g, mean_v = blur(guide, radius), blur(v, radius)
    spread = blur(guide * guide, radius) - mean_g * mean_g
    slope = (blur(guide * v, radius) - mean_g * mean_v) / (spread + detail * detail)
    return blur(slope, radius) * guide + blur(mean_v - slope * mean_g, radius)


def lens_blur(v, radius):
    """Out of focus like a lens: every point becomes a disc."""
    pad = int(radius) + 2
    v = np.pad(v, ((pad, pad), (pad, pad), (0, 0)), 'edge')
    y, x = np.ogrid[: v.shape[0], : v.shape[1]]
    y, x = np.minimum(y, v.shape[0] - y), np.minimum(x, v.shape[1] - x)
    disc = np.clip(radius + 0.5 - np.hypot(x, y), 0, 1).astype(np.float32)
    kernel = np.fft.rfft2(disc / disc.sum())
    v = np.stack([np.fft.irfft2(np.fft.rfft2(v[..., c]) * kernel, v.shape[:2]) for c in range(3)], -1)
    return v[pad:-pad, pad:-pad].astype(np.float32)


def turn_matrix(yaw, pitch, roll):
    """How far the camera would have to turn to look straight at the wall, in degrees."""
    a, b, c = np.radians([yaw, pitch, roll])
    ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
    rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return rz @ rx @ ry


def resample(channel, size, matrix=None):
    """One channel at another size, or seen from another side with a matrix."""
    image = Image.fromarray(channel)
    if matrix is None:
        return np.asarray(image.resize(size, Image.LANCZOS))
    return np.asarray(image.transform(size, Image.PERSPECTIVE, matrix.ravel()[:8], Image.BICUBIC))
