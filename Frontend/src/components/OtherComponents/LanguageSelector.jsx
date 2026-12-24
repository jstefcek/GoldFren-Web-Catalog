import { useTranslation } from "react-i18next";
import { Button } from "../ui/shadcn/button";

import { supportedLanguages } from "../../localization/supportedLanguages";
import { cn } from "../../utils/cn";

export default function LanguageSelector({ className }) {
  const { t, i18n } = useTranslation();

  return (
    <div role="group" aria-label={t("selectLanguage")} className={cn("mt-5 grid grid-cols-3 gap-1.5 border-t border-gray-200 pt-4 sm:mt-6 sm:gap-2", className)}>
      {supportedLanguages.map(({ code, name, flagIcon }) => {
        const selected = i18n.resolvedLanguage === code;
        return (
          <Button
            key={code}
            variant="outline"
            size="sm"
            lang={code}
            aria-pressed={selected}
            onClick={() => i18n.changeLanguage(code)}
            className="gap-1 px-1 text-xs aria-pressed:border-red-200 aria-pressed:bg-red-50 aria-pressed:text-red-800 sm:gap-2 sm:px-3 sm:text-sm"
          >
            <img src={flagIcon} alt="" className="size-4" />
            {name}
          </Button>
        );
      })}
    </div>
  );
}
