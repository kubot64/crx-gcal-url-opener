import { listAllEvents } from "./calendar";

describe("Calendar", () => {
  describe("listAllEvents", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("follows nextPageToken until all pages are fetched", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          json: () =>
            Promise.resolve({
              items: [
                {
                  id: "first",
                  summary: "First event",
                  status: "confirmed",
                  start: { dateTime: "2024-11-29T10:00:00+09:00" },
                  end: { dateTime: "2024-11-29T11:00:00+09:00" },
                },
              ],
              nextPageToken: "next-page",
            }),
        })
        .mockResolvedValueOnce({
          json: () =>
            Promise.resolve({
              items: [
                {
                  id: "second",
                  summary: "Second event",
                  status: "confirmed",
                  start: { dateTime: "2024-11-29T12:00:00+09:00" },
                  end: { dateTime: "2024-11-29T13:00:00+09:00" },
                },
              ],
            }),
        });
      vi.stubGlobal("fetch", fetchMock);

      await expect(listAllEvents("token", "primary")).resolves.toMatchObject([
        { id: "first" },
        { id: "second" },
      ]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(
        new URL(fetchMock.mock.calls[0][0]).searchParams.get("pageToken")
      ).toBeNull();
      expect(
        new URL(fetchMock.mock.calls[1][0]).searchParams.get("pageToken")
      ).toBe("next-page");
    });
  });
});
