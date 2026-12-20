import { spoilerKind } from "./aero.js";

// Small-scale street cars. The camera sees the deck, the glass and the
// vertical panels at different heights. All coordinates below are in metres.
const TAU = 2 * Math.PI;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const pitch = Math.PI / 36;
const ppm = 23, tile = 144;
const pool = new Map();
const sides = [-1, 1];

// length, width, roof height, rear glass base, roof start/end, scuttle.
// Positions along the chassis are measured from the centre towards the nose.
const forms = {
  "350z": [4.47, 2.06, 1.33, -1.92, -.78, .25, 1.17],
  celica: [4.44, 1.98, 1.34, -1.91, -.84, .37, 1.26],
  r33: [4.72, 2.06, 1.38, -1.55, -.91, .39, 1.08],
  mini: [3.91, 1.98, 1.54, -1.99, -1.66, .59, 1.19],
  escort: [4.09, 1.96, 1.44, -2.01, -1.15, .49, 1.1],
  e46: [4.58, 2.01, 1.42, -1.6, -.87, .4, 1.05],
  m3: [4.64, 2.07, 1.4, -1.69, -.92, .34, 1.05],
  camaro: [4.83, 2.14, 1.38, -1.58, -.82, .33, 1.01],
  challenger: [4.94, 2.13, 1.46, -1.58, -.9, .37, 1.02],
  mustang: [4.65, 2.05, 1.36, -1.51, -.9, .24, .95],
  tt: [4.24, 2.03, 1.36, -1.89, -.88, .35, 1.15],
  corvette: [4.54, 2.13, 1.21, -1.85, -.84, .05, .95],
  alpine: [4.25, 2.03, 1.28, -1.83, -.78, .29, 1.08],
  vantage: [4.5, 2.09, 1.28, -1.85, -.92, .04, .92],
  // Retained garage builds can race the current collection.
  c2: [3.8, 1.92, 1.55, -2.02, -1.63, .46, 1.34],
  crz: [4.18, 1.98, 1.39, -1.95, -.86, .35, 1.25],
  clk: [4.61, 2.04, 1.38, -1.66, -.88, .34, .99],
  "406": [4.66, 2.01, 1.36, -1.69, -.87, .4, 1.09],
  laguna: [4.62, 2.06, 1.39, -1.76, -.88, .32, 1.14],
  rcz: [4.36, 2.08, 1.35, -1.8, -.73, .49, 1.22],
  xk8: [4.84, 2.09, 1.28, -1.77, -.88, .05, .85],
  mgb: [4.1, 1.83, 1.29, -2, -1.37, .06, .67],
};

