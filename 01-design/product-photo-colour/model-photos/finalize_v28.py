"""Assemble final-v28 (14 full-size + web 1440x1800) with the v27 sRGB ICC kept, plus a v27-vs-v28 board."""
import os, shutil
from PIL import Image, ImageDraw, ImageFont
V27 = r'<project>'
ROOT = r'<project>'
T = r'<scratch>'
F = ROOT + 'final-v28/'; W = F + 'web/'; CK = ROOT + 'checks/'
for d in (F, W, CK): os.makedirs(d, exist_ok=True)
names = ['central-black', 'line-b-black', 'line-b-burgundy', 'line-a-olive', 'line-a-taupe', 'nineties-black', 'nineties-taupe']
src = {}
for nm in names:
    for n in ['1', '2']:
        k = f'{nm}-{n}'
        if nm in ('nineties-taupe', 'line-a-taupe', 'line-a-olive'): src[k] = T + f'rematch/bag-brand-pdp-{k}.jpg'
        elif nm == 'line-b-burgundy': src[k] = T + f'burg/burgundy-{n}_fixed_full.jpg'
        else: src[k] = V27 + f'bag-brand-pdp-{k}.jpg'     # black bags: neutral, unchanged (misread->true dE 0.0)
icc = Image.open(V27 + 'bag-brand-pdp-central-black-1.jpg').info['icc_profile']
for k, s in src.items():
    out = F + f'bag-brand-pdp-{k}.jpg'
    if s.startswith(V27):
        shutil.copy2(s, out); shutil.copy2(V27 + f'web/bag-brand-pdp-{k}.jpg', W + f'bag-brand-pdp-{k}.jpg')
    else:
        im = Image.open(s).convert('RGB'); assert im.size == (3000, 3750), (k, im.size)
        im.save(out, quality=95, subsampling=0, icc_profile=icc)
        im.resize((1440, 1800), Image.LANCZOS).save(W + f'bag-brand-pdp-{k}.jpg', quality=90, icc_profile=icc, optimize=True, progressive=True)
# board: v27 row over v28 row for the 8 changed images
font = ImageFont.truetype('arial.ttf', 22)
changed = [k for k, s in src.items() if not s.startswith(V27)]
H = 520; tw = int(H * 0.8)
board = Image.new('RGB', (len(changed) * (tw + 10), 2 * (H + 34) + 4), 'white'); d = ImageDraw.Draw(board)
for i, k in enumerate(changed):
    x = i * (tw + 10)
    for r, (lab, f) in enumerate([('v27', V27 + f'bag-brand-pdp-{k}.jpg'), ('v28', F + f'bag-brand-pdp-{k}.jpg')]):
        y = r * (H + 34)
        board.paste(Image.open(f).resize((tw, H), Image.LANCZOS), (x, y + 30)); d.text((x + 4, y + 4), f'{lab}  {k}', fill=(20, 20, 20), font=font)
board.save(CK + '_v27-vs-v28-changed.jpg', quality=88)
# move earlier check sheets, drop the old review/ drafts (superseded by final-v28)
R = ROOT + 'review/'
if os.path.isdir(R):
    for f in os.listdir(R):
        if f.startswith('_check'): shutil.move(R + f, CK + f)
        else: os.remove(R + f)
    os.rmdir(R)
shutil.copy2(T + 'rematch/rematch_sheet.jpg', CK + '_check-true-colour-rematch.jpg')
print('final', len(os.listdir(F)) - 1, 'web', len(os.listdir(W)), 'checks', os.listdir(CK))
