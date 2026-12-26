import { FIGURES, LEADERS, leaderById } from '../data/cards.js';

const title = '<div class="rk-mark">♛</div><h2>Rival Kingdoms</h2>';
const button = (action, text, primary = false) =>
  `<button type="button" data-action="${action}" class="${primary ? 'gold' : ''}">${text}</button>`;
const key = 'crown-and-chronicle.room.';
const leader = id => leaderById(id).name;
const isCode = value => /^[A-Z2-9]{6}$/.test(value);

// Keep departure controls out of the normal play path.
function roomOptions(lobby = false) {
  return `<details class="rk-options"><summary>Room options</summary>
    ${button(lobby ? 'leave' : 'exit', lobby ? 'Leave lobby' : 'Leave match')}</details>`;
}

function exitNotice(data) {
  if (data.phase !== 'lobby') return 'AI will play for you. You can rejoin with the room code.';
  if (data.roster.length === 1) return 'You’re the last player. Leaving will close this room and retire its code.';
  if (data.index === 0) return 'The next player will become host and your seat will open up.';
  return 'Your seat will open up. You can rejoin if there’s room before the match starts.';
}

function standings(data) {
  return data.roster.map((s, i) => `<div class="rk-row ${i === data.index ? 'yours' : ''}">
    <span>${s.name}${i === data.index ? ' · You' : ''}</span>
    <small>${s.bot ? 'AI' : i === 0 ? 'Host' : 'Player ' + (i+1)}${data.run ?
      s.alive ? ' · ' + s.stability + ' ♥' + (s.ready && data.phase === 'prepare' ? ' · Ready' : '') : ' · Out' : ''}</small>
  </div>`).join('');
}

function lobby(data) {
  const code = data.code;
  const mine = data.roster[data.index];
  const choices = LEADERS.map(l => `<option value="${l.id}" ${mine.leaderId === l.id ? 'selected' :
    data.roster.some(s => s.leaderId === l.id) ? 'disabled' : ''}>${l.name}</option>`).join('');
  return `${title}<div class="rk-line"><strong class="rk-code">${code}</strong>${button('copy','Copy code')}</div>
    <p>Share this code with players who have access to the game.</p>
    <div class="rk-list">${standings(data)}${'<div class="rk-row vacant">Open seat <small>AI at start</small></div>'.repeat(4-data.roster.length)}</div>
    <label>Your leader<select data-leader>${choices}</select></label>
    <p>${leaderById(mine.leaderId).decree}</p>
    ${data.index === 0 ? button('start', data.roster.length === 1 ? 'Practice with 3 AI' : 'Start match', true) : '<p>Waiting for the host to start…</p>'}
    ${roomOptions(true)}`;
}

function scores(d) {
  const alive = d.roster.filter(s => s.alive);
  const me = d.roster[d.index];
  const winner = d.phase === 'finished';
  const heading = winner ? (me.alive ? 'You won the crown' : alive[0].name + ' wins') :
    !me.alive ? 'Spectating' : d.phase === 'battle' ? 'Campaign report' : 'Orders sealed';
  return `<div class="rk-eyebrow">ROUND ${d.round} · ${d.code}</div><h2>${heading}</h2>
    ${d.battles.map((b,i) => {
      const a = leader(b.playerLeaderId), c = leader(b.rivalLeaderId);
      const result = b.winner === 'draw' ? 'Draw' : (b.winner === 'left' ? a : c) + ' deals ' + b.damage + ' damage';
      return `<button data-action="watch-${i}">▶  ${a} vs ${c}<small>${result}</small></button>`;
    }).join('')}
    <div class="rk-list">${standings(d)}</div>
    ${winner ? '' : '<p data-timer></p>'}
    ${winner ? button('exit', 'Return to title') : roomOptions()}`;
}

function inventory(d) {
  return `<div class="rk-eyebrow">ROOM ${d.code}</div><h2>Shared pool</h2>
    <p>These copies are still available. Shops and discoveries reserve their offers. Selling a triple returns three copies.</p>
    <div class="rk-stock">${FIGURES.map(c => `<div><span>${c.era} · ${c.name}</span><b>${d.left[c.id]}</b></div>`).join('')}</div>
    ${button('close','Back to Court',true)}${roomOptions()}`;
}

