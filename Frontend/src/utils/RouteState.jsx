import { Component } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Loader2 } from "lucide-react";

export function RouteLoading() {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex flex-col items-center justify-center h-64 text-gray-700">
      <Loader2 className="h-8 w-8 text-red-600 animate-spin mb-4" />
      {t("loading.data")}
    </div>
  );
}

export function RequestError({ message, retryLabel, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 p-6 text-red-700 bg-red-50">
      <AlertCircle className="h-6 w-6" />
      <p>{message}</p>
      <button type="button" className="rounded border border-red-500 px-4 py-2 hover:bg-red-100" onClick={onRetry}>
        {retryLabel}
      </button>
    </div>
  );
}

export class RouteErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <RequestError {...this.props} onRetry={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}
