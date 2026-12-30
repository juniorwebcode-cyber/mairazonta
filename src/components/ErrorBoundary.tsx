import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro capturado pela interface:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FCFAFB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#EAE0E3] rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#241B1E] mb-2">
              Algo saiu diferente
            </h1>
            <p className="text-sm text-[#6E5F64] mb-6">
              Recarregue a página para continuar navegando na loja Maira Zonta Semijoias.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] transition-colors cursor-pointer"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
