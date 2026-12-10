import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import api from '../../../../lib/api';

interface Evidence {
  errorDetail: string;
  errorLogs: string;
}

export default function AlertErrorEvidence({ alertId }: { alertId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['alert-error-evidence', alertId],
    queryFn: async () => {
      const { data } = await api.get(`/alerts/${alertId}/error-evidence`);
      return data as Evidence;
    },
  });

  if (isLoading) {
    return (
      <div className="mt-3 flex items-center gap-2 text-sm text-text-secondary">
        <Loader2 className="w-4 h-4 animate-spin" />
        正在读取错误详情
      </div>
    );
  }

  if (isError || !data) {
    return <p className="mt-3 text-sm text-red-500">错误详情读取失败</p>;
  }

  return (
    <div className="mt-3 space-y-3">
      <div>
        <p className="text-xs font-medium text-text-secondary mb-1">错误详情</p>
        <pre className="text-xs text-text-primary bg-background border border-border rounded-lg p-3 whitespace-pre-wrap break-words max-h-48 overflow-auto">{data.errorDetail}</pre>
      </div>
      <div>
        <p className="text-xs font-medium text-text-secondary mb-1">错误日志</p>
        <pre className="text-xs text-text-primary bg-background border border-border rounded-lg p-3 whitespace-pre-wrap break-words max-h-48 overflow-auto">{data.errorLogs}</pre>
        {data.errorLogs === '未采集到日志' && (
          <p className="mt-1 text-xs text-text-secondary">没有关联服务器或日志为空，分析时只会依据告警文本。</p>
        )}
      </div>
    </div>
  );
}
