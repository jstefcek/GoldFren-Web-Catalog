import { useRef, useState } from "react";
import { Activity, Check, CheckCircle2, Clock3, Copy, Eye, EyeOff, KeyRound, LoaderCircle, LogIn, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAdminCatalogRead } from "../../hooks/UseAdminCatalogQuery";
import { useUnsavedChanges } from "../../hooks/UseUnsavedChanges";
import { useAuth } from "../../services/authContext";
import { catalogApi, requestJson } from "../../services/apiClient";
import { RequestError, RouteLoading } from "../../utils/RouteState";
import { formatActivityDate } from "../../utils/activityDate";
import { AdminPage, AdminPageHeading } from "./AdminPage";
import AuditHistory from "./AuditHistory";
import RecordDialog from "../ui/Custom_RecordDialog";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";
import { Input } from "../ui/shadcn/input";

const account = "admin.account.";
const initialForm = { current: "", new: "", confirm: "" };
const fields = [
  ["current", "password_actual_text", "current-password"],
  ["new", "password_new_text", "new-password"],
  ["confirm", "password_confirm_text", "new-password"],
];

function AccountCardHeader({ icon: Icon, title, description, id }) {
  return (
    <header className="flex items-start gap-3 border-b border-gray-200 px-4 py-4 sm:px-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700"><Icon aria-hidden="true" className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <h2 id={id} className="font-semibold text-gray-950 sm:text-lg">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-gray-600">{description}</p>}
      </div>
    </header>
  );
}

