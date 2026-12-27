import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen romantic-gradient flex items-center justify-center p-6">
          <div className="glass-card max-w-md w-full rounded-3xl p-6 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-100 text-rose-500 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold">Đã có sự cố nhỏ xảy ra</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{this.state.message}</p>
            <Button onClick={() => window.location.reload()} className="w-full">
              <RefreshCw className="h-4 w-4" />
              Tải lại ứng dụng
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
