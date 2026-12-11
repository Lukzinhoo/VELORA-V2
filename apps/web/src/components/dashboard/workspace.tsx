"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import styles from "./workspace.module.css";
import AgendaPro from "./agenda-pro";
import {
  fetchWorkspace,
  peekWorkspace,
  clearWorkspaceCache,
} from "./workspace-cache";
import { useWorkspaceOwner } from "./workspace-context";

type Item = Record<string, unknown>;

type WorkspaceData = {
  accounts: Item[];
  categories: Item[];
  transactions: Item[];
  cards: Item[];
  budgets: Item[];
  goals: Item[];
  events: Item[];
  tasks: Item[];
  reminders: Item[];
  invoices: Item[];
  installments: Item[];
  settings: Item | null;
  profile: Item | null;
  summary: { balance: string; income: string; expense: string };
};

type Option = { value: string; label: string };

type Field = {
  name: string;
  label: string;
  type?: string;
  options?: Option[];
  optional?: boolean;
  value?: string;
};

const titles: Record<string, string> = {
  overview: "Visão geral",
  transacoes: "Transações",
  contas: "Minhas contas",
  cartoes: "Cartões de crédito",
  orcamentos: "Orçamentos",
  metas: "Metas financeiras",
  agenda: "Minha agenda",
  tarefas: "Minhas tarefas",
  configuracoes: "Configurações",
};

const types: Record<string, string> = {
  CHECKING: "Conta corrente",
  SAVINGS: "Poupança",
  CASH: "Dinheiro",
  INVESTMENT: "Investimentos",
  OTHER: "Outros",
  INCOME: "Receita",
  EXPENSE: "Despesa",
  PENDING: "Pendente",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
  URGENT: "Urgente",
  OPEN: "Aberta",
  CLOSED: "Fechada",
  PAID: "Paga",
  OVERDUE: "Vencida",
};

const options = (keys: string[]): Option[] =>
  keys.map(value => ({ value, label: types[value] ?? value }));

const money = (value: unknown) => {
  const raw = String(value ?? "0");
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) return "—";
  const whole = BigInt(match[2]).toLocaleString("pt-BR");
  return `${match[1]}R$ ${whole},${(match[3] ?? "").padEnd(2, "0")}`;
};

const label = (value: unknown) => types[String(value)] ?? String(value ?? "—");

const dateLabel = (value: unknown) =>
  value ? new Date(String(value)).toLocaleString("pt-BR") : "Sem prazo";

function recordName(value: unknown) {
  if (typeof value === "object" && value !== null && "name" in value) {
    return String(value.name);
  }
  return "—";
}

function Form({
  title,
  action,
  fields,
  submit,
  busy,
}: {
  title: string;
  action: string;
  fields: Field[];
  submit: (data: Item) => Promise<boolean>;
  busy: boolean;
}) {
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const values = new FormData(form);
    const payload: Item = { action };

    for (const field of fields) {
      const value = String(values.get(field.name) ?? "").trim();

      if (!value && field.optional) continue;

      payload[field.name] =
        field.type === "datetime-local"
          ? new Date(value).toISOString()
          : value;
    }

    if (await submit(payload)) form.reset();
  }

  return (
    <form className={styles.panel} onSubmit={handle}>
      <h2>{title}</h2>

      <div className={styles.formGrid}>
        {fields.map(field => (
          <label key={field.name}>
            {field.label}
            {field.options ? (
              <select name={field.name} required={!field.optional}>
                <option value="">Selecione</option>
                {field.options.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name={field.name}
                type={field.type ?? "text"}
                required={!field.optional}
                defaultValue={field.value}
                maxLength={200}
              />
            )}
          </label>
        ))}
      </div>

      <button disabled={busy} type="submit">
        {busy ? "Salvando..." : "Salvar"}
      </button>
    </form>
  );
}

function Records({
  title,
  items,
  render,
}: {
  title: string;
  items: Item[];
  render: (item: Item) => React.ReactNode;
}) {
  return (
    <section className={styles.panel}>
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className={styles.muted}>Nenhum registro encontrado.</p>
      ) : items.map(item => (
        <div className={styles.record} key={String(item.id)}>
          {render(item)}
        </div>
      ))}
    </section>
  );
}

