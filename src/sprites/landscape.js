import { FIELDS } from './palette.js';
import { stamp } from './tiles.js';
import { insignia } from './insignia.js';

// Keep the sky composition stable on resize and don't consume combat randomness.
function landscape(scene, index, tall) {
  const key = `panorama-${index}-${tall}`;
  if (scene.textures.exists(key)) return key;
  const W = tall ? 250 : 576, H = 324, horizon = 176;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  let seed = 417 + index;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = n => Math.floor(random() * n);
  const { sky, rock, land, light } = FIELDS[index];
  function box(x,y,w,h,color) {
    c.fillStyle = color;
    c.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
  }
  function ramp(y,h,colors) {
    const g = c.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
    box(0,y,W,h,g);
  }
  function glow(x,y,r,color) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7)+'00');
    box(x-r,y-r,r*2,r*2,g);
  }
  function disc(x,y,r,color) {
    for (let j = -r; j <= r; j++) {
      const dx = Math.round(Math.sqrt(r*r-j*j));
      box(x-dx,y+j,dx*2+1,1,color);
    }
  }
  ramp(0,horizon,sky);
  const sun = W * (index === 1 ? 0.27 : 0.77);
  glow(sun,88,108,light+'99');
  for (let i=0;i<W*0.4;i++) {
    const x=pick(W), y=pick(78);
    if (i%17 === 0) {
      box(x-2,y,5,1,'#fff4cd88');
      box(x,y-2,1,5,'#fff4cd88');
      glow(x,y,6,'#ffe2b544');
    }
    box(x,y,1,1,i%3 ? '#fff1d282' : '#fff7d1');
  }
  if (index === 1) {
    for (let x=0;x<W;x++) {
      const y=45+16*Math.sin(x*0.023)+9*Math.sin(x*0.055);
      const g=c.createLinearGradient(x,y-50,x,y);
      g.addColorStop(0,'#43faff00');
      g.addColorStop(0.85,'#43ffc855');
      g.addColorStop(1,'#46ccff00');
      box(x,y-50,1,51,g);
    }
  }
  disc(sun,88,tall?16:23,light);
  disc(sun,87,tall?15:22,'#fffbd8');
  if (index === 2) disc(sun,88,tall?14:20,'#671a39');
  // Billowing, rim-lit clouds with horizontal wisps.
  for (let i=0;i<32;i++) {
    const x=pick(W), y=24+pick(111), size=5+pick(10);
    const color=y<65 ? sky[1] : y<101 ? sky[2] : rock[0];
    c.globalAlpha = 0.25+random()*0.42;
    for (let j=0;j<10;j++) {
      const r=2+pick(size), u=x+pick(size*5)-size*2;
      for (let k=0;k<=r;k++) {
        const a=Math.round(Math.sqrt(r*r-k*k)*1.65);
        box(u-a,y-k,a*2,1,k===0 ? light : color);
      }
    }
    for (let j=0;j<6;j++) box(x+pick(90)-60,y+pick(8),pick(39)+4,1,light);
    c.globalAlpha=1;
  }
  for (let layer=0;layer<3;layer++) {
    let jitter=0;
    for (let x=0;x<W;x++) {
      jitter = 0.92*jitter + random()*2.6-1.3;
      const y=121+layer*19+Math.sin(x/37+layer*5)*11+Math.sin(x/14+layer)*7+jitter;
      box(x,y,1,horizon-y+1,rock[layer]);
      if (index===1 && layer===0) box(x,y,1,2+pick(4),light);
      if (layer===2 && index!==2 && pick(4)===0) stamp(c,'pine',x,y+3,[null,rock[2],rock[2]]);
    }
  }
  if (index === 2) {
    const vent = W*0.36;
    for (let i=-110;i<110;i++) {
      const y=83+Math.max(0,Math.abs(i)-10)*0.88+pick(4);
      box(vent+i,y,1,180-y,rock[3]);
      if (Math.abs(i)<45 && pick(4)) box(vent+i,y,1,pick(8)+1,sky[4]);
    }
    for (let j=0;j<30;j++) disc(vent+j+pick(12),77-j*2,5+pick(14),rock[2]+'88');
    glow(vent,82,46,'#ff7024cc');
  }
  function flag(x,y,s,reverse) {
    box(x,y,1,s*2.8,rock[4]);
    for(let i=1;i<s*1.75;i++) {
      const a=x+(reverse?-i:i), b=y+2+Math.sin(i*5/s)*s*0.14;
      box(a,b,1,s-(i>s?Math.sin((i-s)*4/s)*s*0.5:0),reverse?'#31305a':'#a52b4d');
      box(a,b,1,1,reverse?'#68b1cc':'#ff9158');
    }
    box(x,y-1,1,2,light);
  }
  function tower(x,base,w,h,roof,reverse) {
    const y=base-h, a=x-w/2;
    box(a,y,w,h,rock[3]);
    box(reverse?x:a,y,w/2,h,rock[4]);
    box(reverse?a:a+w-1,y,1,h,rock[1]);
    for(let j=0;j<h*w/17;j++) box(a+pick(w-2),y+pick(h),2,1,'#ffffff0e');
    for(let j=6;j<h-5;j+=10) {
      for(let k=3;k<w-2;k+=5) {
        box(a+k-1,y+j-1,3,5,rock[4]);
        if (pick(3)) {
          box(a+k,y+j,1,3,light);
          glow(a+k,y+j,5,'#ffa44655');
        }
      }
    }
    box(a-2,y,w+4,3,rock[4]);
    box(a-1,y+3,w+2,1,rock[2]);
    if (roof) {
      for(let j=0;j<w*1.5;j++) {
        const r=Math.ceil((w/2+2)*(1-j/(w*1.5))**1.6);
        box(x-r,y-j,r*2,1,rock[4]);
        box(reverse?x-r:x+r-1,y-j,1,1,rock[1]);
      }
      if (w>=14) flag(x,y-w*1.5-14,7,reverse);
    } else {
      for(let j=-1;j<w;j+=4) box(a+j,y-3,2,4,rock[4]);
    }
  }
  for (const right of [false,true]) {
    const edge=x=>right ? W-x : x;
    const offset=tall ? -24 : 0;
    if(index!==2) {
      for(let j=0;j<18;j++) tower(edge(10+pick(105)+offset),171,6+pick(6),26+pick(35),!!pick(2),right);
      tower(edge(55+offset),171,30,right?88:103,false,right);
      tower(edge(57+offset),103,15,right?48:59,true,right);
      tower(edge(38+offset),171,18,right?89:112,true,right);
      tower(edge(76+offset),171,16,right?73:91,true,right);
      tower(edge(93+offset),171,14,56,false,right);
      tower(edge(19+offset),171,23,89,false,right);
    }
    let ledge=0;
    for(let i=0;i<(tall?78:144);i++) {
      if (!pick(5)) ledge=pick(8);
      const y=132+i*(tall?0.72:0.39)+ledge;
      box(edge(i),y,1,198-y,rock[4]);
      box(edge(i),y,1,1+pick(5),rock[3]);
    }
    for(let j=0;j<12;j++) stamp(c,'pine',edge(pick(62)),154+pick(22),[null,rock[4],rock[4]],1+pick(3));
  }
  ramp(horizon,H-horizon,land);
  // Reflected light along the valley floor, broken by flagstones and rubble.
  for(let j=0;j<2600;j++) {
    const x=pick(W), y=horizon+pick(H-horizon);
    const sheen=Math.abs(x-sun)<random()*(y-horizon+28);
    box(x,y,1+pick(2+(y-horizon)/8),1+pick(2),sheen?light+'31':pick(2)?'#08071f38':'#ffd6a512');
  }
  for(const right of [false,true]) {
    const edge=x=>right ? W-x : x;
    for(let i=0;i<W*0.36;i+=4+pick(4)) {
      if (i%5===0) flag(edge(i),154+pick(12),7,right);
      stamp(c,'pike',edge(i),181+pick(5),[null,rock[4],rock[3],light]);
    }
    const x=edge(tall?7:25);
    flag(x,119, tall?14:25,right);
    box(x,153,2,63,rock[4]);
    for(let j=0;j<90;j++) {
      const u=pick(W/2), y=235+pick(92)+32*Math.sin(Math.PI*u/W);
      stamp(c,'turf',edge(u),y,[null,rock[4],land[2],land[1]],1+pick(3),pick(3));
    }
    // Braziers on the near parapet.
    const bx=edge(tall?10:33);
    box(bx-5,256,10,72,rock[4]);
    for(let k=0;k<12;k++) box(bx-16+k,248+k,32-2*k,1,k%4===0?land[1]:rock[4]);
    for(let j=-12;j<=12;j++) {
      const h=pick(18)+14-Math.abs(j);
      box(bx+j,248-h,1,h,'#e34231');
      box(bx+j,248-h*0.65,1,h*0.65,'#ff9d39');
      if(Math.abs(j)<9) box(bx+j,248-h*0.35,1,h*0.35,'#ffffb0');
    }
    glow(bx,237,48,'#ff7f2888');
  }
  ramp(269,55,['#08081a00','#07071bd9']);
  const crisp = document.createElement('canvas');
  crisp.width = W*2;
  crisp.height = H*2;
  const out = crisp.getContext('2d');
  out.imageSmoothingEnabled=false;
  out.drawImage(canvas,0,0,W*2,H*2);
  scene.textures.addCanvas(key,crisp);
  return key;
}

