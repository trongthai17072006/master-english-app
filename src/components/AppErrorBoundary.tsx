import React from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string | number;
  onReset?: () => void;
  fallbackTitle?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

const CHUNK_RELOAD_GUARD_KEY = 'master_english_chunk_reload_ts';

function isDynamicImportError(error: Error): boolean {
  const msg = `${error?.name || ''} ${error?.message || ''}`.toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('chunkloaderror') ||
    msg.includes('loading chunk')
  );
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra sự cố không mong muốn khi hiển thị mục này.'
    };
  }

  componentDidCatch(error: Error): void {
    if (typeof window !== 'undefined' && isDynamicImportError(error)) {
      try {
        const lastReloadRaw = sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY);
        const lastReload = lastReloadRaw ? Number(lastReloadRaw) : 0;
        if (!lastReload || Date.now() - lastReload > 15_000) {
          sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(Date.now()));
          window.location.reload();
          return;
        }
      } catch {
        // Ignore storage errors and show fallback UI
      }
    }
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full min-h-[260px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg newspaper-card border-2 border-[#181614] rounded-none shadow-[4px_4px_0px_#181614] p-1.5">
            <div className="border border-[#493B2D] bg-[#F1E7D3] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#493B2D]/40 pb-2">
                <span className="px-2 py-0.5 bg-[#181614] text-[#F1E7D3] font-mono text-[10px] font-bold uppercase tracking-widest">
                  THÔNG BÁO TÒA SOẠN
                </span>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C92532]">
                  KHÔI PHỤC PHIÊN
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-serif font-black text-xl text-[#181614]">
                  {this.props.fallbackTitle || 'Không thể tải chuyên mục này lúc này'}
                </h2>
                <p className="font-dm text-sm text-[#2C2520] leading-relaxed">
                  Phiên làm việc vừa được cập nhật hoặc kết nối tạm gián đoạn. Dữ liệu học tập của bạn vẫn được lưu an toàn.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={this.handleRetry}
                  className="px-4 py-2 rounded-none bg-[#C92532] hover:bg-[#991D27] text-[#F1E7D3] border-2 border-[#181614] shadow-[2px_2px_0px_#181614] font-oswald font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Thử lại ngay</span>
                </button>
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="px-4 py-2 rounded-none bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614] border-2 border-[#181614] shadow-[2px_2px_0px_#181614] font-oswald font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tải lại trang</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default AppErrorBoundary;
