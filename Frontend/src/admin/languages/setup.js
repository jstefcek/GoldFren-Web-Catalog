import i18n from "../../localization/language_setup";
import cs from "./cz.json";
import de from "./de.json";
import en from "./en.json";

// Register dashboard translations only when the admin routes load.
for (const [language, resources] of Object.entries({ cs, de, en })) {
  i18n.addResourceBundle(language, "admin", resources);
}
