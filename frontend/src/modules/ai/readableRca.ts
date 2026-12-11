interface RcaFields {
  root_cause?: string;
  symptoms?: string[];
  timeline?: Array<{ time: string; event: string }>;
  evidence?: string[];
  recommendations?: string[];
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function timelineList(value: unknown): Array<{ time: string; event: string }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as { time?: unknown; event?: unknown };
    const event = typeof row.event === 'string' ? row.event : '';
    if (!event) return [];
    return [{ time: typeof row.time === 'string' ? row.time : '', event }];
  });
}

function analysisBlob(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf('{');
  if (start < 0) return null;
  try {
    const parsed = JSON.parse(raw.slice(start));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch {
    const cause = raw.match(/"root_cause"\s*:\s*"((?:\\.|[^"\\])*)"/);
    if (!cause) return null;
    try {
      return { root_cause: JSON.parse(`"${cause[1]}"`) };
    } catch {
      return { root_cause: cause[1] };
    }
  }
  return null;
}

function placeholder(items: string[] | undefined, markers: string[]): boolean {
  if (!items || items.length === 0) return true;
  return items.every((item) => markers.some((marker) => item.includes(marker)));
}

/** 解析失败时 root_cause 里存的是整段 JSON，这里还原成句子和列表。 */
export function readableRca<T extends RcaFields>(rca: T): T {
  const raw = rca.root_cause?.trim() ?? '';
  if (!raw.startsWith('{') && !raw.startsWith('```')) return rca;
  const parsed = analysisBlob(raw);
  const text = typeof parsed?.root_cause === 'string' ? parsed.root_cause.trim() : '';
  if (!text) return rca;

  const evidence = stringList(parsed?.evidence);
  const recommendations = stringList(parsed?.recommendations);
  const symptoms = stringList(parsed?.symptoms);
  const timeline = timelineList(parsed?.timeline);

  return {
    ...rca,
    root_cause: text,
    evidence: placeholder(rca.evidence, ['已保留模型原文']) && evidence.length > 0 ? evidence : rca.evidence,
    recommendations: placeholder(rca.recommendations, ['对照错误日志', '进一步调查']) && recommendations.length > 0
      ? recommendations
      : rca.recommendations,
    symptoms: placeholder(rca.symptoms, ['模型返回的不是规定的 JSON', '系统异常']) && symptoms.length > 0
      ? symptoms
      : rca.symptoms,
    timeline: (!rca.timeline || rca.timeline.length === 0) && timeline.length > 0 ? timeline : rca.timeline,
  };
}
