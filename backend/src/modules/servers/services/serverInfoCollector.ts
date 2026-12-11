import type { Client } from 'ssh2';
import { serversRepo } from '../../../repositories/serverRepository';
import { sshPool } from './sshService';
import { logger } from '../../../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import type { OSType } from '../../scripts/services/commandDispatcher';
import { getCommandTemplates, detectOSType } from '../../scripts/services/commandDispatcher';
import { evaluateServerMetrics } from '../../alerts/services/alertThresholds';

interface ServerInfo {
  id: string;
  name: string;
  hostname: string;
  port: number;
  username: string;
  password: string | null;
  private_key: string | null;
  use_ssh_key: number;
  enabled: number;
}

interface ServerInfoResult {
  success: boolean;
  error?: string;
  data?: {
    os: string;
    cpu_cores: number;
    memory_gb: number;
    disk_gb: number;
    ip_address: string;
    private_ip: string;
  };
}

interface ServerMetricsResult {
  success: boolean;
  error?: string;
  data?: {
    cpu_usage: number;
    memory_usage: number;
    memory_total_gb: number;
    memory_used_gb: number;
    disk_usage: number;
    disk_total_gb: number;
    disk_used_gb: number;
    disk_read_bytes: number | null;
    disk_write_bytes: number | null;
    disk_read_mbps: number | null;
    disk_write_mbps: number | null;
    network_in_mbps: number;
    network_out_mbps: number;
    load_1min: number;
    load_5min: number;
    load_15min: number;
    uptime_seconds: number;
  };
}

class ServerInfoCollector {
  private static readonly CONNECT_TIMEOUT = 10000;

  async collectServerInfo(serverId: string): Promise<ServerInfoResult> {
    const serverRecord = serversRepo.getById(serverId);
    const server = serverRecord as ServerInfo | undefined;

    if (!server?.enabled) {
      return { success: false, error: 'Server not found or disabled' };
    }

    let conn: Client | null = null;

    return new Promise((resolve) => {
      sshPool.acquire(serverId).then((connection) => {
        conn = connection;
      }).catch((error) => {
        resolve({ success: false, error: error instanceof Error ? error.message : 'Failed to acquire SSH connection' });
        return;
      }).then(() => {
        if (!conn) return;

      let isResolved = false;

      const safeResolve = (result: ServerInfoResult) => {
        if (!isResolved) {
          isResolved = true;
          if (conn) {
            sshPool.release(conn, result.success);
          }
          resolve(result);
        }
      };

      // 先检测操作系统类型
      conn!.exec('uname -a 2>/dev/null || powershell -Command "(Get-CimInstance Win32_OperatingSystem).Caption"', (err, stream) => {
        let osDetectOutput = '';
        if (err) {
          osDetectOutput = 'linux';
        } else {
          stream.on('data', (data: Buffer) => {
            osDetectOutput += data.toString('utf-8');
          });
          stream.on('close', () => {
            const detectedOS = detectOSType(osDetectOutput);
            logger.info(`Detected OS for ${server.name}: ${detectedOS}`);

            // 更新服务器的 os_type 字段
            serversRepo.updateOsType(serverId, detectedOS);

            // 使用对应系统的模板命令采集信息
            const templates = getCommandTemplates(detectedOS);
            const commands = {
              ...templates.info,
              private_ip: templates.info.ip_address
            };

            const results: Record<string, string> = {};
            let completed = 0;
            const total = Object.keys(commands).length;

            const checkComplete = () => {
              completed++;
              if (completed === total) {
                const osClean = results.os.replace(/\\n/g, '').trim();
                
                const data = {
                  os: osClean || 'Unknown',
                  cpu_cores: parseInt(results.cpu_cores, 10) || 0,
                  memory_gb: parseFloat(results.memory_gb) || 0,
                  disk_gb: parseFloat(results.disk_gb) || 0,
                  ip_address: results.ip_address.trim(),
                  private_ip: results.private_ip.trim()
                };

                serversRepo.updateSystemInfo(serverId, {
                  os: data.os,
                  cpu_cores: data.cpu_cores,
                  memory_gb: data.memory_gb,
                  disk_gb: data.disk_gb,
                  ip_address: data.ip_address,
                  private_ip: data.private_ip,
                  os_type: detectedOS,
                });
                serversRepo.updateLastConnected(serverId);

                logger.info(`Server info collected for ${server.name} (${serverId}), OS: ${detectedOS}`);
                safeResolve({ success: true, data });
              }
            };

            for (const [key, cmd] of Object.entries(commands)) {
              conn!.exec(cmd, (err, stream) => {
                if (err) {
                  results[key] = '';
                  checkComplete();
                  return;
                }

                let output = '';
                stream.on('data', (data: Buffer) => {
                  output += data.toString('utf-8');
                });

                stream.on('close', () => {
                  results[key] = output.trim();
                  checkComplete();
                });

                stream.stderr.on('data', () => { /* ignore stderr */ });
              });
            }
          });
          stream.stderr.on('data', () => {
            osDetectOutput = 'linux';
          });
        }
      });
      });
    });
  }

