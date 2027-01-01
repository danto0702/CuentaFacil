"""Made-up voice notes for the test bank (ADR-110): nobody's real voice.

pip install piper-tts; put the es_* voices of https://huggingface.co/rhasspy/piper-voices in VOICES.
Usage: python make_voice.py VOICES
Reads ../voz/index.json and writes the notes as WhatsApp sends them: mono Opus in OGG.
"""
import json, os, subprocess, sys, tempfile, wave
from concurrent.futures import ThreadPoolExecutor
from piper import PiperVoice, SynthesisConfig

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "voz")
VOICES = [("es_MX-claude-high", None), ("es_MX-ald-medium", None), ("es_ES-davefx-medium", None),
          ("es_AR-daniela-high", None), ("es_ES-sharvard-medium", 0), ("es_ES-sharvard-medium", 1)]
# Clean; a street; far from the phone and in a hurry.
EFFECTS = [
    ("anullsrc=r=22050", "[0:a]adelay=350,apad=pad_dur=0.4[v];[v][1:a]amix=inputs=2:duration=first:normalize=0"),
    ("anoisesrc=color=brown:amplitude=0.35:r=22050:seed=7",
     "[1:a]tremolo=f=0.4:d=0.6[n];[0:a]adelay=350,apad=pad_dur=0.4[v];[v][n]amix=inputs=2:duration=first:normalize=0"),
    ("anoisesrc=color=pink:amplitude=0.02:r=22050:seed=3",
     "[0:a]adelay=350,atempo=1.12,highpass=f=300,lowpass=f=3200,volume=0.5,aecho=0.8:0.5:30:0.15,apad=pad_dur=0.4[v];"
     "[v][1:a]amix=inputs=2:duration=first:normalize=0"),
]


def main(folder: str) -> None:
    index = json.load(open(os.path.join(HERE, "index.json"), encoding="utf8"))
    loaded = {v: PiperVoice.load(os.path.join(folder, f"{v}.onnx")) for v in {v for v, _ in VOICES}}

    def one(job):
        i, (name, x) = job
        # «clear»: the other voices swallow these words, nobody would understand them.
        voice, speaker = VOICES[2 if x.get("clear") else i % len(VOICES)]
        noise, graph = EFFECTS[0 if x.get("clear") else (i // len(VOICES) + i) % len(EFFECTS)]
        with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
            with wave.open(tmp.name, "wb") as w:
                loaded[voice].synthesize_wav(x.get("speak", x["text"]), w, SynthesisConfig(speaker_id=speaker))
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp.name, "-f", "lavfi", "-i", noise,
                            "-filter_complex", graph, "-ac", "1", "-ar", "16000", "-c:a", "libopus", "-b:a", "16k",
                            os.path.join(HERE, name)], check=True)

    # Nobody speaks: silence, a street, and a six-minute recording.
    for name, sound, seconds in [("silencio", "anullsrc=r=16000", 4), ("calle", EFFECTS[1][0], 5), ("seis-minutos", "anullsrc=r=16000", 365)]:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-t", str(seconds), "-i", sound, "-ac", "1", "-ar", "16000",
                        "-c:a", "libopus", "-b:a", "16k", os.path.join(HERE, f"{name}.ogg")], check=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(one, enumerate(index.items())))


main(sys.argv[1])
