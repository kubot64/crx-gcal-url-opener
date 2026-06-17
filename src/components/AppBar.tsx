import { useI18n } from "../hooks/useI18n";

type Props = {
  isAuthenticated: boolean;
  onRefresh: () => void;
  onSignOut: () => void;
};

export function AppBar(props: Props) {
  const { isAuthenticated, onRefresh, onSignOut } = props;
  const { t } = useI18n();

  return (
    <header className="app-bar">
      <div className="app-bar__content">
        <h1 className="app-bar__title">{t("appName")}</h1>
        <div className="app-bar__actions" />
        {isAuthenticated ? (
          <>
            <button
              className="icon-button"
              onClick={onRefresh}
              title={t("refresh")}
              aria-label={t("refresh")}
              data-testid="refresh-button"
            >
              Refresh
            </button>
            <button
              className="icon-button"
              onClick={onSignOut}
              title={t("signOut")}
              aria-label={t("signOut")}
              data-testid="signout-button"
            >
              Sign out
            </button>
          </>
        ) : null}
      </div>
    </header>
  );
}
