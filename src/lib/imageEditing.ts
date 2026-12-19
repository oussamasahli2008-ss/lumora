export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  blur: number;
}

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
  blur: 0,
};

export function clampImageAdjustment(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeImageAdjustments(value: Partial<ImageAdjustments>): ImageAdjustments {
  return {
    brightness: clampImageAdjustment(value.brightness ?? 100, 0, 200),
    contrast: clampImageAdjustment(value.contrast ?? 100, 0, 200),
    saturation: clampImageAdjustment(value.saturation ?? 100, 0, 200),
    grayscale: clampImageAdjustment(value.grayscale ?? 0, 0, 100),
    blur: clampImageAdjustment(value.blur ?? 0, 0, 20),
  };
}

export function imageFilterCss(value: ImageAdjustments): string {
  const normalized = normalizeImageAdjustments(value);
  return `brightness(${normalized.brightness}%) contrast(${normalized.contrast}%) saturate(${normalized.saturation}%) grayscale(${normalized.grayscale}%) blur(${normalized.blur}px)`;
}

export function rotatedImageDimensions(width: number, height: number, rotation: number): { width: number; height: number } {
  const normalized = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
  return normalized === 90 || normalized === 270
    ? { width: height, height: width }
    : { width, height };
}
