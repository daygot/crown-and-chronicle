import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
export const sqlite = new DatabaseSync(':memory:');
for (const path of readdirSync('drizzle').filter(name => name.endsWith('.sql')).sort())
  sqlite.exec(readFileSync('drizzle/' + path, 'utf8'));
export const DB = { prepare(sql) {
  const statement = sqlite.prepare(sql);
  return { bind: (...values) => ({
    first: () => statement.get(...values),
    run: () => ({ meta: statement.run(...values) })
  }) };
} };
