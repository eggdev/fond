import path from 'node:path';

/**
 * Derives the BetterAuth SQLite path beside the app database so BetterAuth
 * transactions and Effect SQLite sync writes never collide on WAL snapshots
 * (`SQLITE_BUSY_SNAPSHOT`). In-memory databases stay `':memory:'`.
 */
export function authDatabasePath(databasePath: string): string {
  if (databasePath === ':memory:') {
    return ':memory:';
  }
  const parsed = path.parse(databasePath);
  return path.join(parsed.dir, `${parsed.name}-auth${parsed.ext || '.sqlite'}`);
}
