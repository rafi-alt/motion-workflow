# numpy-only twin of bb_color.load_real_srgb (no OpenCV on this PC's Python): the shoot AVIFs carry BT.2020
# primaries with no ICC, so a plain Pillow read is converted 2020 -> 709 in linear light.
import numpy as np
from PIL import Image

M2020_TO_709 = np.array([[1.660491, -0.587641, -0.072850],
                         [-0.124550, 1.132900, -0.008349],
                         [-0.018151, -0.100579, 1.118730]], np.float32)


def load_real_srgb(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32) / 255
    lin = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4) @ M2020_TO_709.T
    lin = np.clip(lin, 0, 1)
    return np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055).astype(np.float32)
