"""Rebuild the game's recorded engine banks from legally obtained original files.

python tools/pack_recordings.py <source folder>  (NumPy, SciPy and ffmpeg)
Source rows give filename, credit, author, origin and licence. Each take is
[source, centre seconds, estimated RPM, RPM/sec, length, optional channel].
The source masters are not needed by the player or the deploy process.
"""
import base64
import hashlib
import json
from functools import lru_cache
import subprocess
import sys
from pathlib import Path
import numpy as np
from scipy import optimize, signal

root = Path(__file__).resolve().parents[1]
folder = Path(sys.argv[1])
data = json.loads((root/'tools/engine-sources.json').read_text())
rate = 20000
samples = data['recordings']

@lru_cache(None)
def verified(key):
    path = folder/samples[key][0]
    if hashlib.sha256(path.read_bytes()).hexdigest() != data['sha256'][key]:
        raise ValueError('Expected original source (see engine-sources.json): '+str(path))
    return path

def extract(take, count):
    key, centre, rpm, slope, length, *channel = take
    path = verified(key)
    args = ['ffmpeg','-loglevel','error','-ss',str(centre-length/2),'-i',str(path),'-t',str(length)]
    if channel:
        args += ['-af','pan=mono|c0=c'+str(channel[0])]
    raw = subprocess.check_output(args+['-ac','1','-ar',str(rate),'-f','f32le','-'])
    x = np.frombuffer(raw, dtype='<f4').astype(float)
    assert len(x) >= length*rate*.94, (key, centre)
    x = signal.sosfiltfilt(signal.butter(3, 29, 'highpass', fs=rate, output='sos'), x)
    t = (np.arange(len(x))-len(x)/2)/rate

    # Adjust the tach estimate against the peaks in the actual recording.
    # A quadratic time map straightens the rising note of a moving car.
    def position(a,b):
        return (t*a + .5*b*t*t)/120
    def alignment(pair):
        a = rpm * (1+pair[0]*.01)
        b = slope + pair[1]*rpm*.02/length
        phase = position(a,b)
        n = int(round(length*rpm/120))
        u = np.linspace(-n/2,n/2,n*96,endpoint=False)
        track = np.interp(u,phase,x).reshape(n,-1)
        return -np.mean(track.mean(0)**2)/(np.mean(track**2)+1e-14)
    fit = optimize.minimize(alignment,[0,0],method='Powell',bounds=[(-3,3),(-3,3)],
                            options={'xtol':.015,'ftol':1e-5,'maxiter':5})
    if fit.fun > -.2:
        # High engine orders can give the local search several false peaks.
        best = min(([m,n] for m in range(-2,3) for n in range(-1,2)), key=alignment)
        refined = optimize.minimize(alignment, best, method='Nelder-Mead', bounds=[(-3,3)]*2,
            options={'initial_simplex': [best,np.add(best,[.25,0]),np.add(best,[0,.25])],
                     'xatol':.015,'fatol':1e-6,'maxiter':50})
        if refined.fun < fit.fun:
            fit = refined
    a = rpm*(1+fit.x[0]*.01)
    b = slope + fit.x[1]*rpm*.02/length
    phase = position(a,b)
    # Use whole 720-degree cycles and overlap the last with the first.
    cycles = int(phase[-1]-phase[0])-1
    assert cycles >= 2, (key, centre, cycles)
    period = round(rate*120/a)
    u = phase[0]+((phase[-1]-phase[0])-cycles-1)/2+np.arange((cycles+1)*period)/period
    y = np.interp(u,phase,x).reshape(cycles+1,period)
    fade = (1+np.cos(np.linspace(0,np.pi,period)))*.5
    y[0] += (y[-1]-y[0])*fade
    y = y[:-1]
    # Synchronous averaging reduces wind, crowd and mic rumble. Leave a
    # part of every individual cycle intact for real chamber variation.
    mean = y.mean(0)
    quality = np.std(mean)/np.std(y)
    y = mean + (y-mean)*min(.61,.52*quality)
    z = np.fft.rfft(y.ravel())
    freq = np.fft.rfftfreq(y.size,1/rate)
    # Reduce subsonics and compensate for distant, bass-heavy microphones.
    z *= np.clip((freq/(a*count/120))**.38,.18,4.2)
    z *= np.minimum(1,(freq/(a/120*1.75))**2)
    z[0] = 0
    # Match firing phase across takes, with no added oscillator or noise.
    anchor = np.angle(z[cycles*count])
    y = np.fft.irfft(z,n=y.size)
    y = np.roll(y, round(period*anchor/(2*np.pi*count)))
    y = .83*np.tanh(.155*y/(.83*np.std(y)))
    print('%5s %6.2fs %4d rpm  %2d cycles  coherence %.2f'%(key,centre,a,cycles,quality))
    # 8-bit logarithmic companding. These short mono loops can be decoded
    # synchronously inside a Safari user gesture and in an offline render.
    q = np.rint(127*np.sign(y)*np.log1p(255*np.abs(y))/np.log(256)).astype('i1')
    return [period,base64.b64encode(q.tobytes()).decode('ascii')]

banks = {}
for car,(name, note, cylinders, *takes) in data['engines'].items():
    banks[car] = [extract(row,cylinders) for row in takes]
# Keep the share-alike adaptation separate with its own source and licence.
credit = """// BMW M3 GT2 (2010), Edvvc (Ed Pond). Trimmed, pitch-aligned, filtered, looped and companded.
// https://commons.wikimedia.org/wiki/File:BMW_M3_GT2_(2010).ogg
// This adapted recording is licensed under https://creativecommons.org/licenses/by-sa/3.0/
"""
def write(name, header, obj):
    text = json.dumps(obj, separators=(',',':'))
    (root/'audio'/name).write_text(header+'export default '+text+';\n')
write('goodwood.js',credit,banks.pop('m3'))
write('engines.js','// Generated by tools/pack_recordings.py. Credits and licences in recordings.html.\n',banks)
