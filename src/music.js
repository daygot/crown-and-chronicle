// One score survives scene changes. The Court keeps its place while a battle
// plays, and each new battle starts on the first downbeat.
export class Score {
  constructor(context, onChange, request = path => fetch(path)) {
    this.context = context;
    this.onChange = onChange;
    this.request = request;
    this.buffers = new Map();
    this.pending = new Set();
    this.battle = false;
    this.active = false;
    this.failed = false;
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(context.destination);
  }

  async load(name) {
    if (this.pending.has(name) || this.buffers.has(name)) return;
    this.pending.add(name);
    try {
      const response = await this.request('assets/' + name + '.mp3');
      if (!response.ok) throw new Error('Score unavailable');
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      this.buffers.set(name, buffer);
      this.mix();
    } catch (error) {
      // Keep the game playable offline. Retry missing audio on the next enable.
      console.warn('Cannot play ' + name + ' music', error);
      if (name === 'court') this.failed = true;
    } finally {
      this.pending.delete(name);
      this.onChange();
    }
  }

  play(name) {
    const source = this.context.createBufferSource();
    const volume = this.context.createGain();
    volume.gain.value = 0;
    source.buffer = this.buffers.get(name);
    source.loop = true;
    source.connect(volume);
    volume.connect(this.master);
    source.onended = () => volume.disconnect();
    source.start();
    return { source, gain: volume.gain };
  }

  mix() {
    if (!this.active) return;
    const now = this.context.currentTime;
    if (!this.court && this.buffers.has('court')) this.court = this.play('court');
    if (this.battle && this.buffers.has('battle')) {
      if (!this.march) {
        this.march = this.play('battle');
        this.march.gain.setTargetAtTime(1, now, 0.055);
      }
    } else if (this.march) {
      this.march.gain.setTargetAtTime(0, now, 0.1);
      this.march.source.stop(now + 0.75);
      this.march = null;
    }
    this.court?.gain.setTargetAtTime(this.march ? 0 : 1, now, 0.14);
  }

  setBattle(value) {
    this.battle = value;
    this.mix();
  }

  start() {
    this.active = true;
    this.failed = false;
    this.master.gain.setTargetAtTime(0.68, this.context.currentTime, 0.06);
    this.load('court');
    this.load('battle');
    this.mix();
    return this.context.resume();
  }

  pause() {
    this.active = false;
    this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.01);
    return this.context.suspend();
  }
}

const preference = 'crown.music';
let enabled = true, score, button;
let inBattle = false;

function status() {
  const playing = score?.active && score.context.state === 'running';
  const state = !enabled ? 'muted' : score?.failed && !score.court ? 'retry' :
    !playing ? 'ready' : score.court || score.march ? 'playing' : 'loading';
  const label = { muted:'Play music', ready:'Play music', playing:'Mute music',
    loading:'Loading music · Mute', retry:'Retry music' }[state];
  button.dataset.state = state;
  button.title = label + ' (M)';
  button.setAttribute('aria-label', label);
}

function unlock() {
  if (!enabled || document.hidden) return;
  try {
    if (!score) {
      score = new Score(new AudioContext(), status);
      score.context.onstatechange = status;
      score.setBattle(inBattle);
    }
    if (!score.active || score.context.state !== 'running') {
      score.start().catch(status);
      status();
    }
  } catch {
    button.hidden = true;
  }
}

function toggle() {
  enabled = !['playing', 'loading'].includes(button.dataset.state);
  try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch {}
  if (enabled) {
    if (score?.failed) score.active = false;
    unlock();
  } else {
    score?.pause().catch(status);
  }
  status();
}

export function installMusic() {
  button = document.getElementById('music');
  if (!window.AudioContext) return;
  try { enabled = localStorage.getItem(preference) !== 'off'; } catch {}
  status();
  button.hidden = false;
  button.addEventListener('click', () => { button.blur(); toggle(); });
  button.addEventListener('keydown', e => {
    if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
  });
  // Mobile browsers require a real gesture before creating or resuming audio.
  window.addEventListener('pointerup', e => {
    if (!button.contains(e.target)) unlock();
  }, true);
  window.addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input, textarea, select')) return;
    if (e.key.toLowerCase() === 'm') toggle();
    else if (e.target !== button && (e.key.length === 1 || e.key === 'Enter')) unlock();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (!score || !enabled) return;
    if (document.hidden) score.pause().catch(status);
    else unlock();
  });
}

export function battleMusic(value) {
  inBattle = value;
  score?.setBattle(value);
}

// Position the native control in the open space beside the current HUD.
export function musicPosition(place, scene) {
  if (!button || !window.AudioContext) return;
  button.hidden = place === 'court' && !!scene.modal;
  button.dataset.place = place;
  if (place === 'court') {
    const y = scene.uiW < 680 ? 77 : 102;
    button.style.left = (scene.root.x + (scene.uiW - 26) * scene.uiScale - 22) + 'px';
    button.style.top = (scene.root.y + y * scene.uiScale - 22) + 'px';
  } else {
    button.style.left = button.style.top = '';
  }
}
