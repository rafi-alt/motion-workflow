"""Pull frames from an encoded video at given times and tile them into sheets."""
import os, sys, json, subprocess
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from common import WORK
FF = os.path.join(os.environ['TEMP'], 'podvid', 'venv', 'Lib', 'site-packages', 'imageio_ffmpeg', 'binaries', 'ffmpeg-win-x86_64-v7.1.exe')
video, tag = sys.argv[1], sys.argv[2]
times = [float(x) for x in sys.argv[3].split(',')]
od = os.path.join(WORK, 'review'); os.makedirs(od, exist_ok=True)
ims = []
for t in times:
    fn = os.path.join(od, f'{tag}_{t:06.2f}.png')
    subprocess.run([FF, '-y', '-loglevel', 'error', '-ss', f'{t:.3f}', '-i', video, '-frames:v', '1', '-vf', 'scale=640:-2', fn], check=True)
    ims.append((t, Image.open(fn)))
cols = 3
sheet = Image.new('RGB', (cols * 644, ((len(ims) + cols - 1) // cols) * 384), (25, 25, 25))
d = ImageDraw.Draw(sheet)
for i, (t, im) in enumerate(ims):
    x, y = (i % cols) * 644, (i // cols) * 384
    sheet.paste(im, (x, y)); d.text((x + 6, y + 362), f't={t:.2f}s', fill=(255, 255, 0))
out = os.path.join(WORK, f'review_{tag}.png'); sheet.save(out); print(out)
