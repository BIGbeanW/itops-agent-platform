/** 机房 layout_config.rows：数字孪生里该机房排成几排。空表示自动。 */

export function rackRowsOf(layout?: string | null): number | undefined {
  if (!layout) return undefined;
  try {
    const value = JSON.parse(layout) as { rows?: unknown };
    const rows = Number(value?.rows);
    if (!Number.isInteger(rows) || rows < 1 || rows > 12) return undefined;
    return rows;
  } catch {
    return undefined;
  }
}

export function layoutWithRows(layout: string | undefined | null, rows?: number | null): string {
  let parsed: Record<string, unknown> = {};
  if (layout) {
    try {
      const value = JSON.parse(layout);
      if (value && typeof value === 'object') parsed = value as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }
  if (rows && rows > 0) parsed.rows = rows;
  else delete parsed.rows;
  return JSON.stringify(parsed);
}