function bake(g, id, paint, spoiler, angle, tilt) {
  const [length, width, top, rear, back, front, base] = forms[id] || forms.e46;
  const hatch = id === "mini" || id === "escort" || id === "c2";
  const muscle = id === "camaro" || id === "challenger" || id === "mustang";
  const rounded = !muscle && !hatch && !["r33", "e46", "m3"].includes(id);
  const aero = spoilerKind(id, spoiler);
  const H = muscle ? .84 : hatch ? .88 : .77;
  const W = hatch ? .79 : .71;
  const c = Math.cos(angle), s = Math.sin(angle), h = Math.sqrt(1 - tilt * tilt);
  const near = Math.sign(c) || 1;
  const rgb = parseInt(paint.slice(1), 16);
  function coat(light, shine = 0) {
    const shade = (v, sky) => Math.round(clamp(v * light * (1 - shine) + sky * shine, 0, 255));
    return 'rgb(' + shade(rgb >> 16, 204) + ',' +
      shade((rgb >> 8) & 255, 229) + ',' + shade(rgb & 255, 255) + ')';
  }
  const dark = coat(.46, .04), baseCoat = coat(.85, .04);
  const bright = coat(1.1, .22), shine = coat(1.22, .61);
  // Perspective in car space with the same ground slope as the circuit.
  function project(a, b, z = 0) {
    const x = a * length / 4.6, y = b * width / 2.06;
    const d = x * s + y * c;
    const k = 44 / (44 - d * h - z * tilt);
    return [(x * c - y * s) * k, (d * tilt - z * h) * k];
  }
  function path(points) {
    g.beginPath();
    g.moveTo(...project(...points[0]));
    for (let i = 1; i < points.length; i++) g.lineTo(...project(...points[i]));
  }
  function fill(color, points) {
    path(points);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }
  function line(color, weight, ...points) {
    path(points);
    g.strokeStyle = color;
    g.lineWidth = weight;
    g.stroke();
  }
  function gradient(a,b,...colours) {
    const shader = g.createLinearGradient(...project(...a), ...project(...b));
    colours.forEach((hex, i) => shader.addColorStop(i / (colours.length - 1), hex));
    return shader;
  }
  function strip(color, x0, y0, h0, x1, y1, h1) {
    fill(color, [[x0,-y0,h0],[x0,y0,h0],[x1,y1,h1],[x1,-y1,h1]]);
  }
  function cross(z) {
    const cut = rounded ? .4 : .15;
    return [[-2.29,-.8,z],[-2.29,.8,z],[-2.05,1,z],[2.27-cut,1,z],
      [2.29,1-cut,z],[2.29,cut-1,z],[2.27-cut,-1,z],[-2.05,-1,z]];
  }
  const frontZ = H - (rounded ? .22 : .08);
  const rearZ = H + (rounded ? .01 : .08);
  const black = '#090c14';
  const tyres = hatch ? [-1.61,1.51] : [-1.46,1.38];
  // Contact, cast shadow and a crisp perimeter beneath the side skirts.
  g.save();
  g.translate(.28, .26);
  fill('#06091765', cross(0));
  g.translate(-.17, -.13);
  fill('#04040a88', cross(0));
  g.restore();
  fill(black, cross(.09));
  // The folded front lip is still visible on a dark car.
  if (s > 0) line('#050b17',.105,[2.03,-.97,.1],[2.34,-.62,.1],
    [2.34,.62,.1],[2.03,.97,.1]);
  const contour = cross(H);
  for (const pt of contour) pt[2] = pt[0] < 0 ? rearZ : frontZ;
  const bottom = cross(.1);
  for (let i = 0; i < contour.length; i++) {
    const a = contour[i], b = contour[(i+1)%8];
    if ((b[0]-a[0])*c - (b[1]-a[1])*s < 0) continue;
    fill(gradient(a,bottom[i], bright, dark, '#161825'),
      [a,b,bottom[(i+1)%8],bottom[i]]);
  }
  // Recessed side panes, skirt, arch flares and wheels.
  if (Math.abs(c) > .07) {
    const side = (x,z,w=1.01) => [x,near*w,z];
    line(dark,.12,side(-1.3,.3),side(1.35,.3));
    line(bright,.05,side(-1.3,.22),side(1.35,.22));
    line('#0c0f1c99',.036,side(-.76,H),side(-.8,.32));
    line(shine,.04,side(-.62,H-.12),side(-.36,H-.12));
    for(const axle of tyres) {
      const [x,y] = project(...side(axle,.34,1.03));
      g.save();
      g.translate(x,y);
      g.transform(c,s*tilt,0,-h,0,0);
      for (const [r,colour] of [[.42,dark],[.38,black],[.25,'#818b9c'],[.21,'#192335'],[.08,'#dae7f5']]) {
        g.beginPath(); g.arc(0,0,r,0,TAU); g.fillStyle=colour; g.fill();
      }
      g.restore();
    }
  }
  if (s < 0) {
    strip(black,-2.31,.82,.34,-2.31,.83,rearZ-.06);
    strip(dark,-2.315,.74,.32,-2.315,.78,.46);
    strip('#b3bcca',-2.32,.21,.38,-2.32,.21,.53);
    for(const sign of sides) {
      const at = (w,z) => [-2.32,sign*w,z];
      if (id === 'r33' || id === 'corvette' || id === 'mustang') {
        for (const w of [.43,.71]) line('#ff3851',.172,at(w-.012,.59),at(w+.012,.59));
      } else {
        line('#d70529',.163,at(.32,rearZ-.16),at(.8,rearZ-.14));
        line('#ff8983',.053,at(.38,rearZ-.13),at(.8,rearZ-.11));
      }
      line('#b6bfd2',.112,at(.59,.19),at(.7,.19));
    }
  } else {
    strip(black,2.3,.66,.15,2.3,.51,frontZ-.1);
    line('#b4c5dc',.038,[2.32,-.78,.16],[2.32,.78,.16]);
    if (id==='e46' || id==='m3') line('#acb8c8',.05,[2.31,0,.28],[2.31,0,.54]);
  }
  // Curved shoulder reflections on the clear-coated panels.
  fill(gradient([0,-1,H],[0,1,H], dark, bright, coat(1.14), paint, baseCoat, shine, dark),contour);
  for (const side of sides) {
    const edge = (x,w,z) => [x,side*w,z];
    // Crown each front wing with a narrow highlight. A second darker
    // reflection follows the contour of the bulged rear haunch.
    fill(gradient(edge(1.2,.59,H),edge(1.2,.95,H),baseCoat,bright,paint),[
      edge(base,.6,H),edge(1.47,.61,H+.02),edge(2.09,.71,frontZ+.05),
      edge(1.95,.96,frontZ+.03),edge(1.47,.98,H+.055),edge(.72,.86,H)]);
    fill(gradient(edge(-1.35,.56,H),edge(-1.35,.99,H),dark,paint,bright),[
      edge(-2.24,.76,rearZ),edge(-1.54,.59,H+.055),
      edge(-.38,.92,H),edge(-1.48,.99,rearZ+.055),edge(-2.01,.99,rearZ)]);
    line(shine,.043,edge(-2.14,.89,rearZ),edge(-1.51,.97,rearZ+.04),
      edge(.65,.93,H),edge(1.55,.98,H-.03),edge(2.07,.9,frontZ));
    line(dark,.046,edge(base,.73,H),edge(1.7,.63,frontZ+.08),edge(2.15,.48,frontZ));
    if (rounded && s < .15) {
      line('#ae142c',.135,edge(-2.22,.71,rearZ-.02),edge(-1.98,.9,rearZ));
      line('#ff7875',.06,edge(-2.22,.73,rearZ+.01),edge(-2.01,.91,rearZ+.026));
    }
    if (s >= -.24) {
      line('#13263e',.224,edge(1.93,.84,frontZ+.08),edge(2.19,.53,frontZ+.02));
      line('#e1ffff',.124,edge(1.96,.84,frontZ+.115),edge(2.22,.52,frontZ+.05));
    }
  }
  if (muscle || id==='corvette') {
    strip('#101623cc',1.29,.38,H,1.64,.3,H-.014);
    strip('#3e4853',1.32,.34,H+.025,1.43,.3,H+.015);
  }
  // Glazing wraps around a raised, tapered passenger cell.
  const z = top - .04;
  if (Math.abs(c) > .09) {
    const cell = [[rear,near*.89,H],[back,near*W,z],[front,near*W,z],[base,near*.9,H]];
    fill(dark,cell);
    fill(gradient(cell[0],cell[1],'#03050c','#1c2e48','#55708b'),[
      [rear+.24,near*.89,H+.02],[back+.09,near*W,z-.02],
      [front-.05,near*W,z-.02],[base-.05,near*.9,H+.015]]);
    line(black,.085,[-.53,near*.89,H],[-.43,near*W,z]);
    line(bright,.046,cell[0],cell[3]);
  }
  const glass = (low,high,forward) => {
    const rim = forward ? -.14 : .14, slope = forward ? 1 : -1;
    const baseZ = forward ? H : H+.065;
    // The far pillar hides glass on a vertical hatch facing away.
    if (slope*s*h*(z-baseZ)+Math.abs(high-low)*tilt <= 0) return;
    strip(dark,low,.9,baseZ,high,W,z);
    const edge = low + rim * .32;
    strip(gradient([edge,0,baseZ],[high,0,z],black,'#0d192b',
      forward ? '#384f68' : '#263851','#67849c'), edge,.81,baseZ+.02,high,W-.06,z);
    fill('#a9ddff32',[[edge,-.74,baseZ+.025],[edge,-.22,baseZ+.025],
      [high,.44,z],[high,-.22,z]]);
    line('#b1dcfe7a',.035,[high,W-.07,z],[high,-W+.07,z]);
  };
  glass(rear,back,false);
  glass(base,front,true);
  for(const side of sides) {
    line(black,.094,[base-.27,side*.86,H+.13],[base-.24,side*1.16,H+.22]);
    line(bright,.119,[base-.28,side*1.075,H+.23],[base-.16,side*1.17,H+.24]);
  }
  const roof = id==='mini' ? '#edf4fc' : id==='m3' ? '#2c384c' : paint;
  strip(gradient([0,-W,z],[0,W,z],dark, id==='m3'?'#526179':shine,roof,roof,dark),
    back,W,z,front,W,z);
  line('#ffffff75',.042,[back,-W+.085,z],[front,-W+.085,z]);
  line('#ffffff42',.033,[front,-W+.06,z],[front,W-.08,z]);
  if (spoiler && s < .65) {
    const high = !["ducktail","lip","roof"].includes(aero);
    const wingZ = aero === "roof" || (hatch && high) ? top+.04 : rearZ + (high ? .38 : .13);
    const span = high ? 1.03 : .87;
    if (high && !hatch) for(const y of [-.58,.58])
      line(black,.105,[-1.98,y,rearZ],[-2.07,y,wingZ]);
    if (high && !hatch) for (const y of [-span, span])
      line(black,.07,[-2.24,y,wingZ-.09],[-2.19,y,wingZ+.084],[-1.93,y,wingZ+.05]);
    strip(high ? black : dark, -2.21,span,wingZ,-1.93,span-.04,wingZ);
    line(high ? '#8291a3' : bright,.047,[-2.21,span,wingZ],[-2.21,-span,wingZ]);
  }
}

