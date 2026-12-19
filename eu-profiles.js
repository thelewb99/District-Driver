/**
 * Revline original-by-design engine profiles. No third-party sound assets.
 * RPM comes from Revline engine.js at 17a6277e, not always factory redline.
 * Resonance triples are [Hz, Q, linear relative gain] for weighted parallel
 * bands atop the pulse body. Tuned by design, not measured vehicle IRs.
 * Relabel gain as dB only after 20*log10(gain); see notes for provenance.
 * firingOrder=null uses the equally spaced I4 acoustic model, not a claim
 * about the engine's workshop numbering. bankSequence is in firing order.
 */
const profile = (id, label, layout, displacementL, idleRpm, inGameMaxRpm,
  induction, firingOrder, bankSequence, exhaustResonances, intakeResonances,
  pulseWidthMs, bankBlend, lowEnd, roughness, topEndHz, note) =>
  Object.freeze({ id,label,layout,displacementL,idleRpm,inGameMaxRpm,
    induction,firingOrder: firingOrder && Object.freeze(firingOrder),bankSequence,
    firingIntervalsDeg: Object.freeze([...bankSequence].map(() => 720 / bankSequence.length)),
    exhaustResonances: Object.freeze(exhaustResonances.map(Object.freeze)),
    intakeResonances: Object.freeze(intakeResonances.map(Object.freeze)),
    pulseWidthMs,bankBlend,lowEnd,roughness,topEndHz,note });

