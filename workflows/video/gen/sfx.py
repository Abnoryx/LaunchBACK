"""SFX bed from library/sfx (EarnEdits pack): one whoosh per cut (peak lands on the cut), soft click on short beats,
keyword accents (page turn, coin...), low hit on the hook, riser into the payoff, impact on the last scene.
Peak-aligned, loudness-matched, high-passed. Mix under the VO with sidechain ducking (see mix()).
  python3 -m gen.sfx <plan.json> <out.wav> [--rel -20]      (rel = dB below VO of -14 LUFS; whoosh=rel, clicks rel-6, hits rel+4 per research)
Subtle by design: <= ~0.8 events/s, whoosh lower than VO by ~20 dB."""
import json, subprocess, sys, os, numpy as np
SR = 48000
LIB = os.path.join(os.path.dirname(__file__), '..', 'library', 'sfx')
IDX = {e['id']: e for e in json.load(open(os.path.join(LIB, 'index.json')))}
VO_LUFS = -14.0

def load(id_):
    f = os.path.join(LIB, IDX[id_]['file'])
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def peak_t(x):                      # time of the loudest 40 ms window
    w = int(SR * .04); n = len(x) // w
    if n < 2: return int(np.argmax(np.abs(x))) / SR
    e = (x[:n * w].reshape(n, w) ** 2).mean(1)
    return (int(np.argmax(e)) + .5) * w / SR

def lufs_est(x):
    return -0.691 + 10 * np.log10((x ** 2).mean() + 1e-12)

def place(buf, id_, t_peak, rel_db, fade=0.03, max_len=None, semis=0.0):
    x = load(id_)
    if semis:                                   # pitch variation (also changes length)
        r = 2 ** (semis / 12); x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x).astype(np.float32)
    if max_len: x = x[:int(max_len * SR)]
    x = x * 10 ** ((VO_LUFS + rel_db - lufs_est(x[x != 0] if (x != 0).any() else x)) / 20)
    x = np.clip(x, -0.5, 0.5)
    n = int(fade * SR); x[-n:] *= np.linspace(1, 0, n); x[:int(.004 * SR)] *= np.linspace(0, 1, int(.004 * SR))
    i0 = int((t_peak - min(peak_t(x), t_peak)) * SR)
    seg = buf[i0:i0 + len(x)]; seg += x[:len(seg)]

WH = {'s': ['whoosh/fast_small_whoosh_01', 'whoosh/fast_small_whoosh_02', 'whoosh/fast_small_whoosh_03'],
      'm': ['whoosh/medium_whoosh_01', 'whoosh/medium_whoosh_02', 'whoosh/designed_medium_whoosh_01'],
      'l': ['whoosh/large_whoosh_02', 'whoosh/medium_whoosh_02', 'whoosh/designed_medium_whoosh_02']}
SEMIS = [0, 1.5, -1.5, 1.0, -1.0]

def pick_whoosh(d_prev, d_next, k):
    """3 variants per size, rotated, with +-1.5 semitone pitch shifts so no two cuts sound the same."""
    d = min(d_prev, d_next); sz = 's' if d < 1.0 else 'm' if d < 2.4 else 'l'
    return WH[sz][k % 3], SEMIS[k % len(SEMIS)]

KEY = [('guide|book|map|read', 'paper/page_turn_03', -22), ('free|coin|money|\\$|price', 'money/coin_drop_02', -26)]

def build(plan_path, out, rel=-16):
    import re
    sc = json.load(open(plan_path))['scenes']
    durs = [s['seconds'] for s in sc]; texts = [s.get('text', '') for s in sc]
    total = sum(durs); buf = np.zeros(int((total + 1) * SR), np.float32)
    t = 0.0; last_click = -9
    place(buf, 'impact/low_hit_02', 0.15, rel + 4, max_len=1.6)               # hook
    for k, d in enumerate(durs):
        if k:                                                                  # cut into scene k
            w, sm = pick_whoosh(durs[k - 1], d, k); place(buf, w, t - 0.02, rel, max_len=1.3, semis=sm)
            if d < 1.0 and t - last_click > 1.0:
                place(buf, 'ui_click/designed_click_02', t + 0.02, rel - 6); last_click = t
            for pat, sid, r in KEY:
                if re.search(pat, texts[k], re.I): place(buf, sid, t + 0.05, r, max_len=1.2); break
        if k == len(durs) - 2:                                                 # riser into payoff
            place(buf, 'riser/whoosh_riser_01', t + d - 0.05, rel, max_len=d)
        t += d
    place(buf, 'impact/low_hit_02', total - durs[-1] + 0.1, rel + 6, max_len=1.8)  # payoff
    buf = buf[:int(total * SR)]
    import wave
    with wave.open(out, 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(buf, -1, 1) * 32767).astype(np.int16).tobytes())

def mix(video, vo_wav, sfx_wav, out, vo_delay_ms=350, dur=None):
    """VO -> loudnorm -14; SFX highpassed 140 Hz and sidechain-ducked by the VO; limiter."""
    fc = ("[1:a]loudnorm=I=-14:TP=-3:LRA=7,adelay=%d|%d,apad,asplit=2[v][vsc];"
          "[2:a]highpass=f=140,lowpass=f=14000[s0];"
          "[s0][vsc]sidechaincompress=threshold=0.04:ratio=6:attack=8:release=250[s];"
          "[v][s]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.84,aresample=48000[a]") % (vo_delay_ms, vo_delay_ms)
    cmd = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', video, '-i', vo_wav, '-i', sfx_wav,
           '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k']
    if dur: cmd += ['-t', str(dur)]
    subprocess.run(cmd + ['-movflags', '+faststart', out], check=True)

if __name__ == '__main__':
    rel = float(sys.argv[sys.argv.index('--rel') + 1]) if '--rel' in sys.argv else -16
    build(sys.argv[1], sys.argv[2], rel)

def mix_all(video, vo_wav, sfx_wav, music_wav, out, vo_delay_ms=350, dur=None, music_db=-16):
    """VO -14 LUFS; SFX ducked; music music_db under VO (-30 LUFS), high-passed 120 Hz, -3 dB at 3 kHz for the voice band,
    sidechain-ducked ~8 dB while the VO speaks; limiter."""
    mg = VO_LUFS + music_db - (-17.2)          # generated bed measures about -17.2 LUFS
    fc = ("[1:a]loudnorm=I=-14:TP=-3:LRA=7,adelay=%d|%d,apad,asplit=3[v][vs1][vs2];"
          "[2:a]highpass=f=140,lowpass=f=14000[s0];[s0][vs1]sidechaincompress=threshold=0.04:ratio=6:attack=8:release=250[s];"
          "[3:a]volume=%.1fdB,highpass=f=120,equalizer=f=3000:t=q:w=1:g=-3[m0];"
          "[m0][vs2]sidechaincompress=threshold=0.03:ratio=3:attack=10:release=300[m];"
          "[v][s][m]amix=inputs=3:normalize=0:duration=first,alimiter=limit=0.84,aresample=48000[a]") % (vo_delay_ms, vo_delay_ms, mg)
    cmd = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', video, '-i', vo_wav, '-i', sfx_wav, '-i', music_wav,
           '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k']
    if dur: cmd += ['-t', str(dur)]
    subprocess.run(cmd + ['-movflags', '+faststart', out], check=True)