function Profile({ user, memberSince, date }) {
  const { t } = useTranslation(["admin", "translation"]);
  const [copyState, setCopyState] = useState("");
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toLocaleUpperCase();
  const copied = copyState === "copied";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(user.username);
      setCopyState("copied");
    } catch {
      setCopyState("copy_failed");
    }
  };

  return (
    <Card className="overflow-hidden" aria-labelledby="account-profile" role="region">
      <AccountCardHeader icon={UserRound} id="account-profile" title={t(account + "profile")} />
      <div className="flex flex-wrap items-center gap-4 bg-gray-50/75 px-4 py-5 sm:px-5">
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-xl bg-red-100 text-lg font-bold text-red-800">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="wrap-anywhere text-xl font-bold tracking-tight text-gray-950">{name}</p>
          <div className="mt-1 flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-gray-700">
              {t(user.isAdmin ? "header.admin_role" : "header.basic_role")}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${user.isActive ? "border-green-200 bg-green-50 text-green-800" : "border-gray-200 bg-white text-gray-700"}`}>
              {user.isActive && <CheckCircle2 aria-hidden="true" className="size-3" />}
              {t(account + (user.isActive ? "active" : "inactive"))}
            </span>
          </div>
        </div>
        <dl className="grid w-full gap-3 text-sm sm:w-auto sm:grid-cols-2 sm:items-baseline sm:gap-x-6">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-gray-600">{t(account + "username")}</dt>
            <dd className="flex min-w-0 items-center gap-1 font-medium text-gray-950">
              <span className="wrap-anywhere select-all">{user.username}</span>
              <Button variant="ghost" size="icon-sm" onClick={copy} aria-label={t(account + "copy_username")} title={t(account + "copy_username")}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              </Button>
            </dd>
            {copyState && <p role="status" className="text-xs text-gray-700">{t(account + copyState)}</p>}
          </div>
          {memberSince && (
            <div className="min-w-0">
              <dt className="text-xs font-medium text-gray-600">{t(account + "member_since")}</dt>
              <dd className="mt-1 font-medium text-gray-950"><time dateTime={memberSince}>{date.format(new Date(memberSince))}</time></dd>
            </div>
          )}
        </dl>
      </div>
      <ProfileForm user={user} />
    </Card>
  );
}

const profileFields = [
  { name: "first_name", autocomplete: "given-name", maxLength: 150 },
  { name: "last_name", autocomplete: "family-name", maxLength: 150 },
  { name: "email", autocomplete: "email", maxLength: 254, type: "email" },
];

function ProfileForm({ user }) {
  const { t } = useTranslation(["admin", "translation"]);
  const { userInfo, refreshSession, logout } = useAuth();
  const queryClient = useQueryClient();
  const [values, setValues] = useState({});
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const changes = Object.fromEntries(Object.entries(values)
    .map(([name, value]) => [name, value.trim()])
    .filter(([name, value]) => value !== (user[name] || "")));
  const guard = useUnsavedChanges(Boolean(Object.keys(changes).length));

  const submit = async (event) => {
    event.preventDefault();
    if (submitting.current || !Object.keys(changes).length) return;
    const form = event.currentTarget;
    const email = form.elements.namedItem("email");
    if (changes.email !== undefined && email.validity.typeMismatch) {
      setErrors({ email: t(account + "email_invalid") });
      email.focus();
      return;
    }

    submitting.current = true;
    setSaving(true);
    setErrors({});
    try {
      const token = userInfo.access_token;
      const profile = await requestJson(catalogApi("auth/profile/"), {
        method: "PATCH",
        token,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      refreshSession(token, profile);
      guard.release();
      queryClient.invalidateQueries({ queryKey: ["catalog", "private", "audit"] });
      setValues({});
      setSaved(true);
    } catch (error) {
      if (error.status === 401) {
        logout(t("login_screen.session_expired"), "/admin/account");
      } else {
        const fields = Object.fromEntries(profileFields.flatMap(({ name }) => {
          const messages = error.detail?.[name];
          return Array.isArray(messages) && messages.length ? [[name, messages.join(" ")]] : [];
        }));
        const first = Object.keys(fields)[0];
        setErrors(first ? fields : { form: t(account + "profile_save_failed") });
        if (first) form.elements.namedItem(first)?.focus();
      }
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <form className="space-y-4 border-t border-gray-200 px-4 py-4 sm:px-5 sm:py-5" onSubmit={submit} noValidate aria-busy={saving || undefined}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {profileFields.map(({ name, autocomplete, maxLength, type = "text" }) => (
          <div key={name} className={name === "email" ? "sm:col-span-2 xl:col-span-1" : undefined}>
            <label htmlFor={`profile-${name}`} className="mb-1.5 block text-sm font-medium text-gray-900">{t(account + name)}</label>
            <Input
              type={type}
              id={`profile-${name}`}
              name={name}
              value={values[name] ?? user[name] ?? ""}
              maxLength={maxLength}
              autoComplete={autocomplete}
              readOnly={saving}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? `profile-${name}-error` : undefined}
              className="aria-invalid:border-red-600"
              onChange={(event) => {
                const value = event.target.value;
                setValues((previous) => ({ ...previous, [name]: value }));
                setErrors((previous) => ({ ...previous, [name]: undefined, form: undefined }));
                setSaved(false);
              }}
            />
            {errors[name] && <p id={`profile-${name}-error`} role="alert" className="mt-1 text-sm text-red-800">{errors[name]}</p>}
          </div>
        ))}
      </div>
      {errors.form && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errors.form}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
        <p role="status" className="text-sm font-medium text-green-800">{saved && t(account + "profile_saved")}</p>
        <div className="ml-auto flex flex-wrap gap-2">
          {Object.keys(values).length > 0 && (
            <Button variant="outline" disabled={saving} onClick={() => guard.close(() => { setValues({}); setErrors({}); })}>
              {t(account + "password_change_decline_text")}
            </Button>
          )}
          <Button type="submit" disabled={saving || !Object.keys(changes).length}>
            {saving && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
            {t(account + "save_profile")}
          </Button>
        </div>
      </div>
    </form>
  );
}

function RecentSignIns({ activity }) {
  const { t } = useTranslation(["admin", "translation"]);
  const signIns = activity.data?.sign_ins ?? [];
  return (
    <Card className="overflow-hidden" aria-labelledby="account-sign-ins" role="region">
      <AccountCardHeader icon={LogIn} id="account-sign-ins" title={t(account + "recent_sign_ins")} description={t(account + "recent_sign_ins_description")} />
      {activity.isPending ? <RouteLoading /> : activity.isError ? (
        <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => activity.refetch()} />
      ) : signIns.length ? (
        <ol className="divide-y divide-gray-100 px-4 sm:px-5">
          {signIns.map(({ id, signed_in_at, ip_address }) => (
            <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
              <time dateTime={signed_in_at} className="inline-flex items-center gap-2 text-sm font-medium text-gray-950 tabular-nums">
                <Clock3 aria-hidden="true" className="size-4 text-gray-500" />
                {formatActivityDate(signed_in_at)}
              </time>
              <span className="min-w-0 wrap-anywhere text-sm text-gray-600">
                {ip_address ? (
                  <>{t(account + "sign_in_ip")} <bdi className="font-medium text-gray-900 tabular-nums">{ip_address}</bdi></>
                ) : t(account + "sign_in_ip_unavailable")}
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="px-4 py-5 text-sm text-gray-600 sm:px-5">{t(account + "no_sign_ins")}</p>}
    </Card>
  );
}

function PasswordDialog({ onClose }) {
  const { t } = useTranslation(["admin", "translation"]);
  const { userInfo, logout } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [visible, setVisible] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const matches = Boolean(form.confirm) && form.new === form.confirm;
  const longEnough = Boolean(form.new.trim()) && form.new.length >= 8;
  const guard = useUnsavedChanges(Object.values(form).some(Boolean));
  const close = () => guard.close(onClose);

  const changePassword = async (event) => {
    event.preventDefault();
    if (submitting.current) return;
    const inputs = event.currentTarget.elements;
    const problems = {};
    if (!form.current) problems.current = t(account + "current_required");
    if (!form.new.trim()) problems.new = t(account + "new_required");
    else if (!longEnough) problems.new = t(account + "password_length");
    else if (form.current === form.new) problems.new = t(account + "different_password");
    if (!matches) problems.confirm = t(account + (form.confirm ? "password_change_match_incorrect_text" : "confirm_required"));
    setErrors(problems);
    const invalid = Object.keys(problems)[0];
    if (invalid) {
      inputs.namedItem(invalid)?.focus();
      return;
    }

    submitting.current = true;
    setSaving(true);
    setVisible({});
    try {
      await requestJson(catalogApi("users/change_password/"), {
        method: "POST",
        token: userInfo.access_token,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ old_password: form.current, new_password: form.new }),
      });
      setForm(initialForm);
      logout(t(account + "password_changed"), "/admin/account");
    } catch (error) {
      if (error.status === 401) {
        logout(t("login_screen.session_expired"), "/admin/account");
      } else if (error.detail?.old_password) {
        setErrors({ current: t(account + "current_incorrect") });
        setForm((previous) => ({ ...previous, current: "" }));
        inputs.namedItem("current")?.focus();
      } else if (error.detail?.new_password) {
        const detail = error.detail.new_password;
        const message = Array.isArray(detail) ? detail.join(" ") : detail;
        setErrors({ new: typeof message === "string" ? message : t(account + "password_update_failed") });
        inputs.namedItem("new")?.focus();
      } else {
        setErrors({ form: t(account + (error.status === 429 ? "password_rate_limited" : "password_update_failed")) });
      }
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <RecordDialog title={t(account + "password_change_text")} className="max-w-md" onClose={close} saving={saving}>
      <form className="space-y-4" onSubmit={changePassword} noValidate aria-busy={saving || undefined}>
        <p className="text-sm text-gray-600">{t(account + "password_sign_out_notice")}</p>
        <Input type="text" name="username" autoComplete="username" value={userInfo.username} readOnly hidden />
        {fields.map(([name, label, autocomplete]) => {
          const id = `account-password-${name}`;
          const error = errors[name];
          return (
            <div key={id}>
              <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-900">{t(account + label)}</label>
              <div className="relative">
                <Input
                  id={id}
                  name={name}
                  type={visible[name] ? "text" : "password"}
                  autoComplete={autocomplete}
                  value={form[name]}
                  onChange={(event) => {
                    const value = event.target.value;
                    setForm((previous) => ({ ...previous, [name]: value }));
                    setErrors((previous) => ({ ...previous, [name]: undefined, form: undefined, ...(name === "new" ? { confirm: undefined } : {}) }));
                  }}
                  className="pr-11 aria-invalid:border-red-600"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error || name === "new" || name === "confirm" && form.confirm ? `${id}-feedback` : undefined}
                  maxLength={name === "current" ? 6144 : 1024}
                  required
                  readOnly={saving}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="absolute right-0.5 top-1/2 -translate-y-1/2"
                  aria-label={t(account + (visible[name] ? "hide_field" : "show_field"), { field: t(account + label) })}
                  aria-controls={id}
                  onClick={() => setVisible((previous) => ({ ...previous, [name]: !previous[name] }))}
                  disabled={saving}
                >
                  {visible[name] ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
              {error ? <p id={`${id}-feedback`} role="alert" className="mt-1 text-sm text-red-800">{error}</p> : name === "new" ? (
                <p id={`${id}-feedback`} className={`mt-1 text-xs ${longEnough ? "text-green-800" : "text-gray-600"}`}>{t(account + "password_length")}</p>
              ) : name === "confirm" && form.confirm ? (
                <p id={`${id}-feedback`} aria-live="polite" className={`mt-1 text-xs ${matches ? "text-green-800" : "text-gray-600"}`}>
                  {t(account + (matches ? "password_change_match_correct_text" : "password_change_match_incorrect_text"))}
                </p>
              ) : null}
            </div>
          );
        })}
        {errors.form && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-2.5 text-sm text-red-800">{errors.form}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-4">
          <Button variant="outline" disabled={saving} onClick={close}>{t(account + "password_change_decline_text")}</Button>
          <Button type="submit" disabled={saving}>{t(account + (saving ? "password_change_loading_text" : "save_password"))}</Button>
        </div>
      </form>
    </RecordDialog>
  );
}

export default function AccountLayout() {
  const { userInfo, logout } = useAuth();
  const { t, i18n } = useTranslation(["admin", "translation"]);
  const [editing, setEditing] = useState(false);
  const activity = useAdminCatalogRead(catalogApi("auth/activity/"), { scope: ["account", "activity"] });
  const user = userInfo?.raw.user;
  if (!user) return <AdminPage><p>{t(account + "not_logged_in_text")}</p></AdminPage>;

  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" });
  const sessionTime = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" });
  const expiry = new Date(userInfo.raw.expire * 1000);

  return (
    <AdminPage>
      <AdminPageHeading title={t(account + "page_title")} description={t(account + "page_title_paragraph")} />
      <Profile user={user} memberSince={activity.data?.member_since} date={date} />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <RecentSignIns activity={activity} />
        <Card className="overflow-hidden" role="region" aria-labelledby="account-security">
          <AccountCardHeader icon={ShieldCheck} id="account-security" title={t(account + "security")} />
          <div className="divide-y divide-gray-100 px-4 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-gray-950">{t(account + "password")}</h3>
                <p className="mt-1 text-sm text-gray-600">{t(account + "password_sign_out_notice")}</p>
              </div>
              <Button variant="outline" onClick={() => setEditing(true)}><KeyRound aria-hidden="true" />{t(account + "password_change_text")}</Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-gray-950">{t(account + "current_session")}</h3>
                <p className="mt-1 text-sm text-gray-600">{t(account + "session_expires", { time: sessionTime.format(expiry) })}</p>
              </div>
              <Button variant="outline" onClick={() => logout()}><LogOut aria-hidden="true" />{t("header.logout")}</Button>
            </div>
          </div>
        </Card>
      </div>
      <Card className="mt-5 overflow-hidden" role="region" aria-labelledby="account-audit">
        <AccountCardHeader icon={Activity} id="account-audit" title={t("admin.audit.title")} />
        <AuditHistory endpoint={catalogApi("auth/audit/")} />
      </Card>
      {editing && <PasswordDialog onClose={() => setEditing(false)} />}
    </AdminPage>
  );
}
