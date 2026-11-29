// Promemoria: l'invio si "prenota" nel database, così nessuno riceve due promemoria.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, fakeSupabase, seedShop } from './helpers/fake-supabase.mjs';
import { claimReminder, releaseReminder } from '../lib/utils/reminder-claim.ts';

let db; let supa; let ids;
const T1 = '2026-12-01T21:30:00.000Z';
const T2 = '2026-12-01T21:30:05.000Z';

before(async () => {
  db = await createTestDb();
  supa = fakeSupabase(db);
  ids = await seedShop(db);
});

async function nuovoAppuntamento(ora) {
  const r = await db.query(
    `insert into appointments(barber_id, service_id, starts_at, ends_at, customer_name, customer_phone)
     values ($1, $2, $3, $4, 'Prova', '3330000000') returning id`,
    [ids.luigi, ids.barba, `2026-12-02T${ora}:00.000Z`, `2026-12-02T${ora}:20.000Z`],
  );
  return r.rows[0].id;
}
const leggi = async (id, col) => (await db.query(`select ${col} from appointments where id = $1`, [id])).rows[0][col];

beforeEach(async () => { await db.query('delete from appointments'); });

test('due giri insieme: solo il primo prenota l\'invio', async () => {
  const id = await nuovoAppuntamento('09');
  const [a, b] = await Promise.all([
    claimReminder(supa, 'reminder_whatsapp_sent_at', [id], T1),
    claimReminder(supa, 'reminder_whatsapp_sent_at', [id], T2),
  ]);
  assert.equal([a, b].filter(Boolean).length, 1);
  assert.equal(await claimReminder(supa, 'reminder_whatsapp_sent_at', [id], T2), false);
});

test('invio fallito: il segno si toglie e il giro dopo riprova', async () => {
  const id = await nuovoAppuntamento('10');
  assert.equal(await claimReminder(supa, 'reminder_email_sent_at', [id], T1), true);
  await releaseReminder(supa, 'reminder_email_sent_at', [id], T1);
  assert.equal(await leggi(id, 'reminder_email_sent_at'), null);
  assert.equal(await claimReminder(supa, 'reminder_email_sent_at', [id], T2), true);
});

test('togliere il segno non cancella quello messo da un altro giro', async () => {
  const id = await nuovoAppuntamento('11');
  assert.equal(await claimReminder(supa, 'reminder_email_sent_at', [id], T2), true);
  await releaseReminder(supa, 'reminder_email_sent_at', [id], T1);
  assert.notEqual(await leggi(id, 'reminder_email_sent_at'), null);
});

test('WhatsApp ed email sono indipendenti; gruppo di appuntamenti segnato insieme', async () => {
  const a = await nuovoAppuntamento('12');
  const b = await nuovoAppuntamento('13');
  assert.equal(await claimReminder(supa, 'reminder_whatsapp_sent_at', [a, b], T1), true);
  assert.notEqual(await leggi(b, 'reminder_whatsapp_sent_at'), null);
  assert.equal(await leggi(a, 'reminder_email_sent_at'), null);
  assert.equal(await claimReminder(supa, 'reminder_email_sent_at', [a, b], T1), true);
  assert.equal(await claimReminder(supa, 'reminder_whatsapp_sent_at', [], T1), false);
});
