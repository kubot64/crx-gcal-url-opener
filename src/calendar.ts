type ConferenceEntryPoint = {
  entryPointType: string;
  uri: string;
};

type ConferenceData = {
  entryPoints?: ConferenceEntryPoint[];
};

export type CalendarAPIResponse = {
  id: string;
  summary: string;
  status: string;
  attendees?: { email: string; responseStatus: string }[];
  start: {
    dateTime: string;
  };
  end: {
    dateTime: string;
  };
  hangoutLink?: string;
  description?: string;
  conferenceData?: ConferenceData;
};

type CalendarEventsResponse = {
  items: CalendarAPIResponse[];
  nextPageToken?: string;
};

const HOST = `https://www.googleapis.com/calendar/v3`;

export async function listAllEvents(
  accessToken: string,
  email: string
): Promise<CalendarAPIResponse[]> {
  const allEvents = [];
  let pageToken = null;
  while (1) {
    const res = await listEvents(accessToken, email, pageToken);
    allEvents.push(...res.items);
    if (!res.nextPageToken) {
      break;
    }
    pageToken = res.nextPageToken;
  }
  return allEvents.filter((e) => {
    return e.start?.dateTime && e.end?.dateTime;
  });
}

export function willParticipate(
  event: CalendarAPIResponse,
  selfEmail: string
): boolean {
  return !!(
    event.status !== "cancelled" &&
    event.attendees?.find((a: any) => a.email === selfEmail)?.responseStatus !==
      "declined"
  );
}

async function listEvents(
  accessToken: string,
  email: string,
  pageToken?: string | null
): Promise<CalendarEventsResponse> {
  const url = new URL(`${HOST}/calendars/${encodeURIComponent(email)}/events`);
  url.searchParams.set("showDeleted", "true");
  url.searchParams.set("maxResults", "2500");
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  const today = new Date();
  url.searchParams.set(
    "timeMin",
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    ).toISOString()
  );
  url.searchParams.set(
    "timeMax",
    new Date(Date.now() + 1000 * 60 * 60 * 24 * 3).toISOString()
  );
  if (pageToken) {
    url.searchParams.set("pageToken", pageToken);
  }
  return request(accessToken, url);
}

function request(
  accessToken: string,
  url: URL,
  method: "GET" | "POST" = "GET",
  body: any = null
) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  if (body) {
    headers["Content-Type"] = "application/json";
  }
  return fetch(url.toString(), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }).then((res) => res.json());
}
