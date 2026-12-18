"""Render the offline credits page from the same source list as the audio banks."""
from html import escape
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'tools/engine-sources.json').read_text())
references = json.loads((root / 'tools/launch-references.json').read_text())
licences = {
    'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
    'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
    'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
    'Public domain': 'https://creativecommons.org/publicdomain/mark/1.0/',
}
groups = {
    'Current cars': 'mustang camaro challenger corvette 350z celica r33 e46 m3 tt alpine escort mini vantage',
    'Engine swaps': 'k20 jz ls s85',
    'Earlier collections': 'c2 crz clk 406 laguna rcz mgb xk8',
}
names = {'ls':'LS swap', 'clk':'Mercedes CLK 320', 'laguna':'Laguna Coupé',
         'xk8':'Jaguar XK8', 'mgb':'MGB GT'}

def card(car):
    key = data['shared'].get(car, car)
    name, note, cylinders, *takes = data['engines'][key]
    if car != key:
        note = 'Shares the '+name+' recordings. '+note
        name = names[car]
    lines = []
    for source in dict.fromkeys(row[0] for row in takes):
        _, title, credit, url, licence = data['recordings'][source]
        lines.append(f'<li><a href="{escape(url)}">{escape(title)}</a><br>'
                     f'{escape(credit)} · <a href="{licences[licence]}">{licence}</a></li>')
    if car in references:
        ref = references[car]
        links = f'<a href="{escape(ref["video"])}">{escape(ref["caption"])}</a>'
        if 'technical' in ref:
            links += f' · <a href="{escape(ref["technical"])}">Technical reference</a>'
        lines.append(f'<li>Launch target in game · {ref["rpm"]:,} RPM<br>{links}</li>')
    return (f'<details id="{car}"><summary><strong>{escape(name)}</strong>'
            f'<span>{escape(note)}</span></summary><ul>{"".join(lines)}</ul></details>')

page = """<!doctype html>
<html lang="en-GB"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0c0e12">
<title>Engine recordings · Revline</title>
<style>
@font-face{font-family:Barlow;src:url('./fonts/BarlowCondensed_700Bold_Italic.woff');font-weight:700;font-style:italic;font-display:swap}
@font-face{font-family:Inter;src:url('./fonts/Inter_400Regular.woff');font-display:swap}
*{box-sizing:border-box}
body{background:#0c0e12;color:#f4f5f8;margin:auto;max-width:760px;padding:calc(24px + env(safe-area-inset-top)) 20px calc(48px + env(safe-area-inset-bottom));font:16px/1.55 Inter,system-ui,sans-serif}
header,h1{font:italic 700 34px/1.1 Barlow,system-ui,sans-serif;text-transform:uppercase}
header b{color:#ff424b}
h1{font-size:clamp(36px,9vw,60px);margin:34px 0 14px}
h2{font-size:14px;margin:32px 0 12px;color:#ff9195;letter-spacing:.13em;text-transform:uppercase}
p,span,li{color:#bec5d1}
details{background:#171b22;margin:7px 0;border:1px solid #2d333d;border-radius:12px;overflow-wrap:anywhere}
summary{padding:16px 38px 16px 16px;cursor:pointer;list-style:none;position:relative}
summary::-webkit-details-marker{display:none}
summary:after{content:"+";position:absolute;top:12px;right:15px;color:#ff7c83;font:24px system-ui}
details[open] summary:after{content:"−"}
span{display:block;font-size:14px;margin-top:4px}
ul{list-style:none;margin:0;padding:0 16px}
li{border-top:1px solid #313949;padding:12px 0;font-size:14px}
a{color:#ff9fa3;text-underline-offset:3px;display:inline-block;padding:5px 0}
li a:first-child{color:#eef1fb}
</style></head><body>
<header><b>Rev</b>line</header>
<main><h1>Engine recordings</h1>
<p>Each car blends three recordings as the revs rise. Some use a related engine or another generation of the car. Tap a model to see the original clips and licences.</p>
<p>The exhaust shop changes the sound of these recordings. It simulates each system’s resonance, rasp and muffling. Some source cars already had modified exhausts.</p>
<p>Each current car and engine swap also has a launch reference. The videos are for comparison only. Launch targets are game settings and can change with tuning.</p>
"""
for heading, keys in groups.items():
    page += f'<h2>{heading}</h2>\n' + '\n'.join(card(key) for key in keys.split()) + '\n'
page += """<h2>About the audio</h2>
<p>Revline trimmed, filtered, pitch-aligned, looped and compressed the recordings. Playback speed follows the simulated engine. Additional effects include the starter, turbo whistle, supercharger whine, intake rush, ignition cuts and exhaust pops.</p>
<p>The adapted BMW M3 GT2 recording by Edvvc is available separately in the
<a href="./audio/goodwood.js">Goodwood audio bank</a> under
<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.
The other recordings retain the terms shown above. The creators and manufacturers do not endorse the game.</p>
</main></body></html>
"""
(root / 'recordings.html').write_text(page, encoding='utf-8')
