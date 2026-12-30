import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import {
  defaultLanguage,
  getLocale,
  isLanguage,
  type Language,
  type Locale,
} from "./locale";

import { useEnvironment } from "../ui/EnvironmentProvider";

const locales = { de: getLocale("de"), en: getLocale("en") };

function savedLanguage(languageKey: string): Language {
  try {
    const saved = localStorage.getItem(languageKey);
    if (isLanguage(saved)) return saved;
  } catch {
    // The preference may be unavailable in the current browsing context.
  }
  return defaultLanguage;
}

const LanguageContext = createContext<
  Locale & {
    language: Language;
    setLanguage: (language: Language) => void;
  }
>({ ...locales.de, language: defaultLanguage, setLanguage: () => {} });

export function useLocale() {
  return useContext(LanguageContext);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { environment } = useEnvironment();
  const { languageKey } = environment;
  const [language, choose] = useState(() => savedLanguage(languageKey));
  const locale = locales[language];
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.title =
      (environment.name === "test" ? "TEST · " : "") + locale.text.appTitle;
  }, [language, locale, environment.name]);

  function setLanguage(next: Language) {
    choose(next);
    try {
      localStorage.setItem(languageKey, next);
    } catch {
      // The selected language still applies for this session.
    }
  }

  return (
    <LanguageContext.Provider value={{ ...locale, language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}
