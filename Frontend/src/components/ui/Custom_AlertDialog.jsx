import { useEffect } from "react";
import { AlertCircle, CircleCheck } from "lucide-react";
import StatusPanel from "./StatusPanel";
import { Card } from "./shadcn/card";

export default function AlertDialog({ title, message, type = "success", onClose, duration = 3 }) {
  // Automatically close the dialog after the specified duration
  useEffect(() => {
    const timeout = setTimeout(() => {
      onClose?.();
    }, duration * 1000);
    return () => clearTimeout(timeout);
  }, [duration, onClose]);

  const isSuccess = type === "success";

  return (
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[80] flex justify-end sm:inset-x-auto sm:right-6">
      <Card className="w-full max-w-sm shadow-lg sm:w-88">
        <StatusPanel
          role={isSuccess ? "status" : "alert"}
          icon={isSuccess ? CircleCheck : AlertCircle}
          title={title}
          description={message}
          success={isSuccess}
        />
      </Card>
    </div>
  );
}
