'use strict';
/* ════════════════════════════════════════════════
   UTILS
════════════════════════════════════════════════ */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const rndInt=(a,b)=>Math.floor(rnd(a,b+1));
const dist=(ax,ay,bx,by)=>Math.hypot(bx-ax,by-ay);
const angle=(ax,ay,bx,by)=>Math.atan2(by-ay,bx-ax);
const cirCol=(ax,ay,ar,bx,by,br)=>dist(ax,ay,bx,by)<ar+br;
const fmt=n=>n.toLocaleString('fr-FR');
const pad=n=>String(Math.floor(n)).padStart(2,'0');

const C={cyan:'#00f5ff',magenta:'#ff00c8',lime:'#39ff14',orange:'#ff6b00',
          yellow:'#ffec00',red:'#ff1a4b',purple:'#9d00ff',white:'#e8f4ff',pink:'#ff6ec7'};

function regPoly(ctx,x,y,r,s,rot=0){
  ctx.beginPath();
  for(let i=0;i<=s;i++){const a=rot+(i*Math.PI*2/s);i===0?ctx.moveTo(x+r*Math.cos(a),y+r*Math.sin(a)):ctx.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));}
  ctx.closePath();
}
function starPoly(ctx,x,y,R,r,p,rot=0){
  ctx.beginPath();
  for(let i=0;i<p*2;i++){const a=rot+(i*Math.PI/p);const ri=i%2===0?R:r;i===0?ctx.moveTo(x+ri*Math.cos(a),y+ri*Math.sin(a)):ctx.lineTo(x+ri*Math.cos(a),y+ri*Math.sin(a));}
  ctx.closePath();
}

const LS_HS='neonDevil_hs';
function loadHS(){try{return parseInt(localStorage.getItem(LS_HS)||'0',10);}catch{return 0;}}
function saveHS(s){try{localStorage.setItem(LS_HS,String(s));}catch{}}

function edgeSpawn(W,H,m=50){
  const s=rndInt(0,3);
  if(s===0)return{x:rnd(0,W),y:-m};
  if(s===1)return{x:W+m,y:rnd(0,H)};
  if(s===2)return{x:rnd(0,W),y:H+m};
  return{x:-m,y:rnd(0,H)};
}

/* ════════════════════════════════════════════════
   AUDIO  (Web Audio API – 100% procédural)
════════════════════════════════════════════════ */
class AudioManager{
  constructor(){this.ctx=null;this.master=null;this.bgGain=null;this.sfxGain=null;
    this.muted=false;this._bgOn=false;this._ready=false;}
  init(){
    if(this._ready)return;
    try{
      this.ctx=new(window.AudioContext||window.webkitAudioContext)();
      this.master=this.ctx.createGain();this.master.gain.value=.7;this.master.connect(this.ctx.destination);
      this.bgGain=this.ctx.createGain();this.bgGain.gain.value=.16;this.bgGain.connect(this.master);
      this.sfxGain=this.ctx.createGain();this.sfxGain.gain.value=1;this.sfxGain.connect(this.master);
      this._ready=true;
    }catch(e){}
  }
  get now(){return this._ready?this.ctx.currentTime:0;}
  _osc(type,f,t,dur,g=.3,f2=null,g2=0){
    if(!this._ready||this.muted)return;
    const o=this.ctx.createOscillator(),gn=this.ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);
    if(f2!==null)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
    gn.gain.setValueAtTime(g,t);gn.gain.exponentialRampToValueAtTime(Math.max(g2,.0001),t+dur);
    o.connect(gn);gn.connect(this.sfxGain);o.start(t);o.stop(t+dur+.05);
  }
  _noise(t,dur,g=.15,fType='lowpass',fFreq=1000){
    if(!this._ready||this.muted)return;
    const buf=this.ctx.createBuffer(1,Math.floor(this.ctx.sampleRate*dur),this.ctx.sampleRate);
    const d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const src=this.ctx.createBufferSource();src.buffer=buf;
    const f=this.ctx.createBiquadFilter();f.type=fType;f.frequency.value=fFreq;
    const gn=this.ctx.createGain();gn.gain.setValueAtTime(g,t);gn.gain.exponentialRampToValueAtTime(.0001,t+dur);
    src.connect(f);f.connect(gn);gn.connect(this.sfxGain);src.start(t);
  }
  playShoot(){const t=this.now;this._osc('sawtooth',900,t,.08,.16,400);this._osc('square',1200,t,.05,.08,800);}
  playHit(){const t=this.now;this._osc('sine',350,t,.12,.2,200);this._noise(t,.08,.1,'highpass',3000);}
  playExplode(){const t=this.now;this._noise(t,.5,.3,'lowpass',500);this._osc('sine',100,t,.4,.25,40);}
  playPlayerHit(){const t=this.now;this._noise(t,.3,.4,'lowpass',400);this._osc('sawtooth',200,t,.25,.3,80);}
  playLevelUp(){const t=this.now;[523,659,784,1047].forEach((f,i)=>this._osc('sine',f,t+i*.12,.3,.32,f*1.2));}
  playCombo(){const t=this.now;this._osc('sine',660,t,.08,.22,880);this._osc('triangle',880,t+.04,.08,.15,1100);}
  playSpawn(){const t=this.now;this._osc('square',150,t,.15,.1,80);}
  playPowerup(){const t=this.now;[440,550,660,880,1100].forEach((f,i)=>this._osc('sine',f,t+i*.06,.15,.25));}
  playGameOver(){const t=this.now;this._osc('sawtooth',220,t,.6,.3,110);this._osc('sine',110,t+.1,.8,.35,55);}
  playBoss(){const t=this.now;this._osc('sawtooth',55,t,1,.5,110);this._osc('square',110,t+.2,.8,.3,220);}
  toggleMute(){
    if(!this._ready)return false;
    this.muted=!this.muted;
    this.master.gain.value=this.muted?0:.7;
    return this.muted;
  }
  startBg(){
    if(!this._ready||this._bgOn)return;
    this._bgOn=true;this._scheduleBg();
  }
  stopBg(){this._bgOn=false;}
  setIntensity(lvl){
    if(!this._ready)return;
    this.bgGain.gain.linearRampToValueAtTime(Math.min(.16+(lvl-1)*.018,.32),this.ctx.currentTime+1);
  }
  _scheduleBg(){
    if(!this._ready||!this._bgOn||this.muted)return;
    const t=this.ctx.currentTime,bpm=128,beat=60/bpm,bars=8,barLen=beat*4,total=bars*barLen;
    // Bass
    [55,55,65.41,55,61.74,55,65.41,61.74].forEach((f,bar)=>{
      const bs=t+bar*barLen,o=this.ctx.createOscillator(),g=this.ctx.createGain();
      o.type='sawtooth';o.frequency.value=f;
      g.gain.setValueAtTime(0,bs);g.gain.linearRampToValueAtTime(.26,bs+.05);
      g.gain.setValueAtTime(.26,bs+barLen-.1);g.gain.linearRampToValueAtTime(0,bs+barLen);
      o.connect(g);g.connect(this.bgGain);o.start(bs);o.stop(bs+barLen);
    });
    // Melody
    [0,4,7,12,0,4,7,12,2,5,9,14,2,5,9,14].forEach((semi,i)=>{
      const ns=t+i*beat*2;if(ns>=t+total)return;
      const f=220*Math.pow(2,semi/12),o=this.ctx.createOscillator(),g=this.ctx.createGain();
      o.type='triangle';o.frequency.value=f;
      g.gain.setValueAtTime(0,ns);g.gain.linearRampToValueAtTime(.1,ns+.02);
      g.gain.exponentialRampToValueAtTime(.0001,ns+beat*1.8);
      o.connect(g);g.connect(this.bgGain);o.start(ns);o.stop(ns+beat*2);
    });
    // Kick
    for(let bar=0;bar<bars;bar++){
      [0,1,2,3].forEach(b=>{
        const ks=t+bar*barLen+b*beat,o=this.ctx.createOscillator(),g=this.ctx.createGain();
        o.type='sine';o.frequency.setValueAtTime(150,ks);o.frequency.exponentialRampToValueAtTime(40,ks+.15);
        g.gain.setValueAtTime(.4,ks);g.gain.exponentialRampToValueAtTime(.0001,ks+.25);
        o.connect(g);g.connect(this.bgGain);o.start(ks);o.stop(ks+.3);
      });
    }
    setTimeout(()=>{if(this._bgOn&&!this.muted)this._scheduleBg();},(total-.5)*1000);
  }
}

