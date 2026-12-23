"use client";

import { useState, type Ref } from "react";
import { formatSummaryAsText, NOT_SPECIFIED } from "@/lib/format";
import type { MeetingSummary } from "@/lib/schema";
import type { RequestState } from "./MeetingApp";

interface Props {
  ref: Ref<HTMLElement>;
  state: RequestState;
  isStale: boolean;
  onRetry: () => void;
}

export function ResultPanel({ ref, state, isStale, onRetry }: Props) {
  // Короткое сообщение для программ экранного доступа.
  const announcement = {
    idle: "",
    loading: "Формируем резюме…",
    success: "Резюме готово.",
    error: "",
  }[state.status];

  return (
    <section ref={ref} className="panel result" aria-labelledby="result-title" aria-busy={state.status === "loading"}>
      <div className="panel-head">
        <h2 id="result-title">Результат</h2>
        {/* key сбрасывает надпись «Скопировано» для нового результата */}
        {state.status === "success" && <CopyButton key={state.source} result={state.result} />}
      </div>

      <p className="visually-hidden" role="status">
        {announcement}
      </p>

      {state.status === "idle" && (
        <p className="placeholder">Здесь появятся краткие итоги встречи и задачи с ответственными и сроками.</p>
      )}

      {state.status === "loading" && (
        <div className="loading">
          <p>Анализируем встречу. Обычно это занимает несколько секунд.</p>
          <div className="skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      )}

      {state.status === "error" && (
        <div className="error-box" role="alert">
          <h3>Не получилось сформировать резюме</h3>
          <p>{state.message}</p>
          <p className="note">Ваш текст сохранён.</p>
          <button type="button" className="button button-secondary" onClick={onRetry}>
            Повторить
          </button>
        </div>
      )}

      {state.status === "success" && (
        <>
          {isStale && <p className="stale">Текст изменён. Этот результат относится к прежней версии.</p>}
          <SummaryView result={state.result} />
        </>
      )}
    </section>
  );
}

function SummaryView({ result }: { result: MeetingSummary }) {
  return (
    <>
      <div className="block">
        <h3>Резюме</h3>
        <p className="summary-text">{result.summary}</p>
      </div>

      <div className="block">
        <h3>Задачи{result.tasks.length > 0 && <span className="count"> {result.tasks.length}</span>}</h3>
        {result.tasks.length === 0 ? (
          <p className="placeholder">В этой встрече задач не найдено.</p>
        ) : (
          <ol className="tasks">
            {result.tasks.map((task, index) => (
              <li key={index}>
                <p>{task.description}</p>
                <dl>
                  <Detail label="Ответственный" value={task.assignee} />
                  <Detail label="Срок" value={task.deadline} />
                </dl>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt>{label}:</dt>
      <dd className={value ? undefined : "missing"}>{value ?? NOT_SPECIFIED}</dd>
    </div>
  );
}

function CopyButton({ result }: { result: MeetingSummary }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(formatSummaryAsText(result));
      setStatus("copied");
    } catch {
      // Браузер может запретить доступ к буферу обмена.
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2500);
  }

  const label = { idle: "Копировать", copied: "Скопировано", failed: "Не удалось скопировать" }[status];

  return (
    <button type="button" className="button button-secondary" onClick={copy} aria-live="polite">
      {label}
    </button>
  );
}
