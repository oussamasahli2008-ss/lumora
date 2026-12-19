import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav, normalizeAudioEditOptions, processAudioChannels } from './audioEditing';

test('audio options constrain trim, volume, and fades to the clip', () => {
  assert.deepEqual(normalizeAudioEditOptions(10, { startSeconds: -2, endSeconds: 20, volume: 4, fadeInSeconds: 20, fadeOutSeconds: -1 }), {
    startSeconds: 0,
    endSeconds: 10,
    volume: 2,
    fadeInSeconds: 5,
    fadeOutSeconds: 0,
  });
  assert.deepEqual(normalizeAudioEditOptions(2, { startSeconds: 1, endSeconds: 1 }), {
    startSeconds: 1,
    endSeconds: 1.01,
    volume: 1,
    fadeInSeconds: 0,
    fadeOutSeconds: 0,
  });
});

test('audio processing trims, amplifies, and applies fades per channel', () => {
  const input = new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
  const [output] = processAudioChannels([input], 10, { startSeconds: 0.2, endSeconds: 0.8, volume: 2 });
  assert.equal(output.length, 6);
  assert.ok(Math.abs(output[0] - 0.6) < 0.0001);
  assert.ok(Math.abs(output[2] - 1) < 0.0001);
  assert.ok(Math.abs(output[5] - 1.6) < 0.0001);
  const [faded] = processAudioChannels([input], 10, { startSeconds: 0, endSeconds: 0.5, fadeInSeconds: 0.2, fadeOutSeconds: 0.2 });
  assert.equal(faded[0], 0);
  assert.equal(faded[faded.length - 1], 0);
  assert.ok(faded[2] > 0);
});

test('WAV encoder writes a valid PCM header and interleaved samples', () => {
  const buffer = encodeWav([new Float32Array([0, 0.5, -0.5]), new Float32Array([1, -1, 0])], 48000);
  const view = new DataView(buffer);
  const ascii = (start: number, length: number) => String.fromCharCode(...new Uint8Array(buffer, start, length));
  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), 48000);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(buffer.byteLength, 44 + 3 * 2 * 2);
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(46, true), 32767);
});

test('WAV encoder rejects mismatched channels', () => {
  assert.throws(() => encodeWav([new Float32Array(2), new Float32Array(3)], 44100), /equally sized/);
});