export default function Workspace({ section }: { section: string }) {
  const ownerId = useWorkspaceOwner();

  const [data, setData] = useState<WorkspaceData | null>(
    () => peekWorkspace(ownerId) as WorkspaceData | null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lock = useRef(false);

  async function load() {
    const result = await fetchWorkspace(ownerId, true);
    setData(result as WorkspaceData);
  }

  useEffect(() => {
    let active = true;

    fetchWorkspace(ownerId)
      .then(result => {
        if (active) {
          setData(result as WorkspaceData);
        }
      })
      .catch(() => {
        if (active) {
          setError("Nao foi possivel carregar seus dados.");
        }
      });

    return () => {
      active = false;
    };
  }, [ownerId]);


  async function submit(payload: Item) {
    if (lock.current) return false;

    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "x-velora-client": "web",
        },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        clearWorkspaceCache();
        window.location.replace("/");
        return false;
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error?.message ?? "Operação não concluída.");
      }

      setNotice("Registro salvo com sucesso.");

      try {
        await load();
      } catch {
        setError("Registro salvo. Atualize a página para visualizar.");
      }

      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Falha na operação.");
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <div className={styles.workspace}>
        <h1>{titles[section]}</h1>
        <p role="status">{error || "Carregando seus dados..."}</p>
        {error && <button onClick={() => window.location.reload()}>Tentar novamente</button>}
      </div>
    );
  }

  const accountOptions = data.accounts.map(item => ({
    value: String(item.id), label: String(item.name),
  }));

  const categoryOptions = data.categories.map(item => ({
    value: String(item.id),
    label: `${item.name} — ${label(item.type)}`,
  }));

  const formProps = { submit, busy };

  return (
    <div className={styles.workspace}>
      {section !== "agenda" && (<header className={styles.heading}>
        <span>SEU ESPAÇO PESSOAL</span>
        <h1>{titles[section]}</h1>
        <p>Organize sua vida com o Velora.</p>
      </header>)}

      {error && <div role="alert" className={styles.error}>{error}</div>}
      {notice && <div role="status" className={styles.notice}>{notice}</div>}

      {section === "overview" && <>
        <div className={styles.metrics}>
          {[
            ["Saldo total", data.summary.balance],
            ["Receitas acumuladas", data.summary.income],
            ["Despesas acumuladas", data.summary.expense],
          ].map(([title, value]) => (
            <div className={styles.panel} key={title}>
              <p className={styles.muted}>{title}</p>
              <strong className={styles.amount}>{money(value)}</strong>
            </div>
          ))}
        </div>

        <div className={styles.twoColumns}>
          <Records title="Últimas transações" items={data.transactions.slice(0, 5)}
            render={item => <>
              <span>{String(item.description)}</span>
              <strong>{money(item.amount)}</strong>
            </>}
          />
          <Records title="Próximos compromissos"
            items={data.events.filter(item => new Date(String(item.endsAt)) >= new Date()).sort(
              (a,b) => String(a.startsAt).localeCompare(String(b.startsAt))
            ).slice(0, 5)}
            render={item => <>
              <span>{String(item.title)}</span>
              <small>{dateLabel(item.startsAt)}</small>
            </>}
          />
        </div>
      </>}

      {section === "contas" && <>
        <Form {...formProps} title="Nova conta" action="account" fields={[
          { name: "name", label: "Nome da conta" },
          { name: "type", label: "Tipo", options: options(["CHECKING","SAVINGS","CASH","INVESTMENT","OTHER"]) },
          { name: "initialBalance", label: "Saldo inicial (ex.: 1500.00)", value: "0.00" },
        ]}/>
        <Records title="Suas contas" items={data.accounts} render={item => <>
          <div><strong>{String(item.name)}</strong><p>{label(item.type)}</p></div>
          <strong className={styles.amount}>{money(item.balance)}</strong>
        </>}/>
      </>}

      {section === "transacoes" && <>
        <Form {...formProps} title="Nova transação" action="transaction" fields={[
          { name: "description", label: "Descrição" },
          { name: "type", label: "Tipo", options: options(["INCOME","EXPENSE"]) },
          { name: "accountId", label: "Conta", options: accountOptions },
          { name: "categoryId", label: "Categoria", options: categoryOptions, optional: true },
          { name: "amount", label: "Valor (ex.: 100.50)" },
          { name: "date", label: "Data", type: "datetime-local" },
        ]}/>
        <Form {...formProps} title="Nova categoria" action="category" fields={[
          { name: "name", label: "Nome" },
          { name: "type", label: "Tipo", options: options(["INCOME","EXPENSE"]) },
        ]}/>
        <Records title="Histórico de transações" items={data.transactions} render={item => <>
          <div>
            <strong>{String(item.description)}</strong>
            <p>{recordName(item.account)} · {label(item.type)} · {label(item.status)}</p>
            <small>{dateLabel(item.date)}</small>
          </div>
          <div>
            <strong>{money(item.amount)}</strong>
            {item.status !== "CANCELLED" &&
              <button disabled={busy} onClick={() => {
                if (window.confirm("Cancelar esta transação?")) {
                  void submit({ action: "cancelTransaction", id: item.id });
                }
              }}>Cancelar</button>
            }
          </div>
        </>}/>
      </>}

      {section === "cartoes" && <>
        <Form {...formProps} title="Novo cartão" action="card" fields={[
          { name: "name", label: "Nome do cartão" },
          { name: "creditLimit", label: "Limite (ex.: 3000.00)" },
          { name: "closingDay", label: "Dia de fechamento (1–28)", type: "number" },
          { name: "dueDay", label: "Dia de vencimento (1–28)", type: "number" },
        ]}/>
        <div className={styles.metrics}>
          {data.cards.map(item => (
            <div className={styles.creditCard} key={String(item.id)}>
              <small>VELORA CREDIT</small>
              <h2>{String(item.name)}</h2>
              <strong>{money(item.creditLimit)}</strong>
              <p>Limite cadastrado</p>
              <small>Fecha dia {String(item.closingDay)} · Vence dia {String(item.dueDay)}</small>
            </div>
          ))}
        </div>
        <Records title="Faturas cadastradas" items={data.invoices} render={item => <>
          <div><strong>{recordName(item.creditCard)}</strong><p>{label(item.status)} · {dateLabel(item.dueDate)}</p></div>
          <strong>{money(item.totalAmount)}</strong>
        </>}/>
        <Records title="Parcelamentos cadastrados" items={data.installments} render={item => <>
          <div><strong>{String(item.description)}</strong><p>{String(item.number)}/{String(item.total)}</p></div>
          <strong>{money(item.amount)}</strong>
        </>}/>
      </>}

      {section === "orcamentos" && <>
        <Form {...formProps} title="Definir orçamento mensal" action="budget" fields={[
          { name: "categoryId", label: "Categoria", options: data.categories.filter(item => item.type === "EXPENSE").map(item => ({
            value: String(item.id), label: String(item.name),
          })) },
          { name: "amount", label: "Limite mensal" },
          { name: "month", label: "Mês (1–12)", type: "number", value: String(new Date().getMonth()+1) },
          { name: "year", label: "Ano", type: "number", value: String(new Date().getFullYear()) },
        ]}/>
        <Records title="Meus orçamentos" items={data.budgets} render={item => <>
          <div>
            <strong>{recordName(item.category)}</strong>
            <p>{String(item.month)}/{String(item.year)}</p>
            <progress max={Number(item.amount)} value={Math.min(Number(item.spent), Number(item.amount))}/>
          </div>
          <div>{money(item.spent)} / {money(item.amount)}</div>
        </>}/>
      </>}

      {section === "metas" && <>
        <Form {...formProps} title="Nova meta" action="goal" fields={[
          { name: "name", label: "Objetivo" },
          { name: "targetAmount", label: "Valor desejado" },
          { name: "currentAmount", label: "Valor já reservado", value: "0.00" },
        ]}/>
        <Records title="Meus objetivos" items={data.goals} render={item => <>
          <div>
            <strong>{String(item.name)}</strong>
            <p>{money(item.currentAmount)} / {money(item.targetAmount)}</p>
            <progress max={Number(item.targetAmount)} value={Number(item.currentAmount)}/>
          </div>
          <button disabled={busy} onClick={() => {
            const value = window.prompt("Novo valor total reservado (ex.: 500.00)", String(item.currentAmount));
            if (value !== null) void submit({ action: "goalProgress", id: item.id, currentAmount: value });
          }}>Atualizar</button>
        </>}/>
      </>}

      
{section === "agenda" && (
  <AgendaPro
    events={data.events}
          cards={data.cards}
    reminders={data.reminders}
    busy={busy}
    submit={submit}
  />
)}


      {section === "tarefas" && <>
        <Form {...formProps} title="Nova tarefa" action="task" fields={[
          { name: "title", label: "Título" },
          { name: "priority", label: "Prioridade", options: options(["LOW","MEDIUM","HIGH","URGENT"]) },
          { name: "dueAt", label: "Prazo", type: "datetime-local", optional: true },
        ]}/>
        <Records title="Lista de tarefas" items={data.tasks} render={item => <>
          <div>
            <strong>{String(item.title)}</strong>
            <p>{label(item.priority)} · {dateLabel(item.dueAt)}</p>
          </div>
          <select disabled={busy} aria-label="Status da tarefa"
            value={String(item.status)}
            onChange={event => void submit({
              action: "taskStatus", id: item.id, status: event.target.value,
            })}>
            {options(["PENDING","IN_PROGRESS","COMPLETED","CANCELLED"]).map(option =>
              <option key={option.value} value={option.value}>{option.label}</option>
            )}
          </select>
        </>}/>
      </>}

      {section === "configuracoes" && (
        <form className={styles.panel} onSubmit={event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          void submit({
            action: "settings",
            name: String(values.get("name") ?? ""),
            notifications: values.has("notifications"),
            financialAlerts: values.has("financialAlerts"),
            agendaNotifications: values.has("agendaNotifications"),
          });
        }}>
          <h2>Meu perfil</h2>
          <label>Nome
            <input name="name" required minLength={2} maxLength={100}
              defaultValue={String(data.profile?.name ?? "")}/>
          </label>
          <label>E-mail
            <input readOnly value={String(data.profile?.email ?? "")}/>
          </label>
          <p>{data.profile?.emailVerified ? "E-mail verificado" : "E-mail ainda não verificado"}</p>
          <h2>Preferências de notificações</h2>
          {[
            ["notifications", "Notificações gerais"],
            ["financialAlerts", "Alertas financeiros"],
            ["agendaNotifications", "Alertas de agenda"],
          ].map(([key, title]) => (
            <label className={styles.check} key={key}>
              <input type="checkbox" name={key} defaultChecked={data.settings?.[key] !== false}/>
              {title}
            </label>
          ))}
          <button disabled={busy}>Salvar configurações</button>
        </form>
      )}
    </div>
  );
}