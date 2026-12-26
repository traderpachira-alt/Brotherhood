"""Tiny Swords arayüz sayfalarındaki aralıklı 9 parçayı, CSS border-image için bitişik karelere dönüştürür."""
import os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/tiny-swords/free-pack/UI Elements/UI Elements/')
OUT = os.path.join(ROOT, 'src/ui/gen/')

def runs(im, axis):
    """Alfa kanalında dolu aralıklar (sütun ya da satır)."""
    a = im.getchannel('A').point(lambda v: 255 if v > 8 else 0)
    n = im.width if axis == 0 else im.height
    full = [a.crop((i, 0, i + 1, im.height) if axis == 0 else (0, i, im.width, i + 1)).getbbox() is not None for i in range(n)]
    out, start = [], None
    for i, f in enumerate(full + [False]):
        if f and start is None: start = i
        if not f and start is not None: out.append((start, i)); start = None
    return out

def join(name, out, row=None, row_h=128):
    im = Image.open(SRC + name).convert('RGBA')
    if row is not None: im = im.crop((0, row * row_h, im.width, (row + 1) * row_h))
    xs, ys = runs(im, 0), runs(im, 1)
    res = Image.new('RGBA', (sum(b - a for a, b in xs), sum(b - a for a, b in ys)))
    y = 0
    for y0, y1 in ys:
        x = 0
        for x0, x1 in xs:
            res.paste(im.crop((x0, y0, x1, y1)), (x, y)); x += x1 - x0
        y += y1 - y0
    res.save(OUT + out)
    print(out, res.size, 'x', [b - a for a, b in xs], 'y', [b - a for a, b in ys])

join('Papers/RegularPaper.png', 'paper.png')
join('Papers/SpecialPaper.png', 'dark.png')
join('Wood Table/WoodTable.png', 'wood.png')
join('Banners/Banner.png', 'banner.png')
for c in ('Blue', 'Red'):
    join(f'Buttons/Big{c}Button_Regular.png', f'btn-{c.lower()}.png')
    join(f'Buttons/Big{c}Button_Pressed.png', f'btn-{c.lower()}-down.png')
for i, c in enumerate(('blue', 'red', 'yellow', 'purple', 'black')):
    join('Ribbons/BigRibbons.png', f'ribbon-{c}.png', i)
join('Bars/SmallBar_Base.png', 'bar.png')
