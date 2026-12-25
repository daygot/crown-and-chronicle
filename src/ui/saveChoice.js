import { leaderById, figureById } from '../data/cards.js';

function summary(save) {
  if (!save) return 'No active dynasty';
  const { player, dynasty, round } = save.run;
  const stage = save.reportPending ? ' · Report' : '';
  const court = player.board.map(f => figureById(f.cardId)?.name || f.cardId).join(', ') || 'Empty Court';
  return `${leaderById(player.leaderId).name} · Ch. ${dynasty.chapter}, R. ${round}${stage} · ${player.stability} Stability · ${player.authority} Authority\n${court}`;
}

export function chooseSave(local, cloud, importing) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'save-choice';
    const title = document.createElement('h2');
    title.id = 'save-title';
    dialog.setAttribute('aria-labelledby', title.id);
    title.textContent = importing ? 'Bring your dynasty with you?' : 'Your saves differ';
    const note = document.createElement('p');
    note.textContent = importing
      ? 'This browser has an earlier Endless save. Choose which run to keep on this account.'
      : 'Another device changed your dynasty. Choose one save to keep. The other will be replaced.';
    dialog.append(title, note);
    // Phaser listens on window, so a modal by itself cannot prevent a tap
    // on a choice from activating a leader or purchasing a card underneath.
    const input = window.game?.input;
    const wasEnabled = input?.enabled;
    if (input) input.enabled = false;
    const stop = event => event.stopPropagation();
    for (const name of ['keydown', 'keyup', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'click']) {
      dialog.addEventListener(name, stop);
    }
    dialog.addEventListener('cancel', event => event.preventDefault());
    for (const [choice, label, save] of [
      ['cloud', cloud ? 'Keep cloud save' : 'Discard device save', cloud],
      ['local', local ? 'Use this device’s save' : 'End the cloud run', local]
    ]) {
      const option = document.createElement('button');
      const info = document.createElement('span');
      option.textContent = label;
      info.textContent = summary(save);
      option.append(info);
      option.onclick = event => {
        event.stopPropagation();
        if (input) input.enabled = wasEnabled;
        dialog.close();
        dialog.remove();
        resolve(choice);
      };
      dialog.append(option);
    }
    document.body.append(dialog);
    dialog.showModal();
    title.tabIndex = -1;
    title.focus();
  });
}
