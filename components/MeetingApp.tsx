"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { requestSummary } from "@/lib/api";
import { DEMO_TRANSCRIPT } from "@/lib/demo";
import { MAX_TRANSCRIPT_LENGTH, type MeetingSummary } from "@/lib/schema";
import { ResultPanel } from "./ResultPanel";

// Интерфейс всегда находится ровно в одном из четырёх состояний.
export type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; result: MeetingSummary; source: string }
  | { status: "error"; message: string };

export function MeetingApp() {
  const [transcript, setTranscript] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [state, setState] = useState<RequestState>({ status: "idle" });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  // ref меняется сразу, а не после перерисовки: защищает от двойного клика.
  const busyRef = useRef(false);

  const isLoading = state.status === "loading";
  const isTooLong = transcript.length > MAX_TRANSCRIPT_LENGTH;
  const isStale = state.status === "success" && state.source !== transcript;

  async function submit() {
    if (busyRef.current) return;

    // Проверка до отправки: пустой текст и одни пробелы на сервер не уходят.
    if (!transcript.trim()) {
      showInputError("Вставьте текст расшифровки встречи.");
      return;
    }
    if (isTooLong) {
      showInputError(`Сократите текст до ${formatNumber(MAX_TRANSCRIPT_LENGTH)} символов.`);
      return;
    }

    busyRef.current = true;
    setInputError(null);
    setState({ status: "loading" });
    // На телефоне результат находится ниже формы — прокручиваем к нему.
    if (window.matchMedia("(max-width: 899px)").matches) {
      resultRef.current?.scrollIntoView({ block: "start" });
    }

    try {
      const result = await requestSummary(transcript);
      setState({ status: "success", result, source: transcript });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Что-то пошло не так.";
      setState({ status: "error", message });
    } finally {
      busyRef.current = false;
    }
  }

  function showInputError(message: string) {
    setInputError(message);
    textareaRef.current?.focus();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void submit();
    }
  }

  function insertDemo() {
    const hasOwnText = transcript.trim() && transcript !== DEMO_TRANSCRIPT;
    if (hasOwnText && !window.confirm("Заменить ваш текст демонстрационным?")) return;
    setTranscript(DEMO_TRANSCRIPT);
    setInputError(null);
    textareaRef.current?.focus();
  }

  return (
    <div className="page">
      <header className="header">
        <h1>Резюме встречи</h1>
        <p>Вставьте расшифровку — получите краткие итоги и список задач.</p>
      </header>

      <main className="workspace">
        <form className="panel" onSubmit={handleSubmit} noValidate>
          <div className="panel-head">
            <h2>
              <label htmlFor="transcript">Расшифровка</label>
            </h2>
            <button type="button" className="button button-quiet" onClick={insertDemo} disabled={isLoading}>
              Вставить пример
            </button>
          </div>

          <textarea
            id="transcript"
            ref={textareaRef}
            value={transcript}
            placeholder="Например: «Анна: подготовлю отчёт до четверга…»"
            readOnly={isLoading}
            aria-invalid={inputError !== null || isTooLong}
            aria-describedby="transcript-hint"
            onChange={(event) => {
              setTranscript(event.target.value);
              setInputError(null);
            }}
            onKeyDown={handleKeyDown}
          />

          <div className="hint-row" id="transcript-hint">
            <span className="field-error" role="alert">
              {inputError}
            </span>
            <span className={isTooLong ? "counter counter-over" : "counter"}>
              {formatNumber(transcript.length)} / {formatNumber(MAX_TRANSCRIPT_LENGTH)}
            </span>
          </div>

          <div className="actions">
            <button type="submit" className="button button-primary" disabled={isLoading}>
              {isLoading ? "Формируем…" : "Сформировать резюме"}
            </button>
            <p className="note">Текст отправляется в API языковой модели. Не вставляйте конфиденциальные данные.</p>
          </div>
        </form>

        <ResultPanel ref={resultRef} state={state} isStale={isStale} onRetry={() => void submit()} />
      </main>
    </div>
  );
}

function formatNumber(value: number): string {
  return value.toLocaleString("ru-RU");
}