// Keep a small pool of views. Rotate through the interval between two baked
// views in the local road plane to avoid stepping on slow corners.
function sprite(car, colour, spoiler, yaw, tilt) {
  const key = [car,colour,spoiler,yaw,tilt].join(':');
  let canvas = pool.get(key);
  if (canvas) pool.delete(key);
  else {
    if (pool.size >= 84) {
      const oldest = pool.keys().next().value;
      canvas = pool.get(oldest);
      pool.delete(oldest);
    } else {
      canvas = document.createElement("canvas");
      canvas.width = canvas.height = tile;
    }
    const g = canvas.getContext("2d");
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,tile,tile);
    g.setTransform(ppm,0,0,ppm,tile/2,tile/2);
    g.lineJoin="round"; g.lineCap="round";
    bake(g,car,colour,spoiler,yaw*pitch,tilt);
  }
  pool.set(key,canvas);
  return canvas;
}

// A soft fall-off across and along the two headlight cones. Reuse one
// neutral texture across every race, stretching it along the road plane.
let beams;
function headlights() {
  if (beams) return beams;
  beams = document.createElement("canvas");
  const n = beams.width = beams.height = 96;
  const ctx = beams.getContext("2d"), pixels = ctx.createImageData(n,n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const t = i/n, w = .18 + 1.26*t, y = (j/n-.5)*5;
    const l = (y - .63 - .14*t) / w, r = (y + .63 + .14*t) / w;
    const light = Math.exp(-l*l) + Math.exp(-r*r);
    const idx = (j*n+i)*4;
    pixels.data[idx] = 176;
    pixels.data[idx+1] = 225;
    pixels.data[idx+2] = 255;
    pixels.data[idx+3] = 170 * light * (1-t)**2 * Math.min(1, t*14);
  }
  ctx.putImageData(pixels,0,0);
  return beams;
}