  async collectAllServers(): Promise<{
    success: number;
    failed: number;
    errors: Array<{ serverId: string; serverName: string; error: string }>;
  }> {
    const servers = serversRepo.listEnabled().map(s => ({ id: s.id, name: s.name }));
    
    const errors: Array<{ serverId: string; serverName: string; error: string }> = [];
    let success = 0;

    for (const server of servers) {
      const result = await this.collectServerInfo(server.id);
      if (result.success) {
        success++;
      } else {
        errors.push({ serverId: server.id, serverName: server.name, error: result.error || 'Unknown error' });
      }
    }

    return { success, failed: errors.length, errors };
  }

  async collectServerMetrics(serverId: string): Promise<ServerMetricsResult> {
    const serverRecord = serversRepo.getById(serverId);
    const server = serverRecord as (ServerInfo & { os_type?: string }) | undefined;

    if (!server?.enabled) {
      return { success: false, error: 'Server not found or disabled' };
    }

    let conn: Client | null = null;

    return new Promise((resolve) => {
      sshPool.acquire(serverId).then((connection) => {
        conn = connection;
      }).catch((error) => {
        resolve({ success: false, error: error instanceof Error ? error.message : 'Failed to acquire SSH connection' });
        return;
      }).then(() => {
        if (!conn) return;

        let isResolved = false;

        const safeResolve = (result: ServerMetricsResult) => {
          if (!isResolved) {
            isResolved = true;
            if (conn) {
              sshPool.release(conn, result.success);
            }
            resolve(result);
          }
        };

        // 确定操作系统类型，优先使用数据库中的 os_type，否则使用默认 linux
        const osType = (server.os_type || 'linux') as OSType;
        const templates = getCommandTemplates(osType);
        const commands = templates.metrics;

        const results: Record<string, string> = {};
        let completed = 0;
        const total = Object.keys(commands).length;

        const checkComplete = () => {
          completed++;
          if (completed === total) {
            try {
              const data = this.parseMetricsResults(results, osType, serverId);

              serversRepo.insertMetrics({
                id: uuidv4(),
                server_id: serverId,
                cpu_usage: data.cpu_usage,
                memory_usage: data.memory_usage,
                memory_total_gb: data.memory_total_gb,
                memory_used_gb: data.memory_used_gb,
                disk_usage: data.disk_usage,
                disk_total_gb: data.disk_total_gb,
                disk_used_gb: data.disk_used_gb,
                disk_read_bytes: data.disk_read_bytes,
                disk_write_bytes: data.disk_write_bytes,
                disk_read_mbps: data.disk_read_mbps,
                disk_write_mbps: data.disk_write_mbps,
                network_in_mbps: data.network_in_mbps,
                network_out_mbps: data.network_out_mbps,
                load_1min: data.load_1min,
                load_5min: data.load_5min,
                load_15min: data.load_15min,
                uptime_seconds: data.uptime_seconds
              });

              const diskRate = data.disk_read_mbps === null
                ? 'baseline'
                : `${((data.disk_read_mbps + (data.disk_write_mbps ?? 0)) * 1024).toFixed(1)} KB/s`;
              serversRepo.updateLastConnected(serverId);
              evaluateServerMetrics(
                {
                  id: serverId,
                  name: server.name,
                  alert_thresholds: (server as { alert_thresholds?: string | null }).alert_thresholds,
                },
                data,
              );
              logger.info(`Server metrics collected for ${server.name} (${serverId}): CPU=${data.cpu_usage?.toFixed(1)}%, diskIO=${diskRate}, OS: ${osType}`);
              safeResolve({ success: true, data });
            } catch (error) {
              logger.error(`Failed to save metrics for ${serverId}:`, error);
              safeResolve({ success: false, error: error instanceof Error ? error.message : 'Failed to save metrics' });
            }
          }
        };

        for (const [key, cmd] of Object.entries(commands)) {
          conn!.exec(cmd, (err, stream) => {
            if (err) {
              results[key] = '';
              checkComplete();
              return;
            }

            let output = '';
            stream.on('data', (data: Buffer) => {
              output += data.toString('utf-8');
            });

            stream.on('close', () => {
              results[key] = output.trim();
              checkComplete();
            });

            stream.stderr.on('data', () => { /* ignore stderr */ });
          });
        }
      });
    });
  }

