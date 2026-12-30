#!/usr/bin/env python3
"""Retime the cut: per-shot target durations, then rebuild the silent master.

Uniform 3.2 s for every shot is what makes the film feel mechanical, so the weak,
static shots get shorter and the signature holds get longer. Speed changes are done
with setpts (no re-render), and every shot stays CFR 10 fps.
"""
import json, os, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
OUT = 'out'

TARGET = {
    1: 4.0, 2: 3.0, 3: 3.2, 4: 4.0, 5: 3.2, 6: 2.6, 7: 3.2, 8: 3.6, 9: 2.6,
    10: 2.6, 11: 3.2, 12: 4.4, 13: 3.2, 14: 3.2, 15: 3.2, 16: 2.4, 17: 2.8,
    18: 2.8, 19: 3.0, 20: 3.0, 21: 4.2, 22: 3.2, 23: 3.2, 24: 2.4, 25: 4.2,
    26: 3.6, 27: 3.6, 28: 3.2, 29: 3.4, 30: 3.6, 31: 3.6, 32: 3.4, 33: 3.2,
    34: 4.2, 35: 4.6,
}


def main():
    tl = json.load(open(f'{OUT}/timeline.json'))
    os.makedirs(f'{OUT}/rt', exist_ok=True)
    rows, lines, t = [], [], 0.0
    for r in tl['shots']:
        n, dur = r['shot'], r['dur']
        target = TARGET[n]
        speed = dur / target          # >1 speeds up, <1 slows down
        o = f"{OUT}/rt/n{n:02d}.mp4"
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', r['file'],
                        '-vf', f'setpts=PTS/{speed:.6f},fps=10',
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16',
                        '-pix_fmt', 'yuv420p', '-an', o], check=True)
        lines.append(f"file '{o}'")
        rows.append({'shot': n, 'start': round(t, 2), 'dur': target,
                     'speed': round(speed, 3), 'file': o})
        t += target
    open('rtlist.txt', 'w').write('\n'.join(lines) + '\n')
    json.dump({'total': round(t, 2), 'shots': rows}, open(f'{OUT}/timeline_rt.json', 'w'), indent=1)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0',
                    '-i', 'rtlist.txt', '-c', 'copy', '-movflags', '+faststart',
                    f'{OUT}/master_rt.mp4'], check=True)
    print('total', round(t, 2))


if __name__ == '__main__':
    main()
