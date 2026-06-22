import {
  getAllEvents,
  isOpened,
  markAsOpened,
  resetOpened,
  upsertEvent,
} from "./storage";

describe("Storage", () => {
  let store: Record<string, string>;

  beforeEach(() => {
    store = {};
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: vi.fn((keys: string[]) =>
            Promise.resolve(
              Object.fromEntries(keys.map((key) => [key, store[key]]))
            )
          ),
          set: vi.fn((values: Record<string, string>) => {
            Object.assign(store, values);
            return Promise.resolve();
          }),
          remove: vi.fn((keys: string[]) => {
            keys.forEach((key) => delete store[key]);
            return Promise.resolve();
          }),
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("upserts and retrieves events", async () => {
    const event = {
      id: "event-id",
      title: "Daily standup",
      startsAt: "2024-11-29T10:00:00+09:00",
      endsAt: "2024-11-29T10:30:00+09:00",
      url: "https://meet.google.com/xxx-yyyy-zzz",
    };

    await upsertEvent(event.id, event);
    const all = await getAllEvents();
    expect(all.get("event-id")).toEqual(event);
  });

  it("does not touch opened flags on upsert", async () => {
    const event = {
      id: "event-id",
      title: "Daily standup",
      startsAt: "2024-11-29T10:00:00+09:00",
      endsAt: "2024-11-29T10:30:00+09:00",
      url: "https://meet.google.com/xxx-yyyy-zzz",
    };

    await upsertEvent(event.id, event);
    await markAsOpened(event.id);
    await upsertEvent(event.id, {
      ...event,
      startsAt: "2024-11-29T11:00:00+09:00",
    });

    await expect(isOpened(event.id)).resolves.toBe(true);
  });

  it("marks an event as opened", async () => {
    await markAsOpened("event-id");
    await expect(isOpened("event-id")).resolves.toBe(true);
  });

  it("resets an event's opened flag", async () => {
    await markAsOpened("event-id");
    await resetOpened("event-id");
    await expect(isOpened("event-id")).resolves.toBe(false);
  });
});
