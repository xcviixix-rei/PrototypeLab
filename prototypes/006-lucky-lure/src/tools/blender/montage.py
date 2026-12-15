# Usage: blender -b --factory-startup -P montage.py -- <out.png> <cols> <img>...   (all images the same size)
import bpy, sys, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
out, cols, files = a[0], int(a[1]), a[2:]
imgs = [bpy.data.images.load(f) for f in files]
w, h = imgs[0].size
rows = (len(imgs) + cols - 1) // cols
canvas = np.ones((rows * h, cols * w, 4), dtype=np.float32)
for i, im in enumerate(imgs):
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    r, c = rows - 1 - i // cols, i % cols
    canvas[r * h:(r + 1) * h, c * w:(c + 1) * w] = px
o = bpy.data.images.new('m', cols * w, rows * h, alpha=True)
o.pixels = canvas.ravel()
o.filepath_raw = out; o.file_format = 'PNG'; o.save()
