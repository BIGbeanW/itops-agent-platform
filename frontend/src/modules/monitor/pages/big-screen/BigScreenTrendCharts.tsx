/**
 * BigScreenDashboard - 资源趋势图表组（2026-07-21 拆分）
 *
 * 从原 BigScreenDashboard.tsx L644-676 抽出
 * 4 个 AnimatedLineChart：CPU / 内存 / 网络流量 / 磁盘 I/O
 *
 * 拆分原则遵循 architecture.md §3.4.1 + 第 3 条「向后兼容的 import 路径」
 */
import { Cpu, MemoryStick, Network, HardDrive } from 'lucide-react';
import AnimatedLineChart from '../../components/AnimatedLineChart';
import type { DataPoint } from './types';
import type { RateUnit } from './rateUnit';

export interface BigScreenTrendChartsProps {
  cpuData: DataPoint[];
  memoryData: DataPoint[];
  networkData: DataPoint[];
  networkUnit: RateUnit;
  diskIOData: DataPoint[];
  diskUnit: RateUnit;
  /** 放进左侧栏时缩小内边距和图表高度 */
  compact?: boolean;
}

export default function BigScreenTrendCharts({
  cpuData,
  memoryData,
  networkData,
  networkUnit,
  diskIOData,
  diskUnit,
  compact = false,
}: BigScreenTrendChartsProps) {
  const chartHeight = compact ? 88 : 120;
  const cardClass = compact
    ? 'bg-slate-800/40 backdrop-blur-md rounded-xl p-3 border border-slate-700/50'
    : 'bg-slate-800/40 backdrop-blur-md rounded-2xl p-5 border border-slate-700/50';
  const titleClass = 'text-sm font-semibold text-slate-400 mb-2 flex items-center gap-2';

  return (
    <div className={compact ? 'grid grid-cols-2 gap-3' : 'flex flex-col gap-4'}>
      <div className={compact ? 'contents' : 'grid grid-cols-2 gap-4'}>
        <div className={cardClass}>
          <h3 className={titleClass}>
            <Cpu className="w-4 h-4 text-blue-400" />
            CPU趋势
          </h3>
          <AnimatedLineChart data={cpuData} color="#3b82f6" height={chartHeight} />
        </div>
        <div className={cardClass}>
          <h3 className={titleClass}>
            <MemoryStick className="w-4 h-4 text-purple-400" />
            内存趋势
          </h3>
          <AnimatedLineChart data={memoryData} color="#8b5cf6" height={chartHeight} />
        </div>
      </div>
      <div className={compact ? 'contents' : 'grid grid-cols-2 gap-4'}>
        <div className={cardClass}>
          <h3 className={titleClass}>
            <Network className="w-4 h-4 text-cyan-400" />
            网络流量 ({networkUnit})
          </h3>
          <AnimatedLineChart data={networkData} color="#06b6d4" height={chartHeight} />
        </div>
        <div className={cardClass}>
          <h3 className={titleClass}>
            <HardDrive className="w-4 h-4 text-yellow-400" />
            磁盘I/O{diskIOData.length > 0 ? ` (${diskUnit})` : ''}
          </h3>
          {diskIOData.length > 0 ? (
            <AnimatedLineChart data={diskIOData} color="#f59e0b" height={chartHeight} />
          ) : (
            <div
              className="flex items-center justify-center text-xs text-slate-500"
              style={{ height: chartHeight }}
            >
              正在累计磁盘读写，下一次采集后开始绘制
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
