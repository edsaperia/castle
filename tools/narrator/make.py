"""Records Fox, every phrase of phrases.json in his voice, and what each of the crew says for themselves (own.json), one file each. See docs/NARRATOR.md, *Making the recordings*.

    python tools/narrator/make.py <models> <folder> [phrase, ...]

<models> holds Base (Qwen3-TTS-12Hz-1.7B-Base) and whisper (whisper-small.en); neither is kept in the repository. A phrase
that is there already is not made again. Each is listened to by the second, and made again, up to four times, until it is
heard to say its words and nothing after them."""
import json, os, re, sys, time
import numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel
from hush import whispered
from transformers import WhisperForConditionalGeneration, WhisperProcessor

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS, FOLDER, *ONLY = sys.argv[1:]
RATE, TRIES = 24000, 4
# Each voice's first recording is voices/<name>.flac: what it says, and what was asked for to make it.
VOICES = json.load(open(f'{HERE}/voices/voices.json'))
# Said beside somebody asleep.
WHISPERED = json.load(open(f'{HERE}/whispered.json'))
NUMBERS = dict(zip('0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 45 60'.split(), 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six twenty-seven twenty-eight twenty-nine thirty forty-five sixty'.split()))

def name(phrase):
    who, colon, line = phrase.partition(': ')
    if colon: return f"own-{who}-{re.sub(r'[^a-z0-9]+', '-', line.lower()).strip('-')}.wav"
    return re.sub(r'[^a-z0-9]+', '-', phrase[:-1]) + ('.ends' if phrase[-1] == '.' else '.on') + '.wav'
def plain(words):
    """As two ears would agree on it: "bedchamber" and "bed chamber", "10" and "ten", "straight onto" and "straight on to"."""
    words = re.sub(r'\d+', lambda n: NUMBERS.get(n[0], n[0]), words.lower())
    # Spelt the American way, or as another word that sounds the same.
    for one, ours in [('jeweled', 'jewelled'), ('armor', 'armour'), ('spirals stare', 'spiral stair'), ('spirals stair', 'spiral stair'), ('stare', 'stair'), ('pass ', 'past '), ('saks', 'sacks'), ('houndsmore', 'houndsmoor'), ('goosmere', 'goosemere'), ('krag', 'crag'), ('orary', 'orrery'), ('cent bottle', 'scent bottle'), ('buy ', 'by '), ('seller', 'cellar'), ('draft', 'draught'), ('sax ', 'sacks '), ('father door', 'farther door'), ('grille', 'grill'), ("we'll ", 'will '), ('two', 'to'), ('hear ', 'here '), ('than ', 'then '), ('four', 'for'), ('flitter ', 'flit to '), ('aisle ', "i'll "), ('isle ', "i'll ")]: words = words.replace(one, ours)
    return re.sub(r'[^a-z]', '', words)

def trimmed(sound):
    """Without the quiet before and after, softened at each end, and as loud as the rest."""
    step = RATE // 100
    loud = np.array([np.sqrt((sound[i:i + step] ** 2).mean()) for i in range(0, len(sound) - step, step)])
    on = np.where(loud > 0.008)[0]
    if not len(on): return sound
    own = sound[max(0, on[0] * step - RATE // 50):min(len(sound), (on[-1] + 1) * step + RATE // 20)].copy()
    n = RATE // 120
    own[:n] *= np.linspace(0, 1, n); own[-n:] *= np.linspace(1, 0, n)
    voiced = own[np.abs(own) > 0.01]
    own *= 0.11 / np.sqrt((voiced ** 2).mean())
    return np.tanh(own * 1.1) / 1.1

torch.set_num_threads(int(os.environ.get('THREADS', os.cpu_count())))
# 16 bits are quick on a processor made for them, and slow on any other. A step takes nearly as long for one phrase as for sixteen.
IS_QUICK = re.search('amx_bf16|avx512_bf16', open('/proc/cpuinfo').read())
DTYPE, BATCH = torch.bfloat16 if IS_QUICK else torch.float32, 16
speaker = Qwen3TTSModel.from_pretrained(f'{MODELS}/Base', device_map='cpu', dtype=DTYPE)
listener, ear = WhisperProcessor.from_pretrained(f'{MODELS}/whisper'), WhisperForConditionalGeneration.from_pretrained(f'{MODELS}/whisper', dtype=DTYPE)
voices = {who: speaker.create_voice_clone_prompt(ref_audio=sf.read(f'{HERE}/voices/{who}.flac'), ref_text=own['says']) for who, own in VOICES.items()}
# The sample of the voice is turned to sound again before every phrase, and then cut off; of its steps the phrase needs only
# the last few, as the decoder itself has it for a long sound in pieces. One after another, for memory.
CONTEXT = 25
sample_steps = {who: len(own[0].ref_code) for who, own in voices.items()}
decode_all = speaker.model.speech_tokenizer.decode
def decode_each(sample):
    def decode(encoded):
        sounds, spare = [], max(0, sample - CONTEXT)
        for own in encoded:
            codes = own['audio_codes']
            [sound], rate = decode_all([{'audio_codes': codes[spare:]}])
            sounds.append(np.concatenate([np.zeros(round(len(sound) * spare / (len(codes) - spare)), dtype=sound.dtype), sound]))
        return sounds, rate
    return decode
def who_of(phrase): return phrase.partition(': ')[0] if ': ' in phrase else 'fox'
def line_of(phrase): return phrase.partition(': ')[2] or phrase

def heard(sounds):
    """What is said in these, one after another: the ear hears half a minute at a time, however little is in it."""
    quiet = np.zeros(RATE // 2)
    sound = np.concatenate([part for own in sounds for part in (quiet, own)] + [quiet])
    at = np.arange(int(len(sound) * 16000 / RATE)) * RATE / 16000
    features = listener(np.interp(at, np.arange(len(sound)), sound), sampling_rate=16000, return_tensors='pt').input_features
    return listener.batch_decode(ear.generate(features.to(ear.dtype)), skip_special_tokens=True)[0].strip()

os.makedirs(FOLDER, exist_ok=True)
wanted = ONLY or json.load(open(f'{HERE}/own.json')) + json.load(open(f'{HERE}/phrases.json'))
share, shares = map(int, os.environ.get('SHARE', '1/1').split('/'))  # Several can work at once, each on its own share.
left = [(phrase, 0) for phrase in wanted[share - 1::shares] if not os.path.exists(f'{FOLDER}/{name(phrase)}')]
# What every heist needs first, and then the rest; and those of like length together, for a batch takes as long as its longest.
SELDOM = set(json.load(open(f'{HERE}/seldom.json')))
left.sort(key=lambda one: (who_of(one[0]), one[0] in SELDOM, len(one[0])))
began = time.time()
while left:
    batch = [one for one in left if who_of(one[0]) == who_of(left[0][0])][:BATCH]
    left = [one for one in left if one not in batch]
    torch.manual_seed(1000 * batch[0][1] + 7)
    # Twelve and a half steps a second; what takes longer than the slowest that is kept has gone astray, and holds up the rest.
    longest = min(90, 14 + int(max(len(line_of(phrase)) for phrase, _ in batch) / 5 * 12.5))
    speaker.model.speech_tokenizer.decode = decode_each(sample_steps[who_of(batch[0][0])])
    sounds, _ = speaker.generate_voice_clone(text=[line_of(phrase)[0].upper() + line_of(phrase)[1:] for phrase, _ in batch], language=['English'] * len(batch), voice_clone_prompt=voices[who_of(batch[0][0])], max_new_tokens=longest)
    owns = [trimmed(np.asarray(sound)) for sound in sounds]
    owns = [trimmed(whispered(own, RATE)) if phrase in WHISPERED else own for (phrase, _), own in zip(batch, owns)]
    # All together first, and one by one only if that is not right.
    is_all = plain(heard(owns)) == plain(' '.join(line_of(phrase) for phrase, _ in batch))
    for (phrase, tries), own in zip(batch, owns):
        says = line_of(phrase) if is_all else heard([own])
        # So many letters a second is speech; far fewer is a phrase drawn out, or something said after it.
        is_right = plain(says) == plain(line_of(phrase)) and len(line_of(phrase)) / (len(own) / RATE) > (4 if ': ' in phrase else 6.5)
        if is_right or tries + 1 == TRIES:
            sf.write(f'{FOLDER}/{name(phrase)}', own, RATE)
            print(f'{"ok  " if is_right else "LOOK"} {len(own) / RATE:.2f}s {phrase!r}' + ('' if is_right else f' heard as {says!r}'), flush=True)
        else: left.append((phrase, tries + 1))
    print(f'     {len(left)} left after {time.time() - began:.0f}s', flush=True)
