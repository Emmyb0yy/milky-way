# Finds frames that change far more than their neighbours: python3 jumps.py film.mp4
import subprocess, sys
import numpy as np
w, h = 160, 90
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', sys.argv[1], '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
f = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(float); d = np.abs(np.diff(f, axis=0)).mean((1, 2))
for i in range(2, len(d) - 2):
    b = np.median([d[i - 2], d[i - 1], d[i + 1], d[i + 2]])
    if d[i] > b * 1.8 + 1.2: print(f'jump at {(i + 1) / 24:.2f} s: {d[i]:.1f} against {b:.1f}')
print(len(f), 'frames, largest change', round(d.max(), 1), 'at', round((d.argmax() + 1) / 24, 2))
