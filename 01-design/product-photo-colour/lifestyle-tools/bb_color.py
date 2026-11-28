"""Shared helpers: load the real-shoot AVIFs (BT.2020 primaries, no ICC) as true sRGB."""
import numpy as np, cv2
from PIL import Image
M2020_TO_709 = np.array([[1.660491, -0.587641, -0.072850],
                         [-0.124550, 1.132900, -0.008349],
                         [-0.018151, -0.100579, 1.118730]], np.float32)
def srgb_to_lin(x): return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
def lin_to_srgb(x):
    x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)
def load_real_srgb(path):
    """float32 sRGB 0-1. Same transfer curve assumed both sides; only primaries converted."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32) / 255
    lin = srgb_to_lin(a) @ M2020_TO_709.T
    return lin_to_srgb(lin).astype(np.float32)
def load_srgb(path):
    return (np.asarray(Image.open(path).convert('RGB')).astype(np.float32) / 255)
def to_lab(rgb01): return cv2.cvtColor(rgb01.astype(np.float32), cv2.COLOR_RGB2Lab)
def to_rgb(lab): return np.clip(cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_Lab2RGB), 0, 1)
def save_jpg(rgb01, path, q=95):
    Image.fromarray((np.clip(rgb01, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=q, subsampling=0)
