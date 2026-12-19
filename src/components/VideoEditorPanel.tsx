import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, RotateCcw, Upload, Video } from 'lucide-react';
import { MAX_MEDIA_FILE_BYTES } from '../lib/media';
import {
  VIDEO_PLAYBACK_RATES,
  VideoEditOptions,
  normalizeVideoEditOptions,
  selectVideoRecorderMimeType,
} from '../lib/videoEditing';
import { fieldClass, secondaryButtonClass } from './creativeShared';

export function VideoEditorPanel() {
  const [videoUrl, setVideoUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [duration, setDuration] = useState(0);
  const [options, setOptions] = useState<VideoEditOptions>({ startSeconds: 0, endSeconds: 0, playbackRate: 1 });
  const [processedUrl, setProcessedUrl] = useState('');
  const [processedMime, setProcessedMime] = useState('video/webm');
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);
  useEffect(() => () => {
    if (processedUrl) URL.revokeObjectURL(processedUrl);
  }, [processedUrl]);
  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const upload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_MEDIA_FILE_BYTES) {
      setError('Choose a video smaller than 30 MB for local editing.');
      return;
    }
    setError('');
    setProcessedUrl('');
    setFileName(file.name);
    setDuration(0);
    setVideoUrl(URL.createObjectURL(file));
  };

  const updateOption = (key: keyof VideoEditOptions, value: number) => {
    setOptions((current) => ({ ...current, [key]: value }));
    setProcessedUrl('');
  };

  const renderTrim = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl || recording || duration <= 0) return;
    setRecording(true);
    setError('');
    setProcessedUrl('');
    const normalized = normalizeVideoEditOptions(duration, options);
    let stream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    try {
      if (typeof MediaRecorder === 'undefined') throw new Error('MediaRecorder is unavailable in this browser.');
      const capture = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream;
      if (!capture) throw new Error('This browser does not support local video capture. Try a current Chromium browser.');
      stream = capture.call(video);
      streamRef.current = stream;
      const mimeType = selectVideoRecorderMimeType((type) => MediaRecorder.isTypeSupported(type));
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      const stopped = new Promise<Blob>((resolve, reject) => {
        recorder!.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data);
        };
        recorder!.onerror = () => reject(new Error('The video recorder failed.'));
        recorder!.onstop = () => resolve(new Blob(chunks, { type: recorder!.mimeType || mimeType || 'video/webm' }));
      });
      recorder.start(100);
      video.currentTime = normalized.startSeconds;
      video.playbackRate = normalized.playbackRate;
      await video.play();
      await new Promise<void>((resolve, reject) => {
        const started = Date.now();
        const maximumMs = ((normalized.endSeconds - normalized.startSeconds) / normalized.playbackRate) * 1000 + 5000;
        const timer = window.setInterval(() => {
          if (video.currentTime >= normalized.endSeconds || video.ended || Date.now() - started > maximumMs) {
            window.clearInterval(timer);
            resolve();
          }
        }, 50);
        video.addEventListener('error', () => {
          window.clearInterval(timer);
          reject(new Error('The video stopped while recording.'));
        }, { once: true });
      });
      video.pause();
      if (recorder.state !== 'inactive') recorder.stop();
      const blob = await stopped;
      if (blob.size === 0) throw new Error('The recorder produced an empty clip.');
      setProcessedMime(recorder.mimeType || mimeType || 'video/webm');
      setProcessedUrl(URL.createObjectURL(blob));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The video could not be trimmed.');
    } finally {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      stream?.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
      streamRef.current = null;
      setRecording(false);
    }
  };

  const reset = () => {
    setOptions({ startSeconds: 0, endSeconds: duration, playbackRate: 1 });
    setProcessedUrl('');
    setError('');
  };

  const normalized = normalizeVideoEditOptions(duration, options);
  const download = () => {
    if (!processedUrl) return;
    const anchor = document.createElement('a');
    anchor.href = processedUrl;
    anchor.download = `${fileName.replace(/\.[^.]+$/, '') || 'lumora-video'}-trim.${processedMime.includes('mp4') ? 'mp4' : 'webm'}`;
    anchor.click();
  };

  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-4" aria-label="Local video editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-[14px] font-semibold text-ink">Local video trim</h2><p className="mt-1 text-[11.5px] text-ink-muted">Record a real trimmed clip in your browser. The source video is preserved.</p></div>
        <div className="flex flex-wrap gap-1.5"><input ref={inputRef} type="file" accept="video/*" className="hidden" onChange={upload} /><button type="button" onClick={() => inputRef.current?.click()} className={secondaryButtonClass}><Upload className="h-3.5 w-3.5" />{videoUrl ? 'Replace video' : 'Upload video'}</button>{videoUrl && <button type="button" onClick={reset} className={secondaryButtonClass}><RotateCcw className="h-3.5 w-3.5" />Reset trim</button>}</div>
      </div>
      {error && <div className="rounded-md bg-status-err-soft p-3 text-[12px] text-status-err">{error}</div>}
      {!videoUrl ? <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center rounded-lg border border-dashed border-line bg-canvas px-6 py-10 text-ink-muted hover:border-accent hover:text-accent"><Video className="h-7 w-7" /><span className="mt-2 text-[13px] font-medium">Choose a local video</span><span className="mt-1 text-[11px]">MP4, WebM, MOV, or other browser-supported video up to 30 MB</span></button> : <>
        <div className="rounded-lg border border-line bg-canvas p-3"><p className="mb-2 truncate text-[11px] text-ink-muted">{fileName} · {duration.toFixed(2)}s</p><video ref={videoRef} src={videoUrl} controls playsInline onLoadedMetadata={(event) => { const nextDuration = event.currentTarget.duration; if (Number.isFinite(nextDuration)) { setDuration(nextDuration); setOptions({ startSeconds: 0, endSeconds: nextDuration, playbackRate: 1 }); } }} className="max-h-80 w-full rounded-md bg-black" /></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1.5"><span className="text-[11px] text-ink-secondary">Start (s)</span><input type="number" min={0} max={duration} step={0.1} value={options.startSeconds} onChange={(event) => updateOption('startSeconds', Number(event.target.value))} className={fieldClass} /></label>
          <label className="block space-y-1.5"><span className="text-[11px] text-ink-secondary">End (s)</span><input type="number" min={0.1} max={duration} step={0.1} value={options.endSeconds} onChange={(event) => updateOption('endSeconds', Number(event.target.value))} className={fieldClass} /></label>
          <label className="block space-y-1.5"><span className="text-[11px] text-ink-secondary">Playback rate</span><select value={options.playbackRate} onChange={(event) => updateOption('playbackRate', Number(event.target.value))} className={fieldClass}>{VIDEO_PLAYBACK_RATES.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}</select></label>
        </div>
        <p className="text-[11px] text-ink-muted">Normalized range: {normalized.startSeconds.toFixed(2)}s → {normalized.endSeconds.toFixed(2)}s at {normalized.playbackRate}×</p>
        <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => void renderTrim()} disabled={recording} className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50">{recording ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}{recording ? 'Recording trim…' : 'Render trimmed clip'}</button>{processedUrl && <><video src={processedUrl} controls className="min-w-60 max-h-40 flex-1 rounded-md bg-black" /><button type="button" onClick={download} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />Download {processedMime.includes('mp4') ? 'MP4' : 'WebM'}</button></>}</div>
        <p className="text-[11px] leading-relaxed text-ink-muted">Local recording is real-time and browser-dependent. Output is WebM or MP4 according to MediaRecorder support; multi-track editing, reverse, stabilization, and FFmpeg workers are not simulated.</p>
      </>}
    </section>
  );
}