/* ════════════════════════════════════════════════
   PARTICLES
════════════════════════════════════════════════ */
class Particle{
  constructor(o){
    Object.assign(this,{vx:0,vy:0,life:1,decay:.02,size:3,sizeDecay:0,alpha:1,
      rotation:0,spin:0,gravity:0,drag:.98,color:C.cyan,type:'spark',
      text:'',textSize:16,radius:0,maxRadius:80,lineWidth:2,dead:false},o);
    this.maxLife=this.life;
  }
  update(dt){
    this.vx*=this.drag;this.vy*=this.drag;
    this.vy+=this.gravity*dt*60;
    this.x+=this.vx*dt*60;this.y+=this.vy*dt*60;
    this.rotation+=this.spin;
    if(this.type==='ring'||this.type==='shock')this.radius+=(this.maxRadius-this.radius)*.15;
    this.life-=this.decay*dt*60;
    this.size=Math.max(0,this.size-this.sizeDecay*dt*60);
    if(this.life<=0||this.size<.1)this.dead=true;
  }
  draw(ctx){
    if(this.dead)return;
    const t=this.life/this.maxLife;
    ctx.save();ctx.globalAlpha=clamp(t*this.alpha,0,1);
    switch(this.type){
      case'spark':
        ctx.shadowColor=this.color;ctx.shadowBlur=8;
        ctx.strokeStyle=this.color;ctx.lineWidth=clamp(this.size*.5,.5,3);
        ctx.beginPath();ctx.moveTo(this.x,this.y);
        ctx.lineTo(this.x-this.vx*4,this.y-this.vy*4);ctx.stroke();break;
      case'debris':
        ctx.translate(this.x,this.y);ctx.rotate(this.rotation);
        ctx.shadowColor=this.color;ctx.shadowBlur=6;
        ctx.fillStyle=this.color;ctx.fillRect(-this.size/2,-this.size/2,this.size,this.size);break;
      case'smoke':{
        const g=ctx.createRadialGradient(this.x,this.y,0,this.x,this.y,this.size);
        g.addColorStop(0,this.color+Math.floor(t*70).toString(16).padStart(2,'0'));
        g.addColorStop(1,'transparent');
        ctx.fillStyle=g;ctx.beginPath();ctx.arc(this.x,this.y,this.size,0,Math.PI*2);ctx.fill();break;}
      case'trail':
        ctx.shadowColor=this.color;ctx.shadowBlur=10;ctx.fillStyle=this.color;
        ctx.beginPath();ctx.arc(this.x,this.y,this.size*t,0,Math.PI*2);ctx.fill();break;
      case'ring':case'shock':
        ctx.strokeStyle=this.color;ctx.lineWidth=this.lineWidth*t;
        ctx.shadowColor=this.color;ctx.shadowBlur=14;
        ctx.beginPath();ctx.arc(this.x,this.y,this.radius,0,Math.PI*2);ctx.stroke();break;
      case'text':
        ctx.font=`bold ${this.textSize}px 'Orbitron',monospace`;
        ctx.fillStyle=this.color;ctx.shadowColor=this.color;ctx.shadowBlur=12;
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(this.text,this.x,this.y+(1-t)*-32);break;
    }
    ctx.restore();
  }
}

class ParticleSystem{
  constructor(){this.list=[];}
  add(o){this.list.push(new Particle(o));}
  explode(x,y,color,n=20,r=5){
    for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=rnd(2,8);
      this.add({type:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,color,size:rnd(1.5,r*.6),life:rnd(.5,1),decay:rnd(.015,.035),drag:.94});}
    for(let i=0;i<Math.floor(n*.5);i++){const a=Math.random()*Math.PI*2,s=rnd(1,5);
      this.add({type:'debris',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,color,size:rnd(2,r),life:rnd(.6,1.2),decay:.012,spin:rnd(-.2,.2),gravity:.05,drag:.96});}
    this.add({type:'shock',x,y,color,radius:4,maxRadius:r*12,lineWidth:2,life:1,decay:.025});
  }
  playerHit(x,y){
    for(let i=0;i<16;i++){const a=Math.random()*Math.PI*2,s=rnd(3,10);
      this.add({type:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,color:C.red,size:rnd(2,4),life:rnd(.4,.9),decay:.025,drag:.95});}
    this.add({type:'ring',x,y,color:C.red,radius:5,maxRadius:60,lineWidth:3,life:1,decay:.04});
  }
  text(x,y,str,color=C.cyan,size=17){
    this.add({type:'text',x,y,text:str,color,textSize:size,life:1.5,decay:.018,vx:rnd(-.3,.3),vy:-.6,drag:.99});
  }
  trail(x,y,color){
    this.add({type:'trail',x,y,vx:rnd(-.4,.4),vy:rnd(-.4,.4),color,size:rnd(2,4),life:rnd(.2,.5),decay:.04,drag:.97});
  }
  levelBurst(x,y){
    const cols=[C.cyan,C.lime,C.magenta,C.yellow];
    for(let i=0;i<60;i++){const a=(i/60)*Math.PI*2,s=rnd(3,12),c=cols[i%4];
      this.add({type:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,color:c,size:rnd(2,6),life:rnd(.8,1.6),decay:.012,drag:.93});}
    [35,65,95].forEach((mr,i)=>this.add({type:'ring',x,y,color:cols[i%4],radius:5,maxRadius:mr,lineWidth:3,life:1,decay:.02-i*.003}));
  }
  powerupPickup(x,y,color){
    for(let i=0;i<20;i++){const a=Math.random()*Math.PI*2,s=rnd(1,6);
      this.add({type:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,color,size:rnd(2,4),life:rnd(.6,1.2),decay:.02,drag:.95});}
    this.add({type:'ring',x,y,color,radius:5,maxRadius:50,lineWidth:3,life:1,decay:.04});
  }
  impact(x,y,color){
    for(let i=0;i<6;i++){const a=Math.random()*Math.PI*2,s=rnd(1,4);
      this.add({type:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,color,size:rnd(1,3),life:rnd(.2,.5),decay:.04,drag:.93});}
  }
  update(dt){for(let i=this.list.length-1;i>=0;i--){this.list[i].update(dt);if(this.list[i].dead)this.list.splice(i,1);}}
  draw(ctx){for(const p of this.list)p.draw(ctx);}
  clear(){this.list=[];}
}

