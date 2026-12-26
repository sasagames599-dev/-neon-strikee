const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express(), server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static(__dirname));
const rooms = new Map(), MAX_PLAYERS = 20;
function roomState(room){return [...(rooms.get(room)||new Map()).values()];}
io.on('connection', socket => {
 let roomName=null, player=null;
 socket.on('join', data => {
  roomName=String(data.room||'room1').slice(0,18);
  if(!rooms.has(roomName))rooms.set(roomName,new Map());
  const room=rooms.get(roomName);
  if(room.size>=MAX_PLAYERS){socket.emit('full');socket.disconnect();return;}
  player={id:socket.id,name:String(data.name||'Player').slice(0,14),x:(Math.random()-.5)*18,z:(Math.random()-.5)*18,yaw:0};
  room.set(socket.id,player);socket.join(roomName);
  io.to(roomName).emit('state',{players:roomState(roomName)});
 });
 socket.on('move',d=>{if(!player)return;player.x=Math.max(-27,Math.min(27,Number(d.x)||0));player.z=Math.max(-27,Math.min(27,Number(d.z)||0));player.yaw=Number(d.yaw)||0;});
 socket.on('shoot',d=>{
  if(!player||!roomName)return;
  const dx=Number(d.dx)||0,dz=Number(d.dz)||0;
  // Server-side arcade hit check: short-range energy-orb tag, not a real-weapon simulation.
  for(const target of roomState(roomName)){
   if(target.id===socket.id)continue;
   const vx=target.x-player.x,vz=target.z-player.z,dist=Math.hypot(vx,vz);
   const dot=(vx*dx+vz*dz)/(dist||1);
   if(dist<15&&dot>.965){io.to(roomName).emit('hit',{owner:socket.id,target:target.id});break;}
  }
 });
 socket.on('disconnect',()=>{if(roomName&&rooms.has(roomName)){rooms.get(roomName).delete(socket.id);io.to(roomName).emit('state',{players:roomState(roomName)});if(!rooms.get(roomName).size)rooms.delete(roomName);}});
});
const port=process.env.PORT||3000;server.listen(port,'0.0.0.0',()=>console.log(`NEON STRIKE running on ${port}`));
