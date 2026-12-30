"""Build the master timeline for the 35-shot rewrite: every shot long enough to hold its dialogue."""
import json, wave, math

D = json.load(open('out/dialogue_new.json'))
S = json.load(open('out/script_shots.json'))['shots']

def dur(p):
    w = wave.open(p); d = w.getnframes()/w.getframerate(); w.close(); return d

for x in D:
    x['dur'] = dur(f"audio/voices/v{x['n']:02d}.wav")

# Minimum shot length when a shot carries no dialogue, by what the shot is doing.
BASE = {1:4.5, 2:6.0, 5:3.2, 6:3.6, 7:4.5, 9:5.0, 12:5.0, 13:6.0, 14:4.5, 17:4.5,
        18:5.0, 22:5.0, 24:4.0, 27:3.5, 28:3.0, 32:4.0, 35:6.0}

shots = []
t = 0.0
for s in S:
    n = s['n']
    lines = [x for x in D if x['shot'] == n]
    need = sum(l['dur'] for l in lines) + (0.45*(len(lines)-1) if lines else 0)
    d = max(BASE.get(n, 4.0), need + 1.8)
    d = math.ceil(d*2)/2
    cursor = t + 0.9 if lines else t
    placed = []
    for l in lines:
        placed.append({'n': l['n'], 'speaker': l['speaker'], 'start': round(cursor, 3), 'dur': round(l['dur'], 3)})
        cursor += l['dur'] + 0.45
    shots.append({'n': n, 'scene': s['scene'], 'start': round(t, 3), 'dur': d, 'lines': placed})
    t += d

total = round(t, 3)
json.dump({'fps': 10, 'total': total, 'shots': shots}, open('out/timeline40.json', 'w'), indent=1)
print('total', total, 's =', int(total//60), 'm', round(total % 60, 1), 's', '| frames', int(total*10))
for s in shots:
    print(f"S{s['n']:>2} sc{s['scene']} {s['start']:>7.1f} +{s['dur']:>5.1f}  lines={len(s['lines'])}")
