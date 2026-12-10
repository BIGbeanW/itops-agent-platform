import { alertRepository, serversRepo, tasksRepo } from '../../../repositories';
import type { AlertRecord } from '../../../repositories';
import { executeCommand } from '../../servers/services/sshService';
import { logger } from '../../../utils/logger';

const LOG_CAP = 8000;
export const NO_ERROR_LOG = '未采集到日志';
const HOST_LOG_COMMAND = "journalctl -p err --since '15 min ago' --no-pager -n 100 -o short-iso";

export interface AlertEvidence {
  errorDetail: string;
  errorLogs: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {};
    } catch {
      return {};
    }
  }
  if (typeof value === 'object') return value as Record<string, unknown>;
  return {};
}

function pushText(target: string[], value: unknown) {
  if (typeof value === 'string' && value.trim()) target.push(value.trim());
}

function isVague(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length <= 4) return true;
  return /^(报错|失败|异常|error|failed|failure)$/i.test(trimmed);
}

function metaErrorTexts(meta: Record<string, unknown>): string[] {
  const texts: string[] = [];
  pushText(texts, meta.error_detail);
  pushText(texts, meta.error);
  pushText(texts, meta.stderr);
  pushText(texts, meta.message);
  pushText(texts, meta.description);
  const annotations = asRecord(meta.annotations);
  pushText(texts, annotations.description);
  pushText(texts, annotations.message);
  return texts;
}

function failedTaskText(taskId?: string | null): string {
  if (!taskId) return '';
  const task = tasksRepo.getById(taskId);
  if (!task?.node_results) return '';
  let parsed: Record<string, { status?: string; error?: string; output?: string }>;
  try {
    parsed = JSON.parse(task.node_results);
  } catch {
    return '';
  }
  const lines: string[] = [];
  for (const [nodeId, result] of Object.entries(parsed)) {
    if (result?.status !== 'failed') continue;
    const output = String(result.output || '').slice(-500);
    lines.push(`失败节点 ${nodeId}: ${result.error || '失败'}${output ? `\n${output}` : ''}`);
  }
  return lines.join('\n\n').slice(0, 2000);
}

export function buildErrorDetail(alert: AlertRecord): string {
  const content = (alert.content || '').trim();
  const extras = metaErrorTexts(asRecord(alert.metadata))
    .filter((text) => text !== content && !content.includes(text));
  const taskText = failedTaskText(alert.related_task_id);
  const body = isVague(content)
    ? (extras[0] || content || '没有更多错误说明')
    : [content, ...extras].filter(Boolean).join('\n\n');
  return [body, taskText].filter(Boolean).join('\n\n').slice(0, LOG_CAP);
}

function resolveServerId(alert: AlertRecord): string | null {
  const assoc = alertRepository.deviceAssociations.getByAlertId(alert.id);
  if (assoc?.device_type === 'server') return assoc.device_id;

  const meta = asRecord(alert.metadata);
  const candidates: string[] = [];
  pushText(candidates, meta.host);
  const labels = asRecord(meta.labels);
  const annotations = asRecord(meta.annotations);
  pushText(candidates, labels.instance);
  pushText(candidates, annotations.instance);
  const ipRegex = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
  for (const text of [alert.title, alert.content]) {
    const found = text?.match(ipRegex);
    if (found) candidates.push(...found);
  }
  for (const raw of [...new Set(candidates)]) {
    const ip = raw.match(ipRegex)?.[0];
    if (!ip) continue;
    const server = serversRepo.getByIp(ip);
    if (server) return server.id;
  }
  return null;
}

async function collectHostLog(alert: AlertRecord): Promise<string> {
  const serverId = resolveServerId(alert);
  if (!serverId) return NO_ERROR_LOG;
  try {
    const result = await executeCommand(serverId, HOST_LOG_COMMAND, {
      timeout: 15000,
      logHistory: false,
    });
    const text = (result.stdout || '').trim().slice(0, LOG_CAP);
    if (!text) return NO_ERROR_LOG;
    alertRepository.mergeMetadata(alert.id, { error_logs: text, error_logs_source: 'journalctl' });
    return text;
  } catch (error) {
    logger.warn(`采集告警日志失败: ${error instanceof Error ? error.message : 'Unknown'}`);
    return NO_ERROR_LOG;
  }
}

export async function loadAlertEvidence(
  alert: AlertRecord,
  options: { collectHost?: boolean } = {}
): Promise<AlertEvidence> {
  const meta = asRecord(alert.metadata);
  const stored = typeof meta.error_logs === 'string' ? meta.error_logs.trim() : '';
  let errorLogs = stored;
  if (!errorLogs && alert.source === 'self_monitor') {
    errorLogs = logger.getRecentErrorText() || NO_ERROR_LOG;
  }
  if (!errorLogs && options.collectHost !== false) {
    errorLogs = await collectHostLog(alert);
  }
  return {
    errorDetail: buildErrorDetail(alert),
    errorLogs: errorLogs || NO_ERROR_LOG,
  };
}
