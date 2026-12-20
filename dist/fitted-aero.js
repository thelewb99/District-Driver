// Bolt-on surfaces for the supplied shells. Millimetres in unlowered body
// space, X right, Y up, Z towards the grille. The mesh already carries its
// factory wings, exhausts, diffuser and trim. Keep those intact.
// Each guide follows one side of the measured mounting seam [x,y,z].
// On the lips, y is the underside height just inboard of the leading edge.
// Only the mounting return goes inside the shell, leaving a distinct reveal.
import {realKits} from "./real-kits.js";

const guides = {
  v12vantage: {
    nose: [[0,140,2185],[200,140,2171],[400,140,2128],[500,140,2088],[600,139,2030],[700,139,1946],[800,139,1837],[851,138,1764]],
    rocker: [[872,130,-865],[886,131,-461],[887,133,0],[878,133,400],[862,132,892]],
    tail: [[0,223,-2140],[164,223,-2135],[319,229,-2101],[466,232,-2053]],
    tips: [[615,345,-2068,48]],
  },
  f12: {
    nose: [[0,143,2315],[200,143,2305],[360,143,2277],[467,132,2239],[553,117,2207],[646,112,2151],[740,115,2045],[813,117,1944],[875,119,1840]],
    rocker: [[953,118,-947],[927,119,-600],[907,119,-200],[906,114,200],[935,110,600],[946,107,943]],
    tail: [[0,217,-2181],[152,219,-2202],[289,219,-2195],[385,219,-2180],[488,220,-2161]],
    cap: [[0,933,-2225],[235,932,-2214],[403,930,-2191],[554,923,-2144],[689,909,-2086]],
    tips: [[610,317,-2260,43],[734,317,-2204,43]],
  },
  812: {
    nose: [[0,166,2315],[200,166,2308],[400,165,2283],[500,163,2254],[600,151,2244],[700,147,2168],[800,144,2052],[850,143,1976],[901,147,1877]],
    rocker: [[957,136,-927],[935,137,-625],[909,138,-398],[918,138,-89],[927,138,270],[934,130,597],[935,130,967]],
    tail: [[0,215,-2224],[114,215,-2221],[224,212,-2203],[317,200,-2171],[482,198,-2149]],
    cap: [[0,979,-2245],[220,977,-2239],[409,969,-2215],[501,959,-2187],[601,945,-2140],[715,923,-2078]],
    tips: [[610,317,-2241,43],[734,317,-2188,43]],
  },
  rs4: {
    nose: [[0,234,2390],[200,234,2385],[390,234,2366],[500,235,2314],[600,228,2261],[700,214,2188],[800,206,2100],[842,201,2037],[864,198,1960]],
    rocker: [[902,230,-929],[913,226,-620],[921,218,0],[910,209,600],[902,203,1053]],
    tail: [[0,331,-2333],[170,331,-2329],[305,331,-2333],[386,328,-2290]],
    spat: [[716,302,-2100],[765,285,-2045],[811,272,-1970],[837,267,-1888],[858,266,-1795]],
    cap: [[0,1373,-1851],[175,1375,-1859],[313,1372,-1840],[400,1367,-1812],[480,1356,-1748]],
    blade: [[818,237,2080],[840,252,2031],[864,267,1982],[881,282,1933],[895,298,1885]],
    tips: [[595,375,-2243,50]],
  },
  trx: {
    rocker: [[929,455,-830],[979,449,-451],[986,445,0],[989,439,600],[992,432,1230]],
    tips: [[634,550,-2907,58]],
  },
  rs3: {
    nose: [[0,162,2270],[200,162,2266],[400,162,2249],[500,162,2221],[600,162,2164],[700,155,2105],[800,149,1982],[844,149,1900],[867,149,1830]],
    rocker: [[879,174,-861],[897,171,-515],[909,164,0],[900,154,477],[887,144,945]],
    tail: [[0,269,-2220],[137,267,-2215],[257,258,-2200],[348,252,-2185]],
    spat: [[620,267,-2138],[686,253,-2091],[749,233,-2013],[788,222,-1933],[817,219,-1830]],
    cap: [[0,1048,-2115],[174,1046,-2115],[323,1040,-2097],[435,1031,-2071],[507,1021,-2051],[556,1014,-2031]],
    tips: [[499,305,-2221,47]],
  },
  m3touring: {
    nose: [[0,151,2388],[200,149,2379],[302,145,2367],[417,140,2348],[493,139,2324],[555,139,2302],[620,142,2261],[698,151,2200],[800,153,2145],[848,153,2082],[865,154,2033]],
    rocker: [[887,172,-901],[903,167,-545],[903,161,0],[899,154,514],[890,145,1097]],
    tail: [[0,245,-2215],[63,242,-2210],[123,236,-2206],[175,235,-2200]],
    spat: [[550,299,-2330],[639,292,-2272],[723,287,-2210],[793,278,-2136],[839,265,-2025],[869,252,-1860]],
    cap: [[0,1372,-1942],[180,1374,-1942],[315,1368,-1934],[405,1358,-1913],[467,1346,-1872]],
    blade: [[732,257,2160],[753,270,2140],[775,284,2120],[793,297,2100],[811,311,2080],[860,324,2060],[877,338,2040],[888,351,2020],[898,365,2000]],
    tips: [[272,331,-2371,48],[389,331,-2360,48]],
  },
  gt3rs: {
    nose: [[0,121,2285],[200,122,2274],[400,119,2239],[500,120,2195],[600,121,2132],[700,123,2063],[800,122,1989],[863,126,1935],[905,127,1874]],
    rocker: [[927,152,-776],[903,144,-395],[900,138,0],[896,129,401],[924,118,818]],
    tail: [[135,246,-2204],[233,247,-2198],[373,245,-2184],[479,244,-2169],[551,241,-2150]],
    blade: [[797,235,1960],[834,260,1915],[857,285,1870],[873,310,1825],[887,336,1780]],
    upper: [[802,340,1970],[837,362,1922],[858,385,1875],[873,407,1827],[885,430,1780]],
    tips: [[58,316,-2280,43]],
  },
  temerario: {
    nose: [[0,153,2352],[200,150,2326],[400,146,2286],[500,141,2261],[600,136,2222],[700,134,2153],[800,133,2077],[900,135,1985],[936,136,1865],[960,136,1768]],
    rocker: [[992,143,-1014],[985,141,-600],[952,139,-200],[941,137,200],[945,134,582],[957,134,768]],
    tail: [[0,247,-2250],[100,269,-2235],[277,274,-2225],[400,273,-2217],[491,267,-2151],[574,241,-2077]],
    cap: [[0,974,-2266],[195,974,-2260],[335,979,-2231],[408,980,-2200],[556,960,-2132],[674,941,-2078]],
    tips: [[62,837,-2311,36]],
  },
  lc500: {
    nose: [[0,174,2385],[200,174,2372],[400,171,2329],[500,170,2297],[600,151,2237],[700,149,2162],[766,150,2083],[800,150,2018],[828,156,1934]],
    rocker: [[927,153,-907],[893,154,-745],[849,157,-523],[831,158,-206],[849,158,91],[869,157,451],[879,154,815],[871,153,977]],
    tail: [[0,251,-2366],[119,251,-2361],[243,250,-2350],[357,249,-2334]],
    spat: [[716,243,-2209],[788,245,-2145],[846,230,-2064],[892,218,-1974],[919,207,-1900]],
    cap: [[0,965,-2282],[200,961,-2270],[350,956,-2210],[433,951,-2170],[516,943,-2131],[617,930,-2071]],
    blade: [[773,232,2050],[804,255,2002],[819,278,1955],[833,301,1907],[845,324,1860]],
    tips: [[552,264,-2305,34]],
  },
  golfr: {
    nose: [[0,231,2147],[200,231,2142],[400,230,2124],[500,227,2102],[600,216,2057],[700,205,1988],[797,207,1876],[826,209,1816],[847,212,1740]],
    rocker: [[865,233,-957],[871,228,-480],[878,221,0],[877,215,400],[874,208,860]],
    tail: [[0,287,-2081],[118,287,-2078],[227,286,-2075],[326,284,-2068]],
    spat: [[650,336,-2011],[686,316,-2008],[731,295,-1965],[778,272,-1889],[811,262,-1810]],
    cap: [[0,1389,-1911],[185,1387,-1906],[301,1380,-1897],[401,1369,-1873],[452,1350,-1829]],
    tips: [[440,315,-2118,42],[570,315,-2093,42]],
  },
  trackhawk: {
    nose: [[0,264,2393],[200,264,2384],[400,264,2356],[500,254,2346],[600,253,2317],[700,254,2273],[800,263,2201],[834,270,2144],[852,274,2105]],
    rocker: [[877,258,-797],[862,281,-600],[876,280,-200],[882,275,200],[885,272,600],[887,264,804],[881,235,992]],
    tail: [[0,369,-2250],[136,370,-2251],[268,372,-2262],[386,371,-2256]],
    cap: [[0,1654,-1972],[195,1653,-1963],[387,1649,-1938],[488,1648,-1906],[557,1641,-1831]],
    tips: [[481,419,-2330,41],[588,419,-2304,41]],
  },
};

