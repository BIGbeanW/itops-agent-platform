import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockDb, calls, allArgs } = vi.hoisted(() => {
  const calls: string[] = [];
  const allArgs: unknown[][] = [];
  let assoc: { device_id: string } | undefined;
  const mockDb = {
    setAssoc(row: { device_id: string } | undefined) {
      assoc = row;
    },
    prepare(sql: string) {
      calls.push(sql);
      return {
        get: () => (sql.includes('alert_device_associations') ? assoc : undefined),
        all: (...args: unknown[]) => {
          allArgs.push(args);
          return [];
        },
      };
    },
  };
  return { mockDb, calls, allArgs };
});

vi.mock('../../models/database', () => ({ default: mockDb }));

import { getInspectionCenter } from './linkageAnalytics';

describe('getInspectionCenter alert linkage', () => {
  beforeEach(() => {
    calls.length = 0;
    allArgs.length = 0;
    mockDb.setAssoc(undefined);
  });

  it('告警未关联设备时返回空结果，不回退成全量巡检', () => {
    const result = getInspectionCenter(undefined, 'alert-1', undefined, 20);

    expect(result.linkage).toEqual({
      alertId: 'alert-1',
      deviceId: null,
      deviceName: null,
      linked: false,
    });
    expect(result.results).toEqual([]);
    expect(result.counts.total).toBe(0);
    expect(calls.some((sql) => sql.includes('network_inspection_history'))).toBe(false);
  });

  it('告警已关联设备时只查该设备的巡检', () => {
    mockDb.setAssoc({ device_id: 'dev-1' });

    const result = getInspectionCenter(undefined, 'alert-1', undefined, 20);

    expect(result.linkage.linked).toBe(true);
    expect(result.linkage.deviceId).toBe('dev-1');
    expect(result.linkage.alertId).toBe('alert-1');
    expect(calls.some((sql) => sql.includes('network_inspection_history'))).toBe(true);
    expect(allArgs[0]?.[0]).toBe('dev-1');
  });
});
