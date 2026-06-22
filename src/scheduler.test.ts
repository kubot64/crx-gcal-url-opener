import { reconcile } from "./scheduler";
import { loadConfig } from "./config";
import type { CalendarAPIResponse } from "./calendar";
import type { ScheduledEvent } from "./storage";

function makeEvent(
  overrides: Partial<CalendarAPIResponse> & { id: string }
): CalendarAPIResponse {
  return {
    summary: "Meeting",
    status: "confirmed",
    start: { dateTime: "2024-12-01T10:00:00+09:00" },
    end: { dateTime: "2024-12-01T11:00:00+09:00" },
    hangoutLink: "https://meet.google.com/abc-defg-hij",
    ...overrides,
  };
}

describe("reconcile", () => {
  it("returns upsert patches for new events with meeting URLs", async () => {
    const config = await loadConfig();
    const result = reconcile(
      [makeEvent({ id: "e1" })],
      new Map(),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    expect(result.patches).toHaveLength(1);
    expect(result.patches[0]).toMatchObject({
      type: "upsert",
      id: "e1",
      event: {
        id: "e1",
        title: "Meeting",
        url: expect.stringContaining("meet.google.com"),
      },
    });
  });

  it("returns remove patches for declined events that have alarms", async () => {
    const config = await loadConfig();
    const event = makeEvent({
      id: "e1",
      attendees: [
        { email: "user@example.com", responseStatus: "declined" },
      ],
    });
    const result = reconcile(
      [event],
      new Map([["e1", { scheduledTime: Date.now() }]]),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    expect(result.patches).toEqual([{ type: "remove", id: "e1" }]);
  });

  it("skips events without meeting URLs", async () => {
    const config = await loadConfig();
    const event: CalendarAPIResponse = {
      id: "e1",
      summary: "Lunch",
      status: "confirmed",
      start: { dateTime: "2024-12-01T12:00:00+09:00" },
      end: { dateTime: "2024-12-01T13:00:00+09:00" },
    };
    const result = reconcile(
      [event],
      new Map(),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    expect(result.patches).toHaveLength(0);
  });

  it("skips unchanged alarms (no patch emitted)", async () => {
    const config = await loadConfig();
    const event = makeEvent({ id: "e1" });
    const alarmTime =
      new Date("2024-12-01T10:00:00+09:00").getTime() - config.offset;

    const existingEvents = new Map<string, ScheduledEvent>([
      [
        "e1",
        {
          id: "e1",
          title: "Meeting",
          startsAt: "2024-12-01T10:00:00+09:00",
          endsAt: "2024-12-01T11:00:00+09:00",
          url: "https://meet.google.com/abc-defg-hij?authuser=user%40example.com",
        },
      ],
    ]);

    const result = reconcile(
      [event],
      new Map([["e1", { scheduledTime: alarmTime }]]),
      new Set(),
      existingEvents,
      "user@example.com",
      config
    );

    expect(result.patches).toHaveLength(0);
  });

  it("returns upsert when alarm time differs from event start", async () => {
    const config = await loadConfig();
    const event = makeEvent({ id: "e1" });

    const result = reconcile(
      [event],
      new Map([["e1", { scheduledTime: 0 }]]),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    expect(result.patches).toHaveLength(1);
    expect(result.patches[0]).toMatchObject({ type: "upsert", id: "e1" });
  });

  it("adds authuser param to Google Meet URLs", async () => {
    const config = await loadConfig();
    const event = makeEvent({
      id: "e1",
      hangoutLink: "https://meet.google.com/abc-defg-hij",
    });

    const result = reconcile(
      [event],
      new Map(),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    const patch = result.patches[0];
    expect(patch.type).toBe("upsert");
    if (patch.type === "upsert") {
      const url = new URL(patch.event.url);
      expect(url.searchParams.get("authuser")).toBe("user@example.com");
    }
  });

  it("does not add authuser to non-Meet URLs", async () => {
    const config = await loadConfig();
    const event = makeEvent({
      id: "e1",
      hangoutLink: undefined,
      description: "https://us02web.zoom.us/j/123456",
    });

    const result = reconcile(
      [event],
      new Map(),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    const patch = result.patches[0];
    if (patch.type === "upsert") {
      expect(patch.event.url).toBe("https://us02web.zoom.us/j/123456");
    }
  });

  it("sets resetOpened to false for new events", async () => {
    const config = await loadConfig();
    const result = reconcile(
      [makeEvent({ id: "e1" })],
      new Map(),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    const patch = result.patches[0];
    if (patch.type === "upsert") {
      expect(patch.resetOpened).toBe(false);
    }
  });

  it("sets resetOpened to true when event start time changes", async () => {
    const config = await loadConfig();
    const event = makeEvent({
      id: "e1",
      start: { dateTime: "2024-12-01T11:00:00+09:00" },
    });
    const existingEvents = new Map<string, ScheduledEvent>([
      [
        "e1",
        {
          id: "e1",
          title: "Meeting",
          startsAt: "2024-12-01T10:00:00+09:00",
          endsAt: "2024-12-01T11:00:00+09:00",
          url: "https://meet.google.com/abc-defg-hij",
        },
      ],
    ]);

    const result = reconcile(
      [event],
      new Map(),
      new Set(["e1"]),
      existingEvents,
      "user@example.com",
      config
    );

    const patch = result.patches[0];
    if (patch.type === "upsert") {
      expect(patch.resetOpened).toBe(true);
    }
  });

  it("sets resetOpened to true when event URL changes", async () => {
    const config = await loadConfig();
    const event = makeEvent({
      id: "e1",
      hangoutLink: undefined,
      description: "https://us02web.zoom.us/j/999",
    });
    const existingEvents = new Map<string, ScheduledEvent>([
      [
        "e1",
        {
          id: "e1",
          title: "Meeting",
          startsAt: "2024-12-01T10:00:00+09:00",
          endsAt: "2024-12-01T11:00:00+09:00",
          url: "https://meet.google.com/abc-defg-hij",
        },
      ],
    ]);

    const result = reconcile(
      [event],
      new Map(),
      new Set(["e1"]),
      existingEvents,
      "user@example.com",
      config
    );

    const patch = result.patches[0];
    if (patch.type === "upsert") {
      expect(patch.resetOpened).toBe(true);
    }
  });

  it("does not set resetOpened when event is not in openedIds", async () => {
    const config = await loadConfig();
    const event = makeEvent({
      id: "e1",
      start: { dateTime: "2024-12-01T11:00:00+09:00" },
    });
    const existingEvents = new Map<string, ScheduledEvent>([
      [
        "e1",
        {
          id: "e1",
          title: "Meeting",
          startsAt: "2024-12-01T10:00:00+09:00",
          endsAt: "2024-12-01T11:00:00+09:00",
          url: "https://meet.google.com/abc-defg-hij",
        },
      ],
    ]);

    const result = reconcile(
      [event],
      new Map(),
      new Set(),
      existingEvents,
      "user@example.com",
      config
    );

    const patch = result.patches[0];
    if (patch.type === "upsert") {
      expect(patch.resetOpened).toBe(false);
    }
  });

  it("emits upsert when URL changes but alarm time is unchanged", async () => {
    const config = await loadConfig();
    const event = makeEvent({ id: "e1" });
    const alarmTime =
      new Date("2024-12-01T10:00:00+09:00").getTime() - config.offset;

    const existingEvents = new Map<string, ScheduledEvent>([
      [
        "e1",
        {
          id: "e1",
          title: "Meeting",
          startsAt: "2024-12-01T10:00:00+09:00",
          endsAt: "2024-12-01T11:00:00+09:00",
          url: "https://us02web.zoom.us/j/old-link",
        },
      ],
    ]);

    const result = reconcile(
      [event],
      new Map([["e1", { scheduledTime: alarmTime }]]),
      new Set(),
      existingEvents,
      "user@example.com",
      config
    );

    expect(result.patches).toHaveLength(1);
    expect(result.patches[0]).toMatchObject({ type: "upsert", id: "e1" });
  });

  it("emits remove when event loses its meeting URL", async () => {
    const config = await loadConfig();
    const event: CalendarAPIResponse = {
      id: "e1",
      summary: "Meeting",
      status: "confirmed",
      start: { dateTime: "2024-12-01T10:00:00+09:00" },
      end: { dateTime: "2024-12-01T11:00:00+09:00" },
    };

    const result = reconcile(
      [event],
      new Map([["e1", { scheduledTime: Date.now() }]]),
      new Set(),
      new Map(),
      "user@example.com",
      config
    );

    expect(result.patches).toEqual([{ type: "remove", id: "e1" }]);
  });

  describe("badgeCount", () => {
    it("counts upcoming events for today", async () => {
      const config = await loadConfig();
      const now = new Date();
      const laterToday = new Date(now);
      laterToday.setHours(now.getHours() + 1);

      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);

      const pastToday = new Date(now);
      pastToday.setHours(now.getHours() - 1);

      const events = [
        makeEvent({
          id: "upcoming-today",
          start: { dateTime: laterToday.toISOString() },
          end: {
            dateTime: new Date(
              laterToday.getTime() + 3600000
            ).toISOString(),
          },
        }),
        makeEvent({
          id: "tomorrow",
          start: { dateTime: tomorrow.toISOString() },
          end: {
            dateTime: new Date(
              tomorrow.getTime() + 3600000
            ).toISOString(),
          },
        }),
        makeEvent({
          id: "past-today",
          start: { dateTime: pastToday.toISOString() },
          end: {
            dateTime: new Date(
              pastToday.getTime() + 3600000
            ).toISOString(),
          },
        }),
      ];

      const result = reconcile(
        events,
        new Map(),
        new Set(),
        new Map(),
        "user@example.com",
        config
      );

      expect(result.badgeCount).toBe(1);
    });
  });
});
