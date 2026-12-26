import { GameScene } from './GameScene.js';
import { lessonFor, startTutorial } from '../game/tutorial.js';

export class TutorialScene extends GameScene {
  constructor() { super('Tutorial'); }

  init(data) {
    const run = data?.run?.tutorial ? data.run : startTutorial();
    super.init({ run, leaderId: run.player.leaderId, report: data?.report });
  }

  create() {
    const guide = this.guide = document.createElement('aside');
    guide.className = 'lesson';
    guide.innerHTML = `<div aria-live="polite"><strong></strong><p></p></div>
      <button type="button" aria-label="End tutorial and return to title">Menu</button>
      <progress max="9" aria-label="Tutorial progress"></progress>`;
    guide.querySelector('button').onclick = () => this.scene.start('Menu');
    document.body.append(guide);
    this.events.once('shutdown', () => {
      guide.remove();
      this.finishDialog?.remove();
      this.finishDialog = null;
    });
    super.create();
  }

  layout() {
    this.updateGuide();
    super.layout();
  }

  updateGuide() {
    const lesson = this.lesson = lessonFor(this.run, this.selected, this.modal);
    this.guide.hidden = !!lesson.done;
    if (lesson.done) return;
    this.guide.querySelector('strong').textContent = `Tutorial  ${lesson.step}/9   ·   ${lesson.title}`;
    this.guide.querySelector('p').textContent = lesson.body;
    this.guide.querySelector('progress').value = lesson.step;
    this.topInset = this.guide.offsetHeight + 8;
  }

  render() {
    const previous = this.topInset;
    this.updateGuide();
    if (previous !== this.topInset) return super.layout();
    super.render();
    if (this.lesson.done && !this.finishDialog) this.complete();
  }

  complete() {
    const dialog = this.finishDialog = document.createElement('dialog');
    dialog.className = 'rk tutorial-end';
    dialog.setAttribute('aria-labelledby', 'lesson-end');
    dialog.innerHTML = `<div class="rk-mark">♛</div><h2 id="lesson-end">Tutorial complete</h2>
      <p>Your Decree is ready. Keep your Court and take the next battle in Classic, or choose a new leader from the title screen.</p>
      <p>Next, try the crown to Ascend. Higher Eras unlock stronger recruits and Edicts.</p>
      <button class="gold" type="button">Continue in Classic</button>
      <button type="button">Play tutorial again</button>
      <button type="button">Return to title</button>`;
    const [play, retry, menu] = dialog.querySelectorAll('button');
    play.onclick = () => {
      delete this.run.tutorial;
      this.scene.start('Game', { run: this.run, leaderId: this.leaderId, resuming: true });
    };
    retry.onclick = () => this.scene.restart({});
    menu.onclick = () => this.scene.start('Menu');
    dialog.oncancel = e => { e.preventDefault(); menu.click(); };
    dialog.onkeydown = e => e.stopPropagation();
    document.body.append(dialog);
    dialog.showModal();
  }

  // Gate both keyboard and pointer actions. Inspecting a card or opening
  // help is always safe, but spending out of order could strand the lesson.
  selectShop(i) { if (i === this.lesson.offer) super.selectShop(i); }
  doBuyFigure(i) { if (i === this.lesson.offer && this.selected?.index === i) super.doBuyFigure(i); }
  doFreeze() { if (this.lesson.symbol === 'snowflake') super.doFreeze(); }
  doToBattle() { if (this.lesson.symbol === 'swords') super.doToBattle(); }
  doDecree() { if (this.lesson.symbol === 'scroll-text') super.doDecree(); }
  doRefresh() {}
  doAscend() {}
  doSellSelected() {}
  doMove() {}
  selectBoard() {}
  openChronicle() {}

  onKey(event) {
    if (this.finishDialog || event.repeat || event.target.closest?.('.lesson')) return;
    super.onKey(event);
  }
}
