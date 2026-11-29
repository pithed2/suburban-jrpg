#!/usr/bin/env python3
"""Validate native enemy PNGs. Requires Pillow. Exit 0 pass, 1 fail, 2 input error."""
import argparse, json, math, sys
from pathlib import Path
from PIL import Image


def palette(path):
    data = json.loads(path.read_text())
    colors = data['colors']
    if len(colors) != 54 or len(set(c.upper() for c in colors)) != 54:
        raise ValueError('Expected 54 distinct master colors')
    if data.get('transparent_index') != 0 or data.get('first_color_index') != 1:
        raise ValueError('Expected transparent index 0 and first color index 1')
    return [tuple(bytes.fromhex(c.removeprefix('#'))) for c in colors]


def validate(path, kind, size, master, mask_path, no_effects):
    failures = 0
    def check(name, ok, detail=''):
        nonlocal failures
        print(f'  {"PASS" if ok else "FAIL"} {name}: {detail}')
        failures += not ok
    print(f'{path} [{kind}, {size}x{size}]')
    with Image.open(path) as im:
        im.load()
        raw = path.read_bytes()
        indexed8 = im.format == 'PNG' and im.mode == 'P' and len(raw) >= 29 and raw[24:26] == bytes([8,3])
        check('dimensions', im.size == (size,size), str(im.size))
        check('indexed PNG-8', indexed8, im.mode)
        rgba = im.convert('RGBA'); pixels = list(rgba.getdata())
        alpha = rgba.getchannel('A')
        check('binary alpha', all(a in (0,255) for *_,a in pixels))
        check('transparent background', 0 in alpha.getdata() and all(alpha.getpixel(p)==0 for p in [(0,0),(im.width-1,0),(0,im.height-1),(im.width-1,im.height-1)]), 'requires transparent corners')
        opaque = {p[:3] for p in pixels if p[3] == 255}
        unknown = opaque-set(master)
        check('palette membership', not unknown, (f'{len(unknown)} unapproved; examples: ' + ', '.join('#%02X%02X%02X'%c for c in sorted(unknown)[:8])) if unknown else 'all approved')
        ceiling = 12 if kind=='boss' else 8
        check('opaque color count', 0 < len(opaque) <= ceiling, f'{len(opaque)} / {ceiling}')
        if im.mode == 'P':
            pal = im.getpalette() or []
            canonical = len(pal)>=165 and all(tuple(pal[i*3:i*3+3])==c for i,c in enumerate(master,1))
            indices = list(im.getdata())
            canonical = canonical and all((i==0 and p[3]==0) or (1<=i<=54 and p[3]==255) for i,p in zip(indices,pixels))
            check('canonical palette indices', canonical, '0 transparent; 1–54 fixed')
        else: check('canonical palette indices', False, 'not indexed')
        if mask_path:
            with Image.open(mask_path) as m:
                if m.size != im.size or m.mode not in ('1','L'):
                    raise ValueError('Body mask must be same size, mode 1 or L')
                body = m.convert('L')
            if not set(body.getdata()) <= {0,255}: raise ValueError('Mask must be binary')
            check('body mask subset of opaque sprite', all(not b or a==255 for b,a in zip(body.getdata(),alpha.getdata())))
        elif no_effects: body = alpha.point(lambda a: 255 if a==255 else 0)
        else:
            body = None
            print('  UNVERIFIED body occupancy, baseline, centering, effect margin: provide --body-mask or --no-effects')
            failures += 1
        if body is not None:
            bbox = body.getbbox()
            if bbox is None: check('body bounding box', False, 'empty')
            else:
                l,t,r,b = bbox; longest=max(r-l,b-t)
                check('body longest side', longest >= math.ceil(.75*size), f'{longest}px; minimum {math.ceil(.75*size)}')
                check('horizontal centering', abs(l+r-im.width)<=2, f'bbox {bbox}; tolerance 1px')
                offset = math.floor(size/6+.5) if kind=='floating' else 0
                check('body baseline', b==size-offset, f'bottom {b}; expected {size-offset} (exclusive)')
                margin = math.floor(size/12+.5)
                effects = [(x,y) for y in range(im.height) for x in range(im.width) if alpha.getpixel((x,y))==255 and not body.getpixel((x,y))]
                coords = [(x,y) for y in range(im.height) for x in range(im.width) if body.getpixel((x,y))]
                distance = max((min(max(abs(x-u),abs(y-v)) for u,v in coords) for x,y in effects),default=0)
                check('effect margin', distance<=margin, f'{distance}px / {margin}px (Chebyshev distance)')
        print('  REVIEW manually: silhouette, humor, lighting, effect hue, visual edge quality, mask accuracy.')
    print('  RESULT:', 'FAIL / INCOMPLETE' if failures else 'PASS (technical checks)')
    return failures


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('png',type=Path); p.add_argument('kind',choices=['regular','boss','floating'])
    p.add_argument('--size',type=int,help='Override native square size for an approved custom class size')
    p.add_argument('--palette',type=Path,default=Path(__file__).with_name('nes-palette.json'))
    g=p.add_mutually_exclusive_group(); g.add_argument('--body-mask',type=Path); g.add_argument('--no-effects',action='store_true')
    a=p.parse_args(); size=a.size or (96 if a.kind=='boss' else 48)
    try:
        if size<1: raise ValueError('Size must be positive')
        return int(bool(validate(a.png,a.kind,size,palette(a.palette),a.body_mask,a.no_effects)))
    except (OSError,ValueError,KeyError,TypeError) as e:
        print(f'ERROR: {e}',file=sys.stderr); return 2

if __name__=='__main__': sys.exit(main())
