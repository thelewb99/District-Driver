import {createServer} from "node:http";
import {randomInt} from "node:crypto";
import {WebSocketServer, WebSocket} from "ws";

// Only the two connected drivers know the room. No accounts, chat or saves.
const rooms = new Map(), alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const origin = process.env.GAME_ORIGIN || "https://district-driver.onrender.com";
const server = createServer((req,res)=>{
  res.writeHead(req.url === "/health" ? 200 : 404, {
    "Content-Type":"text/plain", "Cache-Control":"no-store",
    "Access-Control-Allow-Origin":origin
  });
  res.end(req.url === "/health" ? "C2 ready" : "Not found");
});
const sockets = new WebSocketServer({noServer:true, maxPayload:8192, perMessageDeflate:false});
server.on("upgrade",(req,socket,head)=>{
  if(req.url !== "/room" || req.headers.origin !== origin || sockets.clients.size >= 512){
    socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    return;
  }
  sockets.handleUpgrade(req,socket,head,ws=>sockets.emit("connection",ws));
});
function send(ws,msg){
  if(ws?.readyState === WebSocket.OPEN && ws.bufferedAmount<65536) ws.send(JSON.stringify(msg));
}
function reject(ws,reason){
  send(ws,{type:"error",reason});
  ws.close(1008,reason);
}
function newCode(){
  let code;
  do code=Array.from({length:7},()=>alphabet[randomInt(alphabet.length)]).join("");
  while(rooms.has(code));
  return code;
}
const cars=new Set("mustang camaro challenger celica 350z crz e46 tt clk rcz 406 laguna c2 mini escort xk8 mgb corvette r33 m3 alpine vantage golfr rs3 rs4 lc500 m3touring trackhawk trx gt3rs temerario v12vantage f12 812".split(" "));
function build(b){
  if(!b || !cars.has(b.id))return;
  const pick=(map,valid)=>Object.fromEntries(Object.entries(map||{}).slice(0,90).filter(([key,v])=>
    /^[a-z][A-Za-z0-9]{0,29}$/.test(key) && !Object.hasOwn(Object.prototype,key) && valid(v)));
  const mods=pick(b.mods,v=>Number.isInteger(v)&&v>=0&&v<100);
  if(typeof b.mods?.swap==="string" && /^[a-z0-9]{1,16}$/i.test(b.mods.swap)) mods.swap=b.mods.swap;
  mods.tune=pick(b.mods?.tune,v=>Number.isFinite(v)&&v>=.5&&v<=2);
  return {id:b.id, mods,
    colors:pick(b.colors,v=>typeof v==="string" && /^#[0-9a-f]{6}$/i.test(v)),
    fin:pick(b.fin,v=>typeof v==="string" && /^[A-Za-z -]{1,25}$/.test(v))};
}
sockets.on("connection",ws=>{
  ws.alive=true;
  ws.on("pong",()=>{ws.alive=true;});
  ws.on("error",()=>ws.terminate());
  const timer=setTimeout(()=>ws.close(1008,"No entry"),15000);
  let room, last=Date.now(), tokens=40;
  ws.on("message",(raw,binary)=>{
    const now=Date.now();
    tokens=Math.min(40,tokens+(now-last)/50)-1; last=now;
    if(tokens<0 || binary) return reject(ws,"rate");
    let msg;
    try{msg=JSON.parse(raw);}catch{return reject(ws,"invalid");}
    if(!room){
      if(!["create","join"].includes(msg?.type) || !(ws.build=build(msg.build)))return reject(ws,"invalid");
      clearTimeout(timer);
      if(msg.type==="create"){
        room={host:ws,code:newCode()};
        rooms.set(room.code,room);
        send(ws,{type:"waiting",code:room.code});
      }else{
        const target=rooms.get(msg.code);
        if(!target || target.host.readyState!==WebSocket.OPEN) return reject(ws,"missing");
        if(target.guest) return reject(ws,"full");
        room=target;
        room.guest=ws;
        for(const [a,b] of [[ws,room.host],[room.host,ws]])
          send(a,{type:"paired",code:room.code,build:b.build});
      }
      return;
    }
    if(msg?.type!=="rev" || typeof msg.down!=="boolean" || !Number.isFinite(msg.rev)) return reject(ws,"invalid");
    send(ws===room.host?room.guest:room.host,{
      type:"rev",down:msg.down,rev:Math.max(0,Math.min(1,msg.rev)),cut:msg.cut===true
    });
  });
  ws.on("close",()=>{
    clearTimeout(timer);
    if(!room)return;
    if(room.host===ws){
      rooms.delete(room.code);
      send(room.guest,{type:"ended"});
      room.guest?.close(1000);
    }else if(room.guest===ws){
      room.guest=null;
      send(room.host,{type:"waiting",code:room.code});
    }
  });
});
setInterval(()=>{
  for(const ws of sockets.clients){
    if(!ws.alive)ws.terminate();
    else {ws.alive=false;ws.ping();}
  }
},24000).unref();
server.listen(Number(process.env.PORT || 10000),"0.0.0.0",()=>console.log("C2 ready"));
process.on("SIGTERM",()=>{
  server.close();
  for(const ws of sockets.clients)ws.close(1001);
});
