"use client";

import { useEffect, useState } from "react";
import styles from "./agenda-calendar.module.css";

type Item = Record<string, unknown>;

type CalendarEntry = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  location: string;
  type: "event" | "reminder";
};

const MONTHS = [
  "Janeiro", "Fevereiro", "Março",
  "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro",
  "Outubro", "Novembro", "Dezembro",
];

const WEEKDAYS = [
  "Dom", "Seg", "Ter", "Qua",
  "Qui", "Sex", "Sáb",
];

const TIMEZONE = "America/Recife";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
});

function dateKey(date: Date) {
  const parts = dateFormatter.formatToParts(date);

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function calendarKey(
  year: number,
  month: number,
  day: number,
) {
  return [
    String(year),
    String(month + 1).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

function parseDate(value: unknown) {
  if (typeof value !== "string") return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function buildEntries(
  events: Item[],
  reminders: Item[],
): CalendarEntry[] {
  const entries: CalendarEntry[] = [];

  for (const item of events) {
    const start = parseDate(item.startsAt);
    const end = parseDate(item.endsAt);

    if (!start || !end) continue;

    entries.push({
      id: String(item.id),
      title: String(item.title ?? "Compromisso"),
      start,
      end,
      location: String(item.location ?? ""),
      type: "event",
    });
  }

  for (const item of reminders) {
    const start = parseDate(item.remindAt);

    if (!start || item.active === false) continue;

    entries.push({
      id: String(item.id),
      title: String(item.title ?? "Lembrete"),
      start,
      end: start,
      location: "",
      type: "reminder",
    });
  }

  return entries.sort(
    (a, b) => a.start.getTime() - b.start.getTime(),
  );
}

export default function AgendaCalendar({
  events,
  reminders,
}: {
  events: Item[];
  reminders: Item[];
}) {
  const [today, setToday] = useState("");
  const [view, setView] = useState<{
    year: number;
    month: number;
    day: number;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const key = dateKey(new Date());

      const [year, month, day] =
        key.split("-").map(Number);

      setToday(key);
      setView({ year, month: month - 1, day });
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  if (!view) {
    return (
      <section className={styles.calendar}>
        <p role="status">Carregando calendário...</p>
      </section>
    );
  }

  const { year, month, day } = view;

  const entries = buildEntries(events, reminders);

  const offset = new Date(
    Date.UTC(year, month, 1),
  ).getUTCDay();

  const daysInMonth = new Date(
    Date.UTC(year, month + 1, 0),
  ).getUTCDate();

  const totalCells =
    Math.ceil((offset + daysInMonth) / 7) * 7;

  const selectedKey = calendarKey(year, month, day);

  function entriesFor(key: string) {
    return entries.filter(entry => {
      const start = dateKey(entry.start);

      if (entry.type === "reminder") {
        return start === key;
      }

      const end = dateKey(
        new Date(
          Math.max(
            entry.start.getTime(),
            entry.end.getTime() - 1,
          ),
        ),
      );

      return key >= start && key <= end;
    });
  }

  const selectedEntries = entriesFor(selectedKey);

  function moveMonth(direction: number) {
    setView(previous => {
      if (!previous) return previous;

      const date = new Date(
        Date.UTC(
          previous.year,
          previous.month + direction,
          1,
        ),
      );

      return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth(),
        day: 1,
      };
    });
  }

  function goToday() {
    const key = dateKey(new Date());
    const [y, m, d] = key.split("-").map(Number);

    setToday(key);
    setView({ year: y, month: m - 1, day: d });
  }

  return (
    <section className={styles.calendar}>
      <div className={styles.toolbar}>
        <div>
          <span className={styles.eyebrow}>
            CALENDÁRIO PESSOAL
          </span>

          <h2>{MONTHS[month]} {year}</h2>
        </div>

        <div className={styles.controls}>
          <button
            type="button"
            onClick={goToday}
          >
            Hoje
          </button>

          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => moveMonth(-1)}
          >
            ‹
          </button>

          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => moveMonth(1)}
          >
            ›
          </button>
        </div>
      </div>

      <div className={styles.legend}>
        <span>
          <i className={styles.eventDot}/>
          Compromissos
        </span>

        <span>
          <i className={styles.reminderDot}/>
          Lembretes
        </span>
      </div>

      <div className={styles.grid}>
        {WEEKDAYS.map(label => (
          <div
            key={label}
            className={styles.weekday}
          >
            {label}
          </div>
        ))}

        {Array.from(
          { length: totalCells },
          (_, index) => {
            const number = index - offset + 1;

            if (
              number < 1 ||
              number > daysInMonth
            ) {
              return (
                <div
                  key={`empty-${index}`}
                  className={styles.empty}
                  aria-hidden="true"
                />
              );
            }

            const key = calendarKey(
              year, month, number,
            );

            const items = entriesFor(key);
            const selected = number === day;

            return (
              <button
                key={key}
                type="button"
                aria-pressed={selected}
                aria-current={
                  key === today ? "date" : undefined
                }
                aria-label={
                  `${number} de ${MONTHS[month]}, ` +
                  `${items.length} registros`
                }
                className={[
                  styles.day,
                  selected ? styles.selected : "",
                  key === today ? styles.today : "",
                ].join(" ")}
                onClick={() =>
                  setView({ year, month, day: number })
                }
              >
                <span className={styles.number}>
                  {number}
                </span>

                <div className={styles.dayEvents}>
                  {items.slice(0, 2).map(item => (
                    <span
                      key={`${item.type}-${item.id}`}
                      className={
                        item.type === "event"
                          ? styles.eventChip
                          : styles.reminderChip
                      }
                    >
                      <i/>
                      <span>{item.title}</span>
                    </span>
                  ))}

                  {items.length > 2 && (
                    <small className={styles.more}>
                      +{items.length - 2}
                    </small>
                  )}
                </div>
              </button>
            );
          },
        )}
      </div>

      <div className={styles.details}>
        <div className={styles.detailsHeader}>
          <h3>{day} de {MONTHS[month]}</h3>

          <span>
            {selectedEntries.length} registro(s)
          </span>
        </div>

        {selectedEntries.length === 0 ? (
          <div className={styles.noEvents}>
            <span>Nenhum compromisso neste dia.</span>
            <small>
              Use os formulários abaixo para
              adicionar um novo registro.
            </small>
          </div>
        ) : (
          <div className={styles.records}>
            {selectedEntries.map(item => (
              <article
                key={`${item.type}-${item.id}`}
                className={styles.record}
              >
                <div
                  className={
                    item.type === "event"
                      ? styles.eventBar
                      : styles.reminderBar
                  }
                />

                <div className={styles.recordInfo}>
                  <strong>{item.title}</strong>

                  <span>
                    {dateKey(item.start) === selectedKey
                      ? timeFormatter.format(item.start)
                      : "Em andamento"}

                    {item.type === "event" &&
                      dateKey(item.end) === selectedKey &&
                      ` - ${timeFormatter.format(item.end)}`}
                  </span>

                  {item.location && (
                    <small>{item.location}</small>
                  )}
                </div>

                <span className={styles.recordType}>
                  {item.type === "event"
                    ? "Compromisso"
                    : "Lembrete"}
                </span>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}