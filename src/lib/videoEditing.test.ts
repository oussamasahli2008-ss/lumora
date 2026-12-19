import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeVideoEditOptions, selectVideoRecorderMimeType } from './videoEditing';

test('video trim options stay inside the source and allow only safe rates', () => {
  assert.deepEqual(normalizeVideoEditOptions(20, { startSeconds: -1, endSeconds: 30, playbackRate: 3 }), {
    startSeconds: 0,
    endSeconds: 20,
    playbackRate: 1,
  });
  assert.deepEqual(normalizeVideoEditOptions(20, { startSeconds: 4, endSeconds: 4, playbackRate: 1.5 }), {
    startSeconds: 4,
    endSeconds: 4.1,
    playbackRate: 1.5,
  });
});

test('video recorder selection prefers supported WebM and falls back safely', () => {
  assert.equal(selectVideoRecorderMimeType((type) => type.includes('vp8')), 'video/webm;codecs=vp8,opus');
  assert.equal(selectVideoRecorderMimeType(() => false), null);
  assert.equal(selectVideoRecorderMimeType((type) => type === 'video/mp4'), 'video/mp4');
});
