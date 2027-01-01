# Replaces the old "PascalIA" logo with the current one on the product images the owner supplied. Writes to kit sub-marcas and $TMP.
# Needs opencv, numpy, pillow. Run from this folder after the kit logo PNGs exist.
import cv2, numpy as np, subprocess, os, json
K = '../../kit-marca-pascalia'; S = K + '/sub-marcas'
rd = lambda f: cv2.imread(f, cv2.IMREAD_UNCHANGED)
L = {k: rd(f'.logo/{k}.png') for k in ('logo-vertical', 'logo-vertical-una-tinta', 'wordmark', 'flor')}
def put(im, k, cx, cy, w, rot=0, clip=None, op=1.0):
    l = L[k]; h0, w0 = l.shape[:2]; s = w / w0
    l = cv2.resize(l, None, fx=s * 2, fy=s * 2, interpolation=cv2.INTER_AREA).astype(np.float32); h0, w0 = l.shape[:2]
    l[..., :3] *= l[..., 3:] / 255; M = cv2.getRotationMatrix2D((w0 / 2, h0 / 2), -rot, .5); M[:, 2] += (cx - w0 / 2, cy - h0 / 2)
    l = cv2.warpAffine(l, M, im.shape[1::-1], flags=cv2.INTER_LINEAR); a = l[..., 3:] / 255 * op
    if clip is not None: a = a * clip[..., None]
    b = im[..., :3].astype(np.float32); im[..., :3] = np.clip(b * (1 - a) + l[..., :3] / np.maximum(l[..., 3:] / 255, 1e-3) * a, 0, 255).astype(np.uint8)
w_ = L['flor'].copy(); w_[..., :3] = 255; L['flor-blanca'] = w_
def box(im, cx, cy, w, h, rot): m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [cv2.boxPoints(((cx, cy), (w, h), rot)).astype(np.int32)], 255); return m
def erase(im, reg, cap):  # finds the old ink inside reg and fills it from the cloth around it
    b, g, r = [im[..., i].astype(int) for i in range(3)]; sc = im.shape[0] / 1254
    ink = (r < 130) | (b > 125) if cap else (r - b > 45) | (r < 190)
    ink = (ink & (reg > 0)).astype(np.uint8) * 255; n = int(3 * sc) | 1; ink = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, np.ones((n, n)))
    c, _ = cv2.findContours(ink, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); m = np.zeros_like(ink); cv2.drawContours(m, c, -1, 255, -1)
    n = int(7 * sc) | 1; m = cv2.dilate(m, cv2.getStructuringElement(2, (n, n))); rgb = im[..., :3].copy(); f = cv2.inpaint(rgb, m, 5 * sc, cv2.INPAINT_TELEA)
    k = int(25 * sc) | 1; sm = cv2.GaussianBlur(f, (k, k), 0); a = cv2.GaussianBlur(m, (5, 5), 0)[..., None] / 255.; e = cv2.erode(m, np.ones((n, n)))[..., None] / 255.
    im[..., :3] = (rgb * (1 - a) + (f * (1 - e) + sm * e) * a).astype(np.uint8)
def person(f, out, cap, shirt, badge=None, ring=None):
    im = rd(f)[..., :3].copy(); x, y, w, t = cap; yy, xx = np.mgrid[:im.shape[0], :im.shape[1]]; d = np.hypot(xx - ring[0], yy - ring[1])
    erase(im, box(im, x, y + w * .03, w * 1.2, w * .98, t) * (d < ring[2] - im.shape[0] * .012), True); put(im, 'logo-vertical-una-tinta', x, y, w * .94, t, op=.96)
    x, y, w, t = shirt; erase(im, box(im, x, y, w * 1.14, w * .98, t), False); put(im, 'logo-vertical', x, y, w, t, op=.97)
    if badge:
        x, y, w = badge; ins = (d < ring[2]).astype(np.float32)
        reg = (ins * 255).astype(np.uint8) & box(im, x, y, w * 1.15, w * 1.2, 0); m0 = im.copy(); b, g, r = [im[..., i].astype(int) for i in range(3)]
        m = cv2.dilate((((r - b > 40) & (reg > 0)) * 255).astype(np.uint8), np.ones((5, 5))) & reg; col = np.median(m0[(reg > 0) & (m == 0)], axis=0); im[m > 0] = col
        put(im, 'flor', x, y, w, clip=cv2.GaussianBlur(ins, (3, 3), 0))
    return im
