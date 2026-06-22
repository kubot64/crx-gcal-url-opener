import type { CalendarAPIResponse } from "./calendar";
import { willParticipate } from "./calendar";
import type { Config } from "./config";
import type { ScheduledEvent } from "./storage";

export type Patch =
  | { type: "upsert"; id: string; when: number; event: ScheduledEvent; resetOpened: boolean }
  | { type: "remove"; id: string };

export function reconcile(
  allEvents: CalendarAPIResponse[],
  currentAlarms: Map<string, { scheduledTime: number }>,
  openedIds: Set<string>,
  existingEvents: Map<string, ScheduledEvent>,
  email: string,
  config: Config
): { patches: Patch[]; badgeCount: number } {
  const patches: Patch[] = [];
  const now = Date.now();
  const today = new Date();
  let badgeCount = 0;

  for (const event of allEvents) {
    const extracted = config.extractValidUrl(event);
    const participates = willParticipate(event, email);

    if (extracted && participates) {
      const startDate = new Date(event.start.dateTime);
      const startTime = startDate.getTime();
      const alarmTime = startTime - config.offset;

      if (isSameDay(startDate, today) && startTime > now) {
        badgeCount++;
      }

      let url = extracted.url;
      if (extracted.rule.provider === "Google Meet") {
        const tmp = new URL(url);
        tmp.searchParams.set("authuser", email);
        url = tmp.toString();
      }

      const scheduledEvent: ScheduledEvent = {
        id: event.id,
        title: event.summary,
        startsAt: event.start.dateTime,
        endsAt: event.end.dateTime,
        url,
      };

      const prev = existingEvents.get(event.id);
      const existingAlarm = currentAlarms.get(event.id);
      const alarmUnchanged = existingAlarm && existingAlarm.scheduledTime === alarmTime;
      const eventUnchanged = prev && prev.startsAt === scheduledEvent.startsAt && prev.url === scheduledEvent.url;

      if (alarmUnchanged && eventUnchanged) {
        continue;
      }

      const resetOpened =
        openedIds.has(event.id) &&
        !!prev &&
        (prev.startsAt !== scheduledEvent.startsAt || prev.url !== scheduledEvent.url);

      patches.push({
        type: "upsert",
        id: event.id,
        when: alarmTime,
        event: scheduledEvent,
        resetOpened,
      });
    } else if (currentAlarms.has(event.id)) {
      patches.push({ type: "remove", id: event.id });
    }
  }

  return { patches, badgeCount };
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
