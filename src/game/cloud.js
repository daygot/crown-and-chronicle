// One writer per tab. The server arbitrates concurrent tabs and devices.
export class CloudSlot {
  constructor(owner, { storage, request, choose, validate, onChange, interval = 1100 }) {
    Object.assign(this, { owner, storage, request, choose, validate, onChange });
    this.key = 'crown-and-chronicle.cloud.v1.' + owner;
    this.legacyKey = 'crown-and-chronicle.endless.v1';
    this.state = this.readCache();
    this.status = 'checking';
    this.busy = null;
    this.interval = interval;
    this.nextWrite = 0;
    this.durable = true;
  }

  readCache() {
    try {
      const record = JSON.parse(this.storage?.getItem(this.key) ?? 'null');
      if (record && (record.save === null || this.validate(record.save))) return record;
    } catch { /* Blocked or corrupt storage. Use the authenticated copy. */ }
    return { version: null, save: null, operation: null, pending: false };
  }

  persist() {
    if (!this.storage) return false;
    let record = this.state;
    for (;;) {
      try {
        this.storage.setItem(this.key, JSON.stringify(record));
        return true;
      } catch (error) {
        const save = record.save;
        if (error.name !== 'QuotaExceededError' || !save || save.run.campaigns.length < 2) return false;
        const campaigns = save.run.campaigns.slice(Math.floor(save.run.campaigns.length / 2));
        record = { ...record, save: { ...save, run: { ...save.run, campaigns } } };
      }
    }
  }

  setStatus(status) {
    this.status = status;
    this.onChange?.(status);
  }

  // Never let subsequent changes to the live run mutate a queued snapshot.
  checkpoint(save) {
    const snapshot = save && JSON.parse(JSON.stringify(save));
    if (JSON.stringify(snapshot) !== JSON.stringify(this.state.save)) {
      this.state = { ...this.state, save: snapshot, operation: crypto.randomUUID(), pending: true };
      this.durable = this.persist();
    }
    if (this.state.pending) this.sync();
    return this.durable;
  }

  async api(body) {
    const headers = { 'X-Dynasty-Owner': this.owner };
    if (body) headers['Content-Type'] = 'application/json';
    const response = await this.request('/api/dynasty', {
      method: body ? 'PUT' : 'GET', cache: 'no-store', credentials: 'same-origin',
      redirect: 'error', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000)
    });
    if (body && response.status === 409) return null;
    if (!response.ok) throw new Error('Cloud save unavailable');
    const data = await response.json();
    if (typeof data.version !== 'string' && (body || data.version !== null)) throw new Error('Bad revision');
    if (!body && data.save !== null && !this.validate(data.save)) throw new Error('Invalid cloud save');
    return data;
  }

  adopt(remote) {
    this.state = { ...remote, pending: false };
    this.durable = this.persist();
  }

  async reconcile(atMenu) {
    const remote = await this.api();
    const local = this.state;
    // A write may have reached storage even though the response was lost.
    if (remote.operation && remote.operation === local.operation) {
      this.adopt(remote);
      return;
    }
    if (local.pending && (remote.version === local.version ||
      (local.inFlight && local.inFlight === remote.operation))) {
      local.version = remote.version;
      return;
    }
    if (!local.pending && remote.version === local.version && !atMenu) return;
    if (!local.pending && atMenu) return this.adopt(remote);
    const choice = await this.choose(local.save, remote.save, false);
    if (choice === 'cloud') {
      this.adopt(remote);
      if (!atMenu) this.onChange?.('reload');
    } else {
      // Retry only against the exact version that the player just reviewed.
      this.state = { version: remote.version, save: this.state.save, operation: crypto.randomUUID(), pending: true };
      this.durable = this.persist();
    }
  }

  async importLegacy() {
    let existing;
    try { existing = JSON.parse(this.storage?.getItem(this.legacyKey) ?? 'null'); }
    catch { return; }
    if (!existing || !this.validate(existing)) return;
    const choice = await this.choose(existing, this.state.save, true);
    if (choice === 'local') {
      this.checkpoint(existing);
      if (!this.durable) return;
    }
    // The user explicitly picked one copy. Preserve the old slot until
    // the imported run is durable, even if the network goes away.
    try { this.storage.removeItem(this.legacyKey); } catch { /* unavailable */ }
  }

  async drain(atMenu, refresh) {
    if (refresh || this.state.inFlight) await this.reconcile(atMenu);
    if (atMenu && !this.state.pending) await this.importLegacy();
    let attempts = 0;
    while (this.state.pending) {
      this.setStatus('saving');
      // Coalesce rapid purchases into the latest checkpoint between writes.
      const delay = this.nextWrite - Date.now();
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      const { version, operation, save } = this.state;
      this.state.inFlight = operation;
      this.nextWrite = Date.now() + this.interval;
      let result;
      try {
        result = await this.api({ version, operation, save });
      } catch (error) {
        if (++attempts > 1 || !this.interval || error.name === 'TimeoutError') throw error;
        await this.reconcile(atMenu);
        continue;
      }
      if (!result) {
        if (++attempts > 3) throw new Error('Cloud save is changing too quickly');
        await this.reconcile(atMenu);
        continue;
      }
      attempts = 0;
      this.state.version = result.version;
      this.state.pending = this.state.operation !== operation;
      delete this.state.inFlight;
      this.durable = this.persist();
    }
    this.setStatus('synced');
    return true;
  }

  sync({ atMenu = false, refresh = false } = {}) {
    if (this.busy) return this.busy;
    this.setStatus(this.state.pending ? 'saving' : 'checking');
    this.busy = Promise.resolve().then(() => this.drain(atMenu, refresh))
      .catch(() => {
        this.setStatus(this.durable ? 'offline' : 'error');
        return false;
      }).finally(() => { this.busy = null; });
    return this.busy;
  }
}
