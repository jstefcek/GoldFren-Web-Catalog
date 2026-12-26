import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, ShieldCheck, ShieldOff } from "lucide-react";
import { useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../services/authContext";
import { catalogApi, requestJson } from "../../services/apiClient";
import { accountName } from "../../utils/accountActions";
import RecordDialog from "../ui/Custom_RecordDialog";
import { Button } from "../ui/shadcn/button";

const users = "admin.users.";

export default function AccountStatusDialog({ account, onClose, onSuccess }) {
  const { t } = useTranslation(["admin", "translation"]);
  const { userInfo, logout } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const writing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const deactivating = account.is_valid;
  const action = deactivating ? "deactivate" : "reactivate";
  const name = accountName(account);

  const update = async (event) => {
    event.preventDefault();
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setError(false);
    try {
      await requestJson(catalogApi(`users/${account.id}/`), {
        token: userInfo.access_token,
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_valid: !deactivating }),
      });
      queryClient.invalidateQueries({ queryKey: ["catalog", "private", "admin-list", "users"] });
      queryClient.invalidateQueries({ queryKey: ["catalog", "private", "audit"] });
      onSuccess(t(users + action + "_success", { name }));
    } catch (requestError) {
      if (requestError.status === 401) {
        logout(t("login_screen.session_expired"), location.pathname + location.search + location.hash);
      } else {
        setError(true);
      }
    } finally {
      writing.current = false;
      setSaving(false);
    }
  };

  return (
    <RecordDialog title={t(users + action + "_title", { name })} description={t(users + action + "_description", { name })}
      icon={deactivating ? ShieldOff : ShieldCheck} className="max-w-md" onClose={onClose} saving={saving}>
      <form className="space-y-4" onSubmit={update} aria-busy={saving || undefined}>
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{t(users + "status_save_failed")}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>{t("admin.account.password_change_decline_text")}</Button>
          <Button type="submit" disabled={saving}>
            {saving && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
            {t(users + action)}
          </Button>
        </div>
      </form>
    </RecordDialog>
  );
}
