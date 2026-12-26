import { battleMusic, musicPosition } from '../music.js';
import { figureById, leaderById } from '../data/cards.js';
import { backdrop } from '../sprites/landscape.js';
import { drawGuard } from '../sprites/companies.js';
import { house } from '../sprites/heraldry.js';
import { FIELDS } from '../sprites/palette.js';
import { text, COLORS, cssColor, FONT_DISPLAY, icon, panel } from '../ui/widgets.js';
import { burst, shine, chapter } from '../ui/effects.js';
import { haptic } from '../haptics.js';

const sides = [0x61e4ff, 0xff806a];
const plans = { vanguard:'Vanguard', phalanx:'Phalanx', envelopment:'Envelopment' };

// This scene plays a recording. No random draws, damage or rewards are resolved here.
export class BattleScene extends Phaser.Scene {
  constructor() { super('Battle'); }

  create(data) {
    battleMusic(true);
    musicPosition('battle');
    this.campaign = data;
    this.report = data.report;
    this.index = 0;
    this.done = false;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.coarse = window.matchMedia('(any-pointer: coarse)').matches;
    this.field = (this.report.round - 1) % FIELDS.length;
    this.bg = null;
    this.stage = this.add.container();
    this.next = null;
    this.layout();
    this.input.on('pointerdown', this.finish, this);
    this.input.keyboard.on('keydown', this.key, this);
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      battleMusic(false);
      this.input.off('pointerdown', this.finish, this);
      this.input.keyboard.off('keydown', this.key, this);
      this.scale.off('resize', this.layout, this);
    });
  }

  key(e) {
    if (!e.repeat && [' ', 'Enter', 'Escape'].includes(e.key)) this.finish();
  }

  finish() {
    if (this.done) return;
    this.done = true;
    if (this.campaign.session) {
      this.campaign.session.stopBattle();
      this.campaign.session.display();
      return;
    }
    this.scene.start(this.campaign.run?.tutorial ? 'Tutorial' : 'Game', this.campaign);
  }

  layout() {
    const {width,height} = this.scale.gameSize;
    if (!width || !height || this.done) return;
    // On rotation, resume from the last committed strike, not a half-finished tween.
    this.next?.remove();
    this.tweens.killAll();
    this.stage.removeAll(true);
    this.bg?.destroy();
    this.bg = backdrop(this, this.field);
    const wide = width/height > 1.1;
    const s = Math.min(height/660,width/(wide ? 790 : 358));
    this.w = Math.min(width/s,1210);
    this.h = height/s;
    this.wide = wide;
    this.stage.setScale(s).setPosition((width-this.w*s)/2,0);
    const cx=this.w/2, h=this.h, r=this.report;
    this.duelY = h*(wide?0.605:0.536);
    const heading = this.label(this.stage,cx,wide?40:98,FIELDS[this.field].name,wide?30:23,COLORS.goldLight,true);
    heading.setScale(Math.min(1,(wide?this.w*0.35:this.w*0.86)/heading.width));
    const roundLabel = (this.campaign.replaying ? 'REPLAY  ·  ' : '') + (r.chapter ? `CH. ${r.chapter}  ·  R.` : 'ROUND');
    this.label(this.stage,cx,wide?72:126,`${roundLabel}  ${r.round}`,12);
    [r.playerLeaderId, r.rivalLeaderId].forEach((id,side)=>{
      const d = side ? 1 : -1;
      const left = side ? this.w - (wide?250:this.w/2) : 0;
      const w = wide?250:this.w/2;
      const banner=this.add.container(left,12);
      this.stage.add(banner);
      panel(this,banner,6,0,w-12,66,{fill:COLORS.panelDark,stroke:sides[side],alpha:0.93});
      const crest=house(this,id);
      const x=w/2+d*(w/2-32);
      shine(this,banner,x,33,62,60,crest.bright,0.42);
      const mark=this.add.image(x,32,crest.key);
      banner.add(mark.setScale(40/mark.width));
      const name=this.label(banner,w/2-d*21,22,leaderById(id).name,wide?16:13,sides[side],true);
      name.setScale(Math.min(1,(w-68)/name.width));
      this.label(banner,w/2-d*21,45,plans[side?r.aiPlan:r.playerPlan],wide?14:12);
      if (!this.reduced) this.tweens.add({targets:banner,x:{from:left+d*w,to:left},duration:370,ease:'Power3'});
    });
    this.line = this.label(this.stage,cx,h-73,'Campaign',wide?19:15,COLORS.ink,true).setAlpha(0);
    this.label(this.stage,cx,h-38,this.coarse?'Tap to skip':'Click or press Space to skip',13,COLORS.muted);
    const replay = r.replay;
    this.troops = this.add.container();
    this.stage.add(this.troops);
    this.fx = this.add.container();
    this.stage.add(this.fx);
    this.form(this.index ? replay.strikes[this.index-1].after : replay.opening, true);
    if (!this.index && !this.reduced) {
      this.raiseBanners();
      chapter(this,this.fx,cx,h*0.39,Math.min(this.w,690),'CAMPAIGN',`${plans[r.playerPlan]}  vs  ${plans[r.aiPlan]}`,'swords');
    }
    this.wait(this.reduced?250:this.index?280:1090,()=>this.strike());
  }

  raiseBanners() {
    const {playerLeaderId,rivalLeaderId} = this.report;
    const w = Math.min(this.w * 0.34, 238), h = this.h * 0.67;
    [playerLeaderId,rivalLeaderId].forEach((id,i)=>{
      const d = i ? 1 : -1;
      const fabric = this.add.container(this.w/2 + d*(w/2 + 5), -h);
      this.fx.add(fabric);
      const {key, mid, dark, bright} = house(this,id);
      const g = this.add.graphics();
      fabric.add(g);
      g.fillGradientStyle(dark,mid,mid,dark).fillRect(-w/2,0,w,h);
      g.fillStyle(COLORS.gold).fillTriangle(-w/2,h,w/2,h,0,h+55);
      g.fillStyle(mid).fillTriangle(-w/2+3,h,w/2-3,h,0,h+50);
      for(const edge of [-1,1]) {
        const x = edge*(w/2-4);
        g.lineStyle(2,COLORS.gold).lineBetween(x,0,x,h);
        g.lineStyle(1,COLORS.goldLight,0.5).lineBetween(x-edge*5,0,x-edge*5,h-5);
      }
      const crestY = this.h*0.21;
      shine(this,fabric,0,crestY,w,w,bright,0.75);
      const crest = this.add.image(0,crestY,key);
      fabric.add(crest.setScale(Math.min(w*0.72,this.h*0.15)/crest.width));
      icon(this,fabric,0,h-40,['swords','shield','target'][['vanguard','phalanx','envelopment'].indexOf(i?this.report.aiPlan:this.report.playerPlan)],42,COLORS.goldLight);
      this.tweens.add({targets:fabric,y:0,duration:245,ease:'Power3'});
      this.tweens.add({targets:fabric,y:-h-60,delay:720,duration:310,ease:'Cubic.easeIn',onComplete:()=>fabric.destroy()});
    });
  }

  wait(delay, action) {
    this.next=this.time.delayedCall(delay,()=>{
      this.next=null;
      if (!this.done) action();
    });
  }

  label(root,x,y,value,size,color=COLORS.ink,display=false) {
    return text(this,root,x,y,value,{fontSize:`${size}px`,fontStyle:'700',origin:0.5,
      fontFamily:display?FONT_DISPLAY:undefined,color:cssColor(color),strokeThickness:size>20?5:3});
  }

  form(queues, entering=false) {
    const previous=entering?new Map():this.units;
    this.units=new Map();
    this.troops.removeAll(true);
    queues.forEach((queue,side)=>{
      // In combat the attacker rotates to the back of the queue. Keep the
      // visual ranks stable and only close gaps left by fallen companies.
      const survivors=[...previous.keys()].filter(id=>queue.some(f=>f.uid===id));
      const ordered=survivors.map(id=>queue.find(f=>f.uid===id)).concat(queue.filter(f=>!previous.has(f.uid)));
      const dir=side?1:-1;
      const rows=ordered.length>4?2:1;
      const columns=Math.ceil(ordered.length/rows);
      const spacing=Math.min(this.wide?121:98,this.w*(this.wide?0.397:0.94)/Math.max(1,columns));
      const size=Math.min(spacing*0.92,rows===1?(this.wide?113:88):(this.wide?78:57));
      ordered.forEach((f,i)=>{
        const row=Math.floor(i/columns), count=Math.min(columns,ordered.length-row*columns);
        const dx=(i%columns-(count-1)/2)*spacing;
        const x=this.w/2+dx+(this.wide?dir*this.w*0.254:0);
        const y=this.wide?this.duelY+(row-(rows-1)*0.5)*126:this.duelY-dir*(this.h*0.174+(row-(rows-1)*0.5)*93);
        const unit=this.add.container(x,y);
        this.troops.add(unit);
        unit.add(this.add.ellipse(0,size*0.39,size*0.96,size*0.21,0x090719,0.7));
        shine(this,unit,0,size*0.37,size*1.29,size*0.28,sides[side],0.59);
        const weapon=drawGuard(this,unit,side,figureById(f.cardId).callings[0],size);
        if (f.legend) icon(this,unit,0,-size*0.51,'crown',18,COLORS.goldLight);
        if (f.shield) unit.add(this.add.circle(0,0,size*0.53,0xffe890,0.12).setStrokeStyle(2,COLORS.goldLight));
        if (f.taunt) icon(this,unit,-size*0.35,0,'shield',16,sides[side]);
        const label=this.label(unit,0,size*0.44+6,f.name,12,sides[side]);
        label.setScale(Math.min(1,(spacing-2)/label.width));
        const stats=this.label(unit,0,size*0.44+21,`${f.atk} / ${f.hp}`,13);
        const old=previous.get(f.uid);
        if (!this.reduced) {
          unit.setPosition(old?old.x:x+dir*40,old?old.y:y).setAlpha(old?1:0);
          this.tweens.add({targets:unit,x,y,alpha:1,duration:160,delay:entering?i*35:0,ease:'Power2'});
          if (!entering && !old) burst(this,this.fx,x,y,sides[side],16);
        }
        this.units.set(f.uid,{unit,side,x,y,size,stats,weapon});
      });
    });
  }

  strike() {
    const replay=this.report.replay;
    const step=replay.strikes[this.index];
    if (!step) return this.outcome();
    const a=this.units.get(step.attacker), b=this.units.get(step.target);
    const pair=[a,b];
    const before=this.index?replay.strikes[this.index-1].after:replay.opening;
    const name=id=>before.flat().find(f=>f.uid===id).name;
    this.line.setText(`${name(step.attacker)}  ${step.arrows?'fires on':'strikes'}  ${name(step.target)}`);
    this.line.setAlpha(1).setScale(Math.min(1,(this.w-18)/this.line.width));
    const tempo=Math.max(0.62,Math.min(1,11/replay.strikes.length));
    if (!this.reduced) {
      const direction = a.side ? -1 : 1;
      this.tweens.add({targets:a.weapon,angle:-38*direction,duration:145*tempo,ease:'Cubic.easeOut',
        onComplete:()=>this.tweens.add({targets:a.weapon,angle:50*direction,duration:110*tempo,ease:'Quad.easeIn'})});
      for(const {unit,side,size} of pair) {
        this.troops.bringToTop(unit);
        this.tweens.add({targets:unit,x:this.w/2+(side?1:-1)*(this.wide?64:45),
          y:this.duelY,scale:(this.wide?134:95)/size,duration:245*tempo,ease:'Quad.easeIn'});
      }
      for (const {unit} of this.units.values()) {
        if(unit!==a.unit && unit!==b.unit) unit.setAlpha(0.36);
      }
    }
    this.wait(260*tempo,()=>this.impact(step,pair,tempo));
  }

  impact(step,pair,tempo) {
    const cx=this.w/2, y=this.duelY;
    if (!this.reduced) {
      this.cameras.main.shake(125,0.005);
      const arc=this.add.graphics();
      this.fx.add(arc);
      for (let j=1;j<10;j++) {
        arc.lineStyle(j*.72, j<7?0xffda88:0xfffbdf, .26+j*.07);
        const theta=pair[0].side ? .25 : 2.9;
        const start=theta+(pair[0].side?1:-1)*j*.22;
        const end=start+(pair[0].side?1:-1)*.24;
        arc.lineBetween(cx+82*Math.cos(start),y-88*Math.sin(start),cx+82*Math.cos(end),y-88*Math.sin(end));
      }
      this.tweens.add({targets:arc,alpha:0,y:17,duration:260,onComplete:()=>arc.destroy()});
      haptic('impact');
      burst(this,this.fx,cx,y,step.arrows?0xff795d:COLORS.goldLight,40);
      for(const angle of [-38,38]) {
        const slash=shine(this,this.fx,cx,y,18,285,0xfff2ac,1).setAngle(angle);
        this.tweens.add({targets:slash,alpha:0,scaleY:2,scaleX:0.01,duration:300,onComplete:()=>slash.destroy()});
      }
    }
    for (const [i,who] of pair.entries()) {
      const {unit,side,stats}=who;
      const uid=i?step.target:step.attacker;
      const after=step.after[side].find(f=>f.uid===uid);
      const hits=step.hits.filter(hit=>hit.uid===uid);
      const message=hits.map(hit=>hit.blocked?'Block':`−${hit.amount}`).join(' ');
      stats.setText(after?`${after.atk} / ${after.hp}`:'Fallen');
      if (message) {
        const loss=this.label(this.fx,unit.x,unit.y-(this.wide?89:65),message,25,hits.some(v=>v.blocked)?COLORS.goldLight:0xffac93,true);
        this.tweens.add({targets:loss,y:loss.y-(this.reduced?0:24),alpha:0,delay:230*tempo,duration:310*tempo,onComplete:()=>loss.destroy()});
      }
      if (!after && !this.reduced) {
        burst(this,this.fx,unit.x,unit.y,sides[side],18);
        this.tweens.add({targets:unit,angle:side?25:-25,y:unit.y+22,alpha:0,duration:270*tempo});
      } else if (!this.reduced) {
        this.tweens.add({targets:unit,x:who.x,y:who.y,scale:1,delay:165*tempo,duration:215*tempo,ease:'Power2'});
      }
    }
    this.wait(435*tempo,()=>{
      this.index++;
      this.form(step.after);
      this.wait(210,()=>this.strike());
    });
  }

  outcome() {
    if (this.reduced) return this.finish();
    const {winner,damage}=this.report;
    const session = this.campaign.session;
    const left = !session || session.data.run.player.leaderId === this.report.playerLeaderId;
    const won=winner===(left?'left':'right'), draw=winner==='draw';
    if (session && ![this.report.playerLeaderId,this.report.rivalLeaderId].includes(session.data.run.player.leaderId)) {
      const id = winner === 'left' ? this.report.playerLeaderId : this.report.rivalLeaderId;
      chapter(this,this.fx,this.w/2,this.h*0.44,Math.min(this.w,660),draw?'NO DAMAGE':damage+' DAMAGE',
        draw?'Stalemate':leaderById(id).name+' wins',draw?'scale':'trophy',COLORS.goldLight);
      return this.wait(1110,()=>this.finish());
    }
    const color=draw?COLORS.muted:won?COLORS.goldLight:COLORS.red;
    chapter(this,this.fx,this.w/2,this.h*0.44,Math.min(this.w,660),draw?'NO DAMAGE':`${damage} DAMAGE ${won?'DEALT':'TAKEN'}`,
      draw?'Stalemate':won?'Victory':'Defeat',draw?'scale':won?'trophy':'skull',color);
    this.wait(1110,()=>this.finish());
  }
}
