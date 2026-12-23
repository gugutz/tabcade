# python3 art/fir.py <download dir>   packs the baked fir views: colour + alpha, and a two-channel normal
import numpy as np, sys; from PIL import Image; from scipy.ndimage import distance_transform_edt
D = sys.argv[1]; c = np.load(D+'/fir.npy'); n = np.load(D+'/firn.npy'); a = np.clip(c[..., 3], 0, 1); print(c.shape, a.mean())
i = distance_transform_edt(a < .5, return_distances=False, return_indices=True); rgb = c[..., :3][i[0], i[1]]; nn = np.clip(n[..., :2][i[0], i[1]], 0, 1)
Image.fromarray((np.dstack([rgb, a])*255).astype('u1')).save('assets/fir.webp', quality=82, exact=True, method=6); Image.fromarray((np.dstack([nn, np.ones_like(a)])*255).astype('u1')).save('assets/fir_n.webp', quality=78, method=6)
Image.fromarray((np.dstack([rgb*a[..., None]+(1-a[..., None])*.6])*255).astype('u1')).save(D+'/../fir.jpg')