  /**
   * Linux 采集的是累计字节。用上一条记录的累计值和时间差得到区间平均速率，
   * 这样曲线反映两次采集之间的真实读写，而不是碰巧空闲的那 1 秒。
   * 其他系统的命令直接输出 MB/s。
   */
  private parseDiskIo(raw: string, osType: OSType, serverId: string): {
    disk_read_bytes: number | null;
    disk_write_bytes: number | null;
    disk_read_mbps: number | null;
    disk_write_mbps: number | null;
  } {
    const parts = raw.trim().split(/\s+/);
    const first = parseFloat(parts[0]);
    const second = parseFloat(parts[1]);
    if (!Number.isFinite(first) || !Number.isFinite(second)) {
      return { disk_read_bytes: null, disk_write_bytes: null, disk_read_mbps: null, disk_write_mbps: null };
    }

    if (osType !== 'linux') {
      return {
        disk_read_bytes: null,
        disk_write_bytes: null,
        disk_read_mbps: Math.max(0, first),
        disk_write_mbps: Math.max(0, second),
      };
    }

    const readBytes = first;
    const writeBytes = second;
    const prev = serversRepo.getLatestDiskSample(serverId);
    const prevRead = prev?.disk_read_bytes;
    const prevWrite = prev?.disk_write_bytes;
    const age = prev?.age_seconds ?? 0;

    if (readBytes === 0 && writeBytes === 0 && (prevRead ?? 0) > 1_000_000) {
      return { disk_read_bytes: null, disk_write_bytes: null, disk_read_mbps: null, disk_write_mbps: null };
    }

    let disk_read_mbps: number | null = null;
    let disk_write_mbps: number | null = null;
    if (prevRead != null && prevWrite != null && age >= 2 && age <= 86400 && readBytes >= prevRead && writeBytes >= prevWrite) {
      disk_read_mbps = (readBytes - prevRead) / age / 1048576;
      disk_write_mbps = (writeBytes - prevWrite) / age / 1048576;
    }

    return { disk_read_bytes: readBytes, disk_write_bytes: writeBytes, disk_read_mbps, disk_write_mbps };
  }

