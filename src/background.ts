import { getAuthToken, getProfileUserInfo } from "./auth";
import { listAllEvents } from "./calendar";
import { loadConfig } from "./config";
import { reconcile } from "./scheduler";
import {
  clearAllEvents,
  getAllEvents,
  getAllOpenedIds,
  getEvent,
  isOpened,
  markAsOpened,
  removeEvent,
  resetOpened,
  upsertEvent,
} from "./storage";

type IncomingMessage =
  | { type: "ListAccountRequest" }
  | { type: "SignInRequest" }
  | { type: "SignOutRequest" }
  | { type: "RefreshRequest" }
  | { type: "ListReminders" };

const Alarms = {
  refetch: "CRX_GCAL_REFRESH",
};

let loading = Promise.resolve();

async function dispatch(message: IncomingMessage) {
  switch (message.type) {
    case "SignInRequest":
      await getProfileUserInfo();
      loading = startWatching();
      return;
    case "SignOutRequest": {
      const token = await getAuthToken();
      await Promise.all([
        fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`),
        new Promise<void>((resolve) =>
          chrome.identity.removeCachedAuthToken({ token }, resolve)
        ),
        new Promise<void>((resolve) =>
          chrome.identity.clearAllCachedAuthTokens(resolve)
        ),
        chrome.alarms.clearAll(),
        clearAllEvents(),
      ]);
      return;
    }
    case "RefreshRequest":
      return loading.then(() => startWatching());
    case "ListReminders": {
      return [...(await getAllEvents()).values()];
    }
    default:
      throw new Error(`Unrecognized type: ${JSON.stringify(message)}`);
  }
}

async function startWatching() {
  const [accessToken, user, config] = await Promise.all([
    getAuthToken(),
    getProfileUserInfo(),
    loadConfig(),
    chrome.action.setBadgeText({ text: "-" }),
  ]);
  const [allEvents, currentAlarms, openedIds, existingEvents] =
    await Promise.all([
      listAllEvents(accessToken, "primary"),
      chrome.alarms
        .getAll()
        .then((alarms) => new Map(alarms.map((a) => [a.name, a]))),
      getAllOpenedIds(),
      getAllEvents(),
    ]);

  const { patches, badgeCount } = reconcile(
    allEvents,
    currentAlarms,
    openedIds,
    existingEvents,
    user.email,
    config
  );

  await chrome.action.setBadgeText({ text: String(badgeCount) });

  for (const patch of patches) {
    switch (patch.type) {
      case "upsert": {
        const hasExisting = currentAlarms.has(patch.id);
        await Promise.all([
          hasExisting
            ? chrome.alarms.clear(patch.id).then(() =>
                chrome.alarms.create(patch.id, { when: patch.when })
              )
            : chrome.alarms.create(patch.id, { when: patch.when }),
          upsertEvent(patch.id, patch.event),
          patch.resetOpened ? resetOpened(patch.id) : Promise.resolve(),
        ]);
        break;
      }
      case "remove": {
        await Promise.all([
          chrome.alarms.clear(patch.id),
          removeEvent(patch.id),
        ]);
        break;
      }
    }
  }
}

async function init() {
  const [config, authToken] = await Promise.all([
    loadConfig(),
    getAuthToken(false),
  ]);
  if (authToken) {
    loading = startWatching();
  }
  await chrome.alarms.create(Alarms.refetch, {
    periodInMinutes: config.pollInterval,
  });
}

chrome.runtime.onMessage.addListener((message, _sender, callback) => {
  dispatch(message).then(callback, callback);
  return true;
});
chrome.alarms.onAlarm.addListener(async (alarm) => {
  switch (alarm.name) {
    case Alarms.refetch: {
      loading = startWatching();
      return;
    }
    default: {
      const event = await getEvent(alarm.name);
      if (
        !event ||
        (await isOpened(alarm.name)) ||
        new Date(event.startsAt).getTime() < Date.now()
      ) {
        return;
      }
      await markAsOpened(alarm.name);
      const tab = await chrome.tabs.create({ url: event.url });
      await chrome.windows.update(tab.windowId, {
        focused: true,
        drawAttention: true,
      });
    }
  }
});

init();
