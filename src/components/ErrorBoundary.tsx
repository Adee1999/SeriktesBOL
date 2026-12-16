import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Белгісіз қате орын алды',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Қолданба қатесі:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyText =
        'Дерекқормен байланыс кезінде қате орын алды. Бетті жаңартып, қайталап көріңіз.';
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string };
        if (parsed?.error?.includes('Quota exceeded')) {
          friendlyText =
            'Дерекқор сұраныс лимиті асып кетті. Кейінірек қайталап көріңіз.';
        } else if (
          parsed?.error?.includes('Missing or insufficient permissions')
        ) {
          friendlyText =
            'Бұл әрекетті орындауға рұқсат жоқ. Әкімші аккаунтымен кіріп көріңіз.';
        }
      } catch {
        // Not JSON error payload
      }

      return (
        <div className="min-h-screen bg-[#f4f5f7] flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-300 shadow-lg p-6 sm:p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Қате орын алды
            </h1>
            <p className="text-slate-700 font-medium">{friendlyText}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer transition-colors"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Бетті жаңарту</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
