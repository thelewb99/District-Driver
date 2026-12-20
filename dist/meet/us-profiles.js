const V8=[90,90,90,90,90,90,90,90], GM=[1,8,7,2,6,5,4,3], ODD=[1,3,5,7];
function p(engine,displacementL,firingOrder,bankA,firingIntervalsDeg,idleRpm,inGameMaxRpm,referenceMaxRpm,exhaustResonances,intakeResonances,bankBlend,pulseWidthMs,lowEnd,roughness){return {engine,displacementL,firingOrder,firingIntervalsDeg,bankSequence:firingOrder.map(c=>bankA.includes(c)?'A':'B').join(''),idleRpm,inGameMaxRpm,referenceMaxRpm,induction:'natural',exhaustResonances,intakeResonances,bankBlend,pulseWidthMs,lowEnd,roughness};}
export const US_ORIGINAL_PROFILES={
 trx:{...p('Ram TRX 6.2 HEMI',6.2,[1,8,4,3,6,5,7,2],ODD,V8,680,6200,6200,[[92,.84,.66],[198,.93,.35],[387,.81,.21]],[[264,.88,.25],[531,.82,.18]],.51,3.21,.92,.27),induction:'supercharged'},
 trackhawk:{...p('Jeep Trackhawk 6.2 HEMI',6.2,[1,8,4,3,6,5,7,2],ODD,V8,715,6200,6200,[[113,.81,.6],[228,.89,.4],[466,.86,.26]],[[296,.91,.25],[621,.89,.2]],.45,2.78,.84,.22),induction:'supercharged'},
 mustang:p('Ford Windsor 289 4V A-code',4.7,[1,5,4,2,6,3,7,8],[1,2,3,4],V8,670,5500,null,[[112,.82,.58],[237,.91,.31],[419,.78,.14]],[[268,.86,.23],[576,.74,.16]],.63,3.6,.86,.43),
 camaro:p('Chevrolet LS7 Z/28',7,GM,ODD,V8,730,7000,7000,[[98,.87,.57],[220,.87,.39],[463,.91,.23]],[[309,.84,.26],[664,.85,.18]],.57,2.6,.91,.27),
 challenger:p('Chrysler 3.5 HO 60-degree SOHC V6',3.5,[1,2,3,4,5,6],[1,3,5],[120,120,120,120,120,120],720,6500,6800,[[144,.80,.39],[297,.94,.40],[514,.73,.18]],[[333,.87,.32],[711,.78,.17]],.38,3,.66,.16),
 corvette:p('Chevrolet LS3 Corvette C6 430 hp stock exhaust',6.2,GM,ODD,V8,680,6600,6600,[[125,.82,.52],[256,.86,.31],[473,.72,.14]],[[292,.73,.25],[619,.71,.12]],.49,3,.79,.19),
 ls:p('Chevrolet LS3 6.2 swap',6.2,GM,ODD,V8,725,6600,6600,[[123,.86,.55],[271,.90,.35],[482,.84,.20]],[[311,.86,.27],[652,.74,.15]],.53,2.85,.82,.23),
 s85:p('BMW S85 5.0 90-degree V10 swap',5,[1,6,5,10,2,7,3,8,4,9],[1,2,3,4,5],[90,54,90,54,90,54,90,54,90,54],910,8250,8250,[[164,.81,.33],[352,.95,.44],[677,.92,.26]],[[422,.85,.31],[884,.81,.22]],.43,2.2,.63,.16),
};
