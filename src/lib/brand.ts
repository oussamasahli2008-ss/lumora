import { createId } from './conversations';
import {
  DesignDocument,
  createImageElement,
} from './design';

export const BRAND_KITS_STORAGE_KEY = 'lumora_brand_kits_v1';
export const ACTIVE_BRAND_KIT_STORAGE_KEY = 'lumora_active_brand_kit_v1';

export interface BrandKit {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  logoDataUrl: string;
  updatedAt: number;
}

export const DEFAULT_BRAND_KIT: BrandKit = {
  id: 'brand_lumora',
  name: 'LUMORA Signature',
  primaryColor: '#5B4BDB',
  secondaryColor: '#D7FF6F',
  backgroundColor: '#F7F4EE',
  textColor: '#171715',
  fontFamily: 'Plus Jakarta Sans',
  logoDataUrl: '',
  updatedAt: 0,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function color(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : fallback;
}

function text(value: unknown, fallback: string, maxLength: number): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : fallback;
}

function logo(value: unknown): string {
  if (typeof value !== 'string' || value.length > 6 * 1024 * 1024) return '';
  return /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(value) ? value : '';
}

export function normalizeBrandKit(value: unknown): BrandKit | null {
  if (!isRecord(value)) return null;
  const name = text(value.name, '', 80);
  if (!name) return null;
  return {
    id: text(value.id, createId('brand'), 120),
    name,
    primaryColor: color(value.primaryColor, DEFAULT_BRAND_KIT.primaryColor),
    secondaryColor: color(value.secondaryColor, DEFAULT_BRAND_KIT.secondaryColor),
    backgroundColor: color(value.backgroundColor, DEFAULT_BRAND_KIT.backgroundColor),
    textColor: color(value.textColor, DEFAULT_BRAND_KIT.textColor),
    fontFamily: text(value.fontFamily, DEFAULT_BRAND_KIT.fontFamily, 80),
    logoDataUrl: logo(value.logoDataUrl),
    updatedAt: typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) ? value.updatedAt : Date.now(),
  };
}

export function createBrandKit(patch: Partial<BrandKit> = {}): BrandKit {
  return normalizeBrandKit({
    ...DEFAULT_BRAND_KIT,
    ...patch,
    id: patch.id || createId('brand'),
    name: patch.name?.trim() || 'Untitled brand',
    updatedAt: Date.now(),
  }) || { ...DEFAULT_BRAND_KIT, ...patch, id: createId('brand'), updatedAt: Date.now() };
}

export function applyBrandKit(document: DesignDocument, kit: BrandKit): DesignDocument {
  const normalized = normalizeBrandKit(kit) || DEFAULT_BRAND_KIT;
  return {
    ...document,
    updatedAt: Date.now(),
    pages: document.pages.map((page, pageIndex) => {
      let elements = page.elements.map((element) => {
        if (element.type === 'text') return { ...element, fontFamily: normalized.fontFamily, color: normalized.textColor };
        if (element.type === 'shape') return {
          ...element,
          fill: element.shape === 'line' ? element.fill : normalized.primaryColor,
          stroke: element.shape === 'line' ? normalized.primaryColor : normalized.secondaryColor,
        };
        return element;
      });
      if (normalized.logoDataUrl) {
        const logo = createImageElement({
          name: 'Brand logo',
          src: normalized.logoDataUrl,
          alt: `${normalized.name} logo`,
          x: 36,
          y: 36,
          width: 120,
          height: 120,
          fit: 'contain',
        });
        const existingIndex = elements.findIndex((element) => element.id === 'brand-logo' || element.name === 'Brand logo');
        if (existingIndex >= 0) {
          elements = elements.map((element, index) => index === existingIndex ? { ...logo, id: element.id } : element);
        } else if (pageIndex === 0) {
          elements = [logo, ...elements];
        }
      }
      return { ...page, background: normalized.backgroundColor, elements };
    }),
  };
}

export function loadBrandKits(): BrandKit[] {
  if (typeof window === 'undefined') return [DEFAULT_BRAND_KIT];
  try {
    const raw = window.localStorage.getItem(BRAND_KITS_STORAGE_KEY);
    if (!raw) return [DEFAULT_BRAND_KIT];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [DEFAULT_BRAND_KIT];
    const kits = parsed.map(normalizeBrandKit).filter((kit): kit is BrandKit => Boolean(kit));
    return kits.length > 0 ? kits : [DEFAULT_BRAND_KIT];
  } catch {
    return [DEFAULT_BRAND_KIT];
  }
}

export function saveBrandKits(kits: BrandKit[]): void {
  window.localStorage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(kits));
}

export function setActiveBrandKit(id: string): void {
  window.localStorage.setItem(ACTIVE_BRAND_KIT_STORAGE_KEY, id);
}

export function loadActiveBrandKit(): BrandKit | null {
  if (typeof window === 'undefined') return null;
  const id = window.localStorage.getItem(ACTIVE_BRAND_KIT_STORAGE_KEY);
  return loadBrandKits().find((kit) => kit.id === id) || null;
}