// Each piece has an independent save index, including when mixing vendors.
function selected(id, key, mods) {
  if (mods[key] > 0)
    return realKits[id]?.filter(kit => kit.pieces.includes(key))[mods[key] - 1]?.style;
}
const carbon = new Set(["maxton-carbon", "abt", "ct", "urban", "mperformance",
  "manthey", "1016", "vision", "aria", "zacoe", "rw", "novitec", "nlargo",
  "aston", "acr", "dmc"]);
export function usesFittedCarbon(id, key, mods) {
  return carbon.has(selected(id, key, mods));
}

// Splitter projection, vertical reveal, sill width, raised end height,
// diffuser strake depth, spoiler chord and kick. Shape parameters for the
// game, not manufacturer dimensions or templates for physical fabrication.
const styles = {
  maxton:           [58,25,44, 0,52,56,22],
  "maxton-carbon": [74,27,53,28,66,64,29],
  "maxton-flaps":  [67,25,48,66,58,54,23],
  abt:              [62,31,51, 0,74,91,43],
  ct:               [84,29,67,39,81,75,50],
  urban:            [49,23,36, 0,47,45,26],
  mperformance:     [66,27,59,63,60,68,48],
  manthey:          [82,20,48, 0,66,60,42],
  1016:             [67,27,49,54,43,67,38],
  vision:           [81,28,61,26,72,60,44],
  aria:             [72,22,54, 0,55,60,39],
  zacoe:            [94,31,71,98,86,97,61],
  artisan:          [49,25,43, 0,25,63,31],
  lbworks:          [96,32,76, 0,73,62,30],
  trd:              [48,24,45, 0,40,42,21],
  wald:             [76,37,52,20,69,78,51],
  flow:             [77,17,56, 0,76,53,33],
  zaero:            [57,29,47, 0,51,76,33],
  vicrez:           [77,20,55, 0,77,55,37],
  rng:              [49,29,43, 0,52,57,24],
  feral:            [94,46,70,36,98,83,45],
  mopar:            [ 0,51,104,0, 0, 0, 0],
  dmc:              [89,25,57,43,76,74,47],
  novitec:          [51,22,35, 0,45,61,29],
  nlargo:           [83,28,75, 0,78,78,43],
  aston:            [48,23,30, 0,45,58,28],
  acr:              [91,32,65,41,78,88,56],
};

