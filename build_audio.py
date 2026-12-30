#!/usr/bin/env python3
"""Build the film's audio track: rain bed + voices + music cues + the glass 'tak'.

Voices live in /downloads as vNN_name-<hash>.wav. Placement is shot-relative, so the
mix follows out/timeline_rt.json when the cut is retimed. The bed and the music are
sidechain-ducked by the dialogue bus, so every line sits on top.
"""
import json, os, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
OUT = 'out'
VOICE = '/downloads'

# (file stem, shot, offset inside that shot)
PLACE = [
    ('v01_dasan',      4,  0.25),
    ('v02_babu',       5,  0.70),
    ('v03_soman',     11,  0.20),
    ('v04_babu',      11,  1.30),
    ('v05_assistant', 12,  0.20),
    ('v06_assistant', 13,  1.70),
    ('v07_suni',      21,  0.00),
    ('v08_oldman',    21,  4.75),
    ('v09_suni',      21,  8.05),
    ('v10_assistant', 23,  4.10),
    ('v11_suni',      27,  0.20),
    ('v12_goonda',    27,  1.40),
    ('v13_suni',      28,  1.40),
    ('v14_babu',      30,  0.20),
    ('v15_oldman',    31,  0.20),
    ('v16_babu',      34, -0.20),
]

# (path, shot, offset, duration, volume)
MUSIC = [
    ('audio/radio-song.mp3',   1, 0.6, 14.8, 0.34),
    ('audio/john-cue.m4a',    25, 0.0, 18.0, 0.90),
    ('audio/on-the-hunt.mp3', 29, 0.0,  6.0, 0.55),
]


def main():
    tl = json.load(open(f'{OUT}/timeline_rt.json'))
    total = tl['total']
    start = {r['shot']: r['start'] for r in tl['shots']}

    inputs, chains, voice_labels, bed_labels, music_labels, sfx_labels = [], [], [], [], [], []
    idx = 0

    def add(path, ss=None, dur=None):
        nonlocal idx
        pre = (['-ss', str(ss)] if ss is not None else []) + (['-t', str(dur)] if dur is not None else [])
        inputs.extend(pre + ['-i', path])
        idx += 1
        return idx - 1

    b = add('audio/bed.wav')
    chains.append(f'[{b}:a]aloop=loop=-1:size=2e9,atrim=0:{total},volume=0.60[bedraw]')
    bed_labels.append('[bedraw]')

    missing = []
    for k, (stem, shot, off) in enumerate(PLACE):
        cands = [os.path.join(VOICE, f) for f in os.listdir(VOICE)
                 if f.startswith(stem) and f.endswith('.wav')]
        if not cands:
            missing.append(stem)
            continue
        at = max(0.0, start[shot] + off)
        i = add(sorted(cands)[0])
        chains.append(f'[{i}:a]highpass=f=110,acompressor=threshold=0.09:ratio=3:attack=8:release=180,'
                      f'volume=1.9,adelay={int(at*1000)}|{int(at*1000)}[v{k}]')
        voice_labels.append(f'[v{k}]')

    for k, (p, shot, off, dur, vol) in enumerate(MUSIC):
        at = start[shot] + off
        i = add(p, 0.0, dur)
        chains.append(f'[{i}:a]volume={vol},afade=t=in:d=0.8,afade=t=out:st={dur-1.6}:d=1.6,'
                      f'adelay={int(at*1000)}|{int(at*1000)}[m{k}]')
        music_labels.append(f'[m{k}]')

    for k, at in enumerate([0.35, total - 1.0]):
        i = add('audio/tak.wav')
        chains.append(f'[{i}:a]volume=0.85,adelay={int(at*1000)}|{int(at*1000)}[t{k}]')
        sfx_labels.append(f'[t{k}]')

    nv = len(voice_labels)
    chains.append(''.join(voice_labels) + f'amix=inputs={nv}:normalize=0:dropout_transition=0,'
                  'asplit=3[vmix][vkey1][vkey2]')

    chains.append(''.join(bed_labels) + '[vkey1]sidechaincompress=threshold=0.035:ratio=5:attack=25:release=400[bedd]')
    chains.append(''.join(music_labels) + f'amix=inputs={len(music_labels)}:normalize=0[musicraw]')
    chains.append('[musicraw][vkey2]sidechaincompress=threshold=0.035:ratio=4:attack=25:release=400[musicd]')

    chains.append('[vmix][bedd][musicd]' + ''.join(sfx_labels) +
                  f'amix=inputs={3 + len(sfx_labels)}:normalize=0:dropout_transition=0,'
                  f'alimiter=limit=0.94,loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:{total}[out]')

    cmd = ['ffmpeg', '-y', '-v', 'error'] + inputs + [
        '-filter_complex', ';'.join(chains), '-map', '[out]',
        '-ar', '48000', '-ac', '2', os.path.join(OUT, 'mix.wav')]
    subprocess.run(cmd, check=True)
    print('voices used:', nv, 'total', total)
    if missing:
        print('MISSING:', ', '.join(missing))


if __name__ == '__main__':
    main()
