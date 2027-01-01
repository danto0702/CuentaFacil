# Makes the light PDF for Drive (the connector takes about 7.5 MB per file): recompresses the heavy photos, keeps text, vectors and masks. Needs pikepdf and pillow. Run after pdf.cjs.
import io, pikepdf
from pikepdf import Name
from PIL import Image
Q = 82
p = pikepdf.open('Manual-de-identidad-PascaliA.pdf')
for o in p.objects:
    if not isinstance(o, pikepdf.Stream) or o.get('/Subtype') != Name.Image or o.get('/ColorSpace') == Name.DeviceGray: continue
    raw = o.read_raw_bytes()
    if len(raw) < 40000: continue
    if o.Filter == Name.DCTDecode: i = Image.open(io.BytesIO(raw))
    else:
        d = o.read_bytes(); s = (int(o.Width), int(o.Height))
        if len(d) != s[0] * s[1] * 3: continue
        i = Image.frombytes('RGB', s, d)
    if i.mode != 'RGB': continue
    b = io.BytesIO(); i.save(b, 'JPEG', quality=90 if o.Filter == Name.FlateDecode else Q, subsampling=0 if o.Filter == Name.FlateDecode else 2, optimize=True)
    if b.tell() < len(raw) * .9: o.write(b.getvalue(), filter=Name.DCTDecode)
p.save('Manual-de-identidad-PascaliA-liviano.pdf', object_stream_mode=pikepdf.ObjectStreamMode.generate, recompress_flate=True)
