"""Render Revline's original menu track and C2 vocal beds. No samples needed.
Run from the project root with NumPy, SciPy and ffmpeg (libmp3lame).
"""
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

R = 32000
rng = np.random.default_rng(1989)
rand = rng.uniform
sine, tau = np.sin, np.pi * 2
noise = lambda n: rng.standard_normal(n)
time = lambda seconds: np.arange(round(R * seconds)) / R
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
root = Path("audio")
root.mkdir(exist_ok=True)


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], fs=R, btype="band", output="sos"), x)


def mix(bus, signal, at, gain=1, pan=0):
    # Wrap tails around the loop point.
    x = signal[:, None] * gain * np.sqrt([1-pan, 1+pan])
    i = round(R * at) % len(bus)
    end = min(len(bus) - i, len(signal))
    bus[i:i+end] += x[:end]
    if len(signal) > end:
        bus[:len(signal)-end] += x[end:]


def space(bus, decay, amount):
    for ch in (0, 1):
        t = time(decay)
        impulse = band(noise(len(t)), 110, 5300) * np.exp(-6*t/decay)
        impulse[:600] = 0
        impulse /= np.linalg.norm(impulse)
        tail = fftconvolve(bus[:, ch], impulse) * amount
        bus[:, ch] += tail[:len(bus)]
        bus[:len(tail)-len(bus), ch] += tail[len(bus):]


def master(name, bus, rate):
    bus -= np.mean(bus, axis=0)
    bus = .89 * np.tanh(.196 * bus / np.std(bus))
    print(name, len(bus)/R, np.std(bus), np.max(abs(bus)), flush=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2",
                    "-ar", str(R), "-i", "-", "-codec:a", "libmp3lame", "-b:a",
                    str(rate)+"k", "-map_metadata", "-1", str(root/(name+".mp3"))],
                   input=bus.astype("<f4").tobytes(), check=True)


def menu():
    # Sixteen bars, laid-back sixteenths, electric piano and a muted lead.
    beat = .72
    bus = np.zeros((round(64*beat*R), 2))
    keys = np.zeros_like(bus)
    chords = [(38,[53,57,60,64]), (34,[53,57,60,62]), (41,[55,57,60,64]), (36,[52,55,58,62]),
              (38,[53,57,60,64]), (34,[53,57,60,65]), (31,[53,57,58,62]), (33,[52,55,58,61])]
    def piano(at, midi, dur, level, pan):
        t = time(dur)
        p = tau * hz(midi) * t + .03*sine(33*t)
        x = sine(p + .82*sine(p*2.002)*np.exp(-4*t))
        x += .22*sine(p*1.004+.55) + .15*sine(p*3.998)*np.exp(-7*t)
        env = (1-np.exp(-160*t))*np.exp(-2*t/dur)*np.minimum(1, (dur-t)*11)
        mix(keys, x*env, beat*at, level, pan)

    kicks = []
    for bar in range(16):
        base = 4*bar
        bass, chord = chords[bar%8]
        for j, n in enumerate(chord):
            piano(base+.045+.012*j, n, 2.12, .13*rand(.8,1.1), -.42+.28*j)
            if bar % 4 != 3:
                piano(base+2.55+.009*j, n, .74, .073, .38-.2*j)
        if bar%4 in (1,2) or bar in (7,13):
            for j, n in enumerate([chord[-1]+7,chord[-1]+3,chord[-1],chord[1]]):
                n = [x for x in range(n-1,n+2) if x%12 in (0,2,4,5,7,9,10)][0] if n%12 not in (0,2,4,5,7,9,10) else n
                piano(base+[.56,1.56,1.81,3.04][j],n,[.6,.32,.8,.7][j],.076,.36)
        for pos, n, d in [(0,bass,1.24),(1.73,bass,.45),(2.54,bass+7,.51),(3.5,bass+12,.39)]:
            if pos==1.73 and bar%2==0 or pos==3.5 and bar%4!=3:
                continue
            t=time(beat*d)
            p=tau*hz(n)*t+.32*(1-np.exp(-50*t))
            line=sine(p)+.42*sine(2*p+.16)+.2*sine(3*p)*np.exp(-2*t)
            mix(bus,line*np.minimum(1,t*25)*np.exp(-1.1*t)*np.minimum(1,(d*beat-t)*22),beat*(base+pos),.39)
        pattern = [[0,1.78,2.55],[0,.79,2,3.56],[0,1.55,2.27],[0,.79,2.55,2.79]][bar%4]
        for step in pattern:
            if bar in (7,15) and step > 2.6:
                continue
            t=time(.41)
            kick=sine(tau*(48*t+2.64*(1-np.exp(-36*t))))*np.exp(-11.5*t)
            kick+=.27*noise(len(t))*np.exp(-300*t)
            at=beat*(base+step)
            kicks.append(at)
            mix(bus,kick,at,.9 if step==0 else .73)
        for step in [1,3]:
            if bar==15 and step==3:
                continue
            t=time(.29)
            clap=band(noise(len(t)),840,7700)*np.exp(-20*t)
            for delay in [.009,.021]:
                clap+=band(noise(len(t)),700,6200)*np.exp(-95*abs(t-delay))
            snap=sine(tau*(167*t+.39*(1-np.exp(-110*t))))*np.exp(-24*t)
            mix(bus,snap*.69+clap*.44,beat*(base+step)+.021,.46,.055)
        for i in range(16):
            if (i%2 and i not in [7,11,15]) or (bar%2 and i==11) or (bar in (7,15) and i>10):
                continue
            t=time(.24)
            hat=band(noise(len(t)),6100,14100)*np.exp(-t*(21 if i==14 and bar%4==1 else rand(46,86)))
            mix(bus,hat,beat*(base+.25*i+(.047 if i%2 else .006))+rand(-.004,.004),[.132,.05,.092,.057][i%4],rand(-.28,.28))
    keys+=.23*np.roll(keys[:,::-1],round(.75*beat*R),axis=0)
    space(keys,1.93,.29)
    for at in kicks:
        t=time(.26)
        keys[(round(at*R)+np.arange(len(t)))%len(keys)]*=(1-.38*np.exp(-15*t))[:,None]
    bus+=keys
    for i in (0,1):
        bus[:,i]=band(bus[:,i],29,11300)
    master("after-hours",bus,96)


