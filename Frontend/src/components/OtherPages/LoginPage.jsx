import { useState, useRef, useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";

// Components
import LoginForm from "../OtherComponents/LoginForm";
import LanguageSelector from "../OtherComponents/LanguageSelector";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";

// Services and Utilities
import { authService } from "../../services/authService";
import { RateLimiter } from "../../utils/rateLimiter";
import { validateLoginForm, securityUtils } from "../../utils/security";
import { getErrorMessage, getRateLimitErrorMessage } from "../../utils/errorHandler";

export default function LoginLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const formRef = useRef(null);
  const mounted = useRef(false);
  const pendingRequest = useRef(false);
  const [rateLimiter] = useState(() => new RateLimiter());
  const [remainingTime, setRemainingTime] = useState(() => rateLimiter.getRemainingTime());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const isBlocked = remainingTime > 0;

  // Cancel an active request and clear the password when leaving the page.
  useEffect(() => {
    const form = formRef.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      authService.cleanup();
      securityUtils.clearSensitiveData(form);
    };
  }, []);

  // Update the retry message and restore the button when the cooldown ends.
  useEffect(() => {
    if (!isBlocked) return;
    const timer = window.setInterval(() => setRemainingTime(rateLimiter.getRemainingTime()), 1000);
    return () => window.clearInterval(timer);
  }, [isBlocked, rateLimiter]);

  const handleFieldChange = (event) => {
    const { name } = event.currentTarget;
    setValidationErrors((previous) => previous[name] ? { ...previous, [name]: undefined } : previous);
    setError(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (pendingRequest.current) return;

    setSubmitted(true);
    setError(null);
    const blockedMinutes = rateLimiter.getRemainingTime();
    setRemainingTime(blockedMinutes);
    if (blockedMinutes) return;

    // Normalize the username while preserving the original password.
    const form = event.currentTarget;
    const fields = new FormData(form);
    const username = fields.get("username")?.trim();
    const password = fields.get("password");
    const errors = validateLoginForm(username, password);
    setValidationErrors(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      form.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    pendingRequest.current = true;
    setIsLoading(true);
    try {
      await authService.login(username, password);
      if (!mounted.current) return;
      securityUtils.clearSensitiveData(form);
      rateLimiter.clear();

      // Return to the requested dashboard page after a direct visit.
      const returnTo = location.state?.returnTo;
      const dashboardPath = /^\/admin(?:[/?#]|$)/.test(returnTo || "") ? returnTo : "/admin/dashboard/";
      navigate(dashboardPath, { replace: true });
    } catch (requestError) {
      if (!mounted.current) return;
      rateLimiter.recordAttempt();
      const minutes = rateLimiter.getRemainingTime();
      setRemainingTime(minutes);
      if (!minutes) setError(requestError);
      securityUtils.clearSensitiveData(form);
      form.elements.namedItem("password")?.focus();
    } finally {
      pendingRequest.current = false;
      if (mounted.current) setIsLoading(false);
    }
  };

  const alert = isBlocked ? getRateLimitErrorMessage(remainingTime, t) : error ? getErrorMessage(error, t) : null;

  return (
    <section aria-labelledby="login-title" className="grid min-h-dvh place-items-center bg-gray-50 px-4 pt-5 pb-18 sm:px-6 sm:py-12">
      <Card className="grid w-full max-w-md overflow-hidden shadow-lg md:max-w-5xl md:grid-cols-[1fr_28rem]">
        {/* Catalog artwork */}
        <div aria-hidden="true" className="relative hidden border-r border-gray-200 bg-gray-900 md:block">
          <img
            src="/goldfren_motorcycle_gray.png"
            alt=""
            width="1600"
            height="800"
            className="absolute inset-0 h-full w-full object-cover object-[57%_center]"
          />
        </div>

        <div className="min-w-0 px-5 py-5 sm:px-9 sm:py-9">
          <Link to="/" className="inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600">
            <img src="/logo/goldfren-logo.svg" alt="GoldFren" width="144" height="40" className="h-9 w-36 object-contain object-left" />
          </Link>
          <h1 id="login-title" className="mt-5 text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">
            {t("login_screen.title")}
          </h1>

          <LoginForm
            formRef={formRef}
            onSubmit={handleSubmit}
            onFieldChange={handleFieldChange}
            isLoading={isLoading}
            isBlocked={isBlocked}
            error={alert}
            notice={!submitted && !alert ? location.state?.message : null}
            validationErrors={validationErrors}
          />

          <Button asChild variant="outline" className="mt-3 h-11 w-full">
            <Link to="/"><ArrowLeft aria-hidden="true" />{t("login_screen.back_button")}</Link>
          </Button>

          <LanguageSelector />
        </div>
      </Card>
    </section>
  );
}
