import { COLORS, FONT_DISPLAY, cssColor, text, icon } from './widgets.js';
import { haptic } from '../haptics.js';

export function shine(scene, root, x, y, width, height, tint, alpha) {
  const sprite=scene.add.image(x,y,'halo').setDisplaySize(width,height).setTint(tint).setAlpha(alpha).setBlendMode('ADD');
  root.add(sprite);
  return sprite;
}

export function burst(scene, root, x, y, color=COLORS.gold, count=24) {
  if (scene.reduced) return;
  const emitter=scene.add.particles(x,y,'glint',{
    speed:{min:38,max:260},lifespan:{min:260,max:650},gravityY:145,
    scale:{start:0.85,end:0},tint:[color,0xfff7d1,color],blendMode:'ADD',emitting:false
  });
  root.add(emitter);
  emitter.explode(count);
  scene.time.delayedCall(740,()=>emitter.destroy());
  const flare=shine(scene,root,x,y,180,112,color,0.9);
  scene.tweens.add({targets:flare,scaleX:2,scaleY:0.04,alpha:0,duration:360,onComplete:()=>flare.destroy()});
}

export function rule(scene,root,cx,y,w,color=COLORS.gold) {
  const g=scene.add.graphics();
  for(const d of [-1,1]) {
    g.lineStyle(1,color,0.72);
    g.lineBetween(cx+d*10,y,cx+d*w/2,y);
    g.lineStyle(1,color,0.35);
    g.lineBetween(cx+d*17,y+3,cx+d*w*0.39,y+3);
    g.fillStyle(color,1);
    g.fillTriangle(cx+d*w/2,y-2,cx+d*w/2,y+2,cx+d*(w/2+5),y);
  }
  g.fillTriangle(cx-5,y,cx,y-5,cx+5,y);
  g.fillTriangle(cx-5,y,cx,y+5,cx+5,y);
  root.add(g);
}

// A short enamel-and-gold chapter plate; never owns game state or pending actions.
export function chapter(scene,root,cx,cy,w,heading,title,symbol,color=COLORS.goldLight) {
  if(scene.reduced) return;
  const plate=scene.add.container(cx,cy);
  root.add(plate);
  const bg=scene.add.graphics();
  plate.add(bg);
  bg.fillGradientStyle(0x080820,0x080820,0x080820,0x080820,0,0.98,0,0.98);
  bg.fillRect(-w/2,-63,w/4,126);
  bg.fillStyle(0x080820,0.98).fillRect(-w/4,-63,w/2,126);
  bg.fillGradientStyle(0x080820,0x080820,0x080820,0x080820,0.98,0,0.98,0);
  bg.fillRect(w/4,-63,w/4,126);
  shine(scene,plate,0,-28,260,135,color,0.25);
  rule(scene,plate,0,60,w*0.72,color);
  rule(scene,plate,0,-60,w*0.72,color);
  icon(scene,plate,0,-35,symbol,28,color);
  text(scene,plate,0,-7,heading,{origin:0.5,fontSize:'10px',letterSpacing:2,fontStyle:'700',color:cssColor(color)});
  const label=text(scene,plate,0,24,title,{origin:0.5,fontFamily:FONT_DISPLAY,fontSize:'34px',fontStyle:'700',strokeThickness:3});
  label.setScale(Math.min(1,w*0.76/label.width));
  plate.setScale(0.28,0.72).setAlpha(0);
  scene.tweens.add({targets:plate,scaleX:1,scaleY:1,alpha:1,duration:225,ease:'Back.easeOut'});
  scene.tweens.add({targets:plate,y:cy-18,alpha:0,duration:240,delay:835,onComplete:()=>plate.destroy()});
  burst(scene,root,cx,cy-37,color,28);
  haptic('charge');
}