// Clamped Catmull-Rom interpolation, no overshoot past measured boundaries.
function at(points, t) {
  const n = points.length - 1, p = Math.min(1, Math.max(0,t)) * n;
  const j = Math.min(n-1, Math.floor(p)), f = p-j, f2 = f*f;
  const a = points[Math.max(0,j-1)], b = points[j], c = points[j+1], d = points[Math.min(j+2,n)];
  return b.map((v,i) => {
    const y = v + (c[i]-v)*f2*(3-2*f) + .5*f*(1-f)*((1-f)*(c[i]-a[i])-f*(d[i]-v));
    return Math.min(Math.max(v,c[i]),Math.max(Math.min(v,c[i]),y));
  });
}
const edge = [[0,.12],[.03,.94],[.1,1],[.57,1],[.85,.89],[.97,.78],
  [1,.64],[1,.24],[.98,.09],[.9,0],[.1,0]];
const bevel = [[0,.1],[0,.85],[.06,1],[.94,1],[1,.83],[1,.14],[.94,0],[.06,0]];
const aerofoil = [[0,.16],[0,.75],[.1,1],[.67,.86],[.96,.6],[1,.31],[.98,.13],[.86,0],[.06,0]];
const sides = [-1,1];
const ease = t => t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t);
const bell = (x,centre,width) => ease(1-Math.abs(x-centre)/width);

