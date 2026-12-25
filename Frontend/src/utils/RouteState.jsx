import { Component } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Loader2 } from "lucide-react";
import StatusPanel from "../components/ui/StatusPanel";
import { Button } from "../components/ui/shadcn/button";

export function RouteLoading() {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex min-h-36 items-center justify-center gap-2 px-4 py-6 text-sm text-gray-700">
      <Loader2 aria-hidden="true" className="size-5 shrink-0 text-brand motion-safe:animate-spin" />
      {t("loading.data")}
    </div>
  );
}

export function RequestError({ message, retryLabel, onRetry }) {
  return (
    <StatusPanel
      role="alert"
      icon={AlertCircle}
      description={message}
      actions={onRetry && <Button variant="outline" size="sm" onClick={onRetry}>{retryLabel}</Button>}
    />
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
