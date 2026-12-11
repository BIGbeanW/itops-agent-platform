/**
 * 告警阈值：一份全局设置，单台设备可以留空跟随全局。
 * 服务器、网络设备、机房的例外写在各自的 alert_thresholds JSON 里。
 */
import { randomUUID } from 'crypto';
import { alertRepository, settingsRepository } from '../../../repositories';
import { logger } from '../../../utils/logger';

const SETTINGS_KEY = 'alert_thresholds';

export interface LimitPair {
  warn: number;
  crit: number;
}

export interface RoomRange {
  tempMin: number;
  tempMax: number;
  humidityMin: number;
  humidityMax: number;
}

export interface AlertThresholdSettings {
  server: { cpu: LimitPair; memory: LimitPair; disk: LimitPair };
  network: { cpu: LimitPair; memory: LimitPair };
  platform: {
    memory: LimitPair;
    disk: LimitPair;
    dbLatencyMs: LimitPair;
    errorCount: LimitPair;
  };
  room: RoomRange;
}

export const SERVER_OVERRIDE_KEYS = ['cpuWarn', 'cpuCrit', 'memoryWarn', 'memoryCrit', 'diskWarn', 'diskCrit'] as const;
export const NETWORK_OVERRIDE_KEYS = ['cpuWarn', 'cpuCrit', 'memoryWarn', 'memoryCrit'] as const;
export const ROOM_OVERRIDE_KEYS = ['tempMin', 'tempMax', 'humidityMin', 'humidityMax'] as const;

export const DEFAULT_ALERT_THRESHOLDS: AlertThresholdSettings = {
  server: {
    cpu: { warn: 85, crit: 95 },
    memory: { warn: 75, crit: 90 },
    disk: { warn: 80, crit: 90 },
  },
  network: {
    cpu: { warn: 70, crit: 85 },
    memory: { warn: 75, crit: 90 },
  },
  platform: {
    memory: { warn: 75, crit: 90 },
    disk: { warn: 80, crit: 95 },
    dbLatencyMs: { warn: 500, crit: 2000 },
    errorCount: { warn: 10, crit: 50 },
  },
  room: { tempMin: 18, tempMax: 28, humidityMin: 30, humidityMax: 70 },
};

function finite(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function pair(value: unknown, fallback: LimitPair): LimitPair {
  const source = value && typeof value === 'object' ? value as { warn?: unknown; crit?: unknown } : {};
  return { warn: finite(source.warn, fallback.warn), crit: finite(source.crit, fallback.crit) };
}

export function mergeAlertThresholds(input: unknown): AlertThresholdSettings {
  const source = input && typeof input === 'object' ? input as Partial<AlertThresholdSettings> : {};
  const base = DEFAULT_ALERT_THRESHOLDS;
  return {
    server: {
      cpu: pair(source.server?.cpu, base.server.cpu),
      memory: pair(source.server?.memory, base.server.memory),
      disk: pair(source.server?.disk, base.server.disk),
    },
    network: {
      cpu: pair(source.network?.cpu, base.network.cpu),
      memory: pair(source.network?.memory, base.network.memory),
    },
    platform: {
      memory: pair(source.platform?.memory, base.platform.memory),
      disk: pair(source.platform?.disk, base.platform.disk),
      dbLatencyMs: pair(source.platform?.dbLatencyMs, base.platform.dbLatencyMs),
      errorCount: pair(source.platform?.errorCount, base.platform.errorCount),
    },
    room: {
      tempMin: finite(source.room?.tempMin, base.room.tempMin),
      tempMax: finite(source.room?.tempMax, base.room.tempMax),
      humidityMin: finite(source.room?.humidityMin, base.room.humidityMin),
      humidityMax: finite(source.room?.humidityMax, base.room.humidityMax),
    },
  };
}

export function validateAlertThresholds(settings: AlertThresholdSettings): string | null {
  const pairs = [
    settings.server.cpu, settings.server.memory, settings.server.disk,
    settings.network.cpu, settings.network.memory,
    settings.platform.memory, settings.platform.disk, settings.platform.dbLatencyMs, settings.platform.errorCount,
  ];
  if (pairs.some((item) => !(item.warn < item.crit))) return '警告值要小于严重值';
  if (!(settings.room.tempMin < settings.room.tempMax)) return '温度下限要小于上限';
  if (!(settings.room.humidityMin < settings.room.humidityMax)) return '湿度下限要小于上限';
  return null;
}

export function loadAlertThresholds(): AlertThresholdSettings {
  try {
    const raw = settingsRepository.getValue(SETTINGS_KEY);
    if (!raw) return mergeAlertThresholds(null);
    return mergeAlertThresholds(JSON.parse(raw));
  } catch (error) {
    logger.warn('读取告警阈值失败，使用默认值', { error: error instanceof Error ? error.message : String(error) });
    return mergeAlertThresholds(null);
  }
}

export function saveAlertThresholds(input: unknown): { settings?: AlertThresholdSettings; error?: string } {
  const settings = mergeAlertThresholds(input);
  const error = validateAlertThresholds(settings);
  if (error) return { error };
  settingsRepository.upsert(SETTINGS_KEY, JSON.stringify(settings));
  return { settings };
}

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

export function compactOverride(input: unknown, keys: readonly string[]): string | null {
  if (input == null || typeof input !== 'object' || Array.isArray(input)) return null;
  const source = input as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  }
  return Object.keys(out).length > 0 ? JSON.stringify(out) : null;
}