// Equal physical weave spacing along the sweep and around its perimeter.
// A single UV tile across an entire rocker would turn the weave into stripes.
function unwrap(geometry, steps, n) {
  const {position,uv} = geometry.attributes;
  const length = (a,b) => Math.hypot(position.getX(a)-position.getX(b),
    position.getY(a)-position.getY(b),position.getZ(a)-position.getZ(b));
  let along = 0;
  const tile = .34;
  for (let i=0;i<=steps;i++) {
    const first = i*(n+1);
    if (i) along += length(first,first-n-1);
    let across = 0;
    for (let j=0;j<=n;j++) {
      if (j) across += length(first+j,first+j-1);
      uv.setXY(first+j,along/tile,across/tile);
    }
  }
  for (let i=(steps+1)*(n+1); i<uv.count; i++)
    uv.setXY(i,(position.getX(i)+.71*position.getZ(i))/tile,position.getY(i)/tile);
}

// One call is shared by inspection, showroom, C2 and the six-car race.
export function addFittedAero({config, body, axles, R, drop = 0, frame, focus, sweepPart}) {
  const {id, mods = {}} = config;
  const g = guides[id];
  if (!g) return;
  const piece = key => selected(id,key,mods);
  const shots = (key,x,y,z,span,yaw,pitch) => {
    if (frame && focus===key) frame.splice(0,6,x*.001,y*.001-drop,z*.001,span,yaw,pitch);
  };
  const [tx,ty,tz] = g.tips[0];
  body.userData.tips = g.tips.flatMap(([x,y,z,r]) => sides.map(side => ({
    x: side*x*.001, y:y*.001, z:z*.001, radius:r*.001,
  })));
  shots("exhaust",tx,ty,tz,.61,2.74,.13);

  function part(key,count,section,point,material = "kit_"+key) {
    const mesh = sweepPart(material,count,section,(u,t,h) => {
      const [x,y,z] = point(u,t,h);
      return [x*.001,y*.001,z*.001];
    });
    mesh.userData.fleetPiece = key;
    if (mesh.material?.map) unwrap(mesh.geometry, count, section.length);
  }

  if (g.nose) {
    const [x,y,z] = g.nose[0];
    shots("splitter",x,y,z-106,1.12,.45,.14);
    const style = piece("splitter");
    if (style) {
      const [reach,depth,,kick] = styles[style];
      const base = g.nose.at(-1)[0];
      const turned = ["maxton-flaps","1016","mperformance","vision","feral","dmc","acr"].includes(style);
      // Tip the shoulders outboard as the bumper turns towards the tyre.
      // The return narrows before reaching the forward limit of the arch.
      const lip = (u,t,h) => {
        const s = u<.5 ? -1 : 1;
        const [x,y,z] = at(g.nose, Math.abs(2*u-1));
        const w = x/base;
        const corner = ease((w-.67)/.33);
        const shoulder = bell(w,.76,.3);
        const cuts = style==="ct" ? -.32*bell(w,.60,.055)+.23*shoulder :
          style==="vision" ? -.39*bell(w,0,.42)+.18*bell(w,.71,.13) :
          style==="trd" || style==="aria" ? -.72+.88*ease((w-.42)/.25) :
          style==="dmc" ? .27*shoulder-.23*bell(w,.53,.09) :
          style==="urban" || style==="zaero" ? .14*Math.cos(3*w*Math.PI) :
          style==="mperformance" ? .22*shoulder-.26*bell(w,.4,.09) :
          style==="manthey" ? .17*bell(w,.74,.19) :
          style==="zacoe" ? .25*bell(w,.78,.12)-.26*bell(w,0,.21) : .1*shoulder;
        const overhang = reach*(1+cuts-.71*corner);
        const back = Math.min(100-20*corner, z-(axles[0]+R)*1000-37);
        const reveal = depth * (style==="trd" ? .43+.57*ease((w-.32)/.29) : 1);
        // The G81 has a second low step inboard of the apron. Enclose
        // it in a high return while keeping the visible leading edge fair.
        const land = id==="m3touring" ? (23-20*corner)*ease((.82-t)/.3) : 0;
        const xEdge = x + corner*(reach*.71*t - 18*(1-t));
        return [s*xEdge, y-reveal + h*(reveal+10+land) - 5*t + (turned?9:4)*corner*t,
          z + t*overhang-(1-t)*back];
      };
      part("splitter",12*(g.nose.length-1), edge, lip);
      if (turned) for (const side of sides) {
        part("splitter",10,bevel,(u,t,h) => {
          const [x,y,z] = lip(1,.54+.46*u,.56);
          const lift = kick*(.19+.81*ease(u));
          return [side*(x-9+t*9+4*h), y+h*lift, z-h*lift*.23];
        });
      }
    }
  }

  if (g.blade) {
    const [x,y,z] = g.blade[Math.floor(g.blade.length*.5)];
    shots("front",x,y,z,.66,.87,.185);
    const style = piece("front");
    if (style) {
      const blades = style==="manthey" ? [g.blade,g.upper] : [g.blade];
      for (const [j,line] of blades.entries()) for (const side of sides) {
        const width = j ? 64 : style==="1016" ? 67 : style==="abt" ? 49 : 76;
        part("front",24,aerofoil,(u,t,h) => {
          const [x,y,z] = at(line,u);
          const taper = .2+.8*Math.sin(Math.PI*u*.91);
          const depth = width*taper;
          return [side*(x-9+t*depth),y-5+12*h+depth*(.13*t+.16*t*t*t*t),
            z+depth*(.35-.57*u)*t];
        });
      }
    }
  }

  const [rx,ry,rz] = at(g.rocker,.5);
  shots("skirts",rx,ry+16,rz,1.46,1.24,.19);
  const skirt = piece("skirts");
  if (skirt) for (const side of sides) {
    const [,depth,width,kick] = styles[skirt];
    const rail = skirt==="mopar";
    // Some rockers curve upwards before the door. Raise the mounting
    // land underneath that rolled edge without thickening the exposed tip.
    const returnHeight = {trx:18,trackhawk:16,v12vantage:7,gt3rs:6,812:5}[id] || 0;
    const sill = (u,t,h) => {
      const [x,y,z] = at(g.rocker,u);
      const taper = ease(u*14)*ease((1-u)*14);
      const scoop = skirt==="aria" || skirt==="zacoe" ? -.45*bell(u,.51,.38) :
        skirt==="urban" || skirt==="zaero" ? .14*Math.cos(u*Math.PI*3) :
        skirt==="vision" ? .25*bell(u,.14,.24)-.25*bell(u,.43,.21) :
        skirt==="ct" || skirt==="mperformance" ? .33*bell(u,.13,.15) : -.1*bell(u,.5,.4);
      const reach = width*(.62+.38*taper+scoop);
      const reveal = rail ? depth : skirt==="artisan" ? 20 : depth*(.86+.14*taper);
      return [side*(x-74+t*(74+reach)),y-reveal+h*(reveal+8+returnHeight*ease(1-.83*t))-4*t+
        (rail?0:6*(1-taper)*t), z];
    };
    part("skirts",40,rail?bevel:edge,sill);
    if (rail) {
      // Raised tread on the two cab steps, set back from the rounded ends.
      for (const rib of [.54,.67,.8]) part("skirts",20,bevel,(u,t,h) => {
        const [x,y,z] = sill(.075+u*.85,rib+.068*t,1);
        return [x,y-4+9*h,z];
      },"tread");
    } else if (kick) {
      part("skirts",16,bevel,(u,t,h) => {
        const [x,y,z] = sill(.013+u*(skirt==="zacoe" ? .225 : .135),.926+.065*t,.59);
        return [x+side*4*h,y+h*kick*(.1+.9*ease(1-u)),z+h*kick*.34];
      });
    }
  }

  if (g.cap) {
    const [x,y,z] = g.cap[0];
    shots("spoiler",x,y+26,z,1.06,2.68,.27);
    const style = piece("spoiler");
    if (style) {
      const [,,,,,reach,rise] = styles[style];
      const deck = ["rs3","f12","812","temerario"].includes(id);
      const cap = [[0,.12],[.04,.5],[.29,.92],[.59,1],[.94,.94],[1,.77],
        [.99,.2],[.85,.12],[.41,0],[.1,0]];
      part("spoiler",64,cap,(u,t,h) => {
        const k = Math.abs(u*2-1);
        const [x,y,z] = at(g.cap,k);
        const taper = 1-.64*ease((k-.72)/.28);
        const kick = style==="abt" || style==="wald" ? .67+.51*bell(k,.6,.36) :
          style==="ct" ? .77+.43*bell(k,.71,.19) :
          style==="zacoe" ? 1.16-.42*bell(k,0,.36) : .96-.24*k*k;
        const chord = reach*taper*kick, peak = rise*taper*kick;
        const forward = 40*(1-t), back = chord*t;
        const root = (deck ? -16 : id==="m3touring" ? -14 : id==="golfr" ? -6 : 1)*(1-t) - 4;
        return [u<.5?-x:x, y+root+peak*t*t+(.7+.3*taper)*(16+peak*.12)*h,z+forward-back];
      });
    }
  }

  if (g.spat) {
    const [x,y,z] = at(g.spat,.48);
    shots("rear",x,y,z,.85,2.49,.185);
    const style = piece("rear");
    if (style) for (const side of sides) {
      const [reach,depth,,kick] = styles[style];
      const spat = (u,t,h) => {
        const [x,y,z] = at(g.spat,u);
        const extension = reach*(.56+.29*Math.sin(Math.PI*u));
        const sweep = .27+u*.73;
        const width = -62*(1-t)+extension*t;
        return [side*(x+width*sweep), y-depth+h*(depth+11)+width*.095,
          z-width*(1-sweep*.89)];
      };
      part("rear",24,edge,spat);
      if (kick) part("rear",16,bevel,(u,t,h) => {
        const [x,y,z] = spat(.57+u*.41,.9+.092*t,.57);
        return [x+side*4*h, y+kick*h*(.2+.98*ease(u)), z-14*h];
      });
    }
  }

  if (g.tail) {
    const [,y,z] = g.tail[0];
    shots("diffuser",0,y,z,.95,2.8,.09);
    const style = piece("diffuser");
    if (style) {
      const [reach,,,,depth] = styles[style];
      if (strakes[id]) {
        // Deep factory venturis have full-length vertical fins. Extend each
        // of these individually instead of closing the tunnels with a plate.
        for (const side of sides) for (const line of strakes[id]) {
          const [a,b,c] = line;
          const upsweep = style==="manthey" ? 1.21 : style==="aria" ? .74 : .97;
          const tip = [c[0]+(c[0]-b[0])*.38,c[1]+depth*.41,c[2]-reach*upsweep];
          const stations = [a,b,c,tip];
          part("diffuser",22,bevel,(u,t,h) => {
            const [x,y,z] = at(stations,u);
            const deep = depth*(.16+.63*ease(u*1.54));
            const height = 16+deep+ease((u-.45)/.55)*15;
            const thickness = style==="nlargo" || style==="vision" ? 17 : 12;
            return [side*(x+thickness*(t-.5)), y-deep+h*height,
              z+24*(1-h)*ease((u-.63)/.37)];
          });
        }
      } else {
        // The ramps hug the undertray inboard of the measured tip cut-outs.
        const face = (u,t,h) => {
          const w = Math.abs(u*2-1);
          const [x,y,z] = at(g.tail,w);
          const rise = id==="rs4" || id==="golfr" ? 25 : 40;
          const projection = reach*(.71+.23*w*w);
          const thick = style==="artisan" ? 25 : 19;
          return [(u<.5?-x:x)*(.93+.07*t), y-thick+(.38+t*.62)*rise-rise*.75+h*(thick+8),
            z+144*(1-t)-t*projection];
        };
        part("diffuser",32,edge,face);
        const count = id==="m3touring" ? 2 : style==="ct" || style==="flow" || style==="feral" ? 4 :
          style==="urban" || style==="artisan" || style==="trd" ? 2 : 3;
        for (const side of sides) for (let i=0;i<count;i++) {
          const station = (i+.56)/count;
          part("diffuser",14,bevel,(u,t,h) => {
            const q = .065+u*.895;
            const [x,y,z] = face(.5+station*.5,q,0);
            const fin = depth*(style==="artisan" ? .36 : 1)*(.12+.88*ease(u*1.24));
            return [side*(x+(t-.5)*11), y+5-(1-h)*(fin+5), z+fin*.38*(1-h)];
          });
        }
      }
    }
  }

  const flares = piece("fenders");
  if (flares && arches[id]) {
    const boxy = flares==="rw" || flares==="nlargo" || flares==="vision";
    const section = boxy ? [[0,.1],[.09,.96],[.18,1],[.63,.96],[.95,.15],[1,0],[.12,0]] :
      [[0,.1],[.02,.89],[.09,1],[.28,1],[.59,.78],[.94,.25],[1,0],[.12,0]];
    const dimensions = {
      fiberwerx:[64,64,92], rw:[76,76,100], vision:[41,60,53], lbworks:[55,72,58],
      rng:[34,37,69], nlargo:[55,86,65], zacoe:[53,70,57], acr:[48,61,56],
    }[flares];
    for (const [axle,[start,...rim]] of arches[id].entries()) {
      const coverage = (rim.length-1)*10;
      for (const side of sides) {
        part("fenders",3*(rim.length-1),section,(u,t,h) => {
          const angle = (start+u*coverage)*Math.PI/180;
          const [radius,skin] = at(rim,u);
          const taper = .08+.92*ease(7*u)*ease(7*(1-u));
          const width = dimensions[axle]*taper;
          const r = radius+6+t*dimensions[2]*(.47+.53*taper);
          const outside = skin-6+(width+6)*h-t*t*(id==="trx"?31:23);
          return [side*outside, R*1000+Math.sin(angle)*r,axles[axle]*1000+Math.cos(angle)*r];
        });
      }
    }
  }
}

