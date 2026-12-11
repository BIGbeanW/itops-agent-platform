/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Migration } from './migrationFramework';
import { logger } from '../../utils/logger';

/**
 * 服务器、网络设备、机房各自保存一份可空的告警阈值例外。
 * 空值表示跟随系统设置里的全局阈值。
 */
const v063AlertThresholds: Migration = {
  id: '20251211000063',
  version: 63,
  name: 'alert_thresholds',
  description: 'Nullable per-resource alert threshold overrides',

  up: async (db: any) => {
    const addColumn = (table: string) => {
      try {
        db.exec(`ALTER TABLE ${table} ADD COLUMN alert_thresholds TEXT`);
      } catch {
        // 列已存在
      }
    };
    addColumn('servers');
    addColumn('network_devices');
    addColumn('dc_rooms');
    logger.info('✅ alert_thresholds columns ensured');
  },

  down: async () => {
    // SQLite 不能直接删除列，回滚保留这些可空列。
  },
};

export default v063AlertThresholds;
