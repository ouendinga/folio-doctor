import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSlots } from '../src/lib/browserSlots.ts';

test('da turno inmediato hasta el máximo', async () => {
  const s = createSlots(2);
  const a = await s.acquire(10);
  const b = await s.acquire(10);
  assert.ok(a && b);
  assert.deepEqual(s.stats(), { busy: 2, waiting: 0 });
});

test('el tercero espera y entra cuando alguien suelta', async () => {
  const s = createSlots(2);
  const a = await s.acquire(10);
  await s.acquire(10);
  const third = s.acquire(1000);
  assert.equal(s.stats().waiting, 1);
  a!();
  const c = await third;
  assert.ok(c);
  assert.deepEqual(s.stats(), { busy: 2, waiting: 0 });
});

test('si no llega turno a tiempo devuelve null y sale de la cola', async () => {
  const s = createSlots(1);
  await s.acquire(10);
  const late = await s.acquire(20);
  assert.equal(late, null);
  assert.deepEqual(s.stats(), { busy: 1, waiting: 0 });
});

test('soltar dos veces no regala un turno', async () => {
  const s = createSlots(1);
  const a = await s.acquire(10);
  a!();
  a!();
  assert.deepEqual(s.stats(), { busy: 0, waiting: 0 });
  const b = await s.acquire(10);
  assert.ok(b);
  assert.equal(await s.acquire(10), null);
});
