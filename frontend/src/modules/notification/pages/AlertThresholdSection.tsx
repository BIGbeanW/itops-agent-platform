import { useEffect, useState } from 'react';
import api from '../../../lib/api';

interface LimitPair { warn: number; crit: number }

interface ThresholdSettings {
  server: { cpu: LimitPair; memory: LimitPair; disk: LimitPair };
  network: { cpu: LimitPair; memory: LimitPair };
  platform: { memory: LimitPair; disk: LimitPair; dbLatencyMs: LimitPair; errorCount: LimitPair };
  room: { tempMin: number; tempMax: number; humidityMin: number; humidityMax: number };
}

const DEFAULTS: ThresholdSettings = {
  server: { cpu: { warn: 85, crit: 95 }, memory: { warn: 75, crit: 90 }, disk: { warn: 80, crit: 90 } },
  network: { cpu: { warn: 70, crit: 85 }, memory: { warn: 75, crit: 90 } },
  platform: {
    memory: { warn: 75, crit: 90 },
    disk: { warn: 80, crit: 95 },
    dbLatencyMs: { warn: 500, crit: 2000 },
    errorCount: { warn: 10, crit: 50 },
  },
  room: { tempMin: 18, tempMax: 28, humidityMin: 30, humidityMax: 70 },
};

function PairFields({
  label, unit, value, onChange,
}: {
  label: string;
  unit: string;
  value: LimitPair;
  onChange: (next: LimitPair) => void;
}) {
  return (
    <div className="grid grid-cols-[7rem_1fr_1fr] gap-x-2 gap-y-1 items-center">
      <span className="text-sm text-text-secondary row-span-2">{label}</span>
      <span className="text-xs text-text-tertiary">警告 ({unit})</span>
      <span className="text-xs text-text-tertiary">严重 ({unit})</span>
      <input
        aria-label={`${label}警告`}
        type="number"
        value={value.warn}
        onChange={(e) => onChange({ ...value, warn: Number(e.target.value) })}
        className="px-3 py-2 bg-background border border-border rounded-lg text-text-primary"
      />
      <input
        aria-label={`${label}严重`}
        type="number"
        value={value.crit}
        onChange={(e) => onChange({ ...value, crit: Number(e.target.value) })}
        className="px-3 py-2 bg-background border border-border rounded-lg text-text-primary"
      />
    </div>
  );
}

export function AlertThresholdSection() {
  const [settings, setSettings] = useState<ThresholdSettings>(DEFAULTS);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/settings/alert-thresholds').then((res) => {
      if (res.data) setSettings(res.data as ThresholdSettings);
    }).catch(() => setStatus('阈值加载失败，当前显示默认值'));
  }, []);

  const save = async () => {
    setSaving(true);
    setStatus('');
    try {
      const res = await api.put('/settings/alert-thresholds', settings);
      if (res.data) setSettings(res.data as ThresholdSettings);
      setStatus('告警阈值已保存');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const setServer = (key: 'cpu' | 'memory' | 'disk', next: LimitPair) => {
    setSettings((prev) => ({ ...prev, server: { ...prev.server, [key]: next } }));
  };
  const setNetwork = (key: 'cpu' | 'memory', next: LimitPair) => {
    setSettings((prev) => ({ ...prev, network: { ...prev.network, [key]: next } }));
  };
  const setPlatform = (key: keyof ThresholdSettings['platform'], next: LimitPair) => {
    setSettings((prev) => ({ ...prev, platform: { ...prev.platform, [key]: next } }));
  };

  return (
    <div className="bg-background rounded-lg p-5 space-y-5 mb-6">
      <div>
        <h4 className="font-medium text-text-primary">告警阈值</h4>
        <p className="text-sm text-text-secondary mt-1">
          使用率达到警告或严重才写入告警中心。单台服务器、网络设备和机房可以单独覆盖，留空则跟随这里。机房只在收到实际温湿度时判断。
        </p>
      </div>

      <section className="space-y-3">
        <h5 className="text-sm font-medium text-text-primary">服务器</h5>
        <PairFields label="CPU" unit="%" value={settings.server.cpu} onChange={(next) => setServer('cpu', next)} />
        <PairFields label="内存" unit="%" value={settings.server.memory} onChange={(next) => setServer('memory', next)} />
        <PairFields label="磁盘" unit="%" value={settings.server.disk} onChange={(next) => setServer('disk', next)} />
      </section>

      <section className="space-y-3">
        <h5 className="text-sm font-medium text-text-primary">网络设备</h5>
        <PairFields label="CPU" unit="%" value={settings.network.cpu} onChange={(next) => setNetwork('cpu', next)} />
        <PairFields label="内存" unit="%" value={settings.network.memory} onChange={(next) => setNetwork('memory', next)} />
      </section>

      <section className="space-y-3">
        <h5 className="text-sm font-medium text-text-primary">本平台</h5>
        <PairFields label="内存" unit="%" value={settings.platform.memory} onChange={(next) => setPlatform('memory', next)} />
        <PairFields label="磁盘" unit="%" value={settings.platform.disk} onChange={(next) => setPlatform('disk', next)} />
        <PairFields label="数据库延迟" unit="ms" value={settings.platform.dbLatencyMs} onChange={(next) => setPlatform('dbLatencyMs', next)} />
        <PairFields label="5分钟错误数" unit="次" value={settings.platform.errorCount} onChange={(next) => setPlatform('errorCount', next)} />
      </section>

      <section className="space-y-3">
        <h5 className="text-sm font-medium text-text-primary">机房</h5>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {([
            ['tempMin', '温度下限 °C'],
            ['tempMax', '温度上限 °C'],
            ['humidityMin', '湿度下限 %'],
            ['humidityMax', '湿度上限 %'],
          ] as const).map(([key, label]) => (
            <label key={key} className="block text-sm text-text-secondary">
              {label}
              <input
                aria-label={label}
                type="number"
                value={settings.room[key]}
                onChange={(e) => setSettings((prev) => ({ ...prev, room: { ...prev.room, [key]: Number(e.target.value) } }))}
                className="mt-1 w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary"
              />
            </label>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? '保存中' : '保存告警阈值'}
        </button>
        {status && <span className="text-sm text-text-secondary">{status}</span>}
      </div>
    </div>
  );
}
