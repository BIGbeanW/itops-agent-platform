/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Migration } from './migrationFramework';
import { logger } from '../../utils/logger';

/**
 * server_metrics 增加磁盘读写累计字节和区间速率。
 * 磁盘使用率几乎不随时间变化，不能当作磁盘 I/O 曲线。
 */
const v062DiskIoMetrics: Migration = {
  id: '20251208000062',
  version: 62,
  name: 'disk_io_metrics',
  description: 'Store disk read/write counters and interval rates on server_metrics',

  up: async (db: any) => {
    const addColumnIfMissing = (col: string, def: string) => {
      try {
        db.exec(`ALTER TABLE server_metrics ADD COLUMN ${col} ${def}`);
      } catch {
        // 列已存在
      }
    };

    addColumnIfMissing('disk_read_bytes', 'INTEGER');
    addColumnIfMissing('disk_write_bytes', 'INTEGER');
    addColumnIfMissing('disk_read_mbps', 'REAL');
    addColumnIfMissing('disk_write_mbps', 'REAL');
    logger.info('✅ server_metrics disk I/O columns ensured');
  },

  down: async () => {
    // SQLite 不能直接删除列，回滚保留这些可空列。
  },
};

export default v062DiskIoMetrics;
