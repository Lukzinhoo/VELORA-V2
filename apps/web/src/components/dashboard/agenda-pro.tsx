"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import styles from "./agenda-pro.module.css";

type Item = Record<string, unknown>;
type View = "month" | "week" | "day";
type Filter = "all" | "event" | "reminder" | "card";
type EventType = "event" | "reminder";

type Entry = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  location: string;
  type: EventType | "card";
};

type Props = {
  events: Item[];
  cards: Item[];
  reminders: Item[];
  busy: boolean;
  submit: (payload: Item) => Promise<boolean>;
};

const TIMEZONE = "America/Recife";

const MONTHS = [
  "Janeiro", "Fevereiro", "Março",
  "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro",
  "Outubro", "Novembro", "Dezembro",
];

const WEEKDAYS = [
  "DOM", "SEG", "TER", "QUA",
  "QUI", "SEX", "SÁB",
];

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

  const part = (name: string) =>
    parts.find(item => item.type === name)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

// VELORA_CARD_AGENDA_V1

function cardEntriesFor(
  cards: Item[],
  key: string,
): Entry[] {
  const date = calendarDate(key);
  const day = date.getUTCDate();

  const lastDay = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();

  return cards.flatMap((card): Entry[] => {
    if (card.active === false) return [];

    const dueDay = Number(card.dueDay);

    if (
      !Number.isInteger(dueDay) ||
      dueDay < 1 ||
      dueDay > 31
    ) {
      return [];
    }

    if (day !== Math.min(dueDay, lastDay)) {
      return [];
    }

    const created = parseDate(card.createdAt);

    if (created && key < dateKey(created)) {
      return [];
    }

    const start = new Date(
      `${key}T00:00:00-03:00`,
    );

    return [{
      id: `card-${String(card.id)}-${key}`,
      title: `Vencimento - ${String(card.name ?? "Cartão")}`,
      start,
      end: start,
      location: "",
      type: "card",
    }];
  });
}

function calendarDate(key: string) {
  return new Date(`${key}T12:00:00Z`);
}

function utcKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(key: string, days: number) {
  const date = calendarDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return utcKey(date);
}

function parseDate(value: unknown) {
  if (typeof value !== "string") return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function fullDate(key: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(calendarDate(key));
}

function toISO(value: string) {
  const date = new Date(`${value}:00-03:00`);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Data inválida.");
  }

  return date.toISOString();
}

function Icon({
  name,
  size = 20,
}: {
  name: string;
  size?: number;
}) {
  const paths: Record<string, string> = {
    calendar:
      "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    bell:
      "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
    clock:
      "M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
    plus: "M12 5v14M5 12h14",
    left: "m15 18-6-6 6-6",
    right: "m9 18 6-6-6-6",
    close: "m6 6 12 12M18 6 6 18",
    location:
      "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] ?? paths.calendar}/>
    </svg>
  );
}