function pick(override: Record<string, number>, key: string, fallback: number): number {
  return typeof override[key] === 'number' ? override[key] : fallback;
}

export function usageLevel(value: number, limits: LimitPair): 'ok' | 'warning' | 'critical' {
  if (value >= limits.crit) return 'critical';
  if (value >= limits.warn) return 'warning';
  return 'ok';
}

function syncThresholdAlert(input: {
  source: string;
  title: string;
  level: 'ok' | 'warning' | 'critical';
  content: string;
  metadata: Record<string, unknown>;
}): void {
  const existing = alertRepository.findActiveBySourceAndTitle(input.source, input.title);
  if (input.level === 'ok') {
    if (existing) alertRepository.resolve(existing.id);
    return;
  }
  const severity = input.level === 'critical' ? 'critical' : 'warning';
  if (existing) {
    alertRepository.updateContent(existing.id, input.content, input.metadata, severity);
    return;
  }
  alertRepository.create({
    id: randomUUID(),
    source: input.source,
    severity,
    title: input.title,
    content: input.content,
    metadata: input.metadata,
  });
}

function reportUsage(input: {
  source: string;
  title: string;
  value: number | null | undefined;
  limits: LimitPair;
  metadata: Record<string, unknown>;
}): void {
  if (typeof input.value !== 'number' || !Number.isFinite(input.value)) return;
  const level = usageLevel(input.value, input.limits);
  const content = level === 'ok'
    ? `${input.title}已恢复，当前 ${input.value}%`
    : `${input.title} ${input.value}%，警告 ${input.limits.warn}%，严重 ${input.limits.crit}%`;
  syncThresholdAlert({
    source: input.source,
    title: input.title,
    level,
    content,
    metadata: { ...input.metadata, value: input.value, warn: input.limits.warn, crit: input.limits.crit },
  });
}

export function evaluateServerMetrics(
  server: { id: string; name: string; alert_thresholds?: string | null },
  metrics: { cpu_usage?: number | null; memory_usage?: number | null; disk_usage?: number | null },
): void {
  try {
    const settings = loadAlertThresholds().server;
    const over = readOverride(server.alert_thresholds);
    const meta = { server_id: server.id, server_name: server.name };
    reportUsage({
      source: 'server_threshold',
      title: `服务器 ${server.name} CPU 使用率过高`,
      value: metrics.cpu_usage,
      limits: { warn: pick(over, 'cpuWarn', settings.cpu.warn), crit: pick(over, 'cpuCrit', settings.cpu.crit) },
      metadata: meta,
    });
    reportUsage({
      source: 'server_threshold',
      title: `服务器 ${server.name} 内存使用率过高`,
      value: metrics.memory_usage,
      limits: { warn: pick(over, 'memoryWarn', settings.memory.warn), crit: pick(over, 'memoryCrit', settings.memory.crit) },
      metadata: meta,
    });
    reportUsage({
      source: 'server_threshold',
      title: `服务器 ${server.name} 磁盘使用率过高`,
      value: metrics.disk_usage,
      limits: { warn: pick(over, 'diskWarn', settings.disk.warn), crit: pick(over, 'diskCrit', settings.disk.crit) },
      metadata: meta,
    });
  } catch (error) {
    logger.warn('服务器阈值判断失败', { serverId: server.id, error: error instanceof Error ? error.message : String(error) });
  }
}

