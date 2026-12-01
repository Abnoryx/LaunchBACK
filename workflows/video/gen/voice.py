"""Voice-over in the user's ElevenLabs voice (Jack John - Conversational and Upbeat, Eleven v4), with word timestamps.
usage: python3 -m gen.voice <script.txt> <out_dir>             -> vo.mp3 + words.json [{word, start, end}]  (generate; [bracket] directions kept)
       python3 -m gen.voice align <take.mp3> <script.txt> <out>  -> words.json for a take the user recorded (ElevenLabs forced alignment)
Eleven v4 reads [bracketed directions] (e.g. [short pause], [slightly thoughtful], [confident]) and does not speak them; they are
stripped before alignment. The free plan has 10k characters a month: check /v1/user/subscription before generating.
Setup (once): user connects ElevenLabs; the API key is saved via the secure credential form for api.elevenlabs.io
(header xi-api-key, injected by the proxy — never in chat or git); put the cloned voice_id in gen/config.json."""
import base64, json, os, sys, urllib.request
CFG = json.load(open(os.path.join(os.path.dirname(__file__), 'config.json')))['voice']


def words_from_alignment(al):
    out, cur, t0 = [], '', None
    for ch, s, e in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        if ch.isspace():
            if cur: out.append(dict(word=cur, start=t0, end=prev_e)); cur = ''
            continue
        if not cur: t0 = s
        cur += ch; prev_e = e
    if cur: out.append(dict(word=cur, start=t0, end=prev_e))
    return out


def speak(text, out_dir):
    if not CFG.get('voice_id'): sys.exit('set voice.voice_id in gen/config.json (the cloned voice) first')
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{CFG['voice_id']}/with-timestamps", method='POST',
                                 headers={'xi-api-key': 'proxy-injected', 'Content-Type': 'application/json'},
                                 data=json.dumps(dict(text=text, model_id=CFG['model'])).encode())
    d = json.load(urllib.request.urlopen(req, timeout=300)); os.makedirs(out_dir, exist_ok=True)
    open(f'{out_dir}/vo.mp3', 'wb').write(base64.b64decode(d['audio_base64']))
    w = [x for x in words_from_alignment(d['alignment']) if '[' not in x['word'] and ']' not in x['word']]   # directions aren't spoken
    json.dump(w, open(f'{out_dir}/words.json', 'w'), indent=1)
    return w


def spoken(text):
    """the words actually said: [directions] removed, whitespace collapsed"""
    import re
    return re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', ' ', text)).strip()


def align(audio, text, out):
    """word times for a recorded take vs its script (ElevenLabs /v1/forced-alignment; multipart upload)"""
    import subprocess
    r = subprocess.run(['curl', '-s', '-X', 'POST', 'https://api.elevenlabs.io/v1/forced-alignment', '-H', 'xi-api-key: proxy-injected',
                        '-F', f'file=@{audio}', '--form-string', f'text={spoken(text)}'], capture_output=True, text=True)
    d = json.loads(r.stdout)
    if 'words' not in d: sys.exit(f'alignment failed: {d}')
    w = [dict(word=x['text'], start=round(x['start'], 3), end=round(x['end'], 3)) for x in d['words'] if x['text'].strip()]
    json.dump(w, open(out, 'w'), indent=1)
    print(f"{len(w)} words aligned, loss {d.get('loss', 0):.2f} (high loss = the take doesn't match the script)")
    return w


if __name__ == '__main__':
    if sys.argv[1] == 'align': align(sys.argv[2], open(sys.argv[3]).read(), sys.argv[4])
    else: print(len(speak(open(sys.argv[1]).read(), sys.argv[2])), 'words')
