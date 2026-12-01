"""Master a mix to Instagram level: measure, then gain to -14 LUFS integrated with a true-peak limiter at -2.5 dBFS sample peak (AAC adds ~1 dB) (one-pass
loudnorm undershot to -16.5 on forty_hours_sells). usage: python3 -m gen.master <mix.wav> <out.wav> [target_lufs=-14]"""
import sys, re, subprocess
src, out = sys.argv[1], sys.argv[2]; target = float(sys.argv[3]) if len(sys.argv) > 3 else -14.0
def lufs(p): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-nostats', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
g = target - lufs(src)
for _ in range(3):   # the limiter eats a little loudness: correct and re-run
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', f'volume={g:.2f}dB,alimiter=limit=0.75:attack=1:release=50:level=false', '-ar', '48000', out], check=True)
    got = lufs(out)
    if abs(got - target) <= 0.5: break
    g += target - got
print(f'{out}: {got:.1f} LUFS')
