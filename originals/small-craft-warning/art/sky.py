# python3 art/sky.py in.hdr out.webp   Radiance sky -> upper band (-4 to 90 degrees), x/(1+x) then gamma 2.2. Prints the sun and mean colours for src/courses.js
import sys, subprocess, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; W, H = 6144, 3072; rows = int(H * (94 / 180)); clip = float(sys.argv[3]) if len(sys.argv) > 3 else 30
SW, SH = 8192, 4096; sr = int(SH * (94 / 180))
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'crop={SW}:{sr}:0:0', '-pix_fmt', 'gbrpf32le', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
b = np.frombuffer(raw, '<f4').reshape(3, sr, SW); a = np.stack([np.asarray(Image.fromarray(b[c]).resize((W, rows), Image.BOX)) for c in (2, 0, 1)], -1).copy(); del raw, b; L = a @ np.array([.2126, .7152, .0722], 'f4')
el = np.pi / 2 - (np.arange(rows) + .5) / H * np.pi; w = np.cos(el)[:, None] * (el > 0)[:, None]; exp = 0.42 / ((np.minimum(L, np.percentile(L, 99.5)) * w).sum() / (w.sum() * W)); a *= exp; L *= exp
j, i = np.unravel_index(np.argmax(L[: int(H / 2)]), (H // 2, W)); m = L > L.max() * .3; ys, xs = np.nonzero(m); az = (np.median(xs) + .5) / W * 2 * np.pi; e = el[int(np.median(ys))]
hot = np.maximum(a - 6, 0); om = (np.pi / H) * (2 * np.pi / W); E = (hot * np.cos(el)[:, None, None] * om).sum((0, 1))
hz = a[int(H * .478):int(H * .5)].reshape(-1, W, 3).mean(0); k = int(np.median(xs)); near = np.roll(hz, W // 2 - k, 0)
f = lambda v: [round(float(x), 3) for x in v]
print(src, 'exp', round(float(exp), 3), 'sunU', round(az / 2 / np.pi, 4), 'elev', round(float(np.degrees(e)), 1), 'max', float(L.max()), 'sunE', f(E), 'mean', f((np.minimum(a, 6) * w[..., None]).sum((0, 1)) / (w.sum() * W)), 'horizon', f(np.minimum(hz, 6).mean(0)), 'hzSun', f(np.minimum(near[W // 2 - 300:W // 2 + 300], 6).mean(0)), 'hzAway', f(np.roll(near, W // 2, 0)[W // 2 - 300:W // 2 + 300].mean(0)))
a = np.minimum(a, clip); y = (a / (1 + a)) ** (1 / 2.2); Image.fromarray((y * 255 + np.random.rand(*y.shape) * .999).clip(0, 255).astype('u1')).save(out, quality=80, method=6)
