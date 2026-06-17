import {
  getAllEvents,
  isOpened,
  markAsOpened,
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

  it("keeps the opened flag when upserting an unchanged event", async () => {
    const event = {
      id: "event-id",
      title: "Daily standup",
      startsAt: "2024-11-29T10:00:00+09:00",
      endsAt: "2024-11-29T10:30:00+09:00",
      url: "https://meet.google.com/xxx-yyyy-zzz",
    };

    await upsertEvent(event.id, event);
    await markAsOpened(event.id);
    await upsertEvent(event.id, event);

    await expect(isOpened(event.id)).resolves.toBe(true);
  });

  it("resets the opened flag when the event start time changes", async () => {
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

    await expect(isOpened(event.id)).resolves.toBe(false);
    await expect(getAllEvents()).resolves.toEqual(
      new Map([
        [
          event.id,
          {
            ...event,
            startsAt: "2024-11-29T11:00:00+09:00",
          },
        ],
      ])
    );
  });

  it("resets the opened flag when the event URL changes", async () => {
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
      url: "https://zoom.us/j/123",
    });

    await expect(isOpened(event.id)).resolves.toBe(false);
  });
});
