import { insignia, surface } from './insignia.js';

export function fieldKey(scene, index) {
  return ['sun', 'pass', 'rift'][index] || 'sun';
}

function pulse(scene, group, x, y, size, tint, alpha, duration) {
  const light=scene.add.image(x,y,'halo').setDisplaySize(size,size).setTint(tint).setAlpha(alpha).setBlendMode('ADD');
  group.add(light);
  scene.tweens.add({targets:light,alpha:alpha*0.35,duration,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  light.once('destroy',()=>scene.tweens.killTweensOf(light));
}

export function backdrop(scene,index=0) {
  insignia(scene);
  const {width:w,height:h}=scene.scale.gameSize;
  const menu=scene.sys.settings.key==='Menu', battle=scene.sys.settings.key==='Battle';
  const key=fieldKey(scene,index), snow=index===1;
  const group=scene.add.container(0,0).setDepth(-10);
  const art=scene.add.image(0,0,key).setOrigin(0);
  const tall=w/h<1.1;
  const width=Math.max(w, h*(tall?1.65:1.36));
  const height=Math.max(h,width/2.25);
  const x=(w-width)*(tall?(snow?0.84:0.15):0.5), y=(h-height)*0.48;
  group.add(art.setPosition(x,y).setDisplaySize(width,height));
  const veil=surface(scene,'shade-'+scene.sys.settings.key,640,640,c=>{
    const v=c.createLinearGradient(0,0,0,640);
    v.addColorStop(0,menu?'#070b20c9':'#05091dd4');
    v.addColorStop(.26,menu?'#100f2661':'#0a0b251c');
    v.addColorStop(.52,battle?'#05091d14':'#0a0d231c');
    v.addColorStop(.82,battle?'#0708176b':'#0d0e2260');
    v.addColorStop(1,'#05081cef');
    c.fillStyle=v;c.fillRect(0,0,640,640);
    const vignette=c.createRadialGradient(320,320,170,320,320,465);
    vignette.addColorStop(0,'#080a2200');vignette.addColorStop(1,'#03071995');
    c.fillStyle=vignette;c.fillRect(0,0,640,640);
  },1);
  group.add(scene.add.image(w/2,h/2,veil).setDisplaySize(w,h));
  if(scene.reduced) return group;
  const weather=scene.add.particles(0,0,'cinder',{
    x:{min:0,max:w},y:{min:0,max:h},speedX:{min:-8,max:20},
    speedY:snow?{min:15,max:55}:{min:-60,max:-12},
    scale:{min:0.18,max:snow?0.87:0.68},alpha:{start:1,end:0},
    lifespan:5400,frequency:snow?27:55,tint:snow?0xdeffff:0xffbf6c,blendMode:'ADD',advance:3600
  });
  group.add(weather);
  for(const edge of [0,1]) {
    const f=[.045,.095,.044][index], fx=x+width*(edge?1-f:f), fy=y+height*[.535,.57,.50][index];
    if(fx<0 || fx>w) continue;
    pulse(scene,group,fx,fy,h*.26,0xff822d,.67,260+edge*47);
    pulse(scene,group,fx,fy,h*.075,0xffd777,.9,147+edge*26);
    group.add(scene.add.particles(fx,fy,'cinder',{speedX:{min:-18,max:18},speedY:{min:-99,max:-37},
      lifespan:1760,frequency:55,tint:0xffbb54,scale:{start:.74,end:.08},blendMode:'ADD',advance:1400}));
  }
  for(let i=0;i<14;i++) {
    const star=scene.add.image(Math.random()*w,Math.random()*h*.19,'glint').setScale(.14+Math.random()*.43).setAlpha(0);
    group.add(star);
    scene.tweens.add({targets:star,alpha:.72,yoyo:true,duration:780+Math.random()*1550,repeat:-1,delay:i*115});
    star.once('destroy',()=>scene.tweens.killTweensOf(star));
  }
  return group;
}
