import { test } from 'node:test';
import assert from 'node:assert/strict';
import { _resetShared, shareRun } from '../src/lib/shared.ts';

test('el reintento se engancha al análisis en curso en vez de repetirlo', async () => {
  _resetShared();
  let runs = 0;
  let release!: (v: string) => void;
  const run = () => (runs++, new Promise<string>((r) => (release = r)));
  const a = shareRun('https://a.dev/', run);
  const b = shareRun('https://a.dev/', run);
  release('informe');
  assert.equal(await a, 'informe');
  assert.equal(await b, 'informe');
  assert.equal(runs, 1);
});

test('el resultado se recoge unos minutos y luego se olvida; un fallo no se guarda', async () => {
  _resetShared();
  let t = 0;
  const now = () => t;
  let runs = 0;
  const run = async () => `r${++runs}`;
  assert.equal(await shareRun('k', run, now, 1000), 'r1');
  t = 500;
  assert.equal(await shareRun('k', run, now, 1000), 'r1');
  t = 2000;
  assert.equal(await shareRun('k', run, now, 1000), 'r2');
  const fail = async () => {
    throw new Error('x');
  };
  await assert.rejects(shareRun('f', fail, now, 1000));
  assert.equal(await shareRun('f', run, now, 1000), 'r3');
});
