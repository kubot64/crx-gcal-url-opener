import { useI18n } from "../hooks/useI18n";
import { ParsedEvent } from "../types/Event";
import { useCallback } from "react";

type Props = {
  past: boolean;
  event: ParsedEvent;
};

export function EventTimelineItem(props: Props) {
  const { past, event } = props;
  const { t, timeFormatter } = useI18n();

  const relativeDuration = useCallback(
    (duration: number) => {
      const mins = duration / 1000 / 60;
      if (Math.abs(mins) < 60) {
        return t("inNMinutes", [mins.toFixed(0)]);
      }
      if (Math.abs(mins) / 60 < 24) {
        return t("inNHours", [(mins / 60).toFixed(1)]);
      }
      return t("inNDays", [(mins / 60 / 24).toFixed(1)]);
    },
    [t]
  );

  return (
    <li className={`timeline-item ${past ? "timeline-item--past" : "upcoming"}`}>
      <div className="timeline-item__time">
        <span>{timeFormatter.format(event.startsAt)}</span>
        {!past && <span>{relativeDuration(event.startsIn)}</span>}
      </div>
      <div className="timeline-item__marker" aria-hidden="true">
        <span className="timeline-item__dot" />
      </div>
      <div className="timeline-item__content">
        <div className="timeline-item__details">
          <p className="timeline-item__title">{event.title}</p>
          <p className="timeline-item__meta">
            {timeFormatter.format(event.startsAt)}~
            {timeFormatter.format(event.endsAt)} (
            {(event.duration / 1000 / 60).toFixed(0)}
            m)
          </p>
        </div>
        <a
          className="open-link"
          href={event.url}
          target="_blank"
          rel="noreferrer"
          aria-label={event.title}
        >
          Open
        </a>
      </div>
    </li>
  );
}
