export interface AudioEditOptions {
  startSeconds: number;
  endSeconds: number;
  volume: number;
  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export const DEFAULT_AUDIO_EDIT_OPTIONS: AudioEditOptions = {
  startSeconds: 0,
  endSeconds: 0,
  volume: 1,
  fadeInSeconds: 0,
  fadeOutSeconds: 0,
};

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function normalizeAudioEditOptions(durationSeconds: number, value: Partial<AudioEditOptions>): AudioEditOptions {
  const duration = Math.max(0, finiteOr(durationSeconds, 0));
  const start = Math.min(duration, Math.max(0, finiteOr(value.startSeconds ?? 0, 0)));
  const requestedEnd = value.endSeconds === undefined || value.endSeconds === 0 ? duration : finiteOr(value.endSeconds, duration);
  let end = Math.min(duration, Math.max(0, requestedEnd));
  if (end <= start && duration > 0) end = Math.min(duration, start + 0.01);
  const clipDuration = Math.max(0, end - start);
  const maxFade = clipDuration / 2;
  return {
    startSeconds: start,
    endSeconds: end,
    volume: Math.min(2, Math.max(0, finiteOr(value.volume ?? 1, 1))),
    fadeInSeconds: Math.min(maxFade, Math.max(0, finiteOr(value.fadeInSeconds ?? 0, 0))),
    fadeOutSeconds: Math.min(maxFade, Math.max(0, finiteOr(value.fadeOutSeconds ?? 0, 0))),
  };
}

export function processAudioChannels(
  channels: Float32Array[],
  sampleRate: number,
  value: Partial<AudioEditOptions>
): Float32Array[] {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || channels.length === 0) return channels.map(() => new Float32Array(0));
  const duration = channels[0].length / sampleRate;
  const options = normalizeAudioEditOptions(duration, value);
  const startSample = Math.max(0, Math.min(channels[0].length, Math.round(options.startSeconds * sampleRate)));
  const endSample = Math.max(startSample, Math.min(channels[0].length, Math.round(options.endSeconds * sampleRate)));
  const length = endSample - startSample;
  return channels.map((channel) => {
    const output = new Float32Array(length);
    for (let index = 0; index < length; index += 1) {
      const time = index / sampleRate;
      const remaining = (length - 1 - index) / sampleRate;
      const fadeIn = options.fadeInSeconds > 0 ? Math.min(1, time / options.fadeInSeconds) : 1;
      const fadeOut = options.fadeOutSeconds > 0 ? Math.min(1, remaining / options.fadeOutSeconds) : 1;
      output[index] = (channel[startSample + index] || 0) * options.volume * fadeIn * fadeOut;
    }
    return output;
  });
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
}

export function encodeWav(channels: Float32Array[], sampleRate: number): ArrayBuffer {
  const channelCount = channels.length;
  const frameCount = channels[0]?.length || 0;
  if (channelCount === 0 || channels.some((channel) => channel.length !== frameCount) || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new Error('WAV encoding requires equally sized channels and a valid sample rate.');
  }
  const bytesPerSample = 2;
  const buffer = new ArrayBuffer(44 + frameCount * channelCount * bytesPerSample);
  const view = new DataView(buffer);
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + frameCount * channelCount * bytesPerSample, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channelCount * bytesPerSample, true);
  view.setUint16(32, channelCount * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, frameCount * channelCount * bytesPerSample, true);
  let offset = 44;
  for (let frame = 0; frame < frameCount; frame += 1) {
    for (let channel = 0; channel < channelCount; channel += 1) {
      const sample = Math.max(-1, Math.min(1, channels[channel][frame] || 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += bytesPerSample;
    }
  }
  return buffer;
}
