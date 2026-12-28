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
  languageKey,
  type Language,
  type Locale,
} from "./locale";

const locales = { de: getLocale("de"), en: getLocale("en") };

function savedLanguage(): Language {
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
  const [language, choose] = useState(savedLanguage);
  const locale = locales[language];
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.title = locale.text.appTitle;
  }, [language, locale]);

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