  private parseMetricsResults(results: Record<string, string>, osType: OSType, serverId: string): NonNullable<ServerMetricsResult['data']> {
    let cpu_usage = 0;
    try {
      const cpuStr = results.cpu_usage.trim();
      if (cpuStr) {
        cpu_usage = parseFloat(cpuStr);
        if (isNaN(cpu_usage) || cpu_usage < 0 || cpu_usage > 100) {
          cpu_usage = 0;
        }
      }
    } catch {
      cpu_usage = 0;
    }

    let memory_usage = 0, memory_total_gb = 0, memory_used_gb = 0;
    try {
      const memParts = results.memory.trim().split(/\s+/);
      if (memParts.length >= 3) {
        memory_total_gb = parseFloat(memParts[0]);
        memory_used_gb = parseFloat(memParts[1]);
        memory_usage = parseFloat(memParts[2]);
      }
    } catch {
      // defaults
    }

    let disk_usage = 0, disk_total_gb = 0, disk_used_gb = 0;
    try {
      const diskParts = results.disk.trim().split(/\s+/);
      if (diskParts.length >= 3) {
        const sizeStr = diskParts[0].replace(/[A-Za-z]/g, '');
        const usedStr = diskParts[1].replace(/[A-Za-z]/g, '');
        const pcentStr = diskParts[2].replace('%', '');
        disk_total_gb = parseFloat(sizeStr);
        disk_used_gb = parseFloat(usedStr);
        disk_usage = parseFloat(pcentStr);
      }
    } catch {
      // defaults
    }

    const diskIo = this.parseDiskIo(results.disk_io || '', osType, serverId);

    let network_in_mbps = 0, network_out_mbps = 0;
    try {
      const netParts = results.network.trim().split(/\s+/);
      if (netParts.length >= 2) {
        network_in_mbps = parseFloat(netParts[0]);
        network_out_mbps = parseFloat(netParts[1]);
      }
    } catch {
      // defaults
    }

    let load_1min = 0, load_5min = 0, load_15min = 0;
    try {
      const loadParts = results.load.trim().split(/[\s,]+/).filter(s => s);
      if (loadParts.length >= 3) {
        load_1min = parseFloat(loadParts[0]);
        load_5min = parseFloat(loadParts[1]);
        load_15min = parseFloat(loadParts[2]);
      }
    } catch {
      // defaults
    }

    let uptime_seconds = 0;
    try {
      uptime_seconds = parseInt(results.uptime.trim(), 10) || 0;
    } catch {
      // defaults
    }

    return {
      cpu_usage: isNaN(cpu_usage) ? 0 : cpu_usage,
      memory_usage: isNaN(memory_usage) ? 0 : memory_usage,
      memory_total_gb: isNaN(memory_total_gb) ? 0 : memory_total_gb,
      memory_used_gb: isNaN(memory_used_gb) ? 0 : memory_used_gb,
      disk_usage: isNaN(disk_usage) ? 0 : disk_usage,
      disk_total_gb: isNaN(disk_total_gb) ? 0 : disk_total_gb,
      disk_used_gb: isNaN(disk_used_gb) ? 0 : disk_used_gb,
      disk_read_bytes: diskIo.disk_read_bytes,
      disk_write_bytes: diskIo.disk_write_bytes,
      disk_read_mbps: diskIo.disk_read_mbps,
      disk_write_mbps: diskIo.disk_write_mbps,
      network_in_mbps: isNaN(network_in_mbps) ? 0 : network_in_mbps,
      network_out_mbps: isNaN(network_out_mbps) ? 0 : network_out_mbps,
      load_1min: isNaN(load_1min) ? 0 : load_1min,
      load_5min: isNaN(load_5min) ? 0 : load_5min,
      load_15min: isNaN(load_15min) ? 0 : load_15min,
      uptime_seconds: uptime_seconds
    };
  }

  async collectAllServerMetrics(): Promise<{
    success: number;
    failed: number;
    errors: Array<{ serverId: string; serverName: string; error: string }>;
  }> {
    const servers = serversRepo.listEnabled().map(s => ({ id: s.id, name: s.name }));
    
    const errors: Array<{ serverId: string; serverName: string; error: string }> = [];
    let success = 0;

    for (const server of servers) {
      const result = await this.collectServerMetrics(server.id);
      if (result.success) {
        success++;
      } else {
        errors.push({ serverId: server.id, serverName: server.name, error: result.error || 'Unknown error' });
      }
    }

    logger.info(`Metrics collection completed: ${success} success, ${errors.length} failed`);
    return { success, failed: errors.length, errors };
  }
}

export const serverInfoCollector = new ServerInfoCollector();
