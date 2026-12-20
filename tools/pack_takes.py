"""Rebuild Cars auditions from licensed originals in a local folder.

Run python tools/pack_takes.py SOURCE_DIR [car ids ...] with ffmpeg and NumPy.
The published MP3s are part of the game. Building the site requires no sources.
"""
from hashlib import sha256
from html import escape
from pathlib import Path
from subprocess import check_output, run
import json
import sys

import numpy as np

root = Path(__file__).resolve().parents[1]
folder = Path(sys.argv[1])
assets = json.loads((root / "tools/takes.json").read_text())
rate = 44100
names = {
    "laguna": "Renault Laguna", "clk": "Mercedes-Benz CLK", "xk8": "Jaguar XK8",
    "rcz": "Peugeot RCZ", "406": "Peugeot 406", "crz": "Honda CR-Z",
    "mgb": "MGB GT", "c2": "Citroën C2",
    "350z": "Nissan 350Z", "celica": "Toyota Celica T-Sport", "camaro": "Chevrolet Camaro Z/28",
    "mustang": "Ford Mustang", "challenger": "Dodge Challenger SE", "e46": "BMW 330Ci",
    "tt": "Audi TT", "escort": "Ford Escort XR3i", "mini": "MINI Cooper S", "r33": "Nissan Skyline GT-R",
    "corvette": "Chevrolet Corvette", "m3": "BMW M3 E92", "alpine": "Alpine A110",
    "vantage": "Aston Martin V8 Vantage", "f12": "Ferrari F12berlinetta", "812": "Ferrari 812 Superfast",
    "gt3rs": "Porsche 911 GT3 RS", "lc500": "Lexus LC 500", "m3touring": "BMW M3 Touring",
    "v12vantage": "Aston Martin V12 Vantage", "rs3": "Audi RS 3", "rs4": "Audi RS 4",
    "temerario": "Lamborghini Temerario", "trackhawk": "Jeep Trackhawk", "trx": "Ram 1500 TRX",
    "golfr": "Volkswagen Golf R", "s85": "Swap · S85", "ls": "Swap · LS",
    "jz": "Swap · 2JZ", "k20": "Swap · K20",
}
assert set(names) == set(assets)
ff = ["ffmpeg", "-loglevel", "error"]


def take(clip):
    path = folder / clip["file"]
    if sha256(path.read_bytes()).hexdigest() != clip["sha256"]:
        raise ValueError(f"Unexpected source for {path}")
    filters = "highpass=f=34"
    if clip["file"] == "669622.hq.mp3":
        # The MINI contact mic has a prominent casing resonance near 1 kHz.
        filters = ("highpass=f=38,bass=f=220:g=16:w=0.6:t=q,"
                   "equalizer=f=1060:t=q:w=1.5:g=-19,equalizer=f=3800:t=q:w=1.1:g=-11")
    if clip["file"] == "141459.hq.mp3":
        # Ease the low resonance of the Escort's cabin microphone.
        filters += ",equalizer=f=135:t=q:w=3:g=-8,treble=f=540:g=7"
    raw = check_output(ff + ["-ss", str(clip["start"]), "-i", str(path), "-t", str(clip["duration"]),
                             "-vn", "-ac", "1", "-ar", str(rate), "-af", filters, "-f", "f32le", "-"])
    x = np.frombuffer(raw, "<f4").astype(float)
    if len(x) < (clip["duration"] - .08) * rate:
        raise ValueError(f"Source ends early at {path}")
    # Match active sound rather than letting a quiet start dominate the
    # average. Use a smooth knee only on peaks, without flattening the rev.
    n = rate // 10
    rms = np.sqrt((x[:len(x)//n*n].reshape(-1, n)**2).mean(1))
    x *= .16 / max(.0001, np.percentile(rms, 85))
    excess = np.maximum(0, np.abs(x) - .51)
    x = np.sign(x) * (np.minimum(np.abs(x), .51) + .26 * np.tanh(excess / .26))
    return x


def pack(key, item):
    clips = item["clips"]
    x = take(clips[0])
    for clip in clips[1:]:
        y = take(clip)
        n = int(.34 * rate)
        u = np.linspace(0, np.pi/2, n)
        x = np.concatenate([x[:-n], x[-n:]*np.cos(u) + y[:n]*np.sin(u), y[n:]])
    x[:1600] *= np.linspace(0, 1, 1600)**2
    x[-9000:] *= np.linspace(1, 0, 9000)**2
    out = root / f"audio/rev-{key}.mp3"
    credits = " · ".join(c["author"] for c in clips)
    licence = item.get("adaptation", clips[0]["license"])
    attribution = " ".join(f'{c["title"]} | {c["source"]} | {c["licenseURL"]}' for c in clips)
    run(ff + ["-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-b:a", "112k",
              "-metadata", "title=" + names[key] + " · Revline preview",
              "-metadata", "artist=" + credits, "-metadata", "copyright=" + licence,
              "-metadata", "comment=Edited, filtered and levelled. " + attribution, str(out)],
        input=x.astype("<f4").tobytes(), check=True)
    print(key, round(len(x)/rate, 2), licence, flush=True)


def credits(key):
    item = assets[key]
    parts = [f'<details id="take-{key}"><summary><strong>{escape(names[key])}</strong>'
             f'<span>{escape(item["description"])}</span></summary><ul>']
    parts.append(f'<li><audio controls preload="none" aria-label="Hear {escape(names[key])}" '
                 f'src="./audio/rev-{key}.mp3"></audio></li>')
    for c in item["clips"]:
        parts.append(f'<li><a href="{escape(c["source"])}">{escape(c["title"])}</a> · {escape(c["author"])}'
                     f' · <a href="{escape(c["licenseURL"])}">{escape(c["license"])}</a>')
        if "original" in c:
            parts.append(f' · <a href="{escape(c["original"])}">Original</a>')
        parts.append("</li>")
    if "adaptation" in item:
        parts.append(f'<li><a href="./audio/rev-{key}.mp3">Combined recording</a> · '
                     f'<a href="{item["clips"][0]["licenseURL"]}">{item["adaptation"]}</a></li>')
    return "".join(parts) + "</ul></details>"


for key in sys.argv[2:] or assets:
    pack(key, assets[key])
catalogue = {k: v["description"] for k, v in assets.items()}
(root / "audio/takes.js").write_text("// Generated by tools/pack_takes.py. See recordings.html.\n"
    "export const takes = Object.freeze(" + json.dumps(catalogue, indent=2, ensure_ascii=False) + ");\n")
page = root / "recordings.html"
html = page.read_text()
begin = html.index("<!-- takes -->") + len("<!-- takes -->")
end = html.index("<!-- /takes -->")
items = "\n".join(credits(k) for k in sorted(assets, key=names.get))
page.write_text(html[:begin] + "\n" + items + "\n" + html[end:])
