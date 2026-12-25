import { LEADERS, FIGURES } from '../data/cards.js';
import { LEGACIES } from './dynasty.js';
import { reserveFigureIds } from './engine.js';
import { CloudSlot } from './cloud.js';
import { chooseSave } from '../ui/saveChoice.js';

const owner = globalThis.document?.querySelector?.('meta[name="dynasty-owner"]')?.content;
let storage;
try { storage = globalThis.localStorage; } catch { /* Private browsing may block storage. */ }
export const cloud = owner ? new CloudSlot(owner, {
  storage, request: (...args) => fetch(...args), choose: chooseSave, validate: decodeDynasty,
  onChange(status) {
    if (status === 'reload') return window.location.reload();
    window.dispatchEvent(new Event('dynasty-sync'));
  }
}) : null;

if (cloud) {
  const reconnect = () => {
    if (document.hidden || !window.game) return;
    const game = window.game.scene;
    if (game.isActive('Menu') || !game.getScene('Game')?.run?.dynasty) return;
    cloud.sync({ refresh: true });
  };
  window.addEventListener('online', reconnect);
  document.addEventListener('visibilitychange', reconnect);
}

export function syncMessage() {
  return ({
    checking: 'Checking cloud save…',
    saving: 'Saving to cloud…',
    synced: 'Cloud synced',
    offline: 'Device only · Reconnect to sync',
    error: 'Unable to save · Keep this page open'
  })[cloud?.status] ?? 'Autosaved in this browser.';
}

const SLOT = 'crown-and-chronicle.endless.v1';

// Snapshot the last committed action, never a transient menu or an animation.
// If the browser has little space, keep the current report ahead of old replays.
export function saveDynasty(run, reportPending = false) {
  if (!run.dynasty) return false;
  if (cloud) return cloud.checkpoint({ run, reportPending });
  let campaigns = run.campaigns;
  for (;;) {
    try {
      localStorage.setItem(SLOT, JSON.stringify({ run: { ...run, campaigns }, reportPending }));
      return true;
    } catch (error) {
      if (error.name !== 'QuotaExceededError' || campaigns.length < 2) return false;
      campaigns = campaigns.slice(Math.floor(campaigns.length / 2));
    }
  }
}

export function loadDynasty() {
  try {
    const contents = cloud ? JSON.stringify(cloud.state.save) : localStorage.getItem(SLOT);
    return decodeDynasty(JSON.parse(contents));
  } catch {
    return null;
  }
}

export function decodeDynasty(saved) {
  try {
    if (!saved) return null;
    const { run, reportPending } = saved;
    const { player, rivals, dynasty, campaigns } = run;
    const validLeader = id => LEADERS.some(l => l.id === id);
    if (!validLeader(player.leaderId) || rivals.length !== 3 || !rivals.every(r => validLeader(r.leaderId))) return null;
    if (!Number.isInteger(dynasty.chapter) || dynasty.chapter < 1 || !Array.isArray(campaigns)) return null;
    if (!Array.isArray(run.pendingDiscovers) || !Array.isArray(dynasty.offers)) return null;
    if (![...Object.keys(dynasty.legacies), ...dynasty.offers].every(id => Object.hasOwn(LEGACIES, id))) return null;
    if (run.over && !reportPending) return null;
    if (reportPending && !campaigns.at(-1)?.replay) return null;
    const figures = [...player.board, ...player.shop.filter(Boolean), ...rivals.flatMap(r => r.board)];
    if (!figures.every(f => /^fig-\d+$/.test(f.uid) && FIGURES.some(card => card.id === f.cardId))) return null;
    reserveFigureIds(run);
    return { run, leaderId: player.leaderId, report: reportPending ? campaigns.at(-1) : null, resuming: true };
  } catch {
    return null;
  }
}

export function clearDynasty() {
  if (cloud) return cloud.checkpoint(null);
  try {
    localStorage.removeItem(SLOT);
  } catch {
    // A blocked storage API should never prevent a run from ending.
  }
}
