import { useI18n } from "../hooks/useI18n";
import googleSigninDarkNormal from "../images/btn_google_signin_dark_normal_web@2x.png";

type Props = {
  onSignIn: () => void;
};

export function UnauthorizedAlert(props: Props) {
  const { onSignIn } = props;
  const { t } = useI18n();

  return (
    <section className="alert alert--warning" data-testid="unauthorized-warning">
      <p>{t("unAuthorized")}</p>
      <button
        className="google-signin-button"
        onClick={onSignIn}
        data-testid="signin-with-google-button"
      >
        <img
          src={chrome.runtime.getURL(googleSigninDarkNormal)}
          height="48"
          alt="Sign in with Google"
        />
      </button>
    </section>
  );
}
