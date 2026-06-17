import { URL_PRIVACY_POLICY, PACKAGE_VERSION } from "../constants";
import { useI18n } from "../hooks/useI18n";

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="footer">
      <p>
        &copy; {t("author")} |{" "}
        <span data-testid="app-version">{t("version", [PACKAGE_VERSION])}</span>{" "}
        |{" "}
        <a href={URL_PRIVACY_POLICY} target="_blank" rel="noopener">
          {t("privacyPolicy")}
        </a>
      </p>
    </footer>
  );
}
