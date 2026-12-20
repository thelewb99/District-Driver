import {fork} from "node:child_process";
import assert from "node:assert/strict";
import {once} from "node:events";
import {WebSocket} from "ws";

const child=fork(new URL("./server.mjs",import.meta.url),{
  env:{...process.env,PORT:"19347",GAME_ORIGIN:"http://localhost:19348"},silent:true
});
const clients=[];
async function open(){
  const client=new WebSocket("ws://127.0.0.1:19347/room",{origin:"http://localhost:19348"});
  clients.push(client);
  await once(client,"open");
  return client;
}
const next=ws=>once(ws,"message").then(([s])=>JSON.parse(String(s)));
const build={id:"mustang",colors:{body:"#cc2200"},mods:{spoiler:1,splitter:2},cash:1800};
const timeout=setTimeout(()=>{child.kill();process.exit(1)},10000);
try{
  await once(child.stdout,"data");
  const a=await open(), b=await open();
  a.send(JSON.stringify({type:"create",build}));
  const {code}=await next(a);
  assert.match(code,/^[A-Z2-9]{7}$/);
  const paired=Promise.all([next(a),next(b)]);
  b.send(JSON.stringify({type:"join",code,build:{...build,id:"mini"}}));
  const [host, guest]=await paired;
  assert.equal(host.build.id,"mini");
  assert.equal(guest.build.id,"mustang");
  assert.equal(guest.build.cash,undefined);
  assert.equal(guest.build.mods.spoiler,1);
  assert.equal(guest.build.colors.body,"#cc2200");
  for(const [p,q] of [[a,b],[b,a]]){
    p.send(JSON.stringify({type:"rev",down:true,rev:.87,cut:false}));
    assert.equal((await next(q)).rev,.87);
  }
  const c=await open();
  c.send(JSON.stringify({type:"join",code,build}));
  assert.equal((await next(c)).reason,"full");
  b.close();
  assert.equal((await next(a)).type,"waiting");
  const d=await open(),again=Promise.all([next(d),next(a)]);
  d.send(JSON.stringify({type:"join",code,build:{
    id:"812",mods:{seats:2,system:2},colors:{seat:"#cb0808",trim:"#eeaa11"}
  }}));
  const [,rejoined]=await again;
  assert.equal(rejoined.build.id,"812");
  assert.equal(rejoined.build.mods.seats,2);
  assert.equal(rejoined.build.mods.system,2);
  assert.deepEqual(rejoined.build.colors,{seat:"#cb0808",trim:"#eeaa11"});
  a.close();
  assert.equal((await next(d)).type,"ended");
  const e=await open();
  e.send(JSON.stringify({type:"join",code,build}));
  assert.equal((await next(e)).reason,"missing");
  console.log("Two-way C2, privacy, room capacity, rejoin and expiry passed.");
}finally{
  clearTimeout(timeout);
  for(const ws of clients)ws.terminate();
  child.kill();
}
