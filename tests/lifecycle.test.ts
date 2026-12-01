import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canExit, inflight, isDraining, MAX_DRAIN_MS, MIN_DRAIN_MS, startDrain, track } from '../src/lib/lifecycle.ts';

test('no sale antes de que Traefik haya podido quitarlo, aunque no haya nada en curso', () => {
  assert.equal(canExit(0, 0), false);
  assert.equal(canExit(MIN_DRAIN_MS - 1, 0), false);
  assert.equal(canExit(MIN_DRAIN_MS, 0), true);
});

test('espera a los análisis en curso, pero no pasa del tope', () => {
  assert.equal(canExit(MIN_DRAIN_MS + 5000, 1), false);
  assert.equal(canExit(MAX_DRAIN_MS, 2), true);
});

test('track cuenta las peticiones en curso también si fallan', async () => {
  assert.equal(inflight(), 0);
  let seen = -1;
  await track(async () => {
    seen = inflight();
  });
  assert.equal(seen, 1);
  await assert.rejects(track(async () => Promise.reject(new Error('x'))));
  assert.equal(inflight(), 0);
});

test('startDrain marca el apagado y una segunda señal no lo reinicia', () => {
  let exits = 0;
  startDrain(() => exits++);
  assert.equal(isDraining(), true);
  startDrain(() => exits++);
  assert.equal(exits, 0);
});
