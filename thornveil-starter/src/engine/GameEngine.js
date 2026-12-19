import { createPlayer, updatePlayer, WORLD_WIDTH, WORLD_HEIGHT } from './Physics.js';

const platforms = [
  {x:0,y:590,width:540,height:130},{x:620,y:525,width:250,height:195},{x:960,y:455,width:250,height:265},
  {x:1320,y:520,width:280,height:200},{x:1710,y:450,width:300,height:270},{x:2130,y:590,width:470,height:130},
  {x:300,y:470,width:170,height:22},{x:760,y:390,width:150,height:22},{x:1090,y:330,width:175,height:22},
  {x:1470,y:410,width:160,height:22},{x:1820,y:345,width:170,height:22}
];

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.running = false; this.last = 0; this.elapsed = 0; this.cameraX = 0;
    this.player = createPlayer(); this.keys = new Set(); this.jumpPressed = false;
    this.levelBackground = new Image();
    this.levelBackground.src = '/assets/kKHEviMNGKlkbVbobGFLYUo6qAKTlX_NSmDLR4bIBXBR-lW7AESkb8gJYncz7_ydVnH6oTrg8hYLjJtyUglq6tQymPFvL0ArOe3M0XbTrvjz06x-DtNpRj0IXU_xgwyQn1ftg9FQi9t4DoSvWqFO1WZWuG8pHMojA6NAldup5P__u5ZHBKAH9_e2gWrKn3mx.jpeg';
    this.fairy = new Image();
    this.fairy.src = '/assets/0482677e-8158-428a-bb74-2f212a908fca.png';
    this.petals = Array.from({length:42},(_,i)=>({x:(i*137)%WORLD_WIDTH,y:(i*71)%WORLD_HEIGHT,s:1.5+(i%3),v:12+(i%5)*5,p:i*1.3}));
    this.frame = this.frame.bind(this); this.keyDown = this.keyDown.bind(this); this.keyUp = this.keyUp.bind(this); this.resize = this.resize.bind(this);
  }
  start(){this.resize();window.addEventListener('resize',this.resize);window.addEventListener('keydown',this.keyDown);window.addEventListener('keyup',this.keyUp);this.running=true;this.last=performance.now();requestAnimationFrame(this.frame);}
  stop(){this.running=false;window.removeEventListener('resize',this.resize);window.removeEventListener('keydown',this.keyDown);window.removeEventListener('keyup',this.keyUp);}
  resize(){const r=this.canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.max(1,Math.floor(r.width*d));this.canvas.height=Math.max(1,Math.floor(r.height*d));}
  keyDown(e){const k=e.key.toLowerCase();if([' ','arrowleft','arrowright','arrowup'].includes(k))e.preventDefault();if([' ','w','arrowup'].includes(k)&&!this.keys.has(k))this.jumpPressed=true;this.keys.add(k);}
  keyUp(e){this.keys.delete(e.key.toLowerCase());}
  frame(now){if(!this.running)return;const dt=Math.min((now-this.last)/1000,.04);this.last=now;this.elapsed+=dt;
    updatePlayer(this.player,{left:this.keys.has('a')||this.keys.has('arrowleft'),right:this.keys.has('d')||this.keys.has('arrowright'),jumpPressed:this.jumpPressed},platforms,dt);this.jumpPressed=false;
    if(this.player.y>WORLD_HEIGHT+100)this.player=createPlayer();
    const w=this.canvas.clientWidth;this.cameraX=Math.max(0,Math.min(WORLD_WIDTH-w,this.player.x-w*.35));this.render(w,this.canvas.clientHeight);requestAnimationFrame(this.frame);
  }
  render(w,h){const c=this.ctx,d=Math.min(devicePixelRatio||1,2);c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);const sy=h/WORLD_HEIGHT;c.save();c.scale(1,sy);
    if (this.levelBackground.complete) c.drawImage(this.levelBackground, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    else { const bg=c.createLinearGradient(0,0,0,WORLD_HEIGHT);bg.addColorStop(0,'#20272B');bg.addColorStop(.62,'#343B40');bg.addColorStop(1,'#20272B');c.fillStyle=bg;c.fillRect(0,0,WORLD_WIDTH,WORLD_HEIGHT); }
    c.fillStyle='rgba(32,39,43,.18)';
    c.fillRect(0,0,WORLD_WIDTH,WORLD_HEIGHT);
    this.mist(w);c.save();c.translate(-this.cameraX,0);this.ruins();this.drawPlatforms();this.drawPetals();this.drawPlayer();c.restore();this.vignette(w,WORLD_HEIGHT);c.restore();
  }
  mist(w){const x=w*.76,y=110,g=this.ctx.createRadialGradient(x,y,8,x,y,190);g.addColorStop(0,'rgba(177,168,163,.24)');g.addColorStop(1,'rgba(177,168,163,0)');this.ctx.fillStyle=g;this.ctx.fillRect(x-190,0,380,330);
    this.ctx.beginPath();this.ctx.arc(x,y,48,0,Math.PI*2);this.ctx.fillStyle='#858789';this.ctx.fill();
    for(let i=0;i<8;i++){const mx=((i*211+this.elapsed*(7+i))%(w+320))-110,my=270+i*39,mg=this.ctx.createRadialGradient(mx,my,5,mx,my,190);mg.addColorStop(0,'rgba(177,168,163,.09)');mg.addColorStop(1,'rgba(177,168,163,0)');this.ctx.fillStyle=mg;this.ctx.fillRect(mx-190,my-70,380,140);}
  }
  ruins(){const c=this.ctx;const towers=[[100,205,205,385],[485,130,170,460],[845,195,220,395],[1230,110,220,480],[1630,175,190,415],[2020,140,230,450]];
    for(const [x,y,w,h] of towers){c.fillStyle='#20272B';c.fillRect(x,y,w,h);c.fillStyle='#343B40';c.fillRect(x+13,y+17,w-26,h-17);this.window(x+w/2,y+90,38,75);for(let r=0;r<5;r++)for(let col=0;col<Math.floor(w/42);col++){c.strokeStyle='rgba(133,135,137,.15)';c.strokeRect(x+8+col*42,y+14+r*52,34,42);}}
    this.vine(65,350,360,.5);this.vine(790,315,420,1.3);this.vine(1510,335,410,2.2);
  }
  window(x,y,w,h){const c=this.ctx;c.fillStyle='#20272B';c.beginPath();c.moveTo(x-w/2,y+h/2);c.lineTo(x-w/2,y+12);c.quadraticCurveTo(x,y-20,x+w/2,y+12);c.lineTo(x+w/2,y+h/2);c.closePath();c.fill();c.strokeStyle='#858789';c.lineWidth=2;c.stroke();}
  vine(x,y,len,phase){const c=this.ctx;c.strokeStyle='#292F2D';c.lineWidth=5;c.beginPath();c.moveTo(x,y);for(let i=1;i<=14;i++)c.lineTo(x+Math.sin(i*.68+phase)*27,y+i*len/14);c.stroke();for(let i=2;i<=13;i+=2){const px=x+Math.sin(i*.68+phase)*27,py=y+i*len/14;this.rose(px+(i%4?18:-18),py,8+(i%3)*2);}}
  rose(x,y,r){const c=this.ctx;c.save();c.translate(x,y);c.fillStyle='#57252F';for(let i=0;i<5;i++){c.beginPath();c.ellipse(Math.cos(i*1.25)*r*.34,Math.sin(i*1.25)*r*.34,r*.55,r*.37,i*1.25,0,Math.PI*2);c.fill();}c.beginPath();c.arc(0,0,r*.27,0,Math.PI*2);c.fillStyle='#702F3A';c.fill();c.restore();}
  drawPlatforms(){const c=this.ctx;for(const p of platforms){const g=c.createLinearGradient(0,p.y,0,p.y+p.height);g.addColorStop(0,'#858789');g.addColorStop(.14,'#51494A');g.addColorStop(1,'#20272B');c.fillStyle=g;c.fillRect(p.x,p.y,p.width,p.height);c.strokeStyle='rgba(177,168,163,.35)';c.strokeRect(p.x,p.y,p.width,p.height);c.strokeStyle='rgba(32,39,43,.8)';c.beginPath();c.moveTo(p.x,p.y+31);c.lineTo(p.x+p.width,p.y+31);c.stroke();for(let x=p.x+18;x<p.x+p.width-8;x+=42){c.fillStyle='rgba(32,39,43,.35)';c.fillRect(x,p.y+13,2,Math.min(24,p.height-14));}}}
  drawPetals(){const c=this.ctx;for(const p of this.petals){const x=(p.x+Math.sin(this.elapsed+p.p)*18)%WORLD_WIDTH,y=(p.y+this.elapsed*p.v)%WORLD_HEIGHT;c.save();c.translate(x,y);c.rotate(Math.sin(this.elapsed*1.6+p.p));c.fillStyle='rgba(112,47,58,.78)';c.beginPath();c.ellipse(0,0,p.s*1.8,p.s,.5,0,Math.PI*2);c.fill();c.restore();}}
  drawPlayer(){
    const c=this.ctx,p=this.player;
    c.save();
    c.translate(p.x+p.width/2,p.y+p.height/2);
    c.scale(p.facing,1);
    if (this.fairy.complete) {
      c.drawImage(this.fairy, -62, -63, 124, 126);
    } else {
      c.fillStyle='#20272B';
      c.beginPath();
      c.ellipse(0,0,18,34,0,0,Math.PI*2);
      c.fill();
    }
    c.restore();
  }
  vignette(w,h){const c=this.ctx,g=c.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,w*.72);g.addColorStop(0,'rgba(32,39,43,0)');g.addColorStop(1,'rgba(32,39,43,.65)');c.fillStyle=g;c.fillRect(0,0,w,h);}
}