def flat(im, x0, y0, x1, y1, keep=None, sat=False):  # paints a rectangle with its own background color
    r = im[y0:y1, x0:x1, :3]; col = np.median(r.reshape(-1, 3), axis=0) if not sat else np.median(r[(r.max(2).astype(int) - r.min(2)) < 15], axis=0)
    k = im[keep[1]:keep[3], keep[0]:keep[2]].copy() if keep else None; r[:] = col
    if keep: im[keep[1]:keep[3], keep[0]:keep[2]] = k
def save(im, n, size=None, q=None):
    os.makedirs(os.path.dirname(f'{S}/{n}'), exist_ok=True)
    if size: im = cv2.resize(im, (size, size), interpolation=cv2.INTER_AREA)
    if 'icono' in n: im = round_corners(im, im.shape[0] * (.148 if 'nana' in n else .135))
    cv2.imwrite(f'{S}/{n}', im)
def round_corners(im, r):  # transparent rounded corners instead of white ones
    n = im.shape[0]; m = np.zeros((n * 2, n * 2), np.uint8); r = int(r * 2); e = n * 2 - 3
    cv2.rectangle(m, (r, 2), (e - r, e), 255, -1); cv2.rectangle(m, (2, r), (e, e - r), 255, -1)
    for a in (r, e - r):
        for b in (r, e - r): cv2.circle(m, (a, b), r - 2, 255, -1)
    return np.dstack([im[..., :3], cv2.resize(m, (n, n), interpolation=cv2.INTER_AREA)])

i = rd('originales/flota.png')[..., :3].copy(); flat(i, 935, 45, 1145, 272, (935, 45, 987, 94)); put(i, 'logo-vertical', 1048, 176, 204); save(i, 'flota/flota-icono.png')
i = rd('originales/pascal-sign.jpg'); flat(i, 1200, 60, 1475, 348, (1200, 60, 1263, 117)); put(i, 'logo-vertical', 1343, 226, 262); save(i, 'pascal-sign/pascal-sign-icono.png', 1200)
save(rd('originales/nana-dnt.png')[..., :3], 'nana-dnt/nana-dnt-icono.png', 1200)
i = person('originales/pascal.png', '', (587, 140, 158, 14), (612, 893, 136, -2), None, (509, 507, 464))
yy, xx = np.mgrid[:1024, :1024]; b, g, r = [i[..., k].astype(int) for k in range(3)]  # the big flower behind Pascal
bg = (r > 232) & (g > 178) & (b < 165) & (np.hypot(xx - 509, yy - 507) < 467) & (xx > 556) & (yy > 335) & ((xx > 756) | (yy > 374)); bg = cv2.morphologyEx(bg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
n, lab, st, _ = cv2.connectedComponentsWithStats(bg); bg = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8); bg = cv2.morphologyEx(bg, cv2.MORPH_CLOSE, np.ones((5, 5))); old = cv2.dilate(((b > 38) & (bg > 0)).astype(np.uint8), np.ones((7, 7))) & bg; i[old > 0] = cv2.GaussianBlur(np.where((bg > 0)[..., None] & (old == 0)[..., None], i, np.median(i[(bg > 0) & (old == 0)], axis=0).astype(np.uint8)), (31, 31), 0)[old > 0]
put(i, 'flor-blanca', 800, 655, 600, clip=cv2.GaussianBlur(bg.astype(np.float32), (3, 3), 0), op=.4); save(i, 'pascal/pascal-perfil.png')
i = person('originales/heypascal.jpg', '', (993, 228, 313, 12), (1147, 1691, 290, -1), (793, 1921, 76), (1012, 1009, 938))
flat(i, 1385, 780, 1690, 1094, sat=True); put(i, 'flor', 1538, 938, 312); save(i, 'heypascal/heypascal-perfil.png', 1600)
i = person('originales/cuentafacil.png', '', (609, 141, 192, 12), (703, 1036, 178, 0), (486, 1176, 46), (620, 618, 576))
flat(i, 850, 477, 1036, 668, sat=True); put(i, 'flor', 942, 572, 192); flat(i, 890, 742, 1092, 794); put(i, 'wordmark', 989, 772, 190); save(i, 'cuentafacil/cuentafacil-perfil.png')