/* ════════════════════════════════════════════════
   PROJECTILE
════════════════════════════════════════════════ */
class Projectile{
  constructor(x,y,vx,vy,owner,color,radius,len,dmg,maxAge){
    this.x=x;this.y=y;this.vx=vx;this.vy=vy;
    this.owner=owner;this.color=color;this.radius=radius;this.length=len;
    this.damage=dmg;this.maxAge=maxAge||2;
    this.dead=false;this.age=0;this.trail=[];this.maxTrail=6;
  }
  update(dt,W,H){
    this.age+=dt;
    this.trail.push({x:this.x,y:this.y});
    if(this.trail.length>this.maxTrail)this.trail.shift();
    this.x+=this.vx*dt;this.y+=this.vy*dt;
    if(this.x<-60||this.x>W+60||this.y<-60||this.y>H+60||this.age>this.maxAge)this.dead=true;
  }
  draw(ctx){
    if(this.dead)return;
    const a=Math.atan2(this.vy,this.vx);
    ctx.save();
    // Trail
    if(this.trail.length>1){
      ctx.beginPath();ctx.moveTo(this.trail[0].x,this.trail[0].y);
      for(let i=1;i<this.trail.length;i++)ctx.lineTo(this.trail[i].x,this.trail[i].y);
      ctx.strokeStyle=this.color+'44';ctx.lineWidth=this.radius*.6;ctx.lineCap='round';
      ctx.shadowColor=this.color;ctx.shadowBlur=6;ctx.stroke();
    }
    // Beam
    const tx=this.x-Math.cos(a)*this.length,ty=this.y-Math.sin(a)*this.length;
    const g=ctx.createLinearGradient(tx,ty,this.x,this.y);
    g.addColorStop(0,'transparent');g.addColorStop(.6,this.color+'aa');g.addColorStop(1,'#ffffff');
    ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(this.x,this.y);
    ctx.strokeStyle=g;ctx.lineWidth=this.radius*1.2;ctx.lineCap='round';
    ctx.shadowColor=this.color;ctx.shadowBlur=16;ctx.stroke();
    // Core
    const rg=ctx.createRadialGradient(this.x,this.y,0,this.x,this.y,this.radius*2);
    rg.addColorStop(0,'#ffffff');rg.addColorStop(.4,this.color);rg.addColorStop(1,'transparent');
    ctx.beginPath();ctx.arc(this.x,this.y,this.radius*2,0,Math.PI*2);
    ctx.fillStyle=rg;ctx.shadowBlur=20;ctx.fill();
    ctx.restore();
  }
}

function mkPlayerProj(x,y,ang,pu){
  const spd=pu.rapidFire>0?900:750;
  return new Projectile(x,y,Math.cos(ang)*spd,Math.sin(ang)*spd,'player',
    pu.spreadShot>0?C.lime:C.cyan,pu.rapidFire>0?3:4,22,pu.rapidFire>0?.75:1,2);
}
function mkEnemyProj(x,y,tx,ty,spd){
  const a=angle(x,y,tx,ty);
  return new Projectile(x,y,Math.cos(a)*spd,Math.sin(a)*spd,'enemy',C.red,5,14,1,3.5);
}

/* ════════════════════════════════════════════════
   ENEMY
════════════════════════════════════════════════ */
const ECFG={
  circle:  {color:C.magenta,hp:1, score:10, r:14,spd:90},
  triangle:{color:C.orange, hp:2, score:20, r:16,spd:120},
  square:  {color:C.lime,   hp:3, score:30, r:18,spd:70},
  star:    {color:C.yellow, hp:2, score:25, r:15,spd:140},
  hexagon: {color:C.cyan,   hp:4, score:40, r:20,spd:60},
  spiral:  {color:C.purple, hp:2, score:35, r:16,spd:110},
  drone:   {color:C.pink,   hp:1, score:15, r:12,spd:170},
  boss:    {color:C.red,    hp:30,score:500,r:48,spd:50},
};
const ETYPES=['circle','triangle','square','star','hexagon','spiral','drone','boss'];

