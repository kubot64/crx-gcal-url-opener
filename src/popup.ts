import { getAuthToken } from "./auth";
import { URL_PRIVACY_POLICY, PACKAGE_VERSION } from "./constants";
import googleSigninDarkNormal from "./images/btn_google_signin_dark_normal_web@2x.png";
import { ParsedEvent, PortableEvent } from "./types/Event";
import "./popup.css";

const root = document.getElementById("root");
const mountedAt = Date.now();
const language = chrome.i18n.getUILanguage();
const timeFormatter = new Intl.DateTimeFormat(language, {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

let isAuthenticated = false;
let events: ParsedEvent[] = [];

function t(key: string, substitutions?: string | string[]): string {
  return chrome.i18n.getMessage(key, substitutions);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseEvents(items: PortableEvent[]): ParsedEvent[] {
  return items.map((event) => ({
    ...event,
    startsAt: new Date(event.startsAt),
    endsAt: new Date(event.endsAt),
    startsIn: new Date(event.startsAt).getTime() - Date.now(),
    duration: new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime(),
  }));
}

function relativeDuration(duration: number): string {
  const mins = duration / 1000 / 60;
  if (Math.abs(mins) < 60) {
    return t("inNMinutes", [mins.toFixed(0)]);
  }
  if (Math.abs(mins) / 60 < 24) {
    return t("inNHours", [(mins / 60).toFixed(1)]);
  }
  return t("inNDays", [(mins / 60 / 24).toFixed(1)]);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
  options: {
    className?: string;
    text?: string;
    testId?: string;
    title?: string;
    ariaLabel?: string;
  } = {},
  children: Node[] = []
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tagName);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = options.text;
  if (options.testId) node.dataset.testid = options.testId;
  if (options.title) node.title = options.title;
  if (options.ariaLabel) node.setAttribute("aria-label", options.ariaLabel);
  node.append(...children);
  return node;
}

function renderAppBar(): HTMLElement {
  const title = el("h1", { className: "app-bar__title", text: t("appName") });
  const content = el("div", { className: "app-bar__content" }, [
    title,
    el("div", { className: "app-bar__actions" }),
  ]);

  if (isAuthenticated) {
    const refresh = el("button", {
      className: "icon-button",
      text: t("refresh"),
      title: t("refresh"),
      ariaLabel: t("refresh"),
      testId: "refresh-button",
    });
    refresh.addEventListener("click", refreshEvents);

    const signOut = el("button", {
      className: "icon-button",
      text: t("signOut"),
      title: t("signOut"),
      ariaLabel: t("signOut"),
      testId: "signout-button",
    });
    signOut.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({ type: "SignOutRequest" });
      isAuthenticated = false;
      events = [];
      render();
    });
    content.append(refresh, signOut);
  }

  return el("header", { className: "app-bar" }, [content]);
}

function renderUnauthorized(): HTMLElement {
  const message = el("p", { text: t("unAuthorized") });
  const image = document.createElement("img");
  image.src = chrome.runtime.getURL(googleSigninDarkNormal);
  image.height = 48;
  image.alt = "Sign in with Google";

  const button = el(
    "button",
    {
      className: "google-signin-button",
      testId: "signin-with-google-button",
    },
    [image]
  );
  button.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ type: "SignInRequest" });
    await loadAuthState();
  });

  return el(
    "section",
    { className: "alert alert--warning", testId: "unauthorized-warning" },
    [message, button]
  );
}

function renderTimelineItem(event: ParsedEvent): HTMLElement {
  const past = event.startsAt.getTime() < mountedAt;
  const time = el("div", { className: "timeline-item__time" }, [
    el("span", { text: timeFormatter.format(event.startsAt) }),
  ]);
  if (!past) {
    time.append(el("span", { text: relativeDuration(event.startsIn) }));
  }

  const marker = el("div", { className: "timeline-item__marker" }, [
    el("span", { className: "timeline-item__dot" }),
  ]);
  marker.setAttribute("aria-hidden", "true");

  const details = el("div", { className: "timeline-item__details" }, [
    el("p", { className: "timeline-item__title", text: event.title }),
    el("p", {
      className: "timeline-item__meta",
      text: `${timeFormatter.format(event.startsAt)}~${timeFormatter.format(
        event.endsAt
      )} (${(event.duration / 1000 / 60).toFixed(0)}m)`,
    }),
  ]);

  const link = el("a", {
    className: "open-link",
    text: "Open",
    ariaLabel: event.title,
  });
  link.href = event.url;
  link.target = "_blank";
  link.rel = "noreferrer";

  return el(
    "li",
    { className: `timeline-item ${past ? "timeline-item--past" : "upcoming"}` },
    [time, marker, el("div", { className: "timeline-item__content" }, [details, link])]
  );
}

function renderMain(): HTMLElement {
  if (!isAuthenticated) {
    return el("main", { className: "main-content" }, [renderUnauthorized()]);
  }

  const todayOrUpcomingEvents = events
    .filter(
      (event) =>
        startOfDay(event.endsAt).getTime() >= startOfDay(new Date(mountedAt)).getTime()
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  return el("main", { className: "main-content" }, [
    el("ol", { className: "timeline" }, todayOrUpcomingEvents.map(renderTimelineItem)),
  ]);
}

function renderFooter(): HTMLElement {
  const version = el("span", {
    text: t("version", [PACKAGE_VERSION]),
    testId: "app-version",
  });
  const link = el("a", { text: t("privacyPolicy") });
  link.href = URL_PRIVACY_POLICY;
  link.target = "_blank";
  link.rel = "noopener";

  const paragraph = el("p");
  paragraph.append(`© ${t("author")} | `, version, " | ", link);
  return el("footer", { className: "footer" }, [paragraph]);
}

function renderError(error: unknown) {
  if (!root) return;
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  root.replaceChildren(
    el("div", { className: "error-boundary" }, [
      el("pre", { className: "alert alert--error", text: message }),
    ])
  );
}

function render() {
  if (!root) return;
  root.replaceChildren(
    el("div", { className: "app-shell" }, [renderAppBar(), renderMain(), renderFooter()])
  );
  document
    .querySelector(".upcoming")
    ?.previousElementSibling?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
}

async function listReminders() {
  const reminders: PortableEvent[] = await chrome.runtime.sendMessage({
    type: "ListReminders",
  });
  events = parseEvents(reminders);
}

async function refreshEvents() {
  await chrome.runtime.sendMessage({ type: "RefreshRequest" });
  await listReminders();
  render();
}

async function loadAuthState() {
  try {
    await getAuthToken(false);
    isAuthenticated = true;
    await listReminders();
  } catch {
    isAuthenticated = false;
    events = [];
  }
  render();
}

loadAuthState().catch(renderError);
