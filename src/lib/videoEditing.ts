export interface VideoEditOptions {
  startSeconds: number;
  endSeconds: number;
  playbackRate: number;
}

export const VIDEO_PLAYBACK_RATES = [0.5, 1, 1.5, 2] as const;

export function normalizeVideoEditOptions(durationSeconds: number, value: Partial<VideoEditOptions>): VideoEditOptions {
  const duration = Number.isFinite(durationSeconds) ? Math.max(0, durationSeconds) : 0;
  const start = Math.min(duration, Math.max(0, Number.isFinite(value.startSeconds) ? value.startSeconds! : 0));
  const requestedEnd = value.endSeconds === undefined || value.endSeconds === 0 ? duration : value.endSeconds;
  let end = Math.min(duration, Math.max(0, Number.isFinite(requestedEnd) ? requestedEnd : duration));
  if (end <= start && duration > 0) end = Math.min(duration, start + 0.1);
  const requestedRate = value.playbackRate ?? 1;
  const playbackRate = VIDEO_PLAYBACK_RATES.includes(requestedRate as typeof VIDEO_PLAYBACK_RATES[number])
    ? requestedRate
    : 1;
  return { startSeconds: start, endSeconds: end, playbackRate };
}

export function selectVideoRecorderMimeType(isTypeSupported: (type: string) => boolean): string | null {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((type) => isTypeSupported(type)) || null;
}