// [X,Y,Z] along each existing fin from leading edge to trailing edge.
const strakes = {
  gt3rs: [
    [[128,178,-1985],[138,190,-2070],[149,215,-2173]],
    [[253,174,-1985],[271,191,-2070],[293,221,-2173]],
    [[389,177,-1985],[418,195,-2070],[446,239,-2173]],
  ],
  temerario: [
    [[131,186,-1920],[149,191,-1990],[165,258,-2075]],
    [[299,244,-2000],[301,282,-2100],[303,326,-2200]],
    [[415,180,-1990],[418,216,-2090],[420,269,-2220]],
  ],
  f12: [
    [[157,134,-1988],[159,152,-2087],[161,181,-2206]],
    [[350,149,-2025],[350,165,-2112],[350,207,-2177]],
  ],
  812: [
    [[134,136,-1990],[151,161,-2110],[173,193,-2227]],
    [[350,135,-1990],[370,165,-2110],[382,189,-2175]],
  ],
};

// Side projection samples about each axle. The first number is the starting
// angle in degrees. Every ten degrees thereafter: opening radius, outer X.
// Using the actual wheelhouse rather than a circle preserves the tall,
// squared shoulders of the TRX and the offset apertures of the exotics.
const arches = {
  trx: [
    [10,[553,960],[540,1017],[547,1038],[565,1057],[589,1074],[612,1091],[601,1102],[584,1109],[580,1114],[588,1116],[609,1116],[615,1112],[592,1102],[563,1088],[543,1083],[533,1065],[532,1032]],
    [10,[561,1017],[561,1058],[577,1078],[601,1093],[636,1105],[648,1113],[625,1116],[607,1116],[600,1116],[609,1115],[630,1113],[645,1107],[621,1096],[591,1084],[569,1079],[557,1057],[554,1004]],
  ],
  temerario: [
    [-10,[389,975],[382,978],[379,979],[375,982],[373,983],[371,984],[371,984],[367,984],[364,984],[364,984],[363,984],[363,985],[366,986],[368,986],[369,987],[371,986],[373,985],[375,981],[377,976],[382,969],[388,959],[399,945]],
    [-10,[405,972],[405,978],[408,982],[410,986],[414,993],[417,990],[419,990],[415,989],[413,988],[413,988],[407,987],[408,988],[409,990],[410,992],[409,990],[409,985],[416,966],[417,958],[417,949]],
  ],
  lc500: [
    [-20,[405,843],[393,848],[386,853],[384,857],[385,860],[384,863],[383,866],[382,868],[379,871],[380,873],[380,875],[380,876],[380,877],[380,878],[380,879],[382,880],[384,880],[385,880],[386,878],[387,874],[391,868],[397,860],[405,862]],
    [-20,[424,925],[414,940],[407,946],[404,949],[404,952],[405,955],[402,957],[399,957],[395,957],[393,958],[390,958],[387,958],[386,957],[389,957],[393,957],[397,957],[400,956],[406,954],[411,952],[415,950],[420,947],[428,941],[442,933]],
  ],
  trackhawk: [
    [-10,[477,876],[454,895],[442,908],[439,920],[445,932],[458,942],[476,951],[479,958],[466,962],[454,964],[451,966],[459,967],[477,968],[493,968],[486,965],[466,960],[449,952],[441,941],[442,926],[453,908],[475,876]],
    [-10,[479,869],[456,909],[445,927],[444,941],[452,951],[470,958],[493,962],[499,963],[487,962],[473,960],[469,958],[477,956],[493,953],[500,948],[486,942],[465,932],[451,921],[446,907],[451,890],[467,864]],
  ],
  f12: [
    [-20,[417,929],[404,935],[394,941],[387,946],[383,950],[377,954],[374,958],[369,961],[364,963],[360,966],[359,967],[357,969],[359,970],[361,972],[365,972],[369,972],[374,972],[378,971],[384,969],[390,965],[399,960],[410,953],[426,946]],
    [-20,[437,927],[421,940],[412,950],[408,958],[406,964],[405,968],[404,970],[403,971],[400,971],[397,971],[394,970],[394,970],[394,969],[394,968],[399,967],[399,966],[400,964],[401,960],[402,955],[404,948],[409,938],[418,925],[428,908]],
  ],
  812: [
    [-20,[418,928],[410,925],[402,937],[400,950],[399,960],[399,967],[397,972],[395,975],[393,979],[390,981],[387,982],[385,983],[386,984],[388,985],[391,985],[393,984],[394,983],[394,981],[394,977],[394,971],[397,964],[401,954],[405,947]],
    [-20,[430,907],[419,938],[411,959],[407,972],[403,979],[400,982],[400,983],[399,984],[397,985],[394,985],[392,985],[391,985],[390,985],[391,985],[392,984],[393,983],[395,981],[396,977],[398,971],[402,961],[410,948],[424,934],[443,895]],
  ],
  v12vantage: [
    [-20,[392,874],[376,882],[365,888],[359,893],[358,896],[353,902],[354,906],[352,909],[354,912],[351,915],[351,917],[349,919],[353,921],[356,922],[361,922],[363,920],[365,918],[367,914],[367,909],[370,902],[378,893],[390,881],[408,865]],
    [-20,[404,874],[383,887],[369,898],[366,906],[366,913],[364,917],[370,921],[370,925],[370,928],[370,930],[369,932],[369,933],[371,933],[373,933],[377,932],[379,931],[380,929],[382,925],[381,919],[382,910],[386,899],[397,883]],
  ],
};
