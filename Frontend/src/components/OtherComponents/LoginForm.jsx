import { useState } from "react";
import { CircleAlert, Eye, EyeOff, Info, LoaderCircle, LockKeyhole, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/shadcn/button";
import { Input } from "../ui/shadcn/input";

const inputClass = "h-11 pl-10 aria-invalid:border-red-600";
const iconClass = "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-500";

export default function LoginForm({
  formRef, onSubmit, onFieldChange, isLoading, isBlocked, error, notice, validationErrors,
}) {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const { username, password } = validationErrors;

  return (
    <form
      ref={formRef}
      method="post"
      onSubmit={(event) => {
        setShowPassword(false);
        onSubmit(event);
      }}
      className="mt-5 space-y-3 sm:mt-6 sm:space-y-4"
      aria-labelledby="login-title"
      aria-busy={isLoading || undefined}
      autoComplete="on"
      noValidate
    >
      {notice && (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {notice}
        </p>
      )}

      {/* Username input field */}
      <div>
        <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-gray-900">{t("login_screen.username")}</label>
        <div className="relative">
          <UserRound aria-hidden="true" className={iconClass} />
          <Input
            id="username"
            name="username"
            type="text"
            className={inputClass}
            placeholder={t("login_screen.username_placeholder")}
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            required
            readOnly={isLoading}
            aria-invalid={Boolean(username)}
            aria-describedby={username ? "username-error" : undefined}
            onChange={onFieldChange}
          />
        </div>
        {username && <p id="username-error" role="alert" className="mt-1.5 text-sm text-red-800">{t(username)}</p>}
      </div>

      {/* Password input field */}
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-900">{t("login_screen.password")}</label>
        <div className="relative">
          <LockKeyhole aria-hidden="true" className={iconClass} />
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            className={`${inputClass} pr-12`}
            placeholder={t("login_screen.password_placeholder")}
            autoComplete="current-password"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            required
            readOnly={isLoading}
            aria-invalid={Boolean(password)}
            aria-describedby={password ? "password-error" : undefined}
            onChange={onFieldChange}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-0.5 right-0.5"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={t(showPassword ? "datagrid.hide_password" : "datagrid.show_password")}
            aria-controls="password"
            disabled={isLoading}
          >
            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
        {password && <p id="password-error" role="alert" className="mt-1.5 text-sm text-red-800">{t(password)}</p>}
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-900">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <Button type="submit" disabled={isLoading || isBlocked} className="h-11 w-full font-semibold">
        {isLoading && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
        {t(isLoading ? "login_screen.login_loading" : "login_screen.login_button")}
      </Button>
    </form>
  );
}
