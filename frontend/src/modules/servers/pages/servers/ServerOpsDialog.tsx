import { createPortal } from 'react-dom';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import type { Server } from '../types';

export type ServerOpsTab = 'command' | 'compliance' | 'command-history' | 'compliance-history';

const TABS: { id: ServerOpsTab; label: string }[] = [
  { id: 'command', label: '执行命令' },
  { id: 'compliance', label: '合规检查' },
  { id: 'command-history', label: '命令历史' },
  { id: 'compliance-history', label: '检查历史' },
];

interface ServerOpsDialogProps {
  server: Server;
  activeTab: ServerOpsTab;
  onTabChange: (tab: ServerOpsTab) => void;
  onClose: () => void;
  children: ReactNode;
}

export function ServerOpsDialog({
  server,
  activeTab,
  onTabChange,
  onClose,
  children,
}: ServerOpsDialogProps) {
  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 10000,
        background: 'rgba(15,23,42,.55)',
        display: 'flex',
        justifyContent: 'center',
        overflowY: 'auto',
        padding: '32px 16px',
        boxSizing: 'border-box',
      }}
      onClick={onClose}
    >
      <div
        className="bg-surface border border-border rounded-xl"
        style={{
          width: '100%',
          maxWidth: '960px',
          maxHeight: 'calc(100vh - 64px)',
          margin: 'auto',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div style={{ flexShrink: 0, padding: '28px 32px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
            <div>
              <h2 className="text-xl font-bold text-text-primary" style={{ margin: 0 }}>
                {server.name}
              </h2>
              <p className="text-sm text-text-secondary" style={{ margin: '8px 0 0' }}>
                {server.hostname}
                {server.port ? `:${server.port}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-sm border border-border rounded-lg text-text-secondary hover:text-text-primary"
            >
              关闭
            </button>
          </div>
        </div>
        <div style={{ flexShrink: 0, padding: '0 32px', marginTop: 4 }} className="flex gap-2 border-b border-border">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={clsx(
                'px-4 py-2 border-b-2 text-sm transition-colors',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '20px 32px 28px' }}>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
