# Puts the current logo on Pascal's character sheet and avatar, then cuts the other Pascal images out of the sheet.
# Needs opencv, numpy. Run from this folder after logos.cjs. Only the old logos are painted over; the face is never touched.
import cv2, numpy as np
G = '../../kit-marca-pascalia/graficos/pascal/'
L = {k: cv2.imread(f'.logo/{k}.png', cv2.IMREAD_UNCHANGED) for k in ('logo-vertical', 'logo-vertical-una-tinta')}
rot = lambda cx, cy, w, h, t: cv2.boxPoints(((cx, cy), (w, h), t))
oval = lambda cx, cy, w, h, t=0: np.array(cv2.ellipse2Poly((cx, cy), (w // 2, h // 2), t, 0, 360, 10))
def fill(im, *polys):  # covers the old logo with a smooth color surface fitted to the cloth around it
    for p in polys:
        m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(p).astype(np.int32)], 255)
        ring = (cv2.dilate(m, np.ones((11, 11))) > 0) & (m == 0); yy, xx = np.nonzero(ring); ox, oy = xx.mean(), yy.mean()
        A = lambda x, y: np.stack([np.ones_like(x, float), (x - ox) / 50, (y - oy) / 50, (x - ox) * (y - oy) / 2500, ((x - ox) / 50) ** 2, ((y - oy) / 50) ** 2], 1)
        v = im[yy, xx].astype(float); ok = np.abs(v - np.median(v, 0)).max(1) < 60; B = A(xx, yy)
        for t in (30, 20, 14, 14): c = np.linalg.lstsq(B[ok], v[ok], rcond=None)[0]; ok = np.abs(B @ c - v).max(1) < t
        y, x = np.nonzero(cv2.dilate(m, np.ones((5, 5)))); a = (cv2.GaussianBlur(m, (5, 5), 0)[y, x] / 255.)[:, None]
        im[y, x] = np.clip(im[y, x] * (1 - a) + (A(x, y) @ c) * a, 0, 255)
def put(im, k, cx, cy, w, t=0, sx=1, op=.96):  # sx < 1 narrows the logo where the cap turns away
    l = L[k].astype(np.float32); l[..., :3] *= l[..., 3:] / 255; h0, w0 = l.shape[:2]; s = w / w0
    l = cv2.resize(l, None, fx=s * 4 * sx, fy=s * 4, interpolation=cv2.INTER_AREA); h, w = l.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), -t, 1); M[:, 2] += (cx * 4 - w / 2 + 1.5, cy * 4 - h / 2 + 1.5)
    l = cv2.resize(cv2.warpAffine(l, M, (im.shape[1] * 4, im.shape[0] * 4)), im.shape[1::-1], interpolation=cv2.INTER_AREA)
    im[:] = np.clip(im * (1 - l[..., 3:] / 255 * op) + l[..., :3] * op, 0, 255)
save = lambda n, im: cv2.imwrite(G + n + '.webp', np.round(im).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 95])
INK, COL = 'logo-vertical-una-tinta', 'logo-vertical'
i = cv2.imread('originales/pascal-hoja.webp').astype(np.float32); P = np.array
# full body: cap, shirt, badge
fill(i, oval(317, 42, 40, 36, 10), rot(312, 64, 62, 18, 14)); fill(i, *[oval(x, y, 9, 9) for x, y in [(303, 31), (298, 48), (331, 56)]]); put(i, INK, 315, 50, 52, 12)
fill(i, rot(348, 343, 38, 42, 0), rot(347, 370, 56, 18, 3)); put(i, COL, 347, 351, 50, 2)
fill(i, rot(282, 444, 37, 34, 0)); put(i, COL, 282, 444, 34)
# hand on the cap
fill(i, oval(728, 38, 58, 54, 14), rot(719, 73, 90, 27, 15)); fill(i, *[oval(x, y, 9, 9) for x, y in [(706, 21), (701, 48), (747, 61)]]); put(i, INK, 723, 51, 80, 14)
# side view
fill(i, P([(1061, 18), (1070, 20), (1084, 27), (1092, 35), (1099, 46), (1091, 56), (1068, 54), (1052, 33)]), P([(1058, 58), (1101, 51), (1109, 53), (1119, 66), (1070, 75), (1063, 74)])); fill(i, *[oval(x, y, 9, 9) for x, y in [(1098, 53)]]); put(i, INK, 1080, 47, 52, 3, .82)
# laptop: cap, shirt
fill(i, oval(648, 485, 30, 28, 12), rot(643, 501, 50, 15, 16)); fill(i, *[oval(x, y, 9, 9) for x, y in [(659, 497)]]); put(i, INK, 647, 492, 44, 14)
fill(i, rot(658, 731, 32, 38, 0), rot(658, 754, 49, 17, -4)); put(i, COL, 658, 737, 44, -3)
# back of the shirt, plain logo
fill(i, rot(1063, 792, 106, 122, 0), rot(1063, 864, 178, 46, 1)); put(i, COL, 1063, 809, 168, 1)
fill(i, rot(1056, 1016, 122, 134, 0), rot(1065, 1100, 242, 52, 0)); put(i, COL, 1065, 1037, 216, 0, 1, 1)
# wink: cap, shirt
fill(i, oval(635, 908, 34, 30, -5), np.array([(608, 924), (664, 917), (667, 929), (650, 929), (611, 938)])); fill(i, *[oval(x, y, 9, 9) for x, y in [(619, 905), (623, 918), (650, 917)]]); put(i, INK, 637, 915, 50, -8)
fill(i, rot(754, 1202, 42, 44, -4), rot(759, 1229, 56, 20, -6)); put(i, COL, 756, 1210, 48, -4)
save('pascal', i); save('pascal-panel', i[0:1254, 0:465]); save('pascal-rostro', i[2:454, 478:862]); save('pascal-guino', i[888:1254, 475:882])
i = cv2.imread('originales/pascalbot-avatar.webp').astype(np.float32)
fill(i, P([(154, 22), (159, 11), (167, 13), (178, 20), (188, 34), (189, 44), (180, 47), (165, 42)]), P([(158, 45), (197, 44), (199, 57), (166, 61)])); fill(i, *[oval(x, y, 9, 9) for x, y in [(191, 39)]]); put(i, INK, 176, 37, 42, 8, .78)
save('pascalbot-avatar', i)
