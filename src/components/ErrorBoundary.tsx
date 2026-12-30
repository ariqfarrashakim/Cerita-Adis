import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Terjadi kesalahan yang tidak terduga.",
    };
  }

  componentDidCatch(error: Error): void {
    console.error("App ErrorBoundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-line rounded-2xl p-6 text-center shadow-xs">
            <h1 className="font-editorial text-2xl font-semibold text-ink mb-2">
              Ada sedikit kendala
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed mb-5">
              Halaman mengalami gangguan sementara. Muat ulang untuk melanjutkan membaca jurnal.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover transition-colors"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
