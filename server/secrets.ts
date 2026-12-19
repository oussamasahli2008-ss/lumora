import { isValidEnvVarName } from '../src/lib/security';

export function getEnvSecret(name?: string): string | null {
  if (!name || !isValidEnvVarName(name)) return null;
  const value = process.env[name]?.trim();
  if (!value || value.startsWith('MY_')) return null;
  return value;
}
