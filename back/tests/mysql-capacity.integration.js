// Run only against the disposable local MySQL instance on port 3317.
// No .env or application database configuration is imported.
import mysql from 'mysql2/promise';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const pool = mysql.createPool({ host: '127.0.0.1', port: 3317, user: 'root', database: 'attendance_flow_test', connectionLimit: 4 });
try {
  const context = vm.createContext({ Date, Number, Error });
  const mod = new vm.SourceTextModule(await readFile(new URL('../src/modules/registrations/registrations.repository.js', import.meta.url), 'utf8'), { context });
  await mod.link(() => new vm.SyntheticModule(['default'], function () { this.setExport('default', pool); }, { context }));
  await mod.evaluate();
  for (let round = 0; round < 20; round++) {
    const [result] = await pool.query(`INSERT INTO events (title,description,date,location,category,maxParticipants,checkin_code,status,organizerId) VALUES ('Capacity test','Test',DATE_ADD(NOW(), INTERVAL 1 DAY),'Test','workshop',1,?,'approved',1)`, [String(800000 + round)]);
    const outcomes = await Promise.allSettled([mod.namespace.createWithCapacityLock(2, result.insertId), mod.namespace.createWithCapacityLock(3, result.insertId)]);
    assert.equal(outcomes.filter(x => x.status === 'fulfilled').length, 1);
    assert.equal(outcomes.find(x => x.status === 'rejected').reason.statusCode, 409);
    const [[count]] = await pool.query('SELECT COUNT(*) AS count FROM registrations WHERE eventId = ?', [result.insertId]);
    assert.equal(count.count, 1);
    await pool.query('DELETE FROM events WHERE id = ?', [result.insertId]);
  }
  console.log('PASS: 20 real MySQL races, exactly one winner and one full response each time.');
} finally { await pool.end(); }
