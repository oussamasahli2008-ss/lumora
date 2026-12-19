import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_IMAGE_ADJUSTMENTS,
  imageFilterCss,
  normalizeImageAdjustments,
  rotatedImageDimensions,
} from './imageEditing';

test('image adjustments clamp unsafe values and preserve defaults', () => {
  assert.deepEqual(normalizeImageAdjustments({}), DEFAULT_IMAGE_ADJUSTMENTS);
  assert.deepEqual(normalizeImageAdjustments({ brightness: 999, contrast: -10, saturation: Number.NaN, grayscale: 140, blur: -2 }), {
    brightness: 200,
    contrast: 0,
    saturation: 0,
    grayscale: 100,
    blur: 0,
  });
});

test('image filter CSS contains normalized canvas operations', () => {
  assert.equal(imageFilterCss({ brightness: 120, contrast: 110, saturation: 80, grayscale: 25, blur: 2 }), 'brightness(120%) contrast(110%) saturate(80%) grayscale(25%) blur(2px)');
});

test('rotation swaps dimensions only for quarter turns', () => {
  assert.deepEqual(rotatedImageDimensions(1200, 800, 0), { width: 1200, height: 800 });
  assert.deepEqual(rotatedImageDimensions(1200, 800, 90), { width: 800, height: 1200 });
  assert.deepEqual(rotatedImageDimensions(1200, 800, 270), { width: 800, height: 1200 });
  assert.deepEqual(rotatedImageDimensions(1200, 800, 180), { width: 1200, height: 800 });
});
