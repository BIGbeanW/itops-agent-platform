import type { ErrorInfo, ReactNode } from 'react';
import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { logger } from '@/lib/logger';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

const CHUNK_RELOAD_KEY = 'itops-chunk-reload';

function isStaleChunkError(error: Error | null): boolean {
  const message = error?.message || '';
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed/i.test(message);
}

export default class ErrorBoundary extends Component<Props, State> {
  private clearTimer: number | undefined;

  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  componentDidMount() {
    this.clearTimer = window.setTimeout(() => {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    }, 15000);
  }

  componentWillUnmount() {
    if (this.clearTimer !== undefined) window.clearTimeout(this.clearTimer);
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error('ErrorBoundary caught:', error, errorInfo);
    if (!isStaleChunkError(error)) return;
    if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) return;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    window.location.reload();
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
          <div className="max-w-md w-full bg-surface rounded-2xl shadow-2xl p-8 text-center border border-border">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-red-500" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-text-primary mb-2">系统出现异常</h2>
            <p className="text-text-secondary mb-6 text-sm">
              {isStaleChunkError(this.state.error)
                ? '页面脚本已更新，请刷新后再打开。'
                : '页面渲染时发生错误，请尝试刷新页面。'}
            </p>
            {this.state.error && (
              <div className="mb-6 p-3 bg-background rounded-xl border border-border text-left">
                <p className="text-xs text-text-secondary font-mono break-all">
                  {this.state.error.message}
                </p>
              </div>
            )}
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white rounded-xl transition-all text-sm font-medium shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40"
            >
              <RefreshCw className="w-4 h-4" />
              刷新页面
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
