import type { DataPoint } from './types';

export type RateUnit = 'KB/s' | 'MB/s';

const MB_TO_KB = 1024;

/** 低于 1 MB/s 时用 KB/s，到了 1 MB/s 再切成 MB/s。 */
export function formatThroughput(mbPerSec: number): {
  value: number;
  unit: RateUnit;
  text: string;
} {
  const safe = Number.isFinite(mbPerSec) ? Math.max(0, mbPerSec) : 0;
  if (safe < 1) {
    const value = safe * MB_TO_KB;
    return {
      value,
      unit: 'KB/s',
      text: value >= 100 ? value.toFixed(0) : value.toFixed(1),
    };
  }
  return {
    value: safe,
    unit: 'MB/s',
    text: safe >= 10 ? safe.toFixed(1) : safe.toFixed(2),
  };
}

/** 整条曲线用同一个单位，按序列里的最大值决定。 */
export function scaleThroughputSeries(points: DataPoint[]): { points: DataPoint[]; unit: RateUnit } {
  const max = points.reduce((m, p) => Math.max(m, Number.isFinite(p.value) ? p.value : 0), 0);
  if (max < 1) {
    return {
      unit: 'KB/s',
      points: points.map((p) => ({ ...p, value: Math.max(0, p.value) * MB_TO_KB })),
    };
  }
  return { unit: 'MB/s', points };
}