# Source-filter group voices, each with its own intonation, break lengths,
# vowels and pan. No dialogue or recorded speech. Applause is made from
# pairs of sharp resonances and a short broadband tail.
def fans(cheer):
    seconds = 4.5 if cheer else 13.5
    bus=np.zeros((round(seconds*R),2))
    vowels=[(720,1240,2480),(450,840,2260),(382,1960,2720),(603,1670,2540),(320,930,2250)]
    for person in range(44 if cheer else 29):
        pan=rand(-.91,.91)
        base=rand(124,226) if person%3 else rand(88,126)
        start=rand(.08,.92) if cheer else rand(0,seconds)
        scale=rand(.37,1)
        while True:
            dur=rand(.49,2.21) if cheer else rand(.081,.26)
            t=time(dur)
            f0=base*rand(.87,1.18)
            if cheer:
                freq=f0*(1.33+rand(.51,1.24)*sine(np.pi*(t/dur)**.68))
            else:
                freq=f0*(1+rand(-.2,.18)*t/dur)
            p=np.cumsum(freq*(1+.026*sine(t*32)+noise(len(t))*.019))*tau/R
            v=vowels[rng.integers(2 if cheer else 5)]
            formants=np.array(v)*rand(.88,1.12)
            x=.08*sine(p)
            for i in range(1, min(31,round(3900/f0))):
                energy=.044/i+sum(a*np.exp(-((np.mean(freq)*i-f)/b)**2)
                   for f,b,a in zip(formants,[105,163,261],[.87,.34,.145]))
                x+=energy*sine(i*p+.23*i)
            x+=band(noise(len(t)), 850,4200)*(.17 if cheer else rand(.05,.41))
            mix(bus,x*np.maximum(0,sine(np.pi*t/dur))**.71,start,scale*rand(.31,1),pan)
            start+=dur+rand(.009,.07)+(rand(.19,.66) if rng.random()<.21 else 0)
            if cheer or start>seconds+1.5:
                break
        if cheer:
            at=rand(.1,1.13)
            while at<3.7:
                t=time(.13)
                x=band(noise(len(t)),630,6800)*np.exp(-72*t)
                x+=.47*sine(tau*rand(760,1340)*t)*np.exp(-102*t)
                mix(bus,x,at,rand(.46,2.01),pan)
                at+=rand(.23,.49)
    if not cheer:
        # Smooth the dip in activity around the longest conversation break.
        bus+=.84*np.roll(bus[:,::-1],round(R*5.49),axis=0)
    space(bus,1.26 if cheer else 1.07,.66)
    for ch in (0,1):
        bus[:,ch]=band(bus[:,ch],155,5550 if cheer else 3140)
    if cheer:
        t=time(seconds)
        bus*=(np.minimum(1,t*4)*np.minimum(1,(seconds-t)*.83))[:,None]
    master("applause" if cheer else "c2",bus,64)


if __name__ == "__main__":
    menu()
    fans(False)
    fans(True)
