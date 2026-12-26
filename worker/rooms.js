import { readJson } from './body.js';
import { createRoom, updateRoom, view } from './match.js';

const ttl = 6 * 3600000;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codeForRoom = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => alphabet[n % 32]).join('');
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function rooms(request, db, owner) {
  if (!owner || request.headers.get('x-dynasty-owner') !== owner)
    return reply({ error: 'Sign in again to play.' }, 403);
  if (!db) return reply({ error: 'Multiplayer is unavailable.' }, 503);
  if (request.method !== 'POST' || request.headers.get('content-type') !== 'application/json' ||
      request.headers.get('sec-fetch-site') === 'cross-site')
    return reply({ error: 'Invalid request.' }, 400);
  const { value: cmd, status } = await readJson(request, 1024);
  if (status) return reply({ error: 'Invalid order.' }, status);
  if (!cmd || typeof cmd.action !== 'string' || JSON.stringify(cmd).length > 1024)
    return reply({ error: 'Invalid order.' }, 400);
  if (cmd.action === 'create') {
    const now = Date.now();
    await db.prepare('DELETE FROM rooms WHERE expires <= ?').bind(now).run();
    for (let i = 0; i < 4; i++) {
      const room = createRoom(codeForRoom(), owner);
      const insert = await db.prepare('INSERT OR IGNORE INTO rooms VALUES (?, 1, ?, ?)')
        .bind(room.code, now + ttl, JSON.stringify(room)).run();
      if (insert.meta.changes) return reply(view(room, owner, now));
    }
    return reply({ error: 'Please create another room.' }, 409);
  }
  if (typeof cmd.code !== 'string' || !/^[A-Z2-9]{6}$/.test(cmd.code))
    return reply({ error: 'Enter a six-character room code.' }, 400);
  const missing = () => reply({ error: 'Room unavailable. Check the code or ask the host.' }, 404);
  // Reapply on a fresh snapshot if a different seat acted concurrently.
  // The per-seat sequence prevents duplicate spending after a lost response.
  for (let i = 0; i < 6; i++) {
    const now = Date.now();
    const row = await db.prepare('SELECT revision, state FROM rooms WHERE code = ? AND expires > ?')
      .bind(cmd.code, now).first();
    if (!row) return missing();
    const room = JSON.parse(row.state);
    const result = updateRoom(room, owner, cmd, now);
    if (result.denied) return missing();
    if (result.changed) {
      const write = room.seats.length
        ? db.prepare('UPDATE rooms SET state = ?, revision = revision + 1, expires = ? WHERE code = ? AND revision = ?')
          .bind(JSON.stringify(room), now + ttl, cmd.code, row.revision)
        : db.prepare('DELETE FROM rooms WHERE code = ? AND revision = ?').bind(cmd.code, row.revision);
      if (!(await write.run()).meta.changes) continue;
    }
    if (result.left) return reply({ leftRoom: true });
    return reply({ ...view(room, owner, now), error: result.error });
  }
  return reply({ error: 'The table is busy. Retry that order.' }, 409);
}
