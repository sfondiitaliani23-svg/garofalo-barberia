import test from 'node:test';
import assert from 'node:assert/strict';
import { findCoveringTimeOff } from '../lib/utils/time-off-overlap.ts';

// Caso del 30/11/2026: salone bloccato dal 17 al 31 dicembre, Luigi prova a bloccare 24-27 dicembre.
const salone = { id: 'a', barber_id: null, start_at: '2026-12-16T23:00:00.000Z', end_at: '2026-12-31T22:59:00.000Z' };
const nuovo = { startAt: new Date('2026-12-23T23:00:00.000Z'), endAt: new Date('2026-12-27T22:59:00.000Z') };

test('periodo tutto dentro un blocco del salone: trovato', () => {
  assert.equal(findCoveringTimeOff([salone], { barberId: null, ...nuovo })?.id, 'a');
});

test('un blocco del salone copre anche un singolo barbiere', () => {
  assert.equal(findCoveringTimeOff([salone], { barberId: 'luigi', ...nuovo })?.id, 'a');
});

test('nessun blocco esistente: si può salvare', () => {
  assert.equal(findCoveringTimeOff([], { barberId: null, ...nuovo }), null);
});

test('sovrapposizione solo parziale: si può salvare', () => {
  const parziale = { id: 'b', barber_id: null, start_at: '2026-12-16T23:00:00.000Z', end_at: '2026-12-25T22:59:00.000Z' };
  assert.equal(findCoveringTimeOff([parziale], { barberId: null, ...nuovo }), null);
});

test('blocco di un altro barbiere non ferma il salone né un collega', () => {
  const vittorio = { ...salone, id: 'c', barber_id: 'vittorio' };
  assert.equal(findCoveringTimeOff([vittorio], { barberId: null, ...nuovo }), null);
  assert.equal(findCoveringTimeOff([vittorio], { barberId: 'luigi', ...nuovo }), null);
  assert.equal(findCoveringTimeOff([vittorio], { barberId: 'vittorio', ...nuovo })?.id, 'c');
});
