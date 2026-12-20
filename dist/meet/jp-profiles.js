const p=(firingOrder,bankSequence,displacementL,induction,idleRpm,inGameMaxRpm,exhaustResonances,intakeResonances,pulseWidthMs,bankBlend,lowEnd,roughness,highCamRpm)=>({firingOrder,bankSequence,displacementL,induction,idleRpm,inGameMaxRpm,exhaustResonances,intakeResonances,pulseWidthMs,bankBlend,lowEnd,roughness,highCamRpm});
export const JP_ORIGINAL_PROFILES={
 lc500:p(null,'ABBABAAB',4.969,'natural',720,7300,[[125,1.13,.48],[261,1.21,.49],[632,1.1,.30]],[[290,1.1,.32],[640,1.3,.24],[1180,1,.11]],1.88,.34,.73,.1),
 '350z':p([1,2,3,4,5,6],'ABABAB',3.498,'natural',730,6650,[[235,1.4,.53],[420,1.2,.28],[1020,.9,.13]],[[315,1.2,.35],[820,1.3,.16]],1.8,.42,.67,.11),
 celica:p([1,3,4,2],'AAAA',1.796,'natural',860,8250,[[315,1.1,.41],[640,1.2,.24],[1600,1,.20]],[[450,1.2,.34],[1300,1.3,.19]],1.12,0,.38,.13,6200),
 r33:p([1,5,3,6,2,4],'ABABAB',2.568,'twin-turbo',855,8000,[[205,1.2,.52],[530,1.35,.24],[1380,1,.19]],[[390,1.2,.28],[1130,1.3,.16]],1.38,.22,.57,.07),
 crz:p(null,'AAAA',1.5,'natural',800,6500,[[285,1.15,.41],[550,1,.21],[1050,1,.10]],[[380,1.1,.20],[730,1.1,.08]],1.42,0,.36,.06),
 k20:p([1,3,4,2],'AAAA',1.998,'turbo',880,8400,[[345,1.1,.37],[675,1.2,.23],[1920,1,.25]],[[465,1.2,.43],[1510,1.3,.21]],1.02,0,.40,.15,6000),
 jz:p([1,5,3,6,2,4],'ABABAB',2.997,'twin-turbo',790,7200,[[175,1.2,.55],[460,1.35,.26],[1050,1,.16]],[[340,1.2,.27],[930,1.3,.15]],1.57,.19,.65,.09),
 c2:p(null,'AAAA',1.4,'natural',830,6250,[[267,1.12,.49],[516,1.1,.20],[889,1,.08]],[[335,1.1,.18],[722,1.1,.08]],1.48,0,.42,.06)
};
