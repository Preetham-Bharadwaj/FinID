import { readFileSync } from 'node:fs';
import pg from 'pg';

const DATE = 1082;
const NUMERIC = 1700;

// Keep dates as 'YYYY-MM-DD' (no timezone shifts) and amounts as numbers.
const types = {
  getTypeParser(oid, format) {
    if (oid === DATE) return (value) => value;
    if (oid === NUMERIC) return Number;
    return pg.types.getTypeParser(oid, format);
  },
};

export function createDb(connectionString, caFile) {
  const pool = new pg.Pool({
    connectionString,
    types,
    max: 10,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 15_000,
    ssl: caFile ? { ca: readFileSync(caFile, 'utf8'), rejectUnauthorized: true } : false,
  });
  pool.on('error', (error) => console.error('Idle database connection failed:', error.code));

  return {
    query: (text, values) => pool.query(text, values),
    async transaction(work) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await work(client);
        await client.query('commit');
        return result;
      } catch (error) {
        await client.query('rollback').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
