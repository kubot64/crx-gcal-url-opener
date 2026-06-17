import React, { useLayoutEffect, useMemo, useState } from "react";
import ReactDOM from "react-dom/client";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AppBar } from "./components/AppBar";
import { Footer } from "./components/Footer";
import { UnauthorizedAlert } from "./components/UnauthorizedAlert";
import { EventTimelineItem } from "./components/EventTimelineItem";
import { useAuth } from "./hooks/useAuth";
import { useEvents } from "./hooks/useEvents";
import "./popup.css";

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function App() {
  const { isAuthenticated, signIn, signOut } = useAuth();
  const { events, refresh } = useEvents();
  const [mountedAt] = useState(Date.now());
  const todaysOrUpcomingEvents = useMemo(() => {
    return events
      .filter(
        (e) =>
          startOfDay(e.endsAt).getTime() >=
          startOfDay(new Date(mountedAt)).getTime()
      )
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  }, [mountedAt, events]);

  useLayoutEffect(() => {
    document
      .querySelector(".upcoming")
      ?.previousElementSibling?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
  }, [events]);

  return (
    <div className="app-shell">
      <AppBar
        isAuthenticated={isAuthenticated}
        onRefresh={refresh}
        onSignOut={signOut}
      />
      {isAuthenticated ? (
        <main className="main-content">
          <ol className="timeline">
            {todaysOrUpcomingEvents.map((event) => (
              <EventTimelineItem
                key={event.id}
                past={event.startsAt.getTime() < mountedAt}
                event={event}
              />
            ))}
          </ol>
        </main>
      ) : (
        <main className="main-content">
          <UnauthorizedAlert onSignIn={signIn} />
        </main>
      )}
      <Footer />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
