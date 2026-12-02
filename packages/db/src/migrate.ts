import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Anything that can run SQL text: a pg Pool/Client or PGlite. */
export interface SqlRunner {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  exec?(sql: string): Promise<unknown>;
}

export const MIGRATIONS_DIR = resolve(__dirname, '..', 'migrations');

/**
 * Apply migrations/NNNN_*.sql in order, once each, recorded in _migrations.
 * Additive only during the hackathon (TDD §19.3). Safe to call on every worker start.
 */
export async function runMigrations(db: SqlRunner, dir = MIGRATIONS_DIR): Promise<string[]> {
  await db.query(
    'create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())',
  );
  const done = new Set(
    (await db.query('select name from _migrations')).rows.map((r) => String(r.name)),
  );
  const files = readdirSync(dir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort();
  const applied: string[] = [];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = readFileSync(join(dir, file), 'utf8');
    await db.query('begin');
    try {
      if (db.exec) await db.exec(sql);
      else await db.query(sql);
      await db.query('insert into _migrations (name) values ($1)', [file]);
      await db.query('commit');
      applied.push(file);
    } catch (err) {
      await db.query('rollback');
      throw new Error(
        `Migration ${file} failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  return applied;
}
