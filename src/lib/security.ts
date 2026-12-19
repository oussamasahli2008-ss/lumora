// Security & validation utilities shared by server and client.
// Never exposes secrets and blocks unsafe outbound URLs (SSRF prevention).

export const SENSITIVE_HEADER_NAMES = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'api-key',
  'x-auth-token',
  'x-goog-api-key',
  'anthropic-api-key',
  'openai-api-key',
  'cookie',
  'set-cookie',
]);

export function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (
      SENSITIVE_HEADER_NAMES.has(lower) ||
      lower.includes('secret') ||
      lower.includes('token') ||
      lower.includes('password') ||
      lower.includes('key')
    ) {
      out[key] = value ? '[REDACTED]' : '';
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function stripSecretFields<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripSecretFields(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (
        lower === 'apikey' ||
        lower === 'api_key' ||
        lower === 'secret' ||
        lower === 'clientsecret' ||
        lower === 'accesstoken' ||
        lower === 'password' ||
        lower === 'token'
      ) {
        continue;
      }
      result[k] = stripSecretFields(v);
    }
    return result as T;
  }
  return value;
}

function parseIpv4(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return null;
  return nums;
}

export function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').trim();
  if (!host) return true;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return true;
  }

  // IPv6 private / link-local / unique-local ranges
  if (host.includes(':')) {
    if (
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe8') ||
      host.startsWith('fe9') ||
      host.startsWith('fea') ||
      host.startsWith('feb') ||
      host.startsWith('::ffff:')
    ) {
      // Allow checking embedded IPv4 if present
      const v4Part = host.split('::ffff:')[1];
      if (v4Part) {
        const parsed = parseIpv4(v4Part);
        if (parsed) return isPrivateIpv4(parsed);
      }
      return true;
    }
  }

  const ipv4 = parseIpv4(host);
  if (ipv4) {
    return isPrivateIpv4(ipv4);
  }

  return false;
}

function isPrivateIpv4([a, b]: number[]): boolean {
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

export interface UrlValidationResult {
  ok: boolean;
  url?: URL;
  reason?: string;
}

export function validateExternalUrl(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: false, reason: 'URL cannot be empty.' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'URL format is invalid.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Only http:// and https:// URLs are allowed.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Embedded credentials in URLs are not permitted.' };
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return { ok: false, reason: 'Local, private, and metadata addresses are blocked for security.' };
  }

  return { ok: true, url: parsed };
}

export function isValidEnvVarName(name: string): boolean {
  return /^[A-Z][A-Z0-9_]{1,63}$/.test(name.trim());
}

export function sanitizeHeaderMap(input: unknown): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const clean: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(input as Record<string, unknown>)) {
    const k = rawKey.trim();
    if (!k || k.length > 80 || /[\r\n:]/.test(k)) continue;
    if (typeof rawVal !== 'string') continue;
    if (/[\r\n]/.test(rawVal)) continue;
    clean[k] = rawVal.slice(0, 1024);
  }
  return clean;
}