export const EU_ORIGINAL_PROFILES = Object.freeze({
  e46: profile('e46','BMW E46 330Ci M54B30','I6',3,710,6500,'natural',
    [1,5,3,6,2,4],'ABABAB',[[110,.85,.65],[224,1.08,.58],[410,1.16,.19]],[[205,.96,.20],[425,1.12,.17],[722,1.04,.07]],
    2.30,.43,.72,.07,1940,
    'Two alternating three-cylinder collector groups; smooth 3x crank order, warm midrange. Airbox rises with load, stays sweet rather than S54 rasp.'),
  m3: profile('m3','BMW E92 M3 S65B40','V8',4,840,8400,'natural',
    [1,5,4,8,7,2,6,3],'ABAB BABA'.replaceAll(' ',''),[[118,.92,.53],[265,1.07,.60],[506,1.12,.22]],[[242,1.08,.18],[510,1.16,.25],[815,1.12,.10]],
    1.85,.36,.66,.12,2450,
    'Separate cross-plane banks; fast-edged S65 induction bark under high load, with a dark exhaust bed through 8400 rather than treble whine.'),
  tt: profile('tt','Audi TT 8J 2.0 TFSI','I4',2,780,6700,'turbo',
    null,'AAAA',[[103,.88,.68],[193,1.17,.52],[333,1.25,.15]],[[184,1.08,.17],[363,1.15,.13],[682,.94,.06]],
    2.50,.50,.76,.09,1680,
    'Even I4 with round, damped exhaust. Soft pressure-linked turbine whoosh, not a permanent RPM whistle; quiet on neutral free rev.'),
  mini: profile('mini','MINI Cooper S F56 2.0','I4',2,790,6750,'turbo',
    null,'AAAA',[[115,.90,.55],[225,1.13,.63],[390,1.22,.19]],[[200,.98,.19],[392,1.11,.17],[717,1.05,.07]],
    2.20,.50,.69,.11,1830,
    'Short, brighter exhaust bark over a dark body. Restrained twin-scroll air transient on throttle release; no R53 blower in a stock F56.'),
  escort: profile('escort','Ford Escort Mk4 XR3i CVH','I4',1.6,880,6500,'natural',
    [1,3,4,2],'AAAA',[[97,.83,.55],[207,1.16,.58],[357,1.29,.26]],[[188,.90,.15],[322,1.05,.18],[628,.99,.08]],
    2.05,.50,.64,.17,1750,
    'Dry, lightly irregular low-load pulse edge and compact resonator; modest mechanical texture around idle that recedes under load. No boost.'),
  alpine: profile('alpine','Alpine A110 1.8T','I4',1.8,810,6800,'turbo',
    null,'AAAA',[[126,.86,.32],[258,1.11,.66],[475,1.10,.49]],[[220,.95,.20],[475,1.15,.24],[788,1.08,.09]],
    2.14,.50,.71,.10,1890,
    'Warm remaining fundamental into a short bright rear exhaust attack, audible near-engine air under boost, short gentle DCT load cut. Sport-exhaust character can increase with fitted exhaust, not constant stock crackle.'),
  vantage: profile('vantage','Aston Martin V8 Vantage 4.3','V8',4.3,790,7350,'natural',
    [1,5,4,2,6,3,7,8],'ABAABABB',[[83,.84,.77],[162,1.05,.54],[316,1.16,.22]],[[176,.90,.13],[347,1.09,.17],[644,1.06,.07]],
    2.64,.32,.91,.15,1900,
    'Deep, dry twin-bank exhaust; open a second broad exhaust path progressively with load and upper mid-range. No 2018 twin-turbo tone. Real manual maximum 7300 rpm; game value retained.'),
  clk: profile('clk','Mercedes-Benz CLK320 M112','V6',3.2,690,6200,'natural',
    [1,4,3,6,2,5],'ABABAB',[[97,.82,.73],[185,1.05,.52],[338,1.14,.13]],[[164,.88,.15],[325,1.03,.13],[602,.91,.05]],
    2.70,.45,.82,.06,1615,
    'Even-fire alternating banks, quiet luxury exhaust, stay darker and less upper-mid-forward than VQ.'),
  rcz: profile('rcz','Peugeot RCZ THP 200','I4',1.6,805,6750,'turbo',
    null,'AAAA',[[107,.86,.58],[214,1.13,.61],[364,1.19,.18]],[[183,1.0,.16],[392,1.19,.24],[651,.95,.07]],
    2.15,.50,.68,.09,1800,
    'Muted small-four exhaust and modest boost. Slight intake resonance under load; keep it darker and smaller than Alpine.'),
  '406': profile('406','Peugeot 406 Coupe ES9 3.0','V6',2.95,730,6600,'natural',
    [1,6,3,5,2,4],'ABABAB',[[97,.88,.64],[204,1.12,.58],[363,1.22,.20]],[[171,.94,.15],[370,1.04,.13],[679,1.01,.06]],
    2.35,.42,.75,.10,1750,
    'Game 3.0 V6 with alternate bank feel and a little sharper load attack than the Mercedes; ES9J4S order references the documented later variant.'),
  laguna: profile('laguna','Renault Laguna Coupe 2.0T F4RT','I4',2,770,6500,'turbo',
    null,'AAAA',[[92,.83,.73],[178,1.04,.55],[307,1.17,.16]],[[163,.89,.17],[339,1.07,.15],[601,.93,.05]],
    2.55,.50,.81,.08,1580,
    'Quiet mature broad low-mid cabin/exhaust; pressure noise behind the combustion layer, no high turbine whine on stationary revs.'),
  xk8: profile('xk8','Jaguar XK8 4.0 AJ26','V8',4,670,6450,'natural',
    ['A1','B1','A4','A2','B2','A3','B3','B4'],'ABAABABB',[[87,.82,.79],[168,1.02,.54],[300,1.16,.15]],[[163,.87,.15],[316,1.01,.13],[574,.92,.05]],
    2.87,.40,.87,.07,1570,
    'AJ26 cross-plane geometry, smooth low bank balance and more muffled single-path sound than early Vantage. XK8 stock is naturally aspirated; only fitted blower enables whine.'),
  mgb: profile('mgb','MGB 1.8 B-series','I4',1.8,900,5650,'natural',
    [1,3,4,2],'AAAA',[[91,.84,.70],[176,1.13,.62],[294,1.16,.15]],[[148,.92,.16],[286,1.00,.17],[520,.94,.06]],
    2.85,.50,.81,.18,1480,
    'Old pushrod/carb feel: soft heavy pulse and a little slow idle variation with resonant body; lower frequency ceiling than Escort. Conventional firing order, unverified exact game year.'),
});

export default EU_ORIGINAL_PROFILES;
