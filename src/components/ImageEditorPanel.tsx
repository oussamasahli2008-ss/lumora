import React, { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Loader2, RotateCcw, Upload } from 'lucide-react';
import {
  DEFAULT_IMAGE_ADJUSTMENTS,
  ImageAdjustments,
  imageFilterCss,
  normalizeImageAdjustments,
  rotatedImageDimensions,
} from '../lib/imageEditing';
import { MAX_MEDIA_FILE_BYTES } from '../lib/media';
import { fieldClass, secondaryButtonClass } from './creativeShared';

function readFileDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
}

export function ImageEditorPanel() {
  const [source, setSource] = useState('');
  const [fileName, setFileName] = useState('');
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_IMAGE_ADJUSTMENTS);
  const [rotation, setRotation] = useState(0);
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [flipVertical, setFlipVertical] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    let active = true;
    setRendering(true);
    setError('');
    const image = new Image();
    image.onload = () => {
      if (!active) return;
      try {
        const dimensions = rotatedImageDimensions(image.naturalWidth, image.naturalHeight, rotation);
        canvas.width = dimensions.width;
        canvas.height = dimensions.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas rendering is unavailable.');
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.save();
        context.translate(canvas.width / 2, canvas.height / 2);
        context.rotate(rotation * Math.PI / 180);
        context.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1);
        context.filter = imageFilterCss(adjustments);
        context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
        context.restore();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'The image could not be rendered.');
      } finally {
        setRendering(false);
      }
    };
    image.onerror = () => {
      if (!active) return;
      setRendering(false);
      setError('The selected image could not be decoded.');
    };
    image.src = source;
    return () => {
      active = false;
    };
  }, [source, adjustments, rotation, flipHorizontal, flipVertical]);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_MEDIA_FILE_BYTES) {
      setError('Choose an image smaller than 30 MB.');
      return;
    }
    try {
      const dataUrl = await readFileDataUrl(file);
      setSource(dataUrl);
      setFileName(file.name);
      setAdjustments(DEFAULT_IMAGE_ADJUSTMENTS);
      setRotation(0);
      setFlipHorizontal(false);
      setFlipVertical(false);
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The image could not be read.');
    }
  };

  const updateAdjustment = (key: keyof ImageAdjustments, value: number) => {
    setAdjustments((current) => normalizeImageAdjustments({ ...current, [key]: value }));
  };

  const reset = () => {
    setAdjustments(DEFAULT_IMAGE_ADJUSTMENTS);
    setRotation(0);
    setFlipHorizontal(false);
    setFlipVertical(false);
    setError('');
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setError('The edited image could not be encoded.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${fileName.replace(/\.[^.]+$/, '') || 'lumora-image'}-edited.png`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    }, 'image/png');
  };

  const sliders: Array<{ key: keyof ImageAdjustments; label: string; min: number; max: number; step: number; suffix: string }> = [
    { key: 'brightness', label: 'Brightness', min: 0, max: 200, step: 1, suffix: '%' },
    { key: 'contrast', label: 'Contrast', min: 0, max: 200, step: 1, suffix: '%' },
    { key: 'saturation', label: 'Saturation', min: 0, max: 200, step: 1, suffix: '%' },
    { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, step: 1, suffix: '%' },
    { key: 'blur', label: 'Blur', min: 0, max: 20, step: 0.5, suffix: 'px' },
  ];

  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-4" aria-label="Local image editor">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-ink">Local non-destructive image editor</h2>
          <p className="mt-1 text-[11.5px] text-ink-muted">Edit a copy in your browser. The uploaded original is preserved.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={upload} />
          <button type="button" onClick={() => inputRef.current?.click()} className={secondaryButtonClass}><Upload className="h-3.5 w-3.5" />{source ? 'Replace image' : 'Upload image'}</button>
          {source && <button type="button" onClick={reset} className={secondaryButtonClass}><RotateCcw className="h-3.5 w-3.5" />Reset edits</button>}
          {source && <button type="button" onClick={download} className={secondaryButtonClass}><Download className="h-3.5 w-3.5" />Download PNG</button>}
        </div>
      </div>

      {error && <div className="rounded-md bg-status-err-soft p-3 text-[12px] text-status-err">{error}</div>}

      {!source ? (
        <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center rounded-lg border border-dashed border-line bg-canvas px-6 py-10 text-ink-muted hover:border-accent hover:text-accent">
          <ImageIcon className="h-7 w-7" />
          <span className="mt-2 text-[13px] font-medium">Choose a local image to edit</span>
          <span className="mt-1 text-[11px]">PNG, JPEG, WebP, GIF, or SVG up to 30 MB</span>
        </button>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-[11px] font-medium uppercase text-ink-muted">Original · {fileName}</p>
              <img src={source} alt="Original upload" className="max-h-80 w-full rounded-lg border border-line bg-canvas object-contain" />
            </div>
            <div>
              <p className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase text-ink-muted">Edited copy {rendering && <Loader2 className="h-3 w-3 animate-spin" />}</p>
              <canvas ref={canvasRef} aria-label="Edited image preview" className="max-h-80 w-full rounded-lg border border-line bg-canvas object-contain" />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              {sliders.map((slider) => (
                <label key={slider.key} className="block space-y-1">
                  <span className="flex justify-between text-[11.5px] text-ink-secondary"><span>{slider.label}</span><span className="font-mono">{adjustments[slider.key]}{slider.suffix}</span></span>
                  <input type="range" min={slider.min} max={slider.max} step={slider.step} value={adjustments[slider.key]} onChange={(event) => updateAdjustment(slider.key, Number(event.target.value))} className="w-full accent-accent" />
                </label>
              ))}
            </div>
            <div className="space-y-3">
              <label className="block space-y-1.5"><span className="text-[11.5px] text-ink-secondary">Rotation</span><select value={rotation} onChange={(event) => setRotation(Number(event.target.value))} className={fieldClass}><option value={0}>0°</option><option value={90}>90°</option><option value={180}>180°</option><option value={270}>270°</option></select></label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setFlipHorizontal((value) => !value)} className={secondaryButtonClass}>Flip horizontal {flipHorizontal ? '· on' : ''}</button>
                <button type="button" onClick={() => setFlipVertical((value) => !value)} className={secondaryButtonClass}>Flip vertical {flipVertical ? '· on' : ''}</button>
              </div>
              <p className="text-[11px] leading-relaxed text-ink-muted">Processing stays on this device. AI background removal and generative fill are not simulated by this editor.</p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
