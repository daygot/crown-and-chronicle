import { KingdomSession } from '../ui/kingdoms.js';
import { LEADERS, CALLINGS } from '../data/cards.js';
import { registerIcons } from '../icons.js';
import { ICON_NAMES, registerPortraits } from '../sprites/portraits.js';
import { backdrop } from '../sprites/landscape.js';
import { house } from '../sprites/heraldry.js';
import { text, icon, button, panel, COLORS, FONT_DISPLAY, cssColor } from '../ui/widgets.js';
import { burst, shine, rule } from '../ui/effects.js';
import { loadDynasty, cloud, syncMessage } from '../game/save.js';
import { haptic } from '../haptics.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  preload() {
    registerIcons(this, ICON_NAMES);
    registerPortraits(this);
  }

  create() {
    this.starting = false;
    this.endless = false;
    this.saved = loadDynasty();
    this.checking = false;
    this.replacing = null;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.coarse = window.matchMedia('(any-pointer: coarse)').matches;
    this.leaders = shuffle(LEADERS).slice(0, 3);
    this.root = this.add.container();
    this.bg = null;
    this.layout();
    if (cloud) {
      const refresh = () => {
        if (!document.hidden && !this.room && !this.starting && this.replacing == null) this.refreshSlot();
      };
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('online', refresh);
      this.events.once('shutdown', () => {
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('online', refresh);
      });
      refresh();
    }
    this.input.keyboard.on('keydown', this.onKey, this);
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown', this.onKey, this);
      this.scale.off('resize', this.layout, this);
    });
  }

  async refreshSlot() {
    if (this.checking) return;
    this.checking = true;
    if (this.syncLabel?.active) this.syncLabel.setText('Checking cloud save…');
    if (cloud.busy) await cloud.busy;
    await cloud.sync({ atMenu: true, refresh: true });
    this.checking = false;
    this.checkedAt = Date.now();
    if (this.starting || !this.sys.isActive()) return;
    const saved = loadDynasty();
    const changed = JSON.stringify(saved) !== JSON.stringify(this.saved);
    this.saved = saved;
    if (changed) this.layout();
    else this.syncLabel?.setText(syncMessage());
  }

  layout() {
    const { width, height } = this.scale.gameSize;
    if (!width || !height) return;
    this.bg?.destroy();
    this.bg = backdrop(this);
    const root = this.root;
    root.removeAll(true);
    const wide = width / height >= 1.04 || width >= 810;
    const footer = cloud ? 25 : 0;
    const extra = cloud && !wide ? 49 : 0;
    const h = extra + (wide ? 770 : 828) + (this.saved ? 52 : 0) + footer;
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
    const modeY = wide ? 190 : 153;
    for (const endless of [false, true]) {
      const active = endless === this.endless;
      button(this, root, {
        x: cx - (cloud && wide ? 94 : 0) + (endless ? 1 : -1) * 79, y: modeY, w: 150, h: 41,
        iconName: endless ? 'flag' : 'crown', label: endless ? 'Endless' : 'Classic',
        textColor: active ? COLORS.goldLight : COLORS.muted, selected: active,
        fill: active ? 0x493017 : COLORS.panelDark, onClick: () => this.mode(endless)
      });
    }
    if (cloud) button(this, root, {
      x: wide ? cx + 158 : cx, y: modeY + extra, w: wide ? 182 : 308, h: 41,
      label: 'Rival Kingdoms', iconName: 'swords', fontSize: 13,
      fill: 0x25284d, textColor: COLORS.goldLight, stroke: 0x9f885a,
      onClick: () => {
        if (this.checking || this.starting || this.room) return;
        this.room = new KingdomSession(this, cloud.owner);
      }
    });
    const description = this.endless ? 'Rebuild each chapter with one Legend and lasting Legacies.'
      : 'Defeat three rivals to win the crown.';
    text(this, root, cx, modeY + extra + 40, description, {
      fontSize: '11px', origin: 0.5, strokeThickness: 3, align: 'center', wordWrap: w - 8
    });
    this.cards = this.leaders.map((leader,i)=>{
      const cw = wide ? (w-48)/3 : w, ch = wide ? 436 : 175;
      const x = wide ? cw/2 + i*(cw+24) : cx;
      const y = wide ? 484 : 305+extra+i*187;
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
    if (this.saved) {
      const { player, dynasty, round } = this.saved.run;
      const leader = LEADERS.find(l => l.id === player.leaderId);
      button(this, root, {
        x: cx, y: h - 70 - footer, w: 330, h: 42, iconName: 'play', stroke: COLORS.gold,
        label: `Resume · ${leader.name} · Ch. ${dynasty.chapter}, R. ${round}`,
        onClick: () => this.resume()
      });
    }
    if (cloud) {
      this.syncLabel = text(this, root, cx, h - 43, this.checking ? 'Checking cloud save…' : syncMessage(), {
        fontSize: '13px', color: cssColor(COLORS.goldLight), origin: 0.5, strokeThickness: 3
      });
    }
    const hint = this.coarse ? 'Tap a leader to begin' : '1–3  Choose leader    ·    E  Switch mode' + (this.saved ? '    ·    R  Resume' : '');
    text(this,root,cx,h-25,hint,{
      origin:0.5,fontSize:wide?'14px':'12px',color:'#fff3d0',strokeThickness:3
    });
    if (this.replacing != null) {
      const y = h / 2;
      root.add(this.add.rectangle(cx, y, width / scale, height / scale, COLORS.bg, 0.85).setInteractive());
      panel(this, root, cx - 168, y - 88, 336, 176, { stroke: COLORS.gold });
      text(this, root, cx, y - 51, 'Replace saved dynasty?', {
        origin: 0.5, fontFamily: FONT_DISPLAY, fontSize: '21px', color: cssColor(COLORS.goldLight)
      });
      text(this, root, cx, y - 10, 'Starting a new Endless run will replace your saved chapter and all its Legacies.', {
        origin: 0.5, align: 'center', wordWrap: 294, fontSize: '12px'
      });
      button(this, root, { x: cx - 74, y: y + 43, w: 134, h: 44, label: 'Cancel', onClick: () => this.cancelReplace() });
      button(this, root, { x: cx + 74, y: y + 43, w: 134, h: 44, label: 'Start new', stroke: COLORS.red,
        onClick: () => this.startLeader(this.replacing) });
    }
  }

  mode(endless) {
    if (this.starting || this.replacing != null || this.endless === endless) return;
    this.endless = endless;
    this.layout();
  }

  async resume() {
    if (this.starting || this.replacing != null || !this.saved || this.checking) return;
    if (cloud && Date.now() - this.checkedAt > 3000) await this.refreshSlot();
    if (this.starting || !this.saved) return;
    this.starting = true;
    this.scene.start('Game', this.saved);
    this.saved = null;
  }

  cancelReplace() {
    this.replacing = null;
    this.layout();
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
    if (this.starting || this.replacing != null || (this.endless && this.checking)) return;
    if (this.endless && this.saved) {
      this.replacing = i;
      this.layout();
      return;
    }
    this.startLeader(i);
  }

  startLeader(i) {
    if (this.starting) return;
    this.starting=true;
    const start=()=>this.scene.start('Game',{leaderId:this.leaders[i].id, endless:this.endless});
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
    if (this.starting || event.repeat || (cloud && document.querySelector('dialog[open]'))) return;
    if (this.replacing != null) {
      if (event.key === 'Escape') this.cancelReplace();
      if (event.key === 'Enter') this.startLeader(this.replacing);
      return;
    }
    if (event.key.toLowerCase() === 'e') return this.mode(!this.endless);
    if (event.key.toLowerCase() === 'r') return this.resume();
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
