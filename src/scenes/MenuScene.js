import { musicPosition } from '../music.js';
import { KingdomSession } from '../ui/kingdoms.js';
import { LEADERS, CALLINGS } from '../data/cards.js';
import { registerIcons } from '../icons.js';
import { ICON_NAMES, registerPortraits, installPaintings } from '../sprites/portraits.js';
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
    musicPosition('menu');
    installPaintings(this);
    document.getElementById("opening")?.remove();
    this.starting = false;
    this.endless = false;
    this.guestLogin = !cloud && document.querySelector('meta[name="guest-login"]')?.content;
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
    const online = cloud || this.guestLogin;
    const footer = online ? 25 : 0;
    const extra = wide ? 0 : 49;
    const h = extra + (wide ? 770 : 828) + (this.saved ? 52 : 0) + footer;
    const scale = Math.max(0.01, Math.min((height - 14) / h, (width - 20) / (wide ? 874 : 345), 1.65));
    const w = Math.min((width - 20) / scale, wide ? 940 : 490);
    const cx = w / 2;
    root.setPosition((width - w * scale) / 2, (height - h * scale) / 2).setScale(scale);
    const crownY = wide ? 43 : 40;
    shine(this,root,cx,crownY,286,166,0xff8c3e,0.36);
    rule(this,root,cx,crownY,wide ? 338 : 238);
    root.add(this.add.image(cx,crownY,'regalia').setDisplaySize(82,52));
    if (!this.reduced) {
      const star = this.add.image(cx+2,crownY-24,'glint').setTint(0xfff5ad).setScale(1.65);
      root.add(star);
      this.tweens.add({targets:star,alpha:0.18,scale:0.52,duration:950,yoyo:true,repeat:-1});
      star.once('destroy',()=>this.tweens.killTweensOf(star));
    }
    const titleY = wide ? 106 : 96;
    const title = text(this,root,cx,titleY,'CROWN & CHRONICLE',{
      origin:0.5,fontFamily:FONT_DISPLAY,fontSize:'58px',fontStyle:'700',letterSpacing:3,
      stroke:'#23142b',strokeThickness:2
    });
    const gold = title.context.createLinearGradient(0,8,0,title.height-8);
    ['#fffbde','#fff2c7','#ffde90','#dd994c','#fff1ac'].forEach((color,i)=>gold.addColorStop(i/4,color));
    title.setFill(gold).setShadow(0,4,'#100c1d',6,true,true).setScale(Math.min(1,(w-6)/title.width));
    const modeY = wide ? 174 : 153;
    for (const endless of [false, true]) {
      const active = endless === this.endless;
      button(this, root, {
        x: cx - (wide ? (online ? 176 : 79) : 0) + (endless ? 1 : -1) * 79, y: modeY, w: 150, h: 41,
        iconName: endless ? 'flag' : 'crown', label: endless ? 'Endless' : 'Classic', fontSize: 14,
        textColor: active ? COLORS.goldLight : COLORS.muted, selected: active,
        fill: active ? 0x6b421d : COLORS.panelDark, onClick: () => this.mode(endless)
      });
    }
    button(this, root, {
      x: wide ? cx + (online ? 66 : 158) : cx - (online ? 90 : 0),
      y: modeY + extra, w: wide ? 158 : online ? 128 : 308, h: 41,
      label: 'Tutorial', iconName: 'book-open', fontSize: 14,
      fill: 0x153539, textColor: COLORS.goldLight, stroke: 0x70b2a4,
      onClick: () => this.tutorial()
    });
    if (online) button(this, root, {
      x: wide ? cx + 243 : cx + 68, y: modeY + extra, w: wide ? 176 : 172, h: 41,
      label: cloud ? 'Rival Kingdoms' : 'Sign in', iconName: cloud ? 'swords' : 'lock', fontSize: 13,
      fill: 0x25284d, textColor: COLORS.goldLight, stroke: 0x9f885a,
      onClick: () => {
        if (this.checking || this.starting || this.room) return;
        if (this.guestLogin) return window.location.assign(this.guestLogin);
        this.room = new KingdomSession(this, cloud.owner);
      }
    });
    const description = this.endless ? 'Rebuild each chapter with one Legend and lasting Legacies.'
      : 'Defeat three rivals to win the crown.';
    text(this, root, cx, modeY + extra + (wide ? 61 : 40), description, {
      fontSize: wide ? '13px' : '12px', origin: 0.5, strokeThickness: 3, align: 'center', wordWrap: w - 8
    });
    if(wide) {
      const y=modeY+39;
      for(const d of [-1,1]) rule(this,root,cx+d*167,y,113);
      text(this,root,cx,y,'CHOOSE YOUR LEADER',{fontFamily:FONT_DISPLAY,fontStyle:'700',letterSpacing:2.2,fontSize:'13px',origin:.5,color:'#fff0c4',strokeThickness:3});
    }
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
        card.setAlpha(0.82).setY(y+8);
        this.tweens.add({targets:card,y,alpha:1,duration:285,delay:i*44,ease:'Power3'});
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
    if (online) {
      const message = this.guestLogin ? 'Sign in for cloud saves and multiplayer'
        : this.checking ? 'Checking cloud save…' : syncMessage();
      this.syncLabel = text(this, root, cx, h - 43, message, {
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

  tutorial() {
    if (this.starting || this.room || this.replacing != null || this.checking) return;
    this.starting = true;
    this.scene.start('Tutorial', {});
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
    const {key,dark,shine:light} = house(this,leader.id);
    const x = -w/2, y = -h/2, art = wide ? w-10 : Math.min(w*.35,h-12);
    const left=x+5, top=y+5;
    const bg=this.add.graphics();
    card.add(bg);
    bg.fillStyle(0x030517,.62).fillRect(x-3,y+4,w+6,h+5);
    bg.fillGradientStyle(dark,dark,0x0b1025,0x0b1025).fillRect(x,y,w,h);
    bg.fillStyle(0x070d21,.76).fillRect(x,y,w,h);
    const image=this.add.image(left,top,'portrait-'+leader.id).setOrigin(0).setDisplaySize(art,art);
    card.add(image);
    const edge=this.add.graphics();
    card.add(edge);
    if(wide) {
      edge.fillGradientStyle(0x0a1026,0x0a1026,0x0a1026,0x0a1026,0,0,1,1).fillRect(left,y+146,art,104);
      edge.fillStyle(0x0a1026,1).fillRect(left,y+250,art,h-255);
      edge.fillGradientStyle(dark,dark,0x0a1026,0x0a1026,.22,.22,0,0).fillRect(left,y+250,art,h-255);
    } else {
      edge.fillGradientStyle(0x090f23,0x090f23,0x090f23,0x090f23,0,0,1,1).fillRect(left,top+art*.67,art,art*.33);
      edge.lineStyle(1,0xf7d18a,.4).lineBetween(left+art+1,y+9,left+art+1,y+h-9);
    }
    edge.lineStyle(1.4,0xf7d9a0).strokeRect(x,y,w,h);
    edge.lineStyle(1,0xc9954c,.75).strokeRect(x+4,y+4,w-8,h-8);
    for (const dx of [-1,1]) for(const dy of [-1,1]) {
      const ex=x+(dx<0?w:0),ey=y+(dy<0?h:0);
      edge.lineStyle(2,0xffdf97,1).lineBetween(ex+dx*22,ey,ex,ey+dy*22);
      edge.fillStyle(0xd59841).fillTriangle(ex,ey,ex+dx*16,ey,ex,ey+dy*16);
      edge.fillStyle(0xffedbc).fillCircle(ex+4*dx,ey+4*dy,2);
    }
    const emblem = wide ? [w/2-32,y+33,43] : [left+art/2,y+h-31,40];
    card.add(this.add.image(emblem[0],emblem[1],key).setDisplaySize(emblem[2],emblem[2]));
    if(!this.coarse) {
      const bx=x+23,by=y+24;
      card.add(this.add.rectangle(bx,by,21,21,0x100c22,.95).setAngle(45).setStrokeStyle(1,0xffd893));
      text(this,card,bx,by,String(i+1),{origin:0.5,fontSize:'14px',fontFamily:FONT_DISPLAY,fontStyle:'700',color:'#ffe495'});
    }
    const tx=wide?0:left+art+13, tw=wide?w-30:w-art-30;
    const label=(offset,value,size,color,style={})=>{
      const t=text(this,card,tx,y+offset,value,{
        fontSize:`${size}px`,color,origin:{x:wide?.5:0,y:0},align:wide?'center':'left',...style
      });
      if (t.width>tw) t.setScale(tw/t.width);
      return t;
    };
    label(wide?206:10,leader.name,wide?25:18,'#fff2cd',{fontFamily:FONT_DISPLAY,fontStyle:'700',strokeThickness:2});
    label(wide?237:32,leader.title,wide?15:12,'#e9d7bf',{fontFamily:FONT_DISPLAY,fontStyle:'italic'});
    const calls=leader.callings.map(id=>CALLINGS[id]);
    const calling=label(wide?265:51,calls.map(c=>c.name.toUpperCase()).join('   /   '),wide?10:9,cssColor(light),{fontStyle:'700',letterSpacing:1});
    if (wide) {
      calls.forEach((call,j)=>icon(this,card,(j?1:-1)*(calling.displayWidth/2+14),y+271,call.icon,14,light));
      rule(this,card,0,y+290,w-50);
    }
    for (const [kind,offset,space] of [['legacy',wide?302:68,wide?43:37],['decree',wide?368:119,wide?42:34]]) {
      label(offset,kind.toUpperCase(),wide?10:9,'#ffce7a',{fontStyle:'700',letterSpacing:1.6});
      const desc=label(offset+(wide?16:12),leader[kind],wide?13:11.5,'#edeaf3',{wordWrap:tw,lineSpacing:wide?1:0});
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
    if (event.key.toLowerCase() === 't') return this.tutorial();
    if (this.guestLogin && event.key.toLowerCase() === 'l') return window.location.assign(this.guestLogin);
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
