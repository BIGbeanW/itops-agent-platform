export const SERVER_OVERRIDE_KEYS = ['cpuWarn', 'cpuCrit', 'memoryWarn', 'memoryCrit', 'diskWarn', 'diskCrit'] as const;
export const NETWORK_OVERRIDE_KEYS = ['cpuWarn', 'cpuCrit', 'memoryWarn', 'memoryCrit'] as const;

export function readOverride(raw: unknown): Record<string, number> {
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

export function overrideToFields(raw: unknown, keys: readonly string[]): Record<string, string> {
  const parsed = readOverride(raw);
  const out: Record<string, string> = {};
  for (const key of keys) out[key] = typeof parsed[key] === 'number' ? String(parsed[key]) : '';
  return out;
}

export function formToOverride(fields: Record<string, unknown>, keys: readonly string[]): Record<string, number> | null {
  const out: Record<string, number> = {};
  for (const key of keys) {
    const raw = fields[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      out[key] = raw;
      continue;
    }
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const value = Number(raw);
    if (Number.isFinite(value)) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export const EMPTY_SERVER_THRESHOLDS = overrideToFields(null, SERVER_OVERRIDE_KEYS);
export const EMPTY_NETWORK_THRESHOLDS = overrideToFields(null, NETWORK_OVERRIDE_KEYS);
