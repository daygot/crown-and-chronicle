import { LEADERS, CALLINGS } from '../data/cards.js';
import { registerIcons } from '../icons.js';
import { ICON_NAMES, registerPortraits } from '../sprites/portraits.js';
import { backdrop } from '../sprites/landscape.js';
import { house } from '../sprites/heraldry.js';
import { text, icon, COLORS, FONT_DISPLAY, cssColor } from '../ui/widgets.js';
import { burst, shine, rule } from '../ui/effects.js';
import { haptic } from '../haptics.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  preload() {
    registerIcons(this, ICON_NAMES);
    registerPortraits(this);
  }

  create() {
    this.starting = false;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.coarse = window.matchMedia('(any-pointer: coarse)').matches;
    this.leaders = shuffle(LEADERS).slice(0, 3);
    this.root = this.add.container();
    this.bg = null;
    this.layout();
    this.input.keyboard.on('keydown', this.onKey, this);
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown', this.onKey, this);
      this.scale.off('resize', this.layout, this);
    });
  }

  layout() {
    const { width, height } = this.scale.gameSize;
    if (!width || !height) return;
    this.bg?.destroy();
    this.bg = backdrop(this);
    const root = this.root;
    root.removeAll(true);
    const wide = width / height >= 1.04 || width >= 810;
    const h = wide ? 730 : 788;
    const scale = Math.max(0.01, Math.min((height - 14) / h, (width - 20) / (wide ? 874 : 345), 1.65));
    const w = Math.min((width - 20) / scale, wide ? 1000 : 490);
    const cx = w / 2;
    root.setPosition((width - w * scale) / 2, (height - h * scale) / 2).setScale(scale);
    const crownY = wide ? 50 : 43;
    shine(this,root,cx,crownY,286,166,0xff8c3e,0.36);
    rule(this,root,cx,crownY,wide ? 338 : 238);
    root.add(this.add.image(cx,crownY,'regalia').setDisplaySize(82,52));
    if (!this.reduced) {
      const star = this.add.image(cx+2,crownY-24,'glint').setTint(0xfff5ad).setScale(1.65);
      root.add(star);
      this.tweens.add({targets:star,alpha:0.18,scale:0.52,duration:950,yoyo:true,repeat:-1});
      star.once('destroy',()=>this.tweens.killTweensOf(star));
    }
    const titleY = wide ? 118 : 99;
    const title = text(this,root,cx,titleY,'CROWN & CHRONICLE',{
      origin:0.5,fontFamily:FONT_DISPLAY,fontSize:'62px',fontStyle:'700',letterSpacing:1,
      stroke:'#23142b',strokeThickness:6
    });
    const gold = title.context.createLinearGradient(0,8,0,title.height-8);
    ['#fffbe5','#fff0b9','#ffca65','#ed9942','#ffea9b'].forEach((color,i)=>gold.addColorStop(i/4,color));
    title.setFill(gold).setShadow(0,4,'#170e20',2,true,true).setScale(Math.min(1,(w-6)/title.width));
    text(this,root,cx,wide ? 184 : 148,'CHOOSE YOUR LEADER',{
      fontSize:wide?'15px':'13px',fontStyle:'700',letterSpacing:3,origin:0.5,strokeThickness:4
    });
    this.cards = this.leaders.map((leader,i)=>{
      const cw = wide ? (w-48)/3 : w, ch = wide ? 436 : 175;
      const x = wide ? cw/2 + i*(cw+24) : cx;
      const y = wide ? 444 : 265+i*187;
      const card = this.add.container(x,y);
      root.add(card);
      this.leaderCard(card,leader,i,cw,ch,wide);
      const hit = this.add.rectangle(x,y,cw,ch,0,0.001).setInteractive({useHandCursor:true});
      root.add(hit);
      hit.on('pointerdown',()=>this.choose(i));
      if (!this.coarse && !this.reduced) {
        const hover = over => {
          if (this.starting) return;
          this.tweens.killTweensOf(card);
          this.tweens.add({targets:card,scale:over?1.028:1,y:y-(over?7:0),alpha:1,duration:155,ease:'Power2'});
        };
        hit.on('pointerover',()=>hover(true));
        hit.on('pointerout',()=>hover(false));
      }
      if (!this.reduced && !this.starting) {
        card.setAlpha(0).setY(y+34);
        this.tweens.add({targets:card,y,alpha:1,duration:395,delay:i*85,ease:'Power3'});
      }
      return card;
    });
    text(this,root,cx,h-25,this.coarse?'Tap a banner to begin':'Click a banner or press 1, 2 or 3',{
      origin:0.5,fontSize:wide?'15px':'13px',color:'#fff3d0',strokeThickness:3
    });
  }

  leaderCard(card,leader,i,w,h,wide) {
    const {key,dark,mid,bright,shine:light} = house(this,leader.id);
    const x = -w/2, y = -h/2;
    const g = this.add.graphics();
    card.add(g);
    g.fillStyle(0x080519,0.52).fillRect(x-3,y+5,w+6,h+3);
    g.fillStyle(0x0d0e23).fillRect(x,y,w,h);
    const artW = wide ? w-10 : 97, artH = wide ? 164 : h-10;
    const ax = x+5, ay = y+5, cx = ax+artW/2, cy = ay+artH/2;
    // Woven sunburst tabard, inset enamel frame and sheet-gold corner caps.
    g.fillGradientStyle(mid,dark,dark,0x131029).fillRect(ax,ay,artW,artH);
    g.fillStyle(bright,0.14);
    for(let j=0;j<artW;j+=18) {
      g.fillTriangle(cx,cy,ax+j,ay,ax+j+8,ay);
      g.fillTriangle(cx,cy,ax+j,ay+artH,ax+j+8,ay+artH);
    }
    for(const d of [-1,1]) {
      const ex=cx+d*artW/2;
      for(let j=0;j<artH;j+=18) g.fillTriangle(cx,cy,ex,ay+j,ex,ay+j+8);
    }
    g.lineStyle(2,COLORS.gold,1).strokeRect(x,y,w,h);
    g.lineStyle(1,0xb78149,0.8).strokeRect(x+4,y+4,w-8,h-8);
    for (const a of [-1,1]) for (const b of [-1,1]) {
      const ex=a*w/2, ey=b*h/2;
      g.fillStyle(0xe4a74d).fillTriangle(ex,ey,ex-a*23,ey,ex,ey-b*23);
      g.fillStyle(0xffeaa2).fillTriangle(ex,ey,ex-a*14,ey,ex,ey-b*14);
      g.fillStyle(mid).fillRect(ex-a*6-2,ey-b*6-2,4,4);
    }
    const sealY = cy-(wide?0:8), r = wide?66:39;
    g.lineStyle(1,light,0.52).strokeCircle(cx,sealY,r).strokeCircle(cx,sealY,r-4);
    shine(this,card,cx,sealY,r*3.8,r*3.8,bright,0.52);
    const crest=this.add.image(cx,sealY,key);
    card.add(crest.setScale((wide?128:79)/crest.width));
    const badgeX = wide?x+29:cx, badgeY = wide?y+30:y+h-26;
    card.add(this.add.rectangle(badgeX,badgeY,21,21,0x100c22).setAngle(45).setStrokeStyle(1,COLORS.gold));
    text(this,card,badgeX,badgeY,String(i+1),{origin:0.5,fontSize:'15px',fontFamily:FONT_DISPLAY,fontStyle:'700',color:'#ffe495'});
    const tx = wide?0:x+114, tw = wide?w-36:w-130;
    const label=(offset,value,size,color,style={})=>{
      const t=text(this,card,tx,y+offset,value,{
        fontSize:`${size}px`,color,origin:{x:wide?0.5:0,y:0},align:wide?'center':'left',...style
      });
      if (t.width>tw) t.setScale(tw/t.width);
      return t;
    };
    label(wide?181:11,leader.name,wide?23:17,'#fff1ca',{fontFamily:FONT_DISPLAY,fontStyle:'700'});
    label(wide?211:32,leader.title,wide?14:11,'#ccc3dc',{fontFamily:FONT_DISPLAY,fontStyle:'italic'});
    const calls=leader.callings.map(id=>CALLINGS[id]);
    const calling=label(wide?237:49,calls.map(c=>c.name.toUpperCase()).join('   /   '),wide?10:9,cssColor(light),{fontStyle:'700',letterSpacing:0.6});
    if (wide) {
      calls.forEach((call,j)=>icon(this,card,(j?1:-1)*(calling.width/2+15),y+243,call.icon,15,light));
      rule(this,card,0,y+265,w-56);
    }
    for(const [kind,offset,space] of [['legacy',wide?279:66,wide?53:39],['decree',wide?354:119,wide?52:33]]) {
      label(offset,kind.toUpperCase(),wide?10:9,'#ffc469',{fontStyle:'700',letterSpacing:1.6});
      const desc=label(offset+(wide?17:12),leader[kind],wide?13:11,'#e9e6f4',{wordWrap:tw,lineSpacing:wide?2:0});
      desc.setScale(Math.min(desc.scaleX,space/desc.height));
    }
  }

  choose(i) {
    if (this.starting) return;
    this.starting=true;
    const start=()=>this.scene.start('Game',{leaderId:this.leaders[i].id});
    if (this.reduced) return start();
    haptic('tick');
    this.cards.forEach((card,j)=>{
      this.tweens.killTweensOf(card);
      this.tweens.add({targets:card,scale:i===j?1.09:0.86,alpha:i===j?1:0,duration:255});
    });
    const card=this.cards[i];
    burst(this,this.root,card.x,card.y,COLORS.goldLight,54);
    this.cameras.main.fadeOut(385,9,8,26);
    this.time.delayedCall(395,start);
  }

  onKey(event) {
    if (['1','2','3'].includes(event.key)) this.choose(Number(event.key)-1);
    else if (event.key==='Enter' || event.key===' ') this.choose(0);
  }
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