class Enemy{
  constructor(x,y,type,level){
    const c=ECFG[type]||ECFG.circle;
    this.x=x;this.y=y;this.type=type;this.level=level||1;
    const sc=1+(this.level-1)*.12;
    this.maxHP=Math.ceil(c.hp*sc);this.hp=this.maxHP;
    this.score=Math.floor(c.score*sc);
    this.radius=c.r+(this.level-1)*.5;
    this.color=c.color;
    this.speed=c.spd*(1+(this.level-1)*.08);
    this.dead=false;this.age=0;this.rot=0;this.rotSpd=rnd(-.04,.04);
    this.hitFlash=0;this.invincible=0;this.spawnFlash=1;
    this.vx=0;this.vy=0;this.shootCD=0;
    this.shootInt=this._shootInt();
    this.pat=this._pat();this.patT=0;
    if(type==='boss'){this.rotSpd=.015;this.phase2=false;this.shieldAngle=0;this.shields=3;}
  }
  _shootInt(){return{drone:1.2,spiral:1.8,boss:.6,hexagon:2.5}[this.type]||999;}
  _pat(){return{star:'zigzag',spiral:'orbit',drone:'swarm',boss:'boss'}[this.type]||'direct';}
  update(dt,px,py,W,H,projs){
    this.age+=dt;this.rot+=this.rotSpd;
    this.hitFlash=Math.max(0,this.hitFlash-dt*6);
    this.invincible=Math.max(0,this.invincible-dt);
    this.spawnFlash=Math.max(0,this.spawnFlash-dt*3);
    this._move(dt,px,py,W,H);
    if(this.shootInt<99){
      this.shootCD-=dt;
      if(this.shootCD<=0){this.shootCD=this.shootInt;this._shoot(px,py,projs);}
    }
    if(this.type==='boss'){
      this.shieldAngle+=.04;
      if(!this.phase2&&this.hp<=this.maxHP/2){this.phase2=true;this.speed*=1.5;this.shootInt*=.5;}
    }
  }
  _move(dt,px,py,W,H){
    const a=angle(this.x,this.y,px,py);
    switch(this.pat){
      case'direct':this.vx=Math.cos(a)*this.speed;this.vy=Math.sin(a)*this.speed;break;
      case'zigzag':{this.patT+=dt;const z=Math.sin(this.patT*4)*1.8,p=a+Math.PI/2;
        this.vx=Math.cos(a)*this.speed+Math.cos(p)*this.speed*z;
        this.vy=Math.sin(a)*this.speed+Math.sin(p)*this.speed*z;break;}
      case'orbit':{const d=dist(this.x,this.y,px,py);
        if(d>220){this.vx=Math.cos(a)*this.speed;this.vy=Math.sin(a)*this.speed;}
        else{const tg=a+Math.PI/2;this.vx=Math.cos(tg)*this.speed;this.vy=Math.sin(tg)*this.speed;}break;}
      case'swarm':{const sa=a+Math.sin(this.age*3)*.4;
        this.vx=Math.cos(sa)*this.speed;this.vy=Math.sin(sa)*this.speed;break;}
      case'boss':{this.patT+=dt;const oa=this.patT*.4,cx=W/2,cy=H/2;
        const tx=cx+Math.cos(oa)*W*.28,ty=cy+Math.sin(oa)*H*.28;
        const ta=angle(this.x,this.y,tx,ty);
        this.vx=Math.cos(ta)*this.speed;this.vy=Math.sin(ta)*this.speed;break;}
    }
    this.x+=this.vx*dt;this.y+=this.vy*dt;
  }
  _shoot(px,py,projs){
    if(!projs)return;
    if(this.type==='boss'){
      const n=this.phase2?12:8;
      for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2;projs.push(mkEnemyProj(this.x,this.y,this.x+Math.cos(a),this.y+Math.sin(a),220));}
    }else{
      projs.push(mkEnemyProj(this.x,this.y,px,py,280+this.level*10));
    }
  }
  takeDamage(d){
    if(this.invincible>0)return false;
    this.hp-=d;this.hitFlash=1;this.invincible=.08;
    if(this.hp<=0){this.hp=0;this.dead=true;return true;}
    return false;
  }
  draw(ctx){
    if(this.dead)return;
    ctx.save();ctx.translate(this.x,this.y);
    const flash=this.hitFlash;
    const pulse=.7+.3*Math.sin(this.age*4);
    ctx.shadowColor=flash>.5?'#ffffff':this.color;
    ctx.shadowBlur=15*pulse+flash*20;
    ctx.globalAlpha=this.spawnFlash>.0?(.3+.7*(1-this.spawnFlash)):1;
    const col=flash>.5?'#ffffff':this.color;
    ctx.rotate(this.rot);
    switch(this.type){
      case'circle':this._dCircle(ctx,col);break;
      case'triangle':this._dTri(ctx,col);break;
      case'square':this._dSq(ctx,col);break;
      case'star':this._dStar(ctx,col);break;
      case'hexagon':this._dHex(ctx,col);break;
      case'spiral':this._dSpiral(ctx,col);break;
      case'drone':this._dDrone(ctx,col);break;
      case'boss':this._dBoss(ctx,col);break;
    }
    if(this.maxHP>1){ctx.rotate(-this.rot);this._dHP(ctx);}
    ctx.restore();
  }
  _dCircle(ctx,col){const r=this.radius;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();
    const g=ctx.createRadialGradient(0,0,0,0,0,r*.8);g.addColorStop(0,col+'cc');g.addColorStop(1,col+'22');
    ctx.fillStyle=g;ctx.fill();}
  _dTri(ctx,col){const r=this.radius;
    regPoly(ctx,0,0,r,3,-Math.PI/2);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();
    const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col+'aa');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fill();}
  _dSq(ctx,col){const r=this.radius;
    regPoly(ctx,0,0,r,4,Math.PI/4);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();
    const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col+'aa');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fill();}
  _dStar(ctx,col){const r=this.radius;
    starPoly(ctx,0,0,r,r*.45,5,-Math.PI/2);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();
    const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col+'cc');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fill();}
  _dHex(ctx,col){const r=this.radius;
    regPoly(ctx,0,0,r,6);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();
    const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col+'aa');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fill();
    ctx.beginPath();ctx.arc(0,0,r*.2*(1+.15*Math.sin(this.age*5)),0,Math.PI*2);ctx.fillStyle=col+'cc';ctx.fill();}
  _dSpiral(ctx,col){const r=this.radius;
    ctx.beginPath();for(let i=0;i<=80;i++){const t=i/80,a=t*2.5*Math.PI*2,d=t*r;
      i===0?ctx.moveTo(Math.cos(a)*d,Math.sin(a)*d):ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);}
    ctx.strokeStyle=col;ctx.lineWidth=2;ctx.lineCap='round';ctx.stroke();}
  _dDrone(ctx,col){const r=this.radius;
    ctx.beginPath();ctx.arc(0,0,r*.55,0,Math.PI*2);ctx.fillStyle=col+'cc';ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.fill();ctx.stroke();
    for(let i=0;i<4;i++){const a=(i/4)*Math.PI*2+this.age*2;
      ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(r*.55,0);ctx.lineTo(r,0);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(r,0,3,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.restore();}}
  _dBoss(ctx,col){
    const r=this.radius,ec=this.phase2?C.orange:col;
    // Rings
    for(let i=0;i<3;i++){ctx.save();ctx.rotate(this.age*(.6-i*.15)*(i%2===0?1:-1));
      ctx.beginPath();for(let j=0;j<6;j++){const a=(j/6)*Math.PI*2;ctx.arc(0,0,r+10+i*10,a,a+Math.PI/6);}
      ctx.strokeStyle=ec;ctx.lineWidth=3;ctx.stroke();ctx.restore();}
    // Body
    regPoly(ctx,0,0,r,8);
    const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,ec+'ee');g.addColorStop(.6,ec+'55');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=ec;ctx.lineWidth=3;ctx.stroke();
    // Eye
    ctx.beginPath();ctx.arc(0,0,r*.28*(1+.12*Math.sin(this.age*6)),0,Math.PI*2);
    ctx.fillStyle=ec;ctx.shadowColor=ec;ctx.shadowBlur=20;ctx.fill();
    // Shields
    if(this.shields>0){ctx.save();ctx.rotate(this.shieldAngle);
      for(let i=0;i<this.shields;i++){const sa=(i/this.shields)*Math.PI*2,sx=Math.cos(sa)*(r+24),sy=Math.sin(sa)*(r+24);
        ctx.beginPath();ctx.arc(sx,sy,8,0,Math.PI*2);ctx.fillStyle=C.cyan+'cc';ctx.shadowColor=C.cyan;ctx.shadowBlur=14;ctx.fill();}
      ctx.restore();}}
  _dHP(ctx){
    const bw=this.radius*2+4,bh=4,bx=-bw/2,by=-(this.radius+12),pct=this.hp/this.maxHP;
    ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(bx-1,by-1,bw+2,bh+2);
    const bc=pct>.6?this.color:pct>.3?C.yellow:C.red;
    ctx.fillStyle=bc;ctx.shadowColor=bc;ctx.shadowBlur=5;ctx.fillRect(bx,by,bw*pct,bh);ctx.shadowBlur=0;}
}

const POWERUPS=[
  {id:'rapidFire',label:'RAPID FIRE',color:C.yellow,chance:.08,duration:8},
  {id:'shield',   label:'SHIELD',    color:C.cyan,  chance:.06,duration:6},
  {id:'spreadShot',label:'SPREAD SHOT',color:C.lime,chance:.07,duration:7},
  {id:'slowTime', label:'SLOW TIME', color:C.purple,chance:.05,duration:5},
];
function tryDrop(x,y){
  let cum=0;const r=Math.random();
  for(const p of POWERUPS){cum+=p.chance;if(r<cum)return{...p,x,y,radius:14,age:0,dead:false,rot:0};}
  return null;
}
function buildWave(lvl){
  const n=5+Math.floor(lvl*1.5),types=[];
  const pool=['circle'];
  if(lvl>=2)pool.push('drone');
  if(lvl>=3)pool.push('triangle');
  if(lvl>=4)pool.push('star');
  if(lvl>=5)pool.push('square');
  if(lvl>=6)pool.push('hexagon');
  if(lvl>=7)pool.push('spiral');
  for(let i=0;i<n;i++)types.push(pool[rndInt(0,pool.length-1)]);
  return types;
}

