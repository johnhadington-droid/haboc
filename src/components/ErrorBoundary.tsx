import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[HABBOX ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#050a14] text-[#f5f7fb] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#e8b85b]/40 bg-[#080f1e] p-6 text-center shadow-2xl space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#e8b85b]/15 border border-[#e8b85b]/40 flex items-center justify-center text-[#e8b85b]">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-extrabold text-white">
              Interrupción inesperada en la vista
            </h1>
            <p className="text-xs text-[#94a3b8] leading-relaxed">
              Ocurrió un fallo puntual al renderizar el salón. Tu sesión y tus datos del hotel permanecen a salvo.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false })}
                className="px-4 py-2 rounded-xl border border-white/15 bg-[#0f1a30] hover:bg-[#172848] text-xs font-bold text-white transition"
              >
                Reintentar vista
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#e8b85b] hover:bg-[#fde68a] text-[#050a14] text-xs font-extrabold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Recargar Hotel</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