export function drawStreetCar(ctx, {
  x, y, angle, scale, tilt = .62, car = "350z", colour = "#d52440",
  spoiler = 0, speed = 0, brake = false,
}) {
  if (!(scale > 0)) return;
  if (!/^#[0-9a-f]{6}$/i.test(colour)) colour = "#d52440";
  tilt = clamp(tilt, .2, .995);
  const a = Math.round(angle / pitch), delta = angle - a * pitch;
  const k = Math.round(tilt*80)/80;
  const img = sprite(car,colour,spoiler,(a%72+72)%72,k);
  const c = Math.cos(angle), s = Math.sin(angle);
  const h = Math.sqrt(1-tilt*tilt);
  const [length,width] = forms[car] || forms.e46;
  const lamp = length * .49;
  const travel = clamp(speed / 100,0,1);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.save();
  ctx.scale(1,tilt);
  ctx.rotate(angle);
  ctx.drawImage(headlights(),lamp-.35,-2.5,4+travel*1.5,5);
  ctx.restore();
  ctx.save();
  ctx.translate(0,-h*.7);
  const u = Math.cos(delta), v = Math.sin(delta);
  ctx.transform(u,v*tilt,-v/k,u*tilt/k,0,0);
  const sz = tile / ppm;
  ctx.drawImage(img,-sz/2,-sz/2+h*.7,sz,sz);
  ctx.restore();
  const tail = s < 0;
  const sign = tail ? -1 : 1;
  const alpha = ctx.globalAlpha;
  const colourCore = tail ? brake ? "#fff1d6" : "#ff6861" : "#f7ffff";
  for (const side of sides) {
    const lateral = side * width * .314;
    const rx = sign*lamp*c - lateral*s;
    const ry = (sign*lamp*s + lateral*c)*tilt - h*(tail ? .65 : .59);
    const incidence = clamp((Math.abs(s)-.05) * 1.8,0,1);
    if (side*c < -.64) ctx.globalAlpha = alpha * incidence;
    else ctx.globalAlpha = alpha;
    const radius = tail && brake ? .89 : .53;
    const flare = ctx.createRadialGradient(rx,ry,0,rx,ry,radius);
    flare.addColorStop(0, tail ? '#ff3631' : '#ddfbff');
    flare.addColorStop(.38, tail ? brake ? '#ff1834af' : '#ff0d3044' : '#71cbff66');
    flare.addColorStop(1, tail ? '#ff141400' : '#82d9ff00');
    ctx.fillStyle = flare;
    ctx.fillRect(rx-radius,ry-radius,2*radius,2*radius);
    ctx.strokeStyle = colourCore;
    ctx.lineWidth = tail && brake ? .135 : .084;
    ctx.beginPath();
    ctx.moveTo(rx-s*.17,ry+c*tilt*.17);
    ctx.lineTo(rx+s*.17,ry-c*tilt*.17);
    ctx.stroke();
  }
  ctx.restore();
}