/* ════════════════════════════════════════════════
   PLAYER
════════════════════════════════════════════════ */
const FIRE_CD=.18;
class Player{
  constructor(W,H){
    this.W=W;this.H=H;this.x=W/2;this.y=H/2;
    this.radius=14;this.vx=0;this.vy=0;
    // --- VITESSE MULTIPLIÉE PAR 3 (380 → 1140) ---
    this.speed = 3000; // Vitesse de déplacement x3
    this.friction=.82;this.rot=0;this.targetRot=0;this.fireAng=0;
    this.fireCD=0;this.invincible=0;this.invMax=2;this.blinkT=0;this.visible=true;
    this.dead=false;this.age=0;
    this.pu={rapidFire:0,shield:0,spreadShot:0,slowTime:0};
    this.thrustI=0;this.trail=[];
  }
  resize(W,H){this.W=W;this.H=H;}
  respawn(W,H){
    this.W=W;this.H=H;this.x=W/2;this.y=H/2;
    this.vx=0;this.vy=0;this.invincible=this.invMax;this.blinkT=0;this.dead=false;this.trail=[];
  }
  applyPU(id,dur){this.pu[id]=dur;}
  update(dt,mv,firing,mx,my,enemies,projs){
    this.age+=dt;
    for(const k of Object.keys(this.pu))if(this.pu[k]>0)this.pu[k]=Math.max(0,this.pu[k]-dt);
    if(this.invincible>0){this.invincible-=dt;this.blinkT+=dt;this.visible=Math.floor(this.blinkT*8)%2===0;}
    else this.visible=true;
    // Movement
    this.vx+=mv.dx*this.speed*dt;this.vy+=mv.dy*this.speed*dt;
    this.vx*=Math.pow(this.friction,dt*60);this.vy*=Math.pow(this.friction,dt*60);
    this.x=clamp(this.x+this.vx*dt,this.radius,this.W-this.radius);
    this.y=clamp(this.y+this.vy*dt,this.radius,this.H-this.radius);
    this.thrustI=Math.min(Math.hypot(this.vx,this.vy)/this.speed,1);
    // Rotation – aim at nearest enemy
    let targetX=mx,targetY=my;
    let minD=Infinity;
    for(const e of enemies){if(e.dead)continue;const d=dist(this.x,this.y,e.x,e.y);if(d<minD){minD=d;targetX=e.x;targetY=e.y;}}
    this.targetRot=angle(this.x,this.y,targetX,targetY);
    let dr=this.targetRot-this.rot;
    while(dr>Math.PI)dr-=Math.PI*2;while(dr<-Math.PI)dr+=Math.PI*2;
    this.rot+=dr*Math.min(dt*12,1);
    this.fireAng=this.rot;
    // Trail
    this.trail.push({x:this.x,y:this.y});
    if(this.trail.length>12)this.trail.shift();
    // Fire
    this.fireCD-=dt;
    if(firing&&this.fireCD<=0){
      const cd=this.pu.rapidFire>0?FIRE_CD*.4:FIRE_CD;
      this.fireCD=cd;
      if(this.pu.spreadShot>0){
        for(let i=-1;i<=1;i++)projs.push(mkPlayerProj(this.x,this.y,this.fireAng+i*.22,this.pu));
      }else{
        projs.push(mkPlayerProj(this.x,this.y,this.fireAng,this.pu));
      }
      return true; // fired
    }
    return false;
  }
  takeDamage(){
    if(this.invincible>0||this.pu.shield>0)return false;
    this.invincible=this.invMax;this.blinkT=0;return true;
  }
  draw(ctx){
    if(!this.visible)return;
    ctx.save();
    // Trail
    if(this.trail.length>2){
      ctx.beginPath();ctx.moveTo(this.trail[0].x,this.trail[0].y);
      for(let i=1;i<this.trail.length;i++)ctx.lineTo(this.trail[i].x,this.trail[i].y);
      ctx.strokeStyle=C.cyan+'33';ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke();
    }
    ctx.translate(this.x,this.y);ctx.rotate(this.rot+Math.PI/2);
    // Shield
    if(this.pu.shield>0){
      const sa=.3+.2*Math.sin(this.age*8);
      ctx.beginPath();ctx.arc(0,0,this.radius+10,0,Math.PI*2);
      ctx.strokeStyle=C.cyan;ctx.lineWidth=2;ctx.globalAlpha=sa;ctx.shadowColor=C.cyan;ctx.shadowBlur=20;ctx.stroke();
      ctx.fillStyle=C.cyan;ctx.globalAlpha=sa*.15;ctx.fill();ctx.globalAlpha=1;ctx.shadowBlur=0;
    }
    // Thruster
    if(this.thrustI>.05){
      const tr=6+this.thrustI*10;const tg=ctx.createRadialGradient(0,12,0,0,12,tr);
      tg.addColorStop(0,`rgba(255,107,0,${.7*this.thrustI})`);tg.addColorStop(1,'transparent');
      ctx.fillStyle=tg;ctx.beginPath();ctx.arc(0,12,tr,0,Math.PI*2);ctx.fill();
    }
    // Hull
    ctx.shadowColor=C.cyan;ctx.shadowBlur=16+6*Math.sin(this.age*3);
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(10,6);ctx.lineTo(6,10);ctx.lineTo(0,6);ctx.lineTo(-6,10);ctx.lineTo(-10,6);ctx.closePath();
    const hg=ctx.createLinearGradient(0,-14,0,10);hg.addColorStop(0,'#c0faff');hg.addColorStop(.5,C.cyan);hg.addColorStop(1,'#003050');
    ctx.fillStyle=hg;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();
    // Cockpit
    ctx.beginPath();ctx.ellipse(0,-4,4,6,0,0,Math.PI*2);ctx.fillStyle='rgba(200,255,255,.85)';ctx.shadowColor='#fff';ctx.shadowBlur=10;ctx.fill();
    // Engines
    ctx.shadowBlur=0;
    [-5,5].forEach(x=>{
      ctx.beginPath();ctx.moveTo(x-2,8);ctx.lineTo(x+2,8);ctx.lineTo(x+1.5,13);ctx.lineTo(x-1.5,13);ctx.closePath();
      ctx.fillStyle='#004060';ctx.fill();ctx.strokeStyle=C.orange;ctx.lineWidth=1;ctx.stroke();
    });
    ctx.restore();
  }
}

/* ════════════════════════════════════════════════
   INPUT
════════════════════════════════════════════════ */
class InputManager{
  constructor(canvas){
    this.canvas=canvas;
    this.keys={up:false,down:false,left:false,right:false};
    this.firing=false;this.mouseX=0;this.mouseY=0;
    this.onPause=null;this.onAudioInit=null;this._first=false;
    this._initKB();this._initMouse();this._initDpad();this._initFireBtn();
  }
  _first_interaction(){if(!this._first){this._first=true;if(this.onAudioInit)this.onAudioInit();}}
  _initKB(){
    const km={'ArrowUp':'up','KeyW':'up','ArrowDown':'down','KeyS':'down','ArrowLeft':'left','KeyA':'left','ArrowRight':'right','KeyD':'right'};
    window.addEventListener('keydown',e=>{
      this._first_interaction();
      if(km[e.code]){this.keys[km[e.code]]=true;e.preventDefault();}
      if(e.code==='Space'){this.firing=true;e.preventDefault();}
      if(e.code==='KeyP'||e.code==='Escape'){if(this.onPause)this.onPause();e.preventDefault();}
    });
    window.addEventListener('keyup',e=>{
      if(km[e.code])this.keys[km[e.code]]=false;
      if(e.code==='Space')this.firing=false;
    });
  }
  _initMouse(){
    const toCanvas=(cx,cy)=>{const r=this.canvas.getBoundingClientRect();
      return{x:(cx-r.left)*(this.canvas.width/r.width),y:(cy-r.top)*(this.canvas.height/r.height)};};
    this.canvas.addEventListener('mousemove',e=>{const p=toCanvas(e.clientX,e.clientY);this.mouseX=p.x;this.mouseY=p.y;});
    this.canvas.addEventListener('mousedown',e=>{this._first_interaction();if(e.button===0)this.firing=true;});
    this.canvas.addEventListener('mouseup',e=>{if(e.button===0)this.firing=false;});
    this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
    this.canvas.addEventListener('touchmove',e=>{e.preventDefault();const r=this.canvas.getBoundingClientRect(),t=e.changedTouches[0];
      this.mouseX=(t.clientX-r.left)*(this.canvas.width/r.width);this.mouseY=(t.clientY-r.top)*(this.canvas.height/r.height);},{passive:false});
    this.canvas.addEventListener('touchstart',e=>{this._first_interaction();e.preventDefault();},{passive:false});
    this.canvas.addEventListener('touchend',e=>e.preventDefault(),{passive:false});
  }
  _initDpad(){
    document.querySelectorAll('.dpad-btn').forEach(btn=>{
      const d=btn.dataset.dir;
      const on=e=>{e.preventDefault();this._first_interaction();this.keys[d]=true;btn.classList.add('pressed');};
      const off=e=>{e.preventDefault();this.keys[d]=false;btn.classList.remove('pressed');};
      btn.addEventListener('touchstart',on,{passive:false});btn.addEventListener('touchend',off,{passive:false});
      btn.addEventListener('touchcancel',off,{passive:false});btn.addEventListener('mousedown',on);
      btn.addEventListener('mouseup',off);btn.addEventListener('mouseleave',off);
    });
  }
  _initFireBtn(){
    const fb=document.getElementById('fireBtn');if(!fb)return;
    const on=e=>{e.preventDefault();this._first_interaction();this.firing=true;fb.classList.add('pressed');if(navigator.vibrate)navigator.vibrate(20);};
    const off=e=>{e.preventDefault();this.firing=false;fb.classList.remove('pressed');};
    fb.addEventListener('touchstart',on,{passive:false});fb.addEventListener('touchend',off,{passive:false});
    fb.addEventListener('touchcancel',off,{passive:false});fb.addEventListener('mousedown',on);
    fb.addEventListener('mouseup',off);fb.addEventListener('mouseleave',off);
  }
  getMovement(){
    let dx=0,dy=0;
    if(this.keys.left)dx-=1;if(this.keys.right)dx+=1;
    if(this.keys.up)dy-=1;if(this.keys.down)dy+=1;
    if(dx&&dy){dx*=.7071;dy*=.7071;}
    return{dx,dy};
  }
}

