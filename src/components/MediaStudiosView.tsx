import React, { useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  Loader2,
  Mic,
  Square,
  Trash2,
  Upload,
  Video,
  Volume2,
} from 'lucide-react';
import { CopyDictionary, Locale } from '../lib/i18n';
import { createId } from '../lib/conversations';
import { ViewHeader } from './ViewHeader';
import { ImageEditorPanel } from './ImageEditorPanel';
import { AudioEditorPanel } from './AudioEditorPanel';
import { VideoEditorPanel } from './VideoEditorPanel';

interface MediaUsageEntry {
  category: 'image' | 'video' | 'audio';
  modelId: string;
  inputText: string;
  outputText: string;
  durationMs: number;
  ok: boolean;
  error?: string;
}

interface SharedMediaProps {
  onRecordUsage: (entry: MediaUsageEntry) => void;
  onPushNotification: (level: 'info' | 'warning' | 'error' | 'approval', title: string, body: string) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

interface GeneratedImage {
  id: string;
  prompt: string;
  modelId: string;
  aspectRatio: string;
  mimeType: string;
  data: string;
  createdAt: number;
}

interface GeneratedVideo {
  id: string;
  prompt: string;
  aspectRatio: string;
  duration: string;
  resolution: string;
  mimeType: string;
  data: string;
  createdAt: number;
}

function readFileAsBase64(file: File): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve({
        data: comma >= 0 ? result.slice(comma + 1) : result,
        mimeType: file.type || 'application/octet-stream',
      });
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function triggerDownload(dataUrl: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.click();
}

export function ImageStudioView({
  onRecordUsage,
  onPushNotification,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: SharedMediaProps) {
  const [prompt, setPrompt] = useState('');
  const [modelId, setModelId] = useState<'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-3'>('gemini-3.1-flash-lite-image');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | '3:2' | '3:4'>('1:1');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [refImage, setRefImage] = useState<{ name: string; data: string; mimeType: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [gallery, setGallery] = useState<GeneratedImage[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUploadRef = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await readFileAsBase64(file);
      setRefImage({ name: file.name, data: encoded.data, mimeType: encoded.mimeType });
      setError('');
    } catch {
      setError('Could not read reference image.');
    }
    e.target.value = '';
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setError('');
    const started = Date.now();
    try {
      const res = await fetch('/api/media/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          modelId,
          aspectRatio,
          imageSize: modelId === 'gemini-nano-banana-3' ? imageSize : undefined,
          referenceImage: refImage ? { data: refImage.data, mimeType: refImage.mimeType } : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: string;
        mimeType?: string;
        modelId?: string;
        error?: string;
      };
      const durationMs = Date.now() - started;
      if (!res.ok || !data.data) {
        const msg = data.error || `Image generation failed (${res.status}).`;
        setError(msg);
        onRecordUsage({ category: 'image', modelId, inputText: prompt, outputText: '', durationMs, ok: false, error: msg });
        onPushNotification('error', 'Image generation failed', msg);
        return;
      }
      const next: GeneratedImage = {
        id: createId('img'),
        prompt: prompt.trim(),
        modelId: data.modelId || modelId,
        aspectRatio,
        mimeType: data.mimeType || 'image/png',
        data: data.data,
        createdAt: Date.now(),
      };
      setGallery((prev) => [next, ...prev]);
      onRecordUsage({ category: 'image', modelId: next.modelId, inputText: prompt, outputText: '[image]', durationMs, ok: true });
      onPushNotification('info', 'Image generated', `${next.modelId} (${aspectRatio})`);
    } catch {
      const msg = 'Could not reach the image generation server route.';
      setError(msg);
      onRecordUsage({ category: 'image', modelId, inputText: prompt, outputText: '', durationMs: Date.now() - started, ok: false, error: msg });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.image}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
              <label className="block text-[12px] font-medium text-ink-secondary">
                Prompt
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                placeholder="Describe the scene, lighting, framing, material, and style..."
                className="w-full resize-none rounded-md border border-line bg-canvas px-3 py-2 text-[13.5px] text-ink placeholder:text-ink-muted focus:border-accent"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleUploadRef} className="hidden" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 text-[12.5px] text-ink-secondary hover:bg-hover hover:text-ink whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{refImage ? refImage.name : 'Reference image'}</span>
                  </button>
                  {refImage && (
                    <button
                      type="button"
                      onClick={() => setRefImage(null)}
                      className="text-[12px] text-ink-muted hover:text-status-err whitespace-nowrap shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!prompt.trim() || isGenerating}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                  <span>{isGenerating ? 'Generating...' : 'Generate image'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-4 rounded-lg border border-line bg-surface p-4">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Model</label>
                <select
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value as 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-3')}
                  className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink focus:border-accent"
                >
                  <option value="gemini-3.1-flash-lite-image">Gemini Flash Lite Image</option>
                  <option value="gemini-nano-banana-3">Gemini Nano Banana 3</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Aspect ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                  className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink focus:border-accent"
                >
                  {(['1:1', '16:9', '9:16', '4:3', '3:2', '3:4'] as const).map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              {modelId === 'gemini-nano-banana-3' && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Resolution</label>
                  <select
                    value={imageSize}
                    onChange={(e) => setImageSize(e.target.value as typeof imageSize)}
                    className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink focus:border-accent"
                  >
                    <option value="1K">1K</option>
                    <option value="2K">2K</option>
                    <option value="4K">4K</option>
                  </select>
                </div>
              )}

              <p className="text-[11.5px] leading-relaxed text-ink-muted">
                Calls the server-side Gemini image endpoint. Real output requires an active key with image generation quota.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-status-err/30 bg-status-err-soft px-4 py-3 text-[13px] text-status-err">
              {error}
            </div>
          )}

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[13px] font-medium text-ink">Session gallery ({gallery.length})</h2>
              {gallery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setGallery([])}
                  className="text-[12px] text-ink-muted hover:text-status-err whitespace-nowrap shrink-0"
                >
                  Clear gallery
                </button>
              )}
            </div>
            {gallery.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center text-[13px] text-ink-muted">
                Generated images appear here during your session. No placeholder art is shown.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {gallery.map((item) => {
                  const dataUrl = `data:${item.mimeType};base64,${item.data}`;
                  return (
                    <article key={item.id} className="overflow-hidden rounded-lg border border-line bg-surface">
                      <img src={dataUrl} alt={item.prompt} className="aspect-square w-full object-cover bg-canvas" />
                      <div className="space-y-2 p-3">
                        <p className="line-clamp-2 text-[12.5px] text-ink">{item.prompt}</p>
                        <div className="flex items-center justify-between text-[11.5px] text-ink-muted">
                          <span className="truncate font-mono">{item.aspectRatio}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => triggerDownload(dataUrl, `studio-${item.id}.png`)}
                              className="rounded p-1 hover:bg-hover hover:text-ink"
                              aria-label="Download image"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setGallery((prev) => prev.filter((g) => g.id !== item.id))}
                              className="rounded p-1 hover:bg-hover hover:text-status-err"
                              aria-label="Remove image"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          <ImageEditorPanel />
        </div>
      </div>
    </div>
  );
}

export function VideoStudioView({
  onRecordUsage,
  onPushNotification,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: SharedMediaProps) {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [duration, setDuration] = useState<'5s' | '10s' | '15s'>('5s');
  const [resolution, setResolution] = useState<'360p' | '720p' | '1080p'>('720p');
  const [refImage, setRefImage] = useState<{ name: string; data: string; mimeType: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [videos, setVideos] = useState<GeneratedVideo[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUploadRef = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await readFileAsBase64(file);
      setRefImage({ name: file.name, data: encoded.data, mimeType: encoded.mimeType });
      setError('');
    } catch {
      setError('Could not read reference image.');
    }
    e.target.value = '';
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setError('');
    const started = Date.now();
    try {
      const res = await fetch('/api/media/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          duration,
          resolution,
          referenceImage: refImage ? { data: refImage.data, mimeType: refImage.mimeType } : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: string;
        mimeType?: string;
        error?: string;
      };
      const durationMs = Date.now() - started;
      if (!res.ok || !data.data) {
        const msg = data.error || `Video generation failed (${res.status}).`;
        setError(msg);
        onRecordUsage({ category: 'video', modelId: 'gemini-omni-1.2-flash', inputText: prompt, outputText: '', durationMs, ok: false, error: msg });
        onPushNotification('error', 'Video generation failed', msg);
        return;
      }
      const next: GeneratedVideo = {
        id: createId('vid'),
        prompt: prompt.trim(),
        aspectRatio,
        duration,
        resolution,
        mimeType: data.mimeType || 'video/mp4',
        data: data.data,
        createdAt: Date.now(),
      };
      setVideos((prev) => [next, ...prev]);
      onRecordUsage({ category: 'video', modelId: 'gemini-omni-1.2-flash', inputText: prompt, outputText: '[video]', durationMs, ok: true });
      onPushNotification('info', 'Video generated', `${duration} · ${resolution}`);
    } catch {
      const msg = 'Could not reach the video generation server route.';
      setError(msg);
      onRecordUsage({ category: 'video', modelId: 'gemini-omni-1.2-flash', inputText: prompt, outputText: '', durationMs: Date.now() - started, ok: false, error: msg });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.video}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
              <label className="block text-[12px] font-medium text-ink-secondary">Shot description</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                placeholder="Describe motion, camera angle, subject action, lighting, and pacing..."
                className="w-full resize-none rounded-md border border-line bg-canvas px-3 py-2 text-[13.5px] text-ink placeholder:text-ink-muted focus:border-accent"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleUploadRef} className="hidden" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 text-[12.5px] text-ink-secondary hover:bg-hover hover:text-ink whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{refImage ? refImage.name : 'Start frame (optional)'}</span>
                  </button>
                  {refImage && (
                    <button type="button" onClick={() => setRefImage(null)} className="text-[12px] text-ink-muted hover:text-status-err">
                      Clear
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!prompt.trim() || isGenerating}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
                  <span>{isGenerating ? 'Rendering...' : 'Generate video'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-4 rounded-lg border border-line bg-surface p-4">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Aspect ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16')}
                  className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink focus:border-accent"
                >
                  <option value="16:9">16:9 (Landscape)</option>
                  <option value="9:16">9:16 (Vertical)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Duration</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(e.target.value as typeof duration)}
                  className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink focus:border-accent"
                >
                  <option value="5s">5 seconds</option>
                  <option value="10s">10 seconds</option>
                  <option value="15s">15 seconds</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Resolution</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as typeof resolution)}
                  className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink focus:border-accent"
                >
                  <option value="360p">360p</option>
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                </select>
              </div>
              <p className="text-[11.5px] leading-relaxed text-ink-muted">
                Uses Gemini Omni 1.2 Flash via v1beta. Rendering can take up to 2–5 minutes and requires a paid Gemini billing key.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-status-err/30 bg-status-err-soft px-4 py-3 text-[13px] text-status-err">
              {error}
            </div>
          )}

