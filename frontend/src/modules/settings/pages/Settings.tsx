/**
 * 系统设置页面（聚合 tab 页）
 *
 * 从原 infra/pages/Settings.tsx 抽离（2026-07-08 增量-12 P1-6 frontend 同步）。
 * 包含 5 个子 tab：models / qanything / notifications / database / security
 */

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Database, Shield, Brain, BookOpen, Network, Palette, Info } from 'lucide-react';
import clsx from 'clsx';
import ModelSettings from './settings/ModelSettings';
import NotificationSettings from '../../notification/pages/NotificationSettings';
import BackupSettings from '../../backup/pages/BackupSettings';
import SecuritySettings from './settings/SecuritySettings';
import GeneralSettings from './settings/GeneralSettings';
import QAnythingSettings from './settings/QAnythingSettings';
import ITopSyncSettings from './settings/ITopSyncSettings';
import BrandSettings from './settings/BrandSettings';
import About from './About';

const TAB_IDS = ['models', 'qanything', 'notifications', 'database', 'itop', 'security', 'brand', 'about'];

interface TabDef {
  id: string;
  name: string;
  icon: typeof Brain;
}

export default function Settings() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    if (searchParams.get('changePassword') === 'true') return 'security';
    const tab = searchParams.get('tab');
    return tab && TAB_IDS.includes(tab) ? tab : 'models';
  });

  // 如果是强制修改密码，自动切换到安全设置标签
  useEffect(() => {
    if (searchParams.get('changePassword') === 'true') {
      setActiveTab('security');
      return;
    }
    const tab = searchParams.get('tab');
    if (tab && TAB_IDS.includes(tab)) setActiveTab(tab);
  }, [searchParams]);

  const tabs: TabDef[] = [
    { id: 'models', name: t('settings.models'), icon: Brain },
    { id: 'qanything', name: t('dashboard.knowledge'), icon: BookOpen },
    { id: 'notifications', name: t('settings.monitoring'), icon: Bell },
    { id: 'database', name: t('settings.backup'), icon: Database },
    { id: 'itop', name: 'iTop CMDB', icon: Network },
    { id: 'security', name: t('settings.security'), icon: Shield },
    { id: 'brand', name: '系统信息', icon: Palette },
    { id: 'about', name: '关于', icon: Info },
  ];

  return (
    <div className="h-full overflow-auto p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-text-primary mb-2">{t('settings.title')}</h1>
          <p className="text-text-secondary">{t('settings.languageDesc')}</p>
        </div>

        <div className="bg-surface rounded-xl border border-border overflow-hidden">
          <div className="flex flex-col xl:flex-row">
            {/* 页签 */}
            <div className="xl:w-64 border-b xl:border-b-0 xl:border-r border-border p-4">
              <nav className="flex flex-wrap gap-1 xl:flex-col">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={clsx(
                        'flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all xl:w-full',
                        activeTab === tab.id
                          ? 'bg-primary text-white'
                          : 'text-text-secondary hover:bg-background'
                      )}
                    >
                      <Icon className="w-5 h-5" />
                      {tab.name}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* 右侧内容 */}
            <div className="flex-1 min-w-0 p-6">
              {activeTab === 'models' && <ModelSettings />}
              {activeTab === 'qanything' && <QAnythingSettings />}
              {activeTab === 'notifications' && <NotificationSettings />}
              {activeTab === 'database' && <BackupSettings />}
              {activeTab === 'itop' && <ITopSyncSettings />}
              {activeTab === 'security' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
                      <Shield className="w-5 h-5" />
                      安全设置
                    </h3>
                    <p className="text-sm text-text-secondary mb-6">配置安全策略和访问控制</p>
                  </div>
                  <SecuritySettings />
                  <GeneralSettings />
                </div>
              )}
              {activeTab === 'brand' && <BrandSettings />}
              {activeTab === 'about' && <About />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