export default function AgendaPro({
  events,
  cards,
  reminders,
  busy,
  submit,
}: Props) {
  const [today, setToday] = useState("");
  const [selected, setSelected] = useState("");
  const [view, setView] = useState<View>("month");
  const [filter, setFilter] = useState<Filter>("all");

  const [modal, setModal] = useState(false);
  const [type, setType] = useState<EventType>("event");
  const [formDate, setFormDate] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const submitLock = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const key = dateKey(new Date());

      setToday(key);
      setSelected(key);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const element = dialog.current;

    if (!element) return;

    if (modal && !element.open) {
      element.showModal();
    } else if (!modal && element.open) {
      element.close();
    }
  }, [modal]);

  const entries = useMemo(() => {
    const result: Entry[] = [];

    for (const event of events) {
      const start = parseDate(event.startsAt);
      const end = parseDate(event.endsAt);

      if (!start || !end) continue;

      result.push({
        id: String(event.id),
        title: String(event.title ?? "Compromisso"),
        start,
        end,
        location: String(event.location ?? ""),
        type: "event",
      });
    }

    for (const reminder of reminders) {
      const start = parseDate(reminder.remindAt);

      if (!start || reminder.active === false) continue;

      result.push({
        id: String(reminder.id),
        title: String(reminder.title ?? "Lembrete"),
        start,
        end: start,
        location: "",
        type: "reminder",
      });
    }

    return result.sort(
      (a, b) => a.start.getTime() - b.start.getTime(),
    );
  }, [events, reminders]);

  if (!selected) {
    return (
      <div className={styles.loading} role="status">
        Preparando sua agenda...
      </div>
    );
  }

  const selectedDate = calendarDate(selected);
  const year = selectedDate.getUTCFullYear();
  const month = selectedDate.getUTCMonth();

  const first = utcKey(
    new Date(Date.UTC(year, month, 1)),
  );

  const last = utcKey(
    new Date(Date.UTC(year, month + 1, 0)),
  );

  function entriesFor(key: string) {
    const cardEntries =
      filter === "all" || filter === "card"
        ? cardEntriesFor(cards, key)
        : [];

    const personalEntries = entries.filter(entry => {
      if (filter !== "all" && entry.type !== filter) {
        return false;
      }

      const start = dateKey(entry.start);

      if (entry.type === "reminder") {
        return key === start;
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
    return [...cardEntries, ...personalEntries];
  }

  const monthEntries = entries.filter(entry =>
    dateKey(entry.start) <= last &&
    dateKey(entry.end) >= first,
  );

  const stats = [
    {
      title: "Compromissos",
      value: monthEntries.filter(
        item => item.type === "event",
      ).length,
      icon: "calendar",
      color: styles.green,
    },
    {
      title: "Lembretes",
      value: monthEntries.filter(
        item => item.type === "reminder",
      ).length,
      icon: "bell",
      color: styles.amber,
    },
    {
      title: "Registros futuros",
      value: entries.filter(
        item => dateKey(item.start) >= today,
      ).length,
      icon: "clock",
      color: styles.blue,
    },
  ];

  const offset = calendarDate(first).getUTCDay();

  const daysInMonth = calendarDate(last).getUTCDate();

  const monthCells =
    Math.ceil((offset + daysInMonth) / 7) * 7;

  const monthStart = addDays(first, -offset);

  const weekStart = addDays(
    selected,
    -selectedDate.getUTCDay(),
  );

  const cells = view === "month"
    ? Array.from(
        { length: monthCells },
        (_, index) => addDays(monthStart, index),
      )
    : view === "week"
      ? Array.from(
          { length: 7 },
          (_, index) => addDays(weekStart, index),
        )
      : [selected];

  function move(direction: number) {
    if (view === "day") {
      setSelected(addDays(selected, direction));
      return;
    }

    if (view === "week") {
      setSelected(addDays(selected, direction * 7));
      return;
    }

    setSelected(
      utcKey(
        new Date(
          Date.UTC(year, month + direction, 1),
        ),
      ),
    );
  }

  function openModal(key = selected) {
    setFormDate(key);
    setType("event");
    setError("");
    setModal(true);
  }

  function closeModal() {
    if (submitLock.current) return;

    setModal(false);
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitLock.current || busy) return;

    submitLock.current = true;
    setSaving(true);
    setError("");

    try {
      const form = new FormData(event.currentTarget);

      const title = String(
        form.get("title") ?? "",
      ).trim();

      if (title.length < 2) {
        throw new Error("Informe um título válido.");
      }

      const start = toISO(
        String(form.get("start") ?? ""),
      );

      let payload: Item;

      if (type === "event") {
        const end = toISO(
          String(form.get("end") ?? ""),
        );

        if (new Date(end) <= new Date(start)) {
          throw new Error(
            "O horário final deve ser posterior ao inicial.",
          );
        }

        const location = String(
          form.get("location") ?? "",
        ).trim();

        payload = {
          action: "event",
          title,
          startsAt: start,
          endsAt: end,
          ...(location ? { location } : {}),
        };
      } else {
        payload = {
          action: "reminder",
          title,
          remindAt: start,
        };
      }

      const success = await submit(payload);

      if (!success) {
        throw new Error(
          "Não foi possível salvar. Verifique os dados.",
        );
      }

      setSelected(dateKey(new Date(start)));
      setModal(false);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Falha ao salvar.",
      );
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  }

  const selectedEntries = entriesFor(selected);

  return (
    <section className={styles.agenda}>

      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>
            VELORA / PRODUTIVIDADE
          </span>

          <h1>Minha agenda</h1>
          <p>Seu tempo, sob controle.</p>
        </div>

        <button
          type="button"
          className={styles.primary}
          onClick={() => openModal()}
        >
          <Icon name="plus" size={18}/>
          Novo evento
        </button>
      </header>

      <div className={styles.stats}>
        {stats.map(stat => (
          <article
            key={stat.title}
            className={styles.stat}
          >
            <div className={styles.statTop}>
              <span>{stat.title}</span>

              <span className={stat.color}>
                <Icon name={stat.icon}/>
              </span>
            </div>

            <strong>
              {String(stat.value).padStart(2, "0")}
            </strong>

            <small>
              {stat.icon === "clock"
                ? "A partir de hoje"
                : "Neste mês"}
            </small>
          </article>
        ))}
      </div>

      <div className={styles.calendar}>

        <div className={styles.toolbar}>
          <div className={styles.monthNavigation}>

            <button
              type="button"
              className={styles.iconButton}
              aria-label="Período anterior"
              onClick={() => move(-1)}
            >
              <Icon name="left"/>
            </button>

            <h2>
              {view === "day"
                ? fullDate(selected)
                : `${MONTHS[month]} ${year}`}
            </h2>

            <button
              type="button"
              className={styles.iconButton}
              aria-label="Próximo período"
              onClick={() => move(1)}
            >
              <Icon name="right"/>
            </button>

          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                const key = dateKey(new Date());
                setToday(key);
                setSelected(key);
              }}
            >
              Hoje
            </button>

            <div className={styles.segmented}>
              {([
                ["month", "Mês"],
                ["week", "Semana"],
                ["day", "Dia"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  className={
                    view === value ? styles.active : ""
                  }
                  onClick={() => setView(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.filters}>
          {([
            ["all", "Todos"],
            ["event", "Compromissos"],
            ["reminder", "Lembretes"],
            ["card", "Cartões"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              className={
                filter === value
                  ? styles.filterActive
                  : ""
              }
              onClick={() => setFilter(value)}
            >
              {value !== "all" && (
                <i className={
                  value === "event"
                    ? styles.eventDot
                    : value === "card"
                      ? styles.cardDot
                      : styles.reminderDot
                }/>
              )}

              {label}
            </button>
          ))}
        </div>

        {view !== "day" ? (
          <div className={styles.calendarScroll}>
            <div className={[
              styles.grid,
              view === "week" ? styles.weekGrid : "",
            ].join(" ")}>

              {WEEKDAYS.map(label => (
                <div
                  key={label}
                  className={styles.weekday}
                >
                  {label}
                </div>
              ))}

              {cells.map(key => {
                const date = calendarDate(key);
                const items = entriesFor(key);

                return (
                  <div
                    key={key}
                    className={[
                      styles.cell,
                      key === selected
                        ? styles.selectedCell
                        : "",
                      date.getUTCMonth() !== month
                        ? styles.outside
                        : "",
                    ].join(" ")}
                  >
                    <div className={styles.cellHeader}>

                      <button
                        type="button"
                        className={[
                          styles.dateNumber,
                          key === today
                            ? styles.today
                            : "",
                        ].join(" ")}
                        aria-label={fullDate(key)}
                        aria-pressed={key === selected}
                        onClick={() => setSelected(key)}
                      >
                        {date.getUTCDate()}
                      </button>

                      <button
                        type="button"
                        className={styles.addDay}
                        aria-label={
                          `Adicionar evento em ${fullDate(key)}`
                        }
                        onClick={() => openModal(key)}
                      >
                        <Icon name="plus" size={14}/>
                      </button>

                    </div>

                    <button
                      type="button"
                      className={styles.cellBody}
                      aria-label={
                        `${fullDate(key)}, ${items.length} registros`
                      }
                      onClick={() => setSelected(key)}
                    >
                      {items.slice(
                        0,
                        view === "week" ? 8 : 3,
                      ).map(item => (
                        <span
                          key={`${item.type}-${item.id}`}
                          className={
                            item.type === "event"
                              ? styles.eventChip
                              : item.type === "card" ? styles.cardChip : styles.reminderChip
                          }
                        >
                          <i/>

                          <span>
                            {item.type === "card" ? "" : timeFormatter.format(item.start)}
                            {" "}{item.title}
                          </span>
                        </span>
                      ))}

                      {items.length >
                        (view === "week" ? 8 : 3) && (
                        <small className={styles.more}>
                          +{items.length -
                            (view === "week" ? 8 : 3)}
                          {" "}registros
                        </small>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={styles.dayView}>
            {Array.from(
              { length: 24 },
              (_, hour) => {
                const label =
                  String(hour).padStart(2, "0");

                const items = selectedEntries.filter(
                  item => {
                    const start = new Date(
                      `${selected}T${label}:00:00-03:00`,
                    );

                    const end = new Date(
                      start.getTime() + 3600000,
                    );

                    return item.type === "card" ? hour === 0 : item.type === "reminder"
                      ? item.start >= start &&
                        item.start < end
                      : item.start < end &&
                        item.end > start;
                  },
                );

                return (
                  <div
                    key={hour}
                    className={styles.hourRow}
                  >
                    <span>{label}:00</span>

                    <div className={styles.hourEvents}>
                      {items.map(item => (
                        <div
                          key={`${item.type}-${item.id}`}
                          className={
                            item.type === "event"
                              ? styles.eventChip
                              : item.type === "card" ? styles.cardChip : styles.reminderChip
                          }
                        >
                          {item.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              },
            )}
          </div>
        )}
      </div>

      <section className={styles.details}>
        <div className={styles.detailsHeader}>
          <div>
            <h3>{fullDate(selected)}</h3>
            <p>
              {selectedEntries.length} registro(s)
              {" "}para este dia
            </p>
          </div>

          <button
            type="button"
            className={styles.secondary}
            onClick={() => openModal()}
          >
            <Icon name="plus" size={16}/>
            Adicionar
          </button>
        </div>

        {selectedEntries.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>
              <Icon name="calendar" size={30}/>
            </div>

            <strong>Seu dia está livre</strong>

            <p>
              Nenhum registro encontrado
              para esta data e filtro.
            </p>

            <button
              type="button"
              className={styles.textButton}
              onClick={() => openModal()}
            >
              Criar um compromisso
            </button>
          </div>
        ) : (
          <div className={styles.timeline}>
            {selectedEntries.map(item => (
              <article
                key={`${item.type}-${item.id}`}
                className={styles.timelineItem}
              >
                <div className={styles.time}>
                  <strong>
                    {item.type === "card" ? "Dia todo" : dateKey(item.start) === selected
                      ? timeFormatter.format(item.start)
                      : "00:00"}
                  </strong>

                  {item.type === "event" && (
                    <small>
                      {dateKey(item.end) === selected
                        ? timeFormatter.format(item.end)
                        : "24:00"}
                    </small>
                  )}
                </div>

                <div className={
                  item.type === "event"
                    ? styles.eventBar
                    : item.type === "card" ? styles.cardBar : styles.reminderBar
                }/>

                <div className={styles.timelineInfo}>
                  <strong>{item.title}</strong>

                  <small>
                    {item.type === "event"
                      ? "Compromisso"
                      : item.type === "card" ? "Vencimento de cartão" : "Lembrete"}
                  </small>

                  {item.location && (
                    <span className={styles.location}>
                      <Icon name="location" size={14}/>
                      {item.location}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <dialog
        ref={dialog}
        className={styles.dialog}
        onCancel={event => {
          event.preventDefault();
          closeModal();
        }}
        aria-labelledby="agenda-modal-title"
      >
        {modal && (
          <form
            className={styles.modal}
            onSubmit={save}
          >
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.eyebrow}>
                  ORGANIZE SEU TEMPO
                </span>

                <h2 id="agenda-modal-title">
                  Novo evento
                </h2>
              </div>

              <button
                type="button"
                className={styles.iconButton}
                aria-label="Fechar"
                disabled={saving}
                onClick={closeModal}
              >
                <Icon name="close"/>
              </button>
            </div>

            <div className={styles.typeSelector}>
              <button
                type="button"
                aria-pressed={type === "event"}
                className={
                  type === "event" ? styles.active : ""
                }
                onClick={() => setType("event")}
              >
                <Icon name="calendar" size={18}/>
                Compromisso
              </button>

              <button
                type="button"
                aria-pressed={type === "reminder"}
                className={
                  type === "reminder" ? styles.active : ""
                }
                onClick={() => setType("reminder")}
              >
                <Icon name="bell" size={18}/>
                Lembrete
              </button>
            </div>

            <label>
              Título
              <input
                name="title"
                placeholder="Ex.: Reunião de trabalho"
                minLength={2}
                maxLength={200}
                required
              />
            </label>

            <label>
              {type === "event"
                ? "Data e horário inicial"
                : "Data e horário do lembrete"}

              <input
                name="start"
                type="datetime-local"
                defaultValue={`${formDate}T09:00`}
                required
              />
            </label>

            {type === "event" && (
              <>
                <label>
                  Data e horário final
                  <input
                    name="end"
                    type="datetime-local"
                    defaultValue={`${formDate}T10:00`}
                    required
                  />
                </label>

                <label>
                  Local (opcional)
                  <input
                    name="location"
                    placeholder="Ex.: Escritório"
                    maxLength={200}
                  />
                </label>
              </>
            )}

            <small className={styles.timezone}>
              Horário de Recife (UTC−03:00)
            </small>

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.secondary}
                onClick={closeModal}
                disabled={saving}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className={styles.primary}
                disabled={busy || saving}
              >
                {saving ? "Salvando..." : "Salvar evento"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}