export function fieldKey(scene, index) {
  return landscape(scene,index,false);
}

export function backdrop(scene, index=0) {
  insignia(scene);
  const { width:w, height:h }=scene.scale.gameSize;
  const tall=w/h<0.93;
  const key=landscape(scene,index,tall);
  const group=scene.add.container(0,0).setDepth(-10);
  group.add(scene.add.image(w/2,h/2,key).setDisplaySize(w+4,h+4));
  const snow=index===1;
  if (!scene.reduced) {
    const weather=scene.add.particles(0,0,snow?'glint':'cinder',{
      x:{min:0,max:w},y:{min:0,max:h},speedX:{min:6,max:32},speedY:snow?{min:18,max:49}:{min:-58,max:-18},
      scale:{start:snow?0.42:0.82,end:0},alpha:{start:0.9,end:0},lifespan:4200,frequency:48,
      tint:snow?0xccffff:0xffba61,blendMode:'ADD',advance:2400
    });
    group.add(weather);
    for (const fraction of [tall?0.04:0.057,tall?0.96:0.943]) {
      const x=w*fraction, y=h*0.723;
      const fire=scene.add.image(x,y,'halo').setTint(0xff7724).setAlpha(0.28).setBlendMode('ADD').setDisplaySize(h*0.32,h*0.32);
      group.add(fire);
      scene.tweens.add({targets:fire,alpha:0.6,duration:230,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
      fire.once('destroy',()=>scene.tweens.killTweensOf(fire));
      group.add(scene.add.particles(x,y,'cinder',{speedX:{min:-12,max:16},speedY:{min:-94,max:-34},
        lifespan:1650,frequency:74,tint:0xffaa4a,scale:{start:0.94,end:0},blendMode:'ADD',advance:1150}));
    }
  }
  return group;
}