/* ════════════════════════════════════════════════
   GAME
════════════════════════════════════════════════ */
const ST={START:'start',RUN:'run',PAUSE:'pause',OVER:'over'};

class Game{
  constructor(canvas,input,audio){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');
    this.input=input;this.audio=audio;
    this.state=ST.START;
    this.W=0;this.H=0;
    this.score=0;this.hs=loadHS();this.lives=3;this.level=1;
    this.kills=0;this.combo=0;this.maxCombo=0;this.comboT=0;this.comboMax=4;
    this.player=null;this.enemies=[];this.projs=[];this.drops=[];
    this.ps=new ParticleSystem();
    this.waveQ=[];this.spawnT=0;this.spawnInt=1.2;this.waveKills=0;this.waveTarget=0;this.clearDelay=0;
    this.shake=0;this.bgStars=[];this.bgNeb=[];
    this._raf=null;this._menuRaf=null;this._lastTime=0;
    this._puHudId=null;this._puHudMax=1;
    this._h={};
  }

  init(){
    this.resize();this._buildBg();this._cacheH();this._updateH();
    this._h.startBest.textContent=fmt(this.hs);this._h.bestScore.textContent=fmt(this.hs);
    this._show('startOverlay');this._menuLoop();
  }

  resize(){
    const dpr=Math.min(window.devicePixelRatio||1,2);
    this.canvas.width=window.innerWidth*dpr;this.canvas.height=window.innerHeight*dpr;
    this.canvas.style.width=window.innerWidth+'px';this.canvas.style.height=window.innerHeight+'px';
    this.ctx.setTransform(1,0,0,1,0,0);this.ctx.scale(dpr,dpr);
    this.W=window.innerWidth;this.H=window.innerHeight;
    if(this.player)this.player.resize(this.W,this.H);
    this._buildBg();
  }

  _buildBg(){
    this.bgStars=[];const n=Math.floor(this.W*this.H/3800);
    for(let i=0;i<n;i++)this.bgStars.push({x:rnd(0,this.W),y:rnd(0,this.H),r:rnd(.3,1.8),a:rnd(.15,.8),spd:rnd(.3,1.2),lay:rndInt(0,2)});
    this.bgNeb=[];const hues=[240,280,180,310];
    for(let i=0;i<4;i++)this.bgNeb.push({x:rnd(0,this.W),y:rnd(0,this.H),r:rnd(120,260),h:hues[i],a:rnd(.025,.055)});
  }

  _cacheH(){
    const $=id=>document.getElementById(id);
    this._h={
      score:$('scoreDisplay'),bestScore:$('bestScore'),startBest:$('startBest'),
      level:$('levelDisplay'),waveFill:$('waveFill'),waveKills:$('waveKills'),
      combo:$('comboDisplay'),comboFill:$('comboFill'),comboCont:$('comboContainer'),
      puHud:$('powerupHud'),puName:$('powerupName'),puFill:$('powerupFill'),
      lives:[$('life-0'),$('life-1'),$('life-2')],
      goScore:$('goScore'),goBest:$('goBest'),goKills:$('goKills'),goCombo:$('goCombo'),goWave:$('goWave'),
      newBest:$('newBestBadge'),pauseScore:$('pauseScore'),pauseWave:$('pauseWave'),muteWave:$('muteWave'),
    };
  }

  _menuLoop(){
    if(this.state===ST.RUN)return;
    const ctx=this.ctx,W=this.W,H=this.H;
    ctx.fillStyle='#050510';ctx.fillRect(0,0,W,H);
    this._drawBg(ctx,W,H);
    this.ps.update(.016);this.ps.draw(ctx);
    this._menuRaf=requestAnimationFrame(()=>this._menuLoop());
  }

  startGame(){
    cancelAnimationFrame(this._menuRaf);
    this.score=0;this.lives=3;this.level=1;this.kills=0;
    this.combo=0;this.maxCombo=0;this.comboT=0;
    this.enemies=[];this.projs=[];this.drops=[];this.ps.clear();
    this.player=new Player(this.W,this.H);
    this._startWave(1);this._updateH();this._updateLives();
    this._hideAll();this.state=ST.RUN;
    this.audio.startBg();
    this._lastTime=performance.now();
    this._raf=requestAnimationFrame(t=>this._loop(t));
  }

  _startWave(lvl){
    this.level=lvl;const boss=lvl%5===0;
    if(boss){this.waveQ=['boss'];this.waveTarget=1;}
    else{this.waveQ=buildWave(lvl);this.waveTarget=this.waveQ.length;}
    this.waveKills=0;this.spawnT=0;this.clearDelay=0;
    this.spawnInt=Math.max(.4,1.5-(lvl-1)*.08);
    this._h.level.textContent=pad(lvl);
    this._h.waveFill.style.width='0%';
    this._h.waveKills.textContent=`0 / ${this.waveTarget}`;
    this.audio.setIntensity(lvl);
  }

  pause(){
    if(this.state!==ST.RUN)return;
    this.state=ST.PAUSE;
    this._h.pauseScore.textContent=fmt(this.score);
    this._h.pauseWave.textContent=this.level;
    this._show('pauseOverlay');cancelAnimationFrame(this._raf);
  }

  resume(){
    if(this.state!==ST.PAUSE)return;
    this._hideAll();this.state=ST.RUN;
    this._lastTime=performance.now();
    this._raf=requestAnimationFrame(t=>this._loop(t));
  }

  goMenu(){
    cancelAnimationFrame(this._raf);this.audio.stopBg();
    this.state=ST.START;this._hideAll();this._show('startOverlay');this._menuLoop();
  }

