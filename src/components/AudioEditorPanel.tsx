import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, RotateCcw, Upload, Volume2 } from 'lucide-react';
import {
  AudioEditOptions,
  encodeWav,
  normalizeAudioEditOptions,
  processAudioChannels,
} from '../lib/audioEditing';
import { MAX_MEDIA_FILE_BYTES } from '../lib/media';
import { fieldClass, secondaryButtonClass } from './creativeShared';

export function AudioEditorPanel() {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [fileName, setFileName] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [processedUrl, setProcessedUrl] = useState('');
  const [options, setOptions] = useState<AudioEditOptions>({ startSeconds: 0, endSeconds: 0, volume: 1, fadeInSeconds: 0, fadeOutSeconds: 0 });
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const waveformRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => () => {
    if (originalUrl) URL.revokeObjectURL(originalUrl);
  }, [originalUrl]);
  useEffect(() => () => {
    if (processedUrl) URL.revokeObjectURL(processedUrl);
  }, [processedUrl]);

  useEffect(() => {
    const canvas = waveformRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    canvas.width = 900;
    canvas.height = 120;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!buffer) return;
    const samples = buffer.getChannelData(0);
    const bucketSize = Math.max(1, Math.floor(samples.length / canvas.width));
    context.strokeStyle = '#5b4bdb';
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 0; x < canvas.width; x += 1) {
      const start = x * bucketSize;
      let min = 1;
      let max = -1;
      for (let index = start; index < Math.min(start + bucketSize, samples.length); index += 1) {
        min = Math.min(min, samples[index]);
        max = Math.max(max, samples[index]);
      }
      if (min > max) continue;
      context.moveTo(x + 0.5, (1 - max) * canvas.height / 2);
      context.lineTo(x + 0.5, (1 - min) * canvas.height / 2);
    }
    context.stroke();
  }, [buffer]);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_MEDIA_FILE_BYTES) {
      setError('Choose an audio file smaller than 30 MB.');
      return;
    }
    setRendering(true);
    setError('');
    try {
      const AudioContextConstructor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) throw new Error('Web Audio is unavailable in this browser.');
      const context = new AudioContextConstructor();
      const decoded = await context.decodeAudioData(await file.arrayBuffer());
      await context.close();
      setBuffer(decoded);
      setFileName(file.name);
      setOriginalUrl(URL.createObjectURL(file));
      setProcessedUrl('');
      setOptions({ startSeconds: 0, endSeconds: decoded.duration, volume: 1, fadeInSeconds: 0, fadeOutSeconds: 0 });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The audio could not be decoded.');
    } finally {
      setRendering(false);
    }
  };

  const renderEdit = () => {
    if (!buffer) return;
    setRendering(true);
    setError('');
    try {
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => new Float32Array(buffer.getChannelData(index)));
      const processed = processAudioChannels(channels, buffer.sampleRate, options);
      const wav = encodeWav(processed, buffer.sampleRate);
      setProcessedUrl(URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The audio edit could not be rendered.');
    } finally {
      setRendering(false);
    }
  };

  const updateOption = (key: keyof AudioEditOptions, value: number) => {
    setOptions((current) => ({ ...current, [key]: value }));
    setProcessedUrl('');
  };

  const reset = () => {
    if (!buffer) return;
    setOptions({ startSeconds: 0, endSeconds: buffer.duration, volume: 1, fadeInSeconds: 0, fadeOutSeconds: 0 });
    setProcessedUrl('');
    setError('');
  };

  const normalized = buffer ? normalizeAudioEditOptions(buffer.duration, options) : options;
  const download = () => {
    if (!processedUrl) return;
    const anchor = document.createElement('a');
    anchor.href = processedUrl;
    anchor.download = `${fileName.replace(/\.[^.]+$/, '') || 'lumora-audio'}-edited.wav`;
    anchor.click();
  };

  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-4" aria-label="Local audio editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-ink">Local non-destructive audio editor</h2>
          <p className="mt-1 text-[11.5px] text-ink-muted">Trim, adjust volume, and add fades without overwriting the source file.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <input ref={inputRef} type="file" accept="audio/*" className="hidden" onChange={upload} />
          <button type="button" onClick={() => inputRef.current?.click()} className={secondaryButtonClass}><Upload className="h-3.5 w-3.5" />{buffer ? 'Replace audio' : 'Upload audio'}</button>
          {buffer && <button type="button" onClick={reset} className={secondaryButtonClass}><RotateCcw className="h-3.5 w-3.5" />Reset edits</button>}
        </div>
      </div>

      {error && <div className="rounded-md bg-status-err-soft p-3 text-[12px] text-status-err">{error}</div>}
      {!buffer ? (
        <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center rounded-lg border border-dashed border-line bg-canvas px-6 py-10 text-ink-muted hover:border-accent hover:text-accent">
          <Volume2 className="h-7 w-7" />
          <span className="mt-2 text-[13px] font-medium">Choose a local audio file</span>
          <span className="mt-1 text-[11px]">WAV, MP3, OGG, M4A, or WebM up to 30 MB</span>
        </button>
      ) : (
        <>
          <div className="rounded-lg border border-line bg-canvas p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] text-ink-muted"><span className="truncate">{fileName}</span><span>{buffer.duration.toFixed(2)}s · {buffer.sampleRate} Hz · {buffer.numberOfChannels} channel(s)</span></div>
            <canvas ref={waveformRef} className="h-24 w-full" aria-label="Audio waveform" />
            <audio src={originalUrl} controls className="mt-2 w-full" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {([
              ['startSeconds', 'Start (s)', 0, buffer.duration, 0.01],
              ['endSeconds', 'End (s)', 0.01, buffer.duration, 0.01],
              ['volume', 'Volume', 0, 2, 0.05],
              ['fadeInSeconds', 'Fade in (s)', 0, buffer.duration / 2, 0.01],
              ['fadeOutSeconds', 'Fade out (s)', 0, buffer.duration / 2, 0.01],
            ] as Array<[keyof AudioEditOptions, string, number, number, number]>).map(([key, label, min, max, step]) => (
              <label key={key} className="block space-y-1.5"><span className="text-[11px] text-ink-secondary">{label}</span><input type="number" min={min} max={max} step={step} value={options[key]} onChange={(event) => updateOption(key, Number(event.target.value))} className={fieldClass} /></label>
            ))}
          </div>
          <p className="text-[11px] text-ink-muted">Normalized edit: {normalized.startSeconds.toFixed(2)}s → {normalized.endSeconds.toFixed(2)}s · volume {normalized.volume.toFixed(2)}×</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={renderEdit} disabled={rendering} className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50">{rendering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}{rendering ? 'Rendering…' : 'Render edited WAV'}</button>
            {processedUrl && <><audio src={processedUrl} controls className="min-w-60 flex-1" /><button type="button" onClick={download} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />Download WAV</button></>}
          </div>
          <p className="text-[11px] leading-relaxed text-ink-muted">Decoded audio is exported as 16-bit PCM WAV. Noise removal, dubbing, and AI enhancement require a configured external provider.</p>
        </>
      )}
    </section>
  );
}
