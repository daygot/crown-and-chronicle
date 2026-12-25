import { GameScene } from './GameScene.js';
import { getRival, edictCost, canCastEdict } from '../game/engine.js';

// Reuse the Court and controls. Only a server response can change this run.
export class KingdomsScene extends GameScene {
  constructor() { super('Kingdoms'); }

  init({ session }) {
    this.session = session;
    session.scene = this;
    const run = session.data.run;
    super.init({ run, leaderId: run.player.leaderId, resuming: true });
    this.topInset = 44;
  }

  create() {
    super.create();
    this.receive(null, this.session.data);
    this.session.display();
  }

  receive(before, data, action) {
    const changed = !before || before.round !== data.round || before.phase !== data.phase;
    const personal = changed || before.seq !== data.seq;
    const redraw = personal || JSON.stringify(before.roster) !== JSON.stringify(data.roster)
      || JSON.stringify(before.left) !== JSON.stringify(data.left);
    this.run = data.run;
    if (!redraw) return;
    if (personal) {
      if (!['left','right'].includes(action)) this.selected = null;
      this.modal = this.run.pendingDiscovers.length ? { type:'discover' } : null;
      if (data.insight) this.planDialog(data.insight);
      if (changed) this.setField(true);
      if (changed || ['ascend','refresh'].includes(action)) this.deal = true;
    } else if (this.modal?.type === 'battlePlan') this.planDialog(data.insight);
    this.render();
  }

  order(action, value) {
    const s = this.session;
    if (s.dialog.open || s.playing || s.sending || s.data.roster[s.data.index].ready && !s.data.insight) return;
    s.send(action, value);
  }

  offerInfo(item, index, selected) {
    const details = super.offerInfo(item,index,selected);
    if (index != null) {
      const n = this.session.data.left[item.cardId];
      details.content.meta += n ? ` · ${n} left in pool` : ' · Last available copy';
    }
    return details;
  }

  doBuyFigure(i) { if (!this.modal) this.order('buy', i); }
  doBuyEdict() { if (!this.modal) this.order('edict'); }
  doSellSelected() { if (!this.modal && this.selected?.uid) this.order('sell', this.selected.uid); }
  doMove(dir) { if (!this.modal && this.selected?.uid) this.order(dir < 0 ? 'left' : 'right', this.selected.uid); }
  doRefresh() { if (!this.modal) this.order('refresh'); }
  doFreeze() { if (!this.modal) this.order('freeze'); }
  doAscend() { if (!this.modal) this.order('ascend'); }
  chooseDiscoverCard(id) { this.order('discover', id); }
  chooseZhuge(choice) { this.order('zhuge', choice.edict.id); }

  doDecree() {
    if (this.modal) return;
    const player = this.run.player;
    if (player.leaderId !== 'zhuge') return this.order('decree');
    if (player.decreeUsed || !player.authority) return this.showToast('Decree unavailable.');
    const choices = this.session.data.edicts.map(({ edict }) => ({
      edict, cost: edictCost(this.run, edict, { allowZero:true, extraReduction:1 }),
      legal: canCastEdict(this.run, edict)
    }));
    this.modal = { type: 'zhuge', choices };
    this.render();
  }

  planDialog(insight) {
    this.modal = { type: 'battlePlan', setup: { rival:getRival(this.run), insight } };
  }

  doToBattle() {
    if (this.modal || this.session.sending) return;
    if (!this.run.player.board.length) return this.showToast('Recruit a figure first.');
    if (this.run.rivalId == null) return this.order('ready','vanguard');
    this.planDialog(null);
    this.render();
  }

  choosePlan(plan) { this.order(this.session.data.insight ? 'counter' : 'ready', plan); }
  onKey(event) {
    if (event.key === 'Escape' && this.modal?.type === 'battlePlan' && !this.session.data.insight) {
      this.modal = null;
      return this.render();
    }
    super.onKey(event);
  }
}