  _gameOver(){
    this.state=ST.OVER;cancelAnimationFrame(this._raf);
    const isNew=this.score>this.hs;
    if(isNew){this.hs=this.score;saveHS(this.hs);}
    this._h.goScore.textContent=fmt(this.score);this._h.goBest.textContent=fmt(this.hs);
    this._h.goKills.textContent=this.kills;this._h.goCombo.textContent='x'+this.maxCombo;
    this._h.goWave.textContent=this.level;
    isNew?this._h.newBest.classList.remove('hidden'):this._h.newBest.classList.add('hidden');
    this._h.bestScore.textContent=fmt(this.hs);this._h.startBest.textContent=fmt(this.hs);
    this.audio.playGameOver();this._show('gameoverOverlay');
  }

  /* ─ Loop ─ */
  _loop(ts){
    if(this.state!==ST.RUN)return;
    const dt=Math.min((ts-this._lastTime)/1000,.05);this._lastTime=ts;
    this._update(dt);this._draw();
    this._raf=requestAnimationFrame(t=>this._loop(t));
  }

  /* ─ Update ─ */
  _update(dt){
    const slow = (this.player?.pu.slowTime > 0) ? 0.35 : 1, sdt = dt * slow;

    // Player
    if(this.player&&!this.player.dead){
      const prevCD=this.player.fireCD;
      const fired=this.player.update(dt,this.input.getMovement(),this.input.firing,
        this.input.mouseX,this.input.mouseY,this.enemies,this.projs);
      if(fired)this.audio.playShoot();
    }

    // Spawn
    if(this.waveQ.length>0){
      this.spawnT-=dt;
      if(this.spawnT<=0){
        const type=this.waveQ.shift();
        const pos=edgeSpawn(this.W,this.H);
        this.enemies.push(new Enemy(pos.x,pos.y,type,this.level));
        this.spawnT=this.spawnInt;this.audio.playSpawn();
      }
    }

    // Enemies
    for(let i=this.enemies.length-1;i>=0;i--){
      const e=this.enemies[i];
      e.update(sdt,this.player?.x??0,this.player?.y??0,this.W,this.H,this.projs);
      if(Math.random()<.25)this.ps.trail(e.x,e.y,e.color);
      if(e.dead)this.enemies.splice(i,1);
    }

    // Projectiles
    for(let i=this.projs.length-1;i>=0;i--){
      this.projs[i].update(sdt,this.W,this.H);
      if(this.projs[i].dead)this.projs.splice(i,1);
    }

    // Collisions
    this._collide();

    // Drops
    this._updateDrops(dt);

    // Combo decay
    if(this.combo>0){
      this.comboT-=dt;
      if(this._h.comboFill)this._h.comboFill.style.width=Math.max(0,this.comboT/this.comboMax*100)+'%';
      if(this.comboT<=0){this.combo=0;this._h.comboCont?.classList.add('hidden');}
    }

    // Particles
    this.ps.update(dt);

    // Shake decay
    this.shake=Math.max(0,this.shake-dt*8);

    // Wave clear
    if(this.waveQ.length===0&&this.enemies.length===0){
      this.clearDelay+=dt;
      if(this.clearDelay>=1&&this.clearDelay-dt<1){
        this.ps.text(this.W/2,this.H/2,'VAGUE TERMINÉE !',C.lime,26);
      }
      if(this.clearDelay>=2.2)this._levelUp();
    }

    // Power-up HUD tick
    this._tickPuHud();
  }

  _collide(){
    const p=this.player;if(!p||p.dead)return;

    // Player bullets vs enemies
    for(let pi=this.projs.length-1;pi>=0;pi--){
      const pr=this.projs[pi];if(pr.dead||pr.owner!=='player')continue;
      for(let ei=this.enemies.length-1;ei>=0;ei--){
        const e=this.enemies[ei];if(e.dead)continue;
        if(!cirCol(pr.x,pr.y,pr.radius,e.x,e.y,e.radius))continue;
        pr.dead=true;this.ps.impact(pr.x,pr.y,pr.color);this.audio.playHit();
        if(e.takeDamage(pr.damage))this._onKill(e);
        break;
      }
    }
    // Enemy bullets vs player
    if(p.invincible<=0&&p.pu.shield<=0){
      for(let pi=this.projs.length-1;pi>=0;pi--){
        const pr=this.projs[pi];if(pr.dead||pr.owner!=='enemy')continue;
        if(!cirCol(pr.x,pr.y,pr.radius,p.x,p.y,p.radius+2))continue;
        pr.dead=true;this._onHit();break;
      }
    }
    // Enemy body vs player
    if(p.invincible<=0&&p.pu.shield<=0){
      for(const e of this.enemies){
        if(e.dead)continue;
        if(!cirCol(e.x,e.y,e.radius,p.x,p.y,p.radius))continue;
        this._onHit();break;
      }
    }
  }

  _onKill(e){
    this.combo++;this.comboT=this.comboMax;
    if(this.combo>this.maxCombo)this.maxCombo=this.combo;
    const gain=e.score*this.combo;this.score+=gain;this.kills++;this.waveKills++;
    this.ps.explode(e.x,e.y,e.color,22,e.radius);
    this.ps.text(e.x,e.y,'+'+fmt(gain),e.color);
    if(this.combo>=3)this.ps.text(e.x,e.y-32,'x'+this.combo+' COMBO!',
      [C.yellow,C.orange,C.magenta,C.red][Math.min(this.combo-3,3)],20);
    this.shake=Math.min(8+e.radius*.3,15);
    this.audio.playExplode();if(this.combo>=3)this.audio.playCombo();
    const drop=tryDrop(e.x,e.y);if(drop)this.drops.push(drop);
    this._updateScore();this._updateCombo();
    // Wave progress
    this._h.waveFill.style.width=(this.waveKills/this.waveTarget*100)+'%';
    this._h.waveKills.textContent=this.waveKills+' / '+this.waveTarget;
  }

  _onHit(){
    const p=this.player;if(!p||p.invincible>0)return;
    if(!p.takeDamage())return;
    this.lives--;this.combo=0;this.comboT=0;
    this._h.comboCont?.classList.add('hidden');
    this.ps.playerHit(p.x,p.y);this.shake=18;
    this.audio.playPlayerHit();
    if(navigator.vibrate)navigator.vibrate([30,10,30]);
    this._updateLives();
    if(this.lives<=0)this._gameOver();
    else p.respawn(this.W,this.H);
  }