          {videos.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center text-[13px] text-ink-muted">
              Rendered MP4 clips will appear here with inline playback and download controls.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {videos.map((v) => {
                const src = `data:${v.mimeType};base64,${v.data}`;
                return (
                  <article key={v.id} className="overflow-hidden rounded-lg border border-line bg-surface">
                    <video src={src} controls className="w-full bg-canvas" />
                    <div className="flex items-center justify-between gap-2 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{v.prompt}</p>
                        <p className="font-mono text-[11.5px] text-ink-muted">{v.aspectRatio} · {v.duration} · {v.resolution}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerDownload(src, `studio-${v.id}.mp4`)}
                        className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-ink-secondary hover:bg-hover hover:text-ink whitespace-nowrap shrink-0"
                      >
                        Download
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <VideoEditorPanel />
        </div>
      </div>
    </div>
  );
}

export function AudioStudioView({
  onRecordUsage,
  onPushNotification,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: SharedMediaProps) {
  const [tab, setTab] = useState<'tts' | 'stt'>('tts');
  // TTS state
  const [ttsText, setTtsText] = useState('');
  const [ttsModel, setTtsModel] = useState<'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'>('gemini-3.8-flash-lite-tts');
  const [voice, setVoice] = useState('Kore');
  const [style, setStyle] = useState('Clear, calm, natural narration');
  const [ttsLang, setTtsLang] = useState(locale === 'ar' ? 'ar-SA' : locale === 'fr' ? 'fr-FR' : 'en-US');
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState('');
  const [audioClips, setAudioClips] = useState<Array<{ id: string; text: string; voice: string; mimeType: string; data: string }>>([]);

  // STT state
  const [sttLoading, setSttLoading] = useState(false);
  const [sttError, setSttError] = useState('');
  const [transcript, setTranscript] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSynthesize = async () => {
    if (!ttsText.trim() || ttsLoading) return;
    setTtsLoading(true);
    setTtsError('');
    const started = Date.now();
    try {
      const res = await fetch('/api/audio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: ttsText.trim(),
          modelId: ttsModel,
          voice,
          style,
          language: ttsLang,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { data?: string; mimeType?: string; error?: string };
      const durationMs = Date.now() - started;
      if (!res.ok || !data.data) {
        const msg = data.error || `Speech synthesis failed (${res.status}).`;
        setTtsError(msg);
        onRecordUsage({ category: 'audio', modelId: ttsModel, inputText: ttsText, outputText: '', durationMs, ok: false, error: msg });
        onPushNotification('error', 'Speech synthesis failed', msg);
        return;
      }
      setAudioClips((prev) => [
        { id: createId('aud'), text: ttsText.trim(), voice, mimeType: data.mimeType || 'audio/wav', data: data.data! },
        ...prev,
      ]);
      onRecordUsage({ category: 'audio', modelId: ttsModel, inputText: ttsText, outputText: '[audio]', durationMs, ok: true });
    } catch {
      setTtsError('Could not reach the text-to-speech server route.');
    } finally {
      setTtsLoading(false);
    }
  };

  const transcribeBase64 = async (base64: string, mimeType: string) => {
    setSttLoading(true);
    setSttError('');
    const started = Date.now();
    try {
      const res = await fetch('/api/audio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: base64, mimeType }),
      });
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      const durationMs = Date.now() - started;
      if (!res.ok) {
        const msg = data.error || `Transcription failed (${res.status}).`;
        setSttError(msg);
        onRecordUsage({ category: 'audio', modelId: 'gemini-3.5-transcribe', inputText: '[audio]', outputText: '', durationMs, ok: false, error: msg });
        return;
      }
      setTranscript(data.text || '');
      onRecordUsage({ category: 'audio', modelId: 'gemini-3.5-transcribe', inputText: '[audio]', outputText: data.text || '', durationMs, ok: true });
    } catch {
      setSttError('Could not reach the transcription server route.');
    } finally {
      setSttLoading(false);
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await readFileAsBase64(file);
      await transcribeBase64(encoded.data, encoded.mimeType);
    } catch {
      setSttError('Could not read audio file.');
    }
    e.target.value = '';
  };

  const toggleRecording = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    setSttError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const file = new File([blob], 'recording.webm', { type: blob.type });
        const encoded = await readFileAsBase64(file);
        await transcribeBase64(encoded.data, encoded.mimeType);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setSttError('Microphone permission was denied or unavailable.');
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.audio}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
            {([['tts', 'Text to speech'], ['stt', 'Transcribe']] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-7 rounded-md px-2.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                  tab === id ? 'bg-accent text-accent-ink' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
          {tab === 'tts' ? (
            <>
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
                <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
                  <label className="block text-[12px] font-medium text-ink-secondary">Script</label>
                  <textarea
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    rows={5}
                    placeholder="Enter text to synthesize into 24 kHz WAV speech..."
                    className="w-full resize-none rounded-md border border-line bg-canvas px-3 py-2 text-[13.5px] text-ink placeholder:text-ink-muted focus:border-accent"
                  />
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={handleSynthesize}
                      disabled={!ttsText.trim() || ttsLoading}
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {ttsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
                      <span>{ttsLoading ? 'Synthesizing...' : 'Generate speech'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-ink-secondary">Model</label>
                    <select
                      value={ttsModel}
                      onChange={(e) => setTtsModel(e.target.value as typeof ttsModel)}
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    >
                      <option value="gemini-3.8-flash-lite-tts">Flash Lite TTS</option>
                      <option value="gemini-3.8-flash-tts">Flash TTS</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-ink-secondary">Voice</label>
                    <select
                      value={voice}
                      onChange={(e) => setVoice(e.target.value)}
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    >
                      {['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-ink-secondary">Language</label>
                    <select
                      value={ttsLang}
                      onChange={(e) => setTtsLang(e.target.value)}
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    >
                      <option value="en-US">English (US)</option>
                      <option value="ar-SA">Arabic</option>
                      <option value="fr-FR">French</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-ink-secondary">Style cue</label>
                    <input
                      type="text"
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    />
                  </div>
                </div>
              </div>

              {ttsError && (
                <div className="rounded-lg border border-status-err/30 bg-status-err-soft px-4 py-3 text-[13px] text-status-err">
                  {ttsError}
                </div>
              )}

              <div className="space-y-3">
                {audioClips.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-line px-6 py-10 text-center text-[13px] text-ink-muted">
                    Generated audio clips appear here with WAV playback and download.
                  </div>
                ) : (
                  audioClips.map((clip) => {
                    const src = `data:${clip.mimeType};base64,${clip.data}`;
                    return (
                      <div key={clip.id} className="space-y-2 rounded-lg border border-line bg-surface p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[13px] text-ink">{clip.text}</p>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-mono text-[11.5px] text-ink-muted">{clip.voice}</span>
                            <button
                              type="button"
                              onClick={() => triggerDownload(src, `studio-${clip.id}.wav`)}
                              className="rounded-md border border-line px-2 py-1 text-[12px] text-ink-secondary hover:bg-hover hover:text-ink"
                            >
                              Download
                            </button>
                          </div>
                        </div>
                        <audio src={src} controls className="w-full" />
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface p-4">
                <button
                  type="button"
                  onClick={toggleRecording}
                  disabled={sttLoading}
                  className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-[13px] font-medium whitespace-nowrap shrink-0 ${
                    recording ? 'bg-status-err text-white' : 'bg-accent text-accent-ink hover:bg-accent-hover'
                  }`}
                >
                  {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-4 w-4" />}
                  <span>{recording ? 'Stop recording' : 'Record microphone'}</span>
                </button>

                <input ref={fileRef} type="file" accept="audio/*" onChange={handleUploadAudio} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={sttLoading}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-canvas px-4 text-[13px] text-ink hover:bg-hover whitespace-nowrap shrink-0"
                >
                  <Upload className="h-4 w-4" />
                  <span>Upload audio file</span>
                </button>

                {sttLoading && (
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Transcribing...
                  </span>
                )}
              </div>

              {sttError && (
                <div className="rounded-lg border border-status-err/30 bg-status-err-soft px-4 py-3 text-[13px] text-status-err">
                  {sttError}
                </div>
              )}

              <div className="rounded-lg border border-line bg-surface p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-[12.5px] font-medium text-ink-secondary">Transcript</h2>
                  {transcript && (
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(transcript)}
                      className="text-[12px] text-accent hover:underline"
                    >
                      Copy text
                    </button>
                  )}
                </div>
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={8}
                  placeholder="Transcribed speech will appear here..."
                  className="w-full resize-none rounded-md border border-line bg-canvas px-3 py-2 text-[13.5px] text-ink placeholder:text-ink-muted"
                />
              </div>
            </div>
          )}
          <AudioEditorPanel />
        </div>
      </div>
    </div>
  );
}
