import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MediaAsset,
  classifyMedia,
  formatMediaBytes,
  isDuplicateMedia,
  mediaFolder,
  mergeImportedMedia,
  normalizeMediaPath,
} from './media';

function asset(overrides: Partial<MediaAsset> = {}): MediaAsset {
  return {
    id: 'media_1',
    name: 'photo.png',
    path: 'photos/photo.png',
    size: 1024,
    mimeType: 'image/png',
    kind: 'image',
    dataUrl: 'data:image/png;base64,AA==',
    checksum: 'checksum-1',
    folder: 'photos',
    tags: [],
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

test('media classification recognizes creative file types and safe extensions', () => {
  assert.equal(classifyMedia('image/png', 'photo.bin'), 'image');
  assert.equal(classifyMedia('', 'poster.SVG'), 'image');
  assert.equal(classifyMedia('video/mp4', 'clip.bin'), 'video');
  assert.equal(classifyMedia('audio/wav', 'voice.bin'), 'audio');
  assert.equal(classifyMedia('application/pdf', 'report.bin'), 'document');
  assert.equal(classifyMedia('application/zip', 'backup.bin'), 'archive');
  assert.equal(classifyMedia('font/woff2', 'font.bin'), 'font');
  assert.equal(classifyMedia('application/octet-stream', 'unknown.bin'), 'other');
});

test('media paths preserve folders and reject traversal', () => {
  assert.equal(normalizeMediaPath('folder\\nested\\file.txt'), 'folder/nested/file.txt');
  assert.equal(normalizeMediaPath('/folder/file.txt'), 'folder/file.txt');
  assert.equal(normalizeMediaPath('../secret.txt'), '');
  assert.equal(normalizeMediaPath('folder/../secret.txt'), '');
  assert.equal(mediaFolder('folder/nested/file.txt'), 'folder/nested');
  assert.equal(mediaFolder('file.txt'), '');
});

test('media merge skips same-name checksum duplicates and keeps new assets', () => {
  const existing = asset();
  const duplicate = asset({ id: 'media_2', checksum: 'checksum-1' });
  const different = asset({ id: 'media_3', name: 'other.png', checksum: 'checksum-2' });
  const result = mergeImportedMedia([existing], [duplicate, different]);
  assert.equal(result.duplicates, 1);
  assert.equal(result.assets.length, 2);
  assert.equal(result.assets[0].id, 'media_3');
  assert.equal(isDuplicateMedia([existing], duplicate), true);
  assert.equal(isDuplicateMedia([existing], different), false);
});

test('media byte formatting remains readable', () => {
  assert.equal(formatMediaBytes(0), '0 B');
  assert.equal(formatMediaBytes(1024), '1.0 KB');
  assert.equal(formatMediaBytes(1024 * 1024), '1.0 MB');
});