  _updateDrops(dt){
    const p=this.player;
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i];d.age+=dt;d.rot+=.04;
      if(d.age>12){this.drops.splice(i,1);continue;}
      if(p&&!p.dead&&cirCol(d.x,d.y,d.radius,p.x,p.y,p.radius+4)){
        p.applyPU(d.id,d.duration);
        this.ps.powerupPickup(d.x,d.y,d.color);
        this.audio.playPowerup();
        this._showPuHud(d);
        this.drops.splice(i,1);
      }
    }
  }

  _levelUp(){
    const next=this.level+1;
    this.ps.levelBurst(this.player?.x??this.W/2,this.player?.y??this.H/2);
    next%5===0?this.audio.playBoss():this.audio.playLevelUp();
    this._flashLevel();this._startWave(next);
  }

  _flashLevel(){
    const el=document.getElementById('levelupOverlay');if(!el)return;
    el.classList.remove('hidden');el.classList.add('lflash');
    setTimeout(()=>{el.classList.remove('lflash');el.classList.add('hidden');},900);
  }

  /* ─ Draw ─ */
  _draw(){
    const ctx=this.ctx,W=this.W,H=this.H;
    const sx=this.shake>0?(Math.random()-.5)*this.shake:0;
    const sy=this.shake>0?(Math.random()-.5)*this.shake:0;
    ctx.save();ctx.translate(sx,sy);
    ctx.fillStyle='#050510';ctx.fillRect(-20,-20,W+40,H+40);
    this._drawBg(ctx,W,H);
    // Warning
    if(this.player&&this.state===ST.RUN)this._drawWarning(ctx);
    // Particles
    ctx.save();this.ps.draw(ctx);ctx.restore();
    // Drops
    this._drawDrops(ctx);
    // Enemies
    for(const e of this.enemies)e.draw(ctx);
    // Projectiles
    for(const pr of this.projs)pr.draw(ctx);
    // Player
    if(this.player)this.player.draw(ctx);
    ctx.restore();
  }

  _drawBg(ctx,W,H){
    // Nebulae
    for(const n of this.bgNeb){
      const g=ctx.createRadialGradient(n.x,n.y,0,n.x,n.y,n.r);
      g.addColorStop(0,`hsla(${n.h},80%,40%,${n.a*2})`);g.addColorStop(1,'transparent');
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }
    // Grid
    const gs=60,px=this.player?.x??W/2,py=this.player?.y??H/2;
    const ox=px*.04%gs,oy=py*.04%gs;
    ctx.save();ctx.strokeStyle='rgba(0,245,255,.04)';ctx.lineWidth=.5;
    for(let x=-ox;x<W+gs;x+=gs){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(let y=-oy;y<H+gs;y+=gs){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    ctx.restore();
    // Stars
    const now=performance.now();
    for(const s of this.bgStars){
      const par=.02+s.lay*.015,sx=(s.x-px*par+W*par)%W,sy=(s.y-py*par+H*par)%H;
      const twink=.5+.5*Math.sin(now*.001*s.spd+s.x);
      ctx.beginPath();ctx.arc(sx<0?sx+W:sx,sy<0?sy+H:sy,s.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(255,255,255,${s.a*twink})`;ctx.fill();
    }
  }

  _drawWarning(ctx){
    const px=this.player.x,py=this.player.y,WR=80;
    for(const e of this.enemies){
      if(e.dead)continue;
      const d=dist(px,py,e.x,e.y);
      if(d<e.radius+WR){
        const intensity=1-(d-e.radius)/WR;
        ctx.save();ctx.beginPath();ctx.arc(px,py,WR*.6,0,Math.PI*2);
        ctx.strokeStyle=e.color;ctx.lineWidth=2;
        ctx.globalAlpha=intensity*.3*(0.5+.5*Math.sin(performance.now()*.008));
        ctx.shadowColor=e.color;ctx.shadowBlur=12;ctx.stroke();ctx.restore();break;
      }
    }
  }

  _drawDrops(ctx){
    for(const d of this.drops){
      if(d.dead)continue;
      const pulse=.85+.15*Math.sin(d.age*6);
      const al=Math.min(1,d.age<.5?d.age*2:1);
      const fl=d.age>10?Math.floor(d.age*8)%2===0?1:.3:1;
      ctx.save();ctx.globalAlpha=al*fl;ctx.translate(d.x,d.y);ctx.rotate(d.rot);
      ctx.shadowColor=d.color;ctx.shadowBlur=18*pulse;
      ctx.beginPath();ctx.arc(0,0,d.radius*pulse,0,Math.PI*2);
      ctx.strokeStyle=d.color;ctx.lineWidth=2;ctx.stroke();
      const g=ctx.createRadialGradient(0,0,0,0,0,d.radius);
      g.addColorStop(0,d.color+'cc');g.addColorStop(1,d.color+'22');
      ctx.fillStyle=g;ctx.fill();
      ctx.shadowBlur=0;ctx.fillStyle='#fff';ctx.font='bold 10px Orbitron,monospace';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText({rapidFire:'⚡',shield:'🛡',spreadShot:'⊹',slowTime:'⏱'}[d.id]||'★',0,0);
      ctx.restore();
    }
  }

  /* ─ HUD helpers ─ */
  _updateH(){this._updateScore();this._updateCombo();}

  _updateScore(){
    const el=this._h.score;if(!el)return;
    el.textContent=fmt(this.score);
    el.classList.remove('score-pop');void el.offsetWidth;el.classList.add('score-pop');
  }
  _updateCombo(){
    if(this.combo>=2){
      this._h.comboCont?.classList.remove('hidden');
      if(this._h.combo){this._h.combo.textContent='x'+this.combo;
        this._h.combo.classList.remove('combo-pulse');void this._h.combo.offsetWidth;this._h.combo.classList.add('combo-pulse');}
    }else this._h.comboCont?.classList.add('hidden');
  }
  _updateLives(){
    this._h.lives.forEach((el,i)=>{
      if(i<this.lives)el.classList.add('active');
      else el.classList.remove('active');
    });
  }
  _showPuHud(drop){
    this._h.puHud?.classList.remove('hidden');
    if(this._h.puName){this._h.puName.textContent=drop.label;this._h.puName.style.color=drop.color;}
    this._puHudId=drop.id;this._puHudMax=drop.duration;
  }
  _tickPuHud(){
    if(!this._puHudId||!this.player)return;
    const rem=this.player.pu[this._puHudId]||0;
    if(rem<=0){this._h.puHud?.classList.add('hidden');this._puHudId=null;}
    else if(this._h.puFill)this._h.puFill.style.width=(rem/this._puHudMax*100)+'%';
  }

  /* ─ Overlay helpers ─ */
  _show(id){const el=document.getElementById(id);if(el){el.classList.remove('hidden');el.classList.add('active');}}
  _hide(id){const el=document.getElementById(id);if(el){el.classList.remove('active');el.classList.add('hidden');}}
  _hideAll(){['startOverlay','gameoverOverlay','pauseOverlay'].forEach(id=>this._hide(id));}
}

/* ════════════════════════════════════════════════
   BOOTSTRAP
════════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded',()=>{
  const canvas=document.getElementById('gameCanvas');
  const audio=new AudioManager();
  const input=new InputManager(canvas);
  const game=new Game(canvas,input,audio);

  input.onAudioInit=()=>audio.init();
  input.onPause=()=>{if(game.state===ST.RUN)game.pause();else if(game.state===ST.PAUSE)game.resume();};

  function ripple(btn){
    btn.classList.remove('rpl-active');void btn.offsetWidth;btn.classList.add('rpl-active');
  }
  function btn(id,fn){
    const el=document.getElementById(id);if(!el)return;
    el.addEventListener('click',()=>{ripple(el);fn();});
    el.addEventListener('touchend',e=>{e.preventDefault();ripple(el);fn();},{passive:false});
  }

  btn('startBtn',   ()=>{audio.init();game.startGame();});
  btn('restartBtn', ()=>{audio.init();game.startGame();});
  btn('menuBtn',    ()=>game.goMenu());
  btn('resumeBtn',  ()=>game.resume());
  btn('pauseBtn',   ()=>{if(game.state===ST.RUN)game.pause();});
  btn('pauseMenuBtn',()=>game.goMenu());
  btn('muteBtn',    ()=>{
    audio.init();
    const m=audio.toggleMute();
    const wave=document.getElementById('muteWave');
    const muteBtn=document.getElementById('muteBtn');
    if(wave){wave.setAttribute('d',m?'M23 9l-4.5 4.5M18.5 9L23 13.5':'M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07');}
    if(muteBtn)muteBtn.style.color=m?'rgba(255,26,75,.7)':'';
  });

  let resizeT;
  window.addEventListener('resize',()=>{clearTimeout(resizeT);resizeT=setTimeout(()=>game.resize(),120);});
  window.addEventListener('orientationchange',()=>setTimeout(()=>game.resize(),300));
  document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.state===ST.RUN)game.pause();});

  game.init();
});