export class KingdomSession {
  constructor(menu, owner) {
    this.menu = menu;
    this.owner = owner;
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'rk';
    this.dialog.setAttribute('aria-label', 'Rival Kingdoms');
    this.dialog.addEventListener('cancel', e => {
      e.preventDefault();
      if (!this.data && !this.sending) this.exit();
      else if (this.pool) this.hide();
    });
    this.dialog.addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.action;
      if (a) this.click(a);
    });
    this.dialog.addEventListener('change', e => {
      if (e.target.matches('select')) this.send('leader', e.target.value);
    });
    this.dialog.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.target.matches('input') && e.key === 'Enter') this.click('join');
    });
    document.body.append(this.dialog);
    this.bar = document.createElement('div');
    this.bar.className = 'rk-bar';
    this.bar.hidden = true;
    this.bar.innerHTML = '<button type="button">Shared pool</button><span></span><b></b>';
    this.bar.querySelector('button').onclick = e => { e.currentTarget.blur(); this.pool = true; this.display(); };
    document.body.append(this.bar);
    let last;
    try { last = localStorage.getItem(key + owner); } catch {}
    this.last = isCode(last) ? last : null;
    this.show(`${title}<p>Four rulers. One shared pool of recruits.<br>Lock your Battle Plan within 60 seconds.</p>
      ${button('create','Create a room',true)}
      <div class="rk-line"><input aria-label="Room code" maxlength="6" autocomplete="off" placeholder="Room code" autocapitalize="characters">${button('join','Join')}</div>
      ${this.last ? button('return','Rejoin ' + this.last) : ''}
      <p>Unclaimed seats go to AI. A solo practice game uses the same rules.</p>${button('exit','Back')}`);
    this.timer = setInterval(() => this.clock(), 250);
    this.warnOnNavigation = e => {
      e.preventDefault();
      e.returnValue = true;
    };
  }

  show(html) {
    if (html === this.html && this.dialog.open) return;
    const y = this.dialog.scrollTop;
    const optionsOpen = this.dialog.open && this.dialog.querySelector('.rk-options')?.open;
    this.html = html;
    this.dialog.innerHTML = html + '<p role="status"></p>';
    const options = this.dialog.querySelector('.rk-options');
    if (options && optionsOpen) options.open = true;
    this.dialog.scrollTop = y;
    if (!this.dialog.open) {
      this.menu.game.input.enabled = false;
      this.dialog.showModal();
    }
    this.clock();
  }

  hide() {
    this.dismissExit();
    this.pool = false;
    if (this.dialog.open) {
      this.dialog.close();
      this.menu.game.input.enabled = true;
    }
  }

  // Keep this separate from the room dialog, which polls can redraw.
  askToExit() {
    if (this.confirmation || this.sending) return;
    const inLobby = this.data.phase === 'lobby';
    const prompt = this.confirmation = document.createElement('dialog');
    prompt.className = 'rk rk-confirm';
    prompt.setAttribute('aria-labelledby', 'rk-exit-title');
    prompt.setAttribute('aria-describedby', 'rk-exit-note');
    prompt.innerHTML = `<div class="rk-eyebrow">ROOM ${this.data.code}</div>
      <h2 id="rk-exit-title">${inLobby ? 'Leave lobby?' : 'Return to title?'}</h2>
      <p id="rk-exit-note">${exitNotice(this.data)}</p>
      <div class="rk-line">${button('stay', 'Stay', true)}
        ${button('confirm-exit', inLobby ? 'Leave lobby' : 'Leave match')}</div>`;
    const leave = prompt.querySelector('[data-action="confirm-exit"]');
    // A second tap from the original gesture must never confirm a departure.
    leave.disabled = true;
    this.armExit = setTimeout(() => { leave.disabled = false; }, 500);
    prompt.addEventListener('keydown', e => e.stopPropagation());
    prompt.oncancel = e => { e.preventDefault(); this.dismissExit(); };
    prompt.querySelector('[data-action="stay"]').onclick = () => this.dismissExit();
    leave.onclick = () => {
      if (this.confirmation !== prompt || leave.disabled) return;
      this.dismissExit();
      if (inLobby) this.send('leave');
      else this.exit();
    };
    document.body.append(prompt);
    prompt.showModal();
  }

  dismissExit() {
    if (!this.confirmation) return;
    clearTimeout(this.armExit);
    this.confirmation.close();
    this.confirmation.remove();
    this.confirmation = null;
  }

  click(action) {
    if (this.confirmation || this.closed) return;
    if (action === 'leave' || action === 'exit') {
      const options = this.dialog.querySelector('.rk-options');
      if (options) options.open = false;
      if (this.sending) return;
      if (this.data && this.data.phase !== 'finished') return this.askToExit();
      return this.exit();
    }
    if (action === 'close') return this.hide();
    if (action === 'copy') {
      navigator.clipboard?.writeText(this.data.code).then(() => this.message('Code copied.')).catch(() => this.message(this.data.code));
      return;
    }
    if (action.startsWith('watch-')) return this.play(this.data.battles[Number(action.slice(6))]);
    if (action === 'join' || action === 'return') {
      const code = action === 'return' ? this.last : this.dialog.querySelector('input').value.trim().toUpperCase();
      if (!isCode(code)) return this.message('Enter the six-character room code.');
      return this.send('join', null, code);
    }
    this.send(action);
  }

  message(message) {
    if (this.dialog.open) this.dialog.querySelector('[role=status]').textContent = message;
    else if (this.scene?.sys.isActive()) this.scene.showToast(message);
  }

  clock() {
    const d = this.data;
    if (!d?.deadline) return;
    const seconds = Math.max(0, Math.ceil((d.deadline - this.offset - Date.now())/1000));
    const timer = this.dialog.querySelector('[data-timer]');
    if (timer) timer.textContent = this.offline ? 'Reconnecting…' :
      (d.phase === 'battle' ? 'Next round in ' : 'Waiting for orders · ') + seconds + 's';
    this.bar.querySelector('span').textContent = this.offline ? 'Reconnecting…' :
      d.phase === 'insight' ? 'Sun Tzu' : d.run.rivalId == null ? 'Bye · Ready with ⚔' :
        d.roster.filter(s => s.alive && s.ready).length + '/' + d.roster.filter(s => s.alive).length + ' ready';
    const clock = this.bar.querySelector('b');
    clock.textContent = seconds + 's';
    clock.classList.toggle('urgent', seconds <= 10);
  }

  async send(action, value, code = this.data?.code) {
    if (this.closed || this.sending) return;
    // A player action can supersede a background poll. Ignore late responses.
    const token = this.token = {};
    this.sending = action !== 'poll';
    clearTimeout(this.poll);
    const before = this.data;
    try {
      const response = await fetch('/api/room', {
        method: 'POST', credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type':'application/json', 'X-Dynasty-Owner':this.owner },
        body: JSON.stringify({ code, action, value, seq: before?.seq, round: before?.round, phase: before?.phase })
      });
      const data = await response.json();
      if (this.closed || this.token !== token) return;
      if (!response.ok) {
        if (response.status === 404 && this.data) return this.exit();
        this.message(data.error);
        return;
      }
      if (data.leftRoom) {
        try { localStorage.removeItem(key + this.owner); } catch {}
        return this.exit();
      }
      this.offline = false;
      this.offset = data.now - Date.now();
      this.data = data;
      if (!before) try { localStorage.setItem(key + this.owner, data.code); } catch {}
      if (before?.phase !== data.phase) {
        this.dismissExit();
        if (data.phase === 'lobby') window.addEventListener('beforeunload', this.warnOnNavigation);
        else window.removeEventListener('beforeunload', this.warnOnNavigation);
      }
      if (data.phase === 'lobby') {
        this.show(lobby(data));
        if (this.confirmation) this.confirmation.querySelector('p').textContent = exitNotice(data);
      } else if (!this.scene) {
        if (!this.entering) {
          this.entering = true;
          this.hide();
          this.menu.scene.start('Kingdoms', { session: this });
        }
      } else {
        this.scene.receive(before, data, action);
        this.display();
      }
      if (data.error) this.message(data.error);
    } catch (error) {
      console.warn('Room update failed', error);
      if (this.closed || this.token !== token) return;
      this.offline = true;
      this.message(this.data ? 'Connection interrupted. Reconnecting…' : 'Unable to reach the room. Try again.');
    } finally {
      if (this.token === token) {
        this.sending = false;
        if (!this.closed && this.data && this.data.phase !== 'finished')
          this.poll = setTimeout(() => this.send('poll'), this.data.phase === 'lobby' ? 1800 : 1150);
      }
    }
  }

  display() {
    const d = this.data, me = d.roster[d.index];
    const active = me.alive && ((d.phase === 'prepare' && !me.ready) || (d.phase === 'insight' && d.insight));
    if (this.playing && this.playing !== d.round) this.stopBattle();
    if (this.playing) return;
    this.bar.hidden = !active;
    if (active) {
      if (this.pool && d.phase === 'prepare') this.show(inventory(d));
      else this.hide();
    } else {
      const own = d.battles.find(b => [b.playerLeaderId,b.rivalLeaderId].includes(me.leaderId));
      if (own && this.watched !== d.round) {
        this.watched = d.round;
        return this.play(own);
      }
      this.show(scores(d));
    }
    this.clock();
  }

  play(report) {
    if (!report || this.playing) return;
    this.hide();
    this.playing = report.round;
    this.scene.scene.setVisible(false);
    this.scene.scene.pause();
    this.scene.scene.launch('Battle', { report, session: this });
  }

  stopBattle() {
    this.playing = null;
    this.scene.scene.stop('Battle');
    this.scene.scene.setVisible(true);
    this.scene.scene.resume();
  }

  exit() {
    this.closed = true;
    window.removeEventListener('beforeunload', this.warnOnNavigation);
    clearTimeout(this.poll);
    clearInterval(this.timer);
    this.hide();
    this.dialog.remove();
    this.bar.remove();
    this.menu.room = null;
    if (this.scene) this.scene.scene.start('Menu');
  }
}