export function applyNetworkThresholds(
  device: { id: string; name: string; alert_thresholds?: string | null },
  results: Array<{ type: string; value?: number | string; status: string }>,
): void {
  try {
    const settings = loadAlertThresholds().network;
    const over = readOverride(device.alert_thresholds);
    const limits = {
      cpu: { warn: pick(over, 'cpuWarn', settings.cpu.warn), crit: pick(over, 'cpuCrit', settings.cpu.crit) },
      memory: { warn: pick(over, 'memoryWarn', settings.memory.warn), crit: pick(over, 'memoryCrit', settings.memory.crit) },
    };
    for (const kind of ['cpu', 'memory'] as const) {
      const row = results.find((item) => item.type === kind && typeof item.value === 'number');
      if (!row || typeof row.value !== 'number') continue;
      const level = usageLevel(row.value, limits[kind]);
      row.status = level === 'ok' ? 'normal' : level;
      const label = kind === 'cpu' ? 'CPU' : '内存';
      syncThresholdAlert({
        source: 'network_threshold',
        title: `网络设备 ${device.name} ${label}使用率过高`,
        level,
        content: level === 'ok'
          ? `网络设备 ${device.name} ${label}使用率已恢复，当前 ${row.value}%`
          : `网络设备 ${device.name} ${label}使用率 ${row.value}%，警告 ${limits[kind].warn}%，严重 ${limits[kind].crit}%`,
        metadata: { device_id: device.id, device_name: device.name, metric: kind, value: row.value },
      });
    }
  } catch (error) {
    logger.warn('网络设备阈值判断失败', { deviceId: device.id, error: error instanceof Error ? error.message : String(error) });
  }
}

export function evaluateRoomReadings(rooms: Array<{
  id: string;
  name: string;
  current_temperature?: number | null;
  current_humidity?: number | null;
  alert_thresholds?: string | null;
}>): void {
  try {
    const globalRoom = loadAlertThresholds().room;
    for (const room of rooms) {
      const over = readOverride(room.alert_thresholds);
      const range = {
        tempMin: pick(over, 'tempMin', globalRoom.tempMin),
        tempMax: pick(over, 'tempMax', globalRoom.tempMax),
        humidityMin: pick(over, 'humidityMin', globalRoom.humidityMin),
        humidityMax: pick(over, 'humidityMax', globalRoom.humidityMax),
      };
      judgeRange({
        source: 'room_threshold',
        title: `机房 ${room.name} 温度超出范围`,
        value: room.current_temperature,
        min: range.tempMin,
        max: range.tempMax,
        unit: '°C',
        metadata: { room_id: room.id, room_name: room.name, metric: 'temperature' },
      });
      judgeRange({
        source: 'room_threshold',
        title: `机房 ${room.name} 湿度超出范围`,
        value: room.current_humidity,
        min: range.humidityMin,
        max: range.humidityMax,
        unit: '%',
        metadata: { room_id: room.id, room_name: room.name, metric: 'humidity' },
      });
    }
  } catch (error) {
    logger.warn('机房阈值判断失败', { error: error instanceof Error ? error.message : String(error) });
  }
}

function judgeRange(input: {
  source: string;
  title: string;
  value: number | null | undefined;
  min: number;
  max: number;
  unit: string;
  metadata: Record<string, unknown>;
}): void {
  if (typeof input.value !== 'number' || !Number.isFinite(input.value)) return;
  const outside = input.value < input.min || input.value > input.max;
  syncThresholdAlert({
    source: input.source,
    title: input.title,
    level: outside ? 'warning' : 'ok',
    content: outside
      ? `${input.title}，当前 ${input.value}${input.unit}，允许 ${input.min}–${input.max}${input.unit}`
      : `${input.title}已恢复，当前 ${input.value}${input.unit}`,
    metadata: { ...input.metadata, value: input.value, min: input.min, max: input.max },
  });
}
