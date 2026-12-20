// Bolt-on surfaces for the supplied shells. Millimetres in unlowered body
// space, X right, Y up, Z towards the grille. The mesh already carries its
// factory wings, exhausts, diffuser and trim. Keep those intact.
// Each guide follows one side of the measured mounting seam [x,y,z].
// On the lips, y is the underside height just inboard of the leading edge.
// Only the mounting return goes inside the shell, leaving a distinct reveal.
import {fittedKits} from "./real-kits.js";

// Bonnet and roof patches use [xMin,xMax,zMin,zMax,heights] with rows
// ordered from rear to front and columns from the centreline outwards.
const guides = {
  v12vantage: {
    spat: [[728,286,-1920],[754,277,-1883],[775,267,-1847],[796,258,-1810],[817,249,-1773],[838,239,-1737],[861,230,-1700]],
    blade: [[719,253,1930],[752,269,1901],[779,285,1872],[804,300,1842],[825,316,1813],[845,332,1784],[863,348,1755]],
    roof: [70,415,-910,-740,[[1216,1212,1202,1188],[1228,1224,1214,1201],[1239,1234,1225,1212]]],
    hood: [70,250,1180,1480,[[874,873,870,866],[868,866,863,859],[859,857,854,850],[847,845,843,837],[834,832,829,823]]],
    cap: [[0,994,-2111],[139,991,-2107],[269,981,-2087],[375,967,-2064],[467,950,-2034],[554,924,-1992],[633,902,-1936]],
    nose: [[0,140,2185],[200,140,2171],[400,140,2128],[500,140,2088],[600,139,2030],[700,139,1946],[800,139,1837],[851,138,1764]],
    rocker: [[872,130,-865],[886,131,-461],[887,133,0],[878,133,400],[862,132,892]],
    tail: [[0,223,-2140],[164,223,-2135],[319,229,-2101],[466,232,-2053]],
    tips: [[615,345,-2068,48]],
  },
  f12: {
    spat: [[788,255,-2120],[815,245,-2072],[837,236,-2023],[853,226,-1975],[869,216,-1927],[881,207,-1878],[890,197,-1830]],
    blade: [[806,290,1950],[828,303,1925],[850,317,1899],[869,330,1874],[887,343,1849],[904,357,1823],[921,370,1798]],
    roof: [70,415,-895,-725,[[1235,1233,1227,1230],[1244,1242,1236,1237],[1249,1247,1242,1241]]],
    hood: [155,340,970,1300,[[851,850,849,848],[843,842,841,841],[835,834,833,833],[826,825,824,824],[817,815,814,815]]],
    nose: [[0,143,2315],[200,143,2305],[360,143,2277],[467,132,2239],[553,117,2207],[646,112,2151],[740,115,2045],[813,117,1944],[875,119,1840]],
    rocker: [[953,118,-947],[927,119,-600],[907,119,-200],[906,114,200],[935,110,600],[946,107,943]],
    tail: [[0,217,-2181],[152,219,-2202],[289,219,-2195],[385,219,-2180],[488,220,-2161]],
    cap: [[0,933,-2225],[235,932,-2214],[403,930,-2191],[554,923,-2144],[689,909,-2086]],
    tips: [[610,317,-2260,43],[734,317,-2204,43]],
  },
  812: {
    spat: [[796,262,-2100],[822,252,-2050],[840,241,-2000],[853,230,-1950],[866,220,-1900],[879,210,-1850],[886,199,-1800]],
    blade: [[763,239,2080],[784,250,2055],[804,261,2030],[822,272,2005],[839,283,1980],[857,294,1955],[871,305,1930]],
    roof: [70,415,-890,-720,[[1246,1244,1236,1234],[1254,1252,1246,1243],[1262,1260,1255,1250]]],
    hood: [160,360,1175,1505,[[867,866,865,862],[860,858,857,852],[851,850,848,842],[841,839,837,829],[830,828,825,815]]],
    nose: [[0,166,2315],[200,166,2308],[400,165,2283],[500,163,2254],[600,151,2244],[700,147,2168],[800,144,2052],[850,143,1976],[901,147,1877]],
    rocker: [[957,136,-927],[935,137,-625],[909,138,-398],[918,138,-89],[927,138,270],[934,130,597],[935,130,967]],
    tail: [[0,215,-2224],[114,215,-2221],[224,212,-2203],[317,200,-2171],[482,198,-2149]],
    cap: [[0,979,-2245],[220,977,-2239],[409,969,-2215],[501,959,-2187],[601,945,-2140],[715,923,-2078]],
    tips: [[610,317,-2241,43],[734,317,-2188,43]],
  },
  rs4: {
    roof: [70,415,-1565,-1395,[[1418,1415,1408,1397],[1427,1423,1417,1406],[1434,1430,1424,1414]]],
    hood: [180,370,1380,1710,[[988,987,984,981],[979,977,974,971],[969,968,964,961],[958,957,953,950],[946,944,941,937]]],
    nose: [[0,234,2390],[200,234,2385],[390,234,2366],[500,235,2314],[600,228,2261],[700,214,2188],[800,206,2100],[842,201,2037],[864,198,1960]],
    rocker: [[902,230,-929],[913,226,-620],[921,218,0],[910,209,600],[902,203,1053]],
    tail: [[0,331,-2333],[170,331,-2329],[305,331,-2333],[386,328,-2290]],
    spat: [[716,302,-2100],[765,285,-2045],[811,272,-1970],[837,267,-1888],[858,266,-1795]],
    cap: [[0,1373,-1851],[175,1375,-1859],[313,1372,-1840],[400,1367,-1812],[480,1356,-1748]],
    blade: [[818,237,2080],[840,252,2031],[864,267,1982],[881,282,1933],[895,298,1885]],
    tips: [[595,375,-2243,50]],
  },
  trx: {
    spat: [[927,731,-2850],[944,711,-2777],[951,690,-2703],[954,670,-2630],[938,650,-2557],[957,629,-2483],[963,609,-2410]],
    blade: [[788,680,2741],[820,696,2709],[857,712,2677],[893,728,2646],[948,743,2614],[967,759,2582],[977,775,2550]],
    roof: [70,415,-780,-610,[[1999,1998,1995,1999],[2007,2005,2002,2003],[2013,2012,2010,2005]]],
    hood: [115,320,1960,2300,[[1518,1517,1514,1510],[1511,1509,1506,1502],[1503,1501,1498,1494],[1495,1492,1489,1485],[1485,1482,1479,1475]]],
    tail: [[0,534,-2944],[83,551,-2944],[162,608,-2934],[234,612,-2920],[328,612,-2910],[453,607,-2910]],
    nose: [[0,489,2890],[188,489,2881],[320,485,2860],[437,480,2843],[566,476,2822],[631,481,2795],[696,503,2720],[771,543,2696],[843,574,2679],[905,606,2640]],
    cap: [[0,1490,-2892],[170,1490,-2889],[334,1490,-2881],[501,1490,-2861],[649,1490,-2841],[782,1483,-2802]],
    rocker: [[929,455,-830],[979,449,-451],[986,445,0],[989,439,600],[992,432,1230]],
    tips: [[634,550,-2907,58]],
  },
  rs3: {
    blade: [[797,270,1960],[814,287,1932],[826,303,1903],[834,320,1875],[872,337,1847],[882,353,1818],[893,370,1790]],
    roof: [70,415,-1055,-885,[[1332,1329,1323,1311],[1348,1346,1341,1330],[1363,1360,1356,1346]]],
    hood: [185,375,1345,1680,[[920,919,921,918],[908,908,910,907],[896,896,898,895],[882,882,883,880],[866,867,867,864]]],
    nose: [[0,162,2270],[200,162,2266],[400,162,2249],[500,162,2221],[600,162,2164],[700,155,2105],[800,149,1982],[844,149,1900],[867,149,1830]],
    rocker: [[879,174,-861],[897,171,-515],[909,164,0],[900,154,477],[887,144,945]],
    tail: [[0,269,-2220],[137,267,-2215],[257,258,-2200],[348,252,-2185]],
    spat: [[620,267,-2138],[686,253,-2091],[749,233,-2013],[788,222,-1933],[817,219,-1830]],
    cap: [[0,1048,-2115],[174,1046,-2115],[323,1040,-2097],[435,1031,-2071],[507,1021,-2051],[556,1014,-2031]],
    tips: [[499,305,-2221,47]],
  },
  m3touring: {
    roof: [70,415,-1525,-1355,[[1417,1412,1406,1392],[1424,1419,1413,1400],[1429,1426,1420,1408]]],
    hood: [200,405,1170,1500,[[969,968,965,963],[962,961,959,956],[956,954,952,949],[948,947,944,941],[941,939,936,932]]],
    nose: [[0,151,2388],[200,149,2379],[302,145,2367],[417,140,2348],[493,139,2324],[555,139,2302],[620,142,2261],[698,151,2200],[800,153,2145],[848,153,2082],[865,154,2033]],
    rocker: [[887,172,-901],[903,167,-545],[903,161,0],[899,154,514],[890,145,1097]],
    tail: [[0,245,-2215],[63,242,-2210],[123,236,-2206],[175,235,-2200]],
    spat: [[550,299,-2330],[639,292,-2272],[723,287,-2210],[793,278,-2136],[839,265,-2025],[869,252,-1860]],
    cap: [[0,1372,-1942],[180,1374,-1942],[315,1368,-1934],[405,1358,-1913],[467,1346,-1872]],
    blade: [[732,257,2160],[753,270,2140],[775,284,2120],[793,297,2100],[811,311,2080],[860,324,2060],[877,338,2040],[888,351,2020],[898,365,2000]],
    tips: [[272,331,-2371,48],[389,331,-2360,48]],
  },
  gt3rs: {
    spat: [[782,294,-2020],[820,284,-1970],[836,275,-1920],[851,266,-1870],[858,256,-1820],[866,246,-1770],[878,237,-1720]],
    roof: [70,415,-780,-610,[[1263,1260,1253,1241],[1277,1275,1268,1255],[1289,1288,1281,1267]]],
    hood: [145,325,1090,1390,[[891,888,885,882],[880,876,873,870],[866,864,861,856],[851,849,846,842],[835,832,829,825]]],
    cap: [[0,1307,-2185],[207,1307,-2185],[416,1306,-2185],[625,1306,-2185],[814,1306,-2185]],
    nose: [[0,121,2285],[200,122,2274],[400,119,2239],[500,120,2195],[600,121,2132],[700,123,2063],[800,122,1989],[863,126,1935],[905,127,1874]],
    rocker: [[927,152,-776],[903,144,-395],[900,138,0],[896,129,401],[924,118,818]],
    tail: [[135,246,-2204],[233,247,-2198],[373,245,-2184],[479,244,-2169],[551,241,-2150]],
    blade: [[797,235,1960],[834,260,1915],[857,285,1870],[873,310,1825],[887,336,1780]],
    upper: [[802,340,1970],[837,362,1922],[858,385,1875],[873,407,1827],[885,430,1780]],
    tips: [[58,316,-2280,43]],
  },
  temerario: {
    spat: [[530,490,-2170],[577,503,-2150],[606,517,-2130],[632,530,-2110],[673,543,-2090],[729,557,-2070],[781,570,-2050]],
    blade: [[884,272,1916],[901,290,1885],[914,308,1854],[925,326,1823],[934,344,1792],[942,362,1761],[948,380,1730]],
    roof: [70,415,-645,-475,[[1157,1161,1166,1155],[1161,1166,1171,1163],[1164,1171,1178,1171]]],
    hood: [130,310,1420,1710,[[803,803,802,801],[786,785,784,785],[767,766,764,763],[746,744,742,739],[723,721,719,716]]],
    nose: [[0,153,2352],[200,150,2326],[400,146,2286],[500,141,2261],[600,136,2222],[700,134,2153],[800,133,2077],[900,135,1985],[936,136,1865],[960,136,1768]],
    rocker: [[992,143,-1014],[985,141,-600],[952,139,-200],[941,137,200],[945,134,582],[957,134,768]],
    tail: [[0,247,-2250],[100,269,-2235],[277,274,-2225],[400,273,-2217],[491,267,-2151],[574,241,-2077]],
    cap: [[0,974,-2266],[195,974,-2260],[335,979,-2231],[408,980,-2200],[556,960,-2132],[674,941,-2078]],
    tips: [[62,837,-2311,36]],
  },
  lc500: {
    roof: [70,415,-890,-720,[[1253,1250,1245,1235],[1267,1266,1260,1252],[1280,1279,1275,1265]]],
    hood: [200,390,1050,1380,[[932,932,931,931],[923,923,923,922],[915,914,914,913],[905,905,904,903],[894,894,894,892]]],
    nose: [[0,174,2385],[200,174,2372],[400,171,2329],[500,170,2297],[600,151,2237],[700,149,2162],[766,150,2083],[800,150,2018],[828,156,1934]],
    rocker: [[927,153,-907],[893,154,-745],[849,157,-523],[831,158,-206],[849,158,91],[869,157,451],[879,154,815],[871,153,977]],
    tail: [[0,251,-2366],[119,251,-2361],[243,250,-2350],[357,249,-2334]],
    spat: [[716,243,-2209],[788,245,-2145],[846,230,-2064],[892,218,-1974],[919,207,-1900]],
    cap: [[0,965,-2282],[200,961,-2270],[350,956,-2210],[433,951,-2170],[516,943,-2131],[617,930,-2071]],
    blade: [[773,232,2050],[804,255,2002],[819,278,1955],[833,301,1907],[845,324,1860]],
    tips: [[552,264,-2305,34]],
  },
  golfr: {
    blade: [[807,350,1850],[819,367,1820],[817,383,1790],[830,400,1760],[843,417,1730],[855,433,1700],[864,450,1670]],
    roof: [70,415,-1535,-1365,[[1400,1398,1392,1382],[1413,1410,1404,1395],[1423,1420,1414,1405]]],
    hood: [165,352,1180,1510,[[985,984,982,981],[974,972,971,969],[961,959,958,956],[947,946,944,942],[933,931,929,927]]],
    nose: [[0,231,2147],[200,231,2142],[400,230,2124],[500,227,2102],[600,216,2057],[700,205,1988],[797,207,1876],[826,209,1816],[847,212,1740]],
    rocker: [[865,233,-957],[871,228,-480],[878,221,0],[877,215,400],[874,208,860]],
    tail: [[0,287,-2081],[118,287,-2078],[227,286,-2075],[326,284,-2068]],
    spat: [[650,336,-2011],[686,316,-2008],[731,295,-1965],[778,272,-1889],[811,262,-1810]],
    cap: [[0,1389,-1911],[185,1387,-1906],[301,1380,-1897],[401,1369,-1873],[452,1350,-1829]],
    tips: [[440,315,-2118,42],[570,315,-2093,42]],
  },
  trackhawk: {
    spat: [[772,440,-2170],[796,430,-2118],[807,421,-2067],[821,411,-2015],[838,401,-1963],[855,392,-1912],[863,382,-1860]],
    blade: [[850,400,2100],[864,415,2074],[877,430,2048],[889,445,2022],[899,460,1997],[907,475,1971],[910,490,1945]],
    roof: [70,415,-1495,-1325,[[1703,1702,1698,1688],[1708,1707,1702,1694],[1712,1711,1708,1697]]],
    hood: [175,380,1350,1690,[[1232,1230,1223,1216],[1224,1222,1214,1206],[1217,1213,1205,1196],[1208,1202,1189,1179],[1197,1189,1175,1161]]],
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
    return fittedKits[id]?.filter(kit => kit.pieces.includes(key))[mods[key] - 1]?.style;
}
const carbon = new Set(["maxton-carbon", "abt", "ct", "urban", "mperformance",
  "manthey", "1016", "vision", "aria", "zacoe", "rw", "novitec", "nlargo",
  "aston", "acr", "dmc", "attack", "circuit"]);
export function usesFittedCarbon(id, key, mods) {
  return carbon.has(selected(id, key, mods));
}

// Splitter projection, vertical reveal, sill width, raised end height,
// diffuser strake depth, spoiler chord and kick. Shape parameters for the
// game, not manufacturer dimensions or templates for physical fabrication.
const styles = {
  street:           [36,16,26, 0,31,44,17],
  sport:            [54,22,42,19,49,62,32],
  circuit:          [73,28,57,47,68,82,48],
  attack:           [99,34,78,85,91,108,74],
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

// Front and rear projection, then the depth of the return into the wing.
const flareSizes = {
  fiberwerx:[54,54,78], rw:[64,64,86], vision:[35,49,47], lbworks:[44,58,51],
  rng:[29,33,58], nlargo:[46,69,56], zacoe:[45,57,49], acr:[37,49,46],
  street:[15,18,32], sport:[25,31,42], circuit:[36,44,49], attack:[47,59,63],
};

// Move the whole wheel with its arch. Keep the sidewall inside the lip,
// accounting for shells whose front tyres already sit proud of the wing.
export function fittedFlare(id, mods, axle) {
  const width = flareSizes[selected(id, "fenders", mods)]?.[axle];
  if (!width) return 0;
  const inset = !axle && id==="lc500" ? 41 : id==="rs3" && axle ? 11 :
    id==="gt3rs" ? 12 : 0;
  return (.82*width-inset)*.001;
}

// Radius X, radius Y, and the offset and lateral sweep of the end face.
const outletSizes = {
  rs3:[82,47,18,26], rs4:[89,56,-4,12], v12vantage:[52,48,27,16],
  trx:[58,58,28,0], gt3rs:[47,47,19,0],
};
// Offsets from the outlet centre in the X,Y,Z axes. The Temerario has a
// single shared surround for its paired gas outlets, centred on the shell.
const outletRims = {
  lc500:[[-139,44,-12],[-79,44,0],[3,44,21],[91,44,55],[122,37,78],
    [137,11,96],[144,-18,101],[130,-25,102],[58,-26,52],[-31,-26,18],
    [-76,-26,4],[-92,-19,-1],[-133,25,-12],[-139,44,-12]],
  temerario:[[-166,43,22],[-69,43,22],[69,43,22],[166,43,22],[199,23,23],
    [208,4,25],[188,-22,24],[162,-31,24],[68,-31,17],[-68,-31,17],
    [-162,-31,24],[-188,-22,24],[-208,4,25],[-199,23,23],[-166,43,22]],
};
const design = {street:1, sport:2, circuit:3, attack:4};

// The front shoulder often rolls in sharply towards the bonnet. Approximate
// the measured setback at each end and the crown 58 mm beyond the aperture.
const shoulders = {
  v12vantage:[[15,43,9],[11,32,29]], f12:[[27,60,1],[3,10,13]],
  812:[[24,32,2],[2,9,14]], rs4:[[7,30,7],[7,9,7]], trx:[[20,9,23],[14,5,21]],
  rs3:[[6,19,1],[0,0,5]], m3touring:[[14,15,5],[11,16,9]],
  gt3rs:[[7,25,2],[10,6,8]], temerario:[[10,26,8],[5,12,9]],
  lc500:[[7,31,2],[5,11,5]], golfr:[[8,0,1],[1,1,12]], trackhawk:[[14,4,2],[3,2,7]],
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

// Centreline bonnet patches, in mm. Unlike the side vents, the long
// scoop bridges the crown. Its leading edge follows the local nose drop.
const bonnetCentres = {
  vantage: [265,1050,1740,[[873,873,873,873],[861,861,861,861],[848,848,848,845],[831,831,831,827],[812,812,812,807],[788,788,788,781],[758,758,758,751]]],
  v12vantage: [216,1030,1490,[[884,883,881,879],[880,879,877,874],[875,874,872,868],[869,867,865,861],[859,858,856,852],[847,846,843,839],[834,832,829,825]]],
  f12: [250,880,1610,[[860,860,859,858],[849,849,848,847],[838,837,836,835],[825,824,823,821],[811,810,809,807],[793,792,790,789],[768,767,765,770]]],
  812: [248,1080,1780,[[877,876,875,874],[867,867,866,864],[856,855,854,852],[843,842,840,837],[828,826,824,821],[806,804,802,798],[781,779,776,771]]],
  rs4: [260,1220,1840,[[1008,1007,1006,1003],[998,997,995,993],[987,985,983,981],[975,973,971,969],[961,959,957,955],[946,944,942,940],[926,925,923,919]]],
  trx: [280,1870,2410,[[1525,1524,1524,1520],[1518,1518,1517,1513],[1512,1511,1509,1504],[1503,1502,1500,1495],[1494,1494,1490,1486],[1484,1482,1479,1475],[1473,1471,1469,1464]]],
  rs3: [228,1220,1760,[[940,939,939,937],[926,926,925,924],[914,913,913,912],[901,900,900,899],[887,886,885,885],[870,869,868,868],[849,849,848,848]]],
  m3touring: [244,1130,1720,[[975,974,973,972],[967,966,965,964],[959,958,957,956],[951,950,948,947],[942,940,939,937],[930,930,928,925],[916,916,913,910]]],
  gt3rs: [195,1070,1450,[[897,896,895,892],[887,886,885,882],[876,876,875,872],[864,865,863,861],[852,851,849,847],[838,837,836,833],[824,822,823,815]]],
  temerario: [194,1480,1880,[[790,789,789,788],[773,772,772,771],[754,754,753,751],[734,734,732,731],[713,713,711,709],[691,691,689,686],[667,667,665,662]]],
  lc500: [259,1060,1740,[[932,932,931,931],[919,919,919,919],[906,906,906,906],[892,892,891,891],[875,875,874,874],[855,855,855,853],[832,832,832,830]]],
  golfr: [242,1170,1720,[[989,988,987,985],[977,976,974,972],[963,961,959,958],[948,946,944,942],[932,930,928,925],[912,910,908,905],[887,885,883,880]]],
  trackhawk: [264,1350,1910,[[1235,1234,1232,1228],[1226,1227,1223,1219],[1218,1219,1216,1209],[1207,1207,1205,1194],[1194,1194,1192,1179],[1181,1180,1177,1157],[1162,1162,1160,1133]]],
};
function centrePatch(id) {
  const [width,rear,front,heights] = bonnetCentres[id];
  return (s,v,h) => {
    const y = at(at(heights,v).map(y=>[y]),Math.abs(s))[0];
    return [s*width,y+h,rear+(front-rear)*v];
  };
}
function powerBulge(id, part) {
  const panel = centrePatch(id);
  const section = Array.from({length:25}, (_,i) => {
    const x = i/12-1;
    return [x,(1-x*x)**1.55];
  });
  section.push([1,-.08],[-1,-.08]);
  part("hood",28,section,(u,x,h) => {
    const width = .98-.25*u-.09*Math.cos(2*Math.PI*u);
    const rise = Math.sin(Math.PI*u)**1.48*(id==="trx"?82:66);
    return panel(x*width,u,-5+h*(rise+2));
  });
}
// A tapered duct with a rolled lip, dark recessed mouth and a central
// metallic vane. All three surfaces use the same local mounting curve.
function intake(part,key,patch,height) {
  const shell = [[.01,-.09],[.01,.02],[.14,.10],[.29,.29],[.46,.59],
    [.63,.84],[.80,.97],[.94,1],[.987,.98],[1,.90],[.986,.81],[.905,.77],
    [.88,-.09]];
  const pos = (x,v,h) => {
    const crown = Math.sqrt(Math.max(0,1-x**6));
    return patch(x*(.69+.30*v),.02+v*(.95-.04*x*x),h*height*crown-4);
  };
  part(key,24,shell,(u,v,h)=>pos(2*u-1,v,h));
  part(key,24,bevel,(u,t,h)=>pos((2*u-1)*.99,.891+.025*t,.84*h),"black");
  part(key,18,bevel,(u,t,h)=>pos((2*u-1)*.89,.911+.035*t,.365+.064*h),"graphite");
}
function roofFins(part, patch, count) {
  for (const side of sides) for (let i=0;i<count;i++) {
    const station = (i+.55)/count;
    const peak = count===1 ? 34 : 53-i*4;
    part("roof",14,bevel,(u,t,h) => {
      const rise = ease(u)*ease(4.2*(1-u));
      const offset = (t-.5)*(1-.69*h)*(.7+.3*rise);
      const a = station+.065*u+offset*(count===1?.09:.061);
      const b = (1-u)*.81+.048+.092*station+.035*rise*h;
      return patch(side,a,b,-9+h*(13+peak*rise));
    });
  }
}
function panelBuilder(sweepPart, prefix = "kit_") {
  return function part(key,count,section,point,material = prefix+key) {
    const mesh = sweepPart(material,count,section,(u,t,h) => {
      const [x,y,z] = point(u,t,h);
      return [x*.001,y*.001,z*.001];
    });
    if (prefix) mesh.userData.fleetPiece = key;
    if (mesh.material?.map) unwrap(mesh.geometry, count, section.length);
  };
}
export function addVantagePanels(mods,sweepPart) {
  const part = panelBuilder(sweepPart,"");
  if (mods.hood===2) powerBulge("vantage",part);
  if (mods.roof) {
    const rows = [[1220,1216,1206,1194],[1231,1227,1218,1206],[1238,1235,1227,1216]];
    roofFins(part,(s,u,v,h) => [s*(70+345*u),at(at(rows,v).map(y=>[y]),u)[0]+h,-880+170*v],1);
  }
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

  const part = panelBuilder(sweepPart);
  for (const key of ["hood","roof"]) {
    const [inner,outer,rear,front,heights] = g[key];
    const roof = key==="roof";
    const patch = (side,u,v,lift) => {
      const y = at(at(heights,v).map(y=>[y]),u)[0];
      return [side*(inner+(outer-inner)*u),y+lift,rear+(front-rear)*v];
    };
    const [,y,z] = patch(1,.5,.5,0);
    shots(key,0,y+23,z,roof?1.14:1.17,roof?2.76:.46,.66);
    const grade = design[piece(key)];
    if (!grade) continue;
    if (roof) {
      if (grade===2) {
        // A low continuous trailing lip, turned down at both ends.
        part(key,40,aerofoil,(u,t,h) => {
          const x = 2*u-1, station = (Math.abs(x)*outer-inner)/(outer-inner);
          const v = .14+.56*t+.18*x*x;
          const p = patch(Math.sign(x),station,v,0);
          p[1] += -9+h*(14+35*(1-t)*(1-x**6));
          return p;
        });
      } else if (grade===3) {
        for (const side of sides)
          intake(part,key,(x,v,h)=>patch(side,.49+.303*x,v,h),43);
      } else roofFins(part,patch,grade);
    } else if (grade===2) {
      powerBulge(id,part);
    } else if (grade===4) {
      intake(part,key,centrePatch(id),id==="trx"?97:81);
    } else for (const side of sides) {
      if (grade===3) {
        intake(part,key,(x,v,h)=>patch(side,.5+.48*x,v,h),49);
        continue;
      }
      // Recessed louvres with individually pitched, arched vanes.
      const outline = (v,t,lift) => {
        const inset = .04+.11*(1-v)+.11*ease((Math.abs(2*v-1)-.78)/.22);
        return patch(side,inset+(1-2*inset)*t,v,lift);
      };
      part(key,24,bevel,(u,t,h) => outline(u,t,-8+h*12),"black");
      for (let i=0;i<5;i++) {
        part(key,10,aerofoil,(u,t,h) => {
          const crown = .68+.32*Math.sin(Math.PI*u);
          const v = .052+.895*(i+.56*t+.14*Math.abs(u-.5))/5;
          return outline(v,.032+.936*u,1+h*(6+(1-t)*15*crown));
        });
      }
    }
  }

  // The original outlets stay open. Wrap their edges with a hollow sleeve,
  // using the oval Audi cutouts and the polygonal Lexus and Lamborghini
  // surrounds where a circular sleeve would cross the bumper.
  const exhaust = piece("exhaust");
  const paintedTips = config.fin?.exhaust ||
    (config.colors?.exhaust && config.colors.exhaust!=="#191f29");
  if (exhaust || paintedTips) {
    const grade = design[exhaust] || 0;
    const reach = [3,23,36,47,58][grade];
    const shape = outletRims[id];
    const profile = grade===4 ? [[0,.05],[0,.72],[.58,.72],[.64,1],[.96,1],[1,.83],[1,.1],[.9,0],[.1,0]] : bevel;
    for (const [x,y,z,r] of g.tips) for (const side of (id==="temerario"?[1]:sides)) {
      const [rx,ry,offset,slant] = outletSizes[id] || [r,r,18,0];
      part("exhaust",shape?4*(shape.length-1):32,profile,(u,t,h) => {
        const theta = u*Math.PI*2;
        const [dx,dy,dz] = shape ? at(shape,u) :
          [rx*Math.cos(theta),ry*Math.sin(theta),offset+slant*Math.cos(theta)];
        const expand = (grade===3?8*t*t:0) + (h-.52)*(grade?9:5);
        const scale = 1+expand/Math.hypot(dx,dy);
        const cut = grade===2 ? .41*dy : 0;
        const cx = id==="temerario" ? 0 : x;
        return [side*(cx+dx*scale),y+dy*scale,z+dz+37*(1-t)-(reach+cut)*t];
      });
    }
    for (const tip of body.userData.tips) tip.z -= reach*.001;
  }

  if (g.nose) {
    const [x,y,z] = g.nose[0];
    shots("splitter",x,y,z-106,1.12,.45,.14);
    const style = piece("splitter");
    if (style) {
      const [reach,depth,,kick] = styles[style];
      const base = g.nose.at(-1)[0];
      const turned = ["circuit","attack","maxton-flaps","1016","mperformance","vision","feral","dmc","acr"].includes(style);
      // Tip the shoulders outboard as the bumper turns towards the tyre.
      // The return narrows before reaching the forward limit of the arch.
      const lip = (u,t,h) => {
        const s = u<.5 ? -1 : 1;
        const [x,y,z] = at(g.nose, Math.abs(2*u-1));
        const w = x/base;
        const corner = ease((w-.67)/.33);
        const shoulder = bell(w,.76,.3);
        const cuts = style==="street" ? -.3*corner :
          style==="sport" ? .24*shoulder-.22*bell(w,0,.5) :
          style==="circuit" ? -.33*bell(w,.55,.12)+.17*shoulder :
          style==="attack" ? .32*shoulder-.33*bell(w,.29,.10)+.18*bell(w,0,.27) :
          style==="ct" ? -.32*bell(w,.60,.055)+.23*shoulder :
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
        const grade = design[style];
        const width = grade ? [0,42,61,80,102][grade] :
          j ? 64 : style==="1016" ? 67 : style==="abt" ? 49 : 76;
        part("front",24,aerofoil,(u,t,h) => {
          const length = grade ? .58+.105*grade : 1;
          const [x,y,z] = at(line,.5+(u-.5)*length);
          const taper = .2+.8*Math.sin(Math.PI*u*(grade===4 ? .79 : .91));
          const depth = width*taper;
          const kick = grade ? .035*grade*grade : .16;
          return [side*(x-12+t*(depth+5)),y-5+12*h+depth*(.13*t+kick*t*t*t*t),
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
      const scoop = skirt==="circuit" ? .28*bell(u,.15,.12)-.23*bell(u,.62,.29) :
        skirt==="attack" ? .36*bell(u,.18,.21)+.15*bell(u,.85,.1)-.31*bell(u,.54,.29) :
        skirt==="sport" ? .18*bell(u,.23,.19) : skirt==="aria" || skirt==="zacoe" ? -.45*bell(u,.51,.38) :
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
      const deck = ["v12vantage","lc500","rs3","f12","812","temerario"].includes(id);
      const cap = [[0,.12],[.04,.5],[.29,.92],[.59,1],[.94,.94],[1,.77],
        [.99,.2],[.85,.12],[.41,0],[.1,0]];
      part("spoiler",64,cap,(u,t,h) => {
        const k = Math.abs(u*2-1);
        const [x,y,z] = at(g.cap,k);
        const taper = 1-.64*ease((k-.72)/.28);
        const kick = style==="circuit" ? 1.1-.44*bell(k,.37,.23) :
          style==="attack" ? 1.2-.65*bell(k,0,.49) : style==="sport" ? 1-.51*k*k :
          style==="abt" || style==="wald" ? .67+.51*bell(k,.6,.36) :
          style==="ct" ? .77+.43*bell(k,.71,.19) :
          style==="zacoe" ? 1.16-.42*bell(k,0,.36) : .96-.24*k*k;
        const chord = reach*taper*kick, peak = rise*taper*kick;
        const forward = 40*(1-t), back = chord*t;
        const root = (deck ? -16 : id==="gt3rs" ? -11 : id==="m3touring" ? -14 : id==="golfr" ? -6 : 1)*(1-t) - 4;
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
        const profile = style==="attack" ? .4*bell(u,.83,.31) :
          style==="circuit" ? .27*bell(u,.22,.19)-.15*bell(u,.57,.17) : 0;
        const extension = reach*(.56+.29*Math.sin(Math.PI*u)+profile);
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
          const upsweep = style==="attack" ? 1.27 : style==="street" ? .79 : style==="manthey" ? 1.21 : style==="aria" ? .74 : .97;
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
        const count = id==="m3touring" ? 2 : design[style] ? 1+design[style] : style==="ct" || style==="flow" || style==="feral" ? 4 :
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
    const boxy = ["rw","nlargo","vision","attack"].includes(flares);
    const section = boxy ?
      [[0,0],[0,.76],[.045,.94],[.13,1],[.38,.96],[.55,.79],[.84,.19],[1,0]] :
      [[0,0],[0,.68],[.04,.90],[.12,1],[.25,.95],[.44,.77],[.68,.34],[.88,.08],[1,0]];
    const dimensions = flareSizes[flares];
    for (const [axle,[start,...rim]] of arches[id].entries()) {
      const coverage = (rim.length-1)*10;
      const [front,crown,rear] = shoulders[id][axle];
      // Average adjacent samples before interpolation. Narrow bonnets need
      // a shorter return over the top of the arch as the body is lowered.
      const profile = rim.map(([r,x],i) => [r,x].map((v,j) =>
        .5*v + .25*((rim[i-1]?.[j]??v) + (rim[i+1]?.[j]??v))));
      const crownDepth = !axle && ({
        v12vantage:40, gt3rs:40, lc500:44, rs3:46, temerario:48,
      })[id];
      const lowering = drop*1000;
      const clearance = R*1000+18+.15*Math.max(0,lowering);
      for (const side of sides) {
        part("fenders",3*(rim.length-1),section,(u,t,h) => {
          const angle = (start+u*coverage)*Math.PI/180;
          const [radius,skin] = at(profile,u);
          // Give the extensions a longer run into the bumper, and finish
          // underneath the sill return so no exposed end cap is painted.
          const along = axle ? u : 1-u;
          const taper = ease(4.2*along)*ease(3.7*(1-along));
          const width = dimensions[axle]*taper;
          // The hubs stay fixed as suspension lowers the body. Roll the
          // inner edge up with the liner, smoothing the transition at the
          // sides so the wheel opening never forms a sharp step.
          const y = Math.sin(angle), z = Math.cos(angle);
          const gap = clearance+lowering*y-radius-4;
          const lift = .5*(gap+Math.hypot(gap,9));
          const nominal = dimensions[2];
          const top = crownDepth ? Math.min(nominal,Math.max(20,crownDepth-lift*.58)) : nominal;
          const depth = (nominal+(top-nominal)*y**4)*(.40+.60*taper);
          const r = radius+4+lift+t*depth;
          const slope = (z>0?front:rear)*(1-y*y)+crown*y*y;
          const inset = slope*(lift+depth*t*t)/58;
          const outside = skin+width*h-inset-12*(1-h)-17*t**4-9*(1-taper);
          return [side*outside, R*1000+y*r,axles[axle]*1000+z*r];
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
  rs4: [
    [-20,[413,874],[394,892],[386,900],[386,905],[389,908],[391,911],[394,914],[396,917],[396,920],[394,923],[394,925],[394,926],[392,927],[392,927],[390,927],[389,927],[387,926],[383,923],[379,920],[377,917],[377,914],[388,910],[404,883]],
    [-10,[384,899],[380,909],[384,914],[392,919],[400,924],[402,926],[405,928],[406,928],[406,928],[406,928],[406,928],[405,928],[405,928],[403,928],[399,926],[395,923],[389,918],[386,911],[382,902],[381,890],[388,866]],
  ],
  rs3: [
    [-20,[392,885],[366,895],[355,903],[351,908],[348,912],[343,914],[341,916],[338,917],[336,918],[334,919],[331,919],[329,920],[330,921],[332,921],[335,922],[340,922],[343,921],[347,918],[351,915],[355,907],[360,899],[378,888],[403,882]],
    [-20,[400,867],[379,862],[358,860],[342,863],[337,868],[337,875],[342,879],[341,879],[338,880],[336,879],[334,878],[334,878],[333,876],[335,875],[338,876],[340,877],[344,871],[349,865],[354,858],[358,852],[362,845],[377,841]],
  ],
  m3touring: [
    [-20,[417,896],[399,909],[389,917],[382,924],[379,929],[378,933],[373,936],[371,937],[372,939],[371,940],[368,941],[369,942],[368,942],[367,942],[371,942],[370,941],[373,939],[375,937],[377,933],[382,928],[385,921],[398,914],[417,902]],
    [-20,[403,885],[384,897],[373,905],[371,912],[369,918],[367,924],[365,934],[363,941],[361,944],[359,946],[360,948],[361,949],[361,949],[359,948],[358,947],[359,945],[360,938],[362,930],[363,924],[365,916],[371,906],[389,893]],
  ],
  gt3rs: [
    [-20,[401,934],[389,936],[380,937],[378,938],[376,938],[376,935],[372,937],[360,938],[353,939],[352,940],[354,940],[356,940],[357,941],[355,941],[356,942],[364,942],[370,937],[371,933],[372,931],[376,931],[381,929],[392,927],[412,924]],
    [-20,[417,919],[404,933],[402,939],[397,942],[396,945],[402,947],[412,948],[416,949],[414,949],[405,946],[399,945],[402,945],[410,949],[414,949],[415,949],[415,949],[411,948],[408,946],[402,942],[402,938],[403,932],[412,925]],
  ],
  golfr: [
    [-10,[378,867],[370,867],[369,869],[369,871],[370,873],[370,875],[370,877],[369,880],[368,882],[368,884],[368,886],[368,887],[369,888],[370,888],[371,888],[369,887],[366,884],[362,881],[360,876],[368,870],[373,874]],
    [-10,[376,854],[367,866],[367,870],[367,866],[371,869],[374,871],[375,872],[375,873],[374,872],[373,871],[373,870],[373,869],[373,867],[371,866],[366,863],[365,858],[363,853],[367,850],[369,845],[371,837],[380,821]],
  ],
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
