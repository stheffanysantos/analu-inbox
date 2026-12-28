"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { getUserId } from "@/lib/api";
import { formatTime } from "@/lib/format";
import type { Author, Conversation, SendStatus, UiMessage } from "@/types";

const statusLabel: Record<SendStatus, string> = {
  sending: "enviando",
  sent: "enviada",
  failed: "falhou",
};

// Cada autor tem um rótulo em texto (para não depender só da cor),
// um lado da tela e uma cor.
const bubbleStyle: Record<Author, { label: string; className: string }> = {
  patient: { label: "Paciente", className: "self-start bg-gray-100" },
  agent: { label: "Agente", className: "self-end bg-blue-100" },
  team: { label: "Equipe", className: "self-end bg-green-100" },
};

export function ConversationView({
  conversation,
  messages,
  warning,
  onClaim,
  onRelease,
  onSend,
  onRetry,
}: {
  conversation: Conversation;
  messages: UiMessage[];
  warning?: string;
  onClaim: () => void;
  onRelease: () => void;
  onSend: (text: string) => void;
  onRetry: (message: UiMessage) => void;
}) {
  // Texto sendo digitado: estado local deste componente.
  const [draft, setDraft] = useState("");
  // Só quem assumiu escreve. Com o agente, ou com outra pessoa, é só leitura.
  const withTeam = conversation.assignee === "team";
  const isMine = withTeam && conversation.assignedTo === getUserId();

  // Rolagem: só acompanha mensagem nova se a pessoa já estava no fim.
  // A posição é guardada a cada rolagem, antes de a mensagem nova entrar.
  const listRef = useRef<HTMLOListElement>(null);
  const atBottomRef = useRef(true);
  const lastMessageId = messages.at(-1)?.id;

  function handleScroll() {
    const list = listRef.current!;
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight;
    atBottomRef.current = distance < 40; // folga de alguns pixels
  }

  // useLayoutEffect roda antes de a tela ser pintada, então não "pisca".
  useLayoutEffect(() => {
    const list = listRef.current!;
    if (atBottomRef.current) list.scrollTop = list.scrollHeight;
  }, [lastMessageId]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); // impede o formulário de recarregar a página
    const text = draft.trim();
    if (!text) return;
    atBottomRef.current = true; // quem envia quer ver a própria mensagem
    onSend(text);
    setDraft("");
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b p-3">
        <div>
          <h2 className="font-semibold">{conversation.patientName}</h2>
          <p className="text-sm text-gray-500">{conversation.phone}</p>
        </div>
        {!withTeam && (
          <button
            onClick={onClaim}
            className="rounded bg-black px-3 py-1 text-white"
          >
            Assumir conversa
          </button>
        )}
        {isMine && (
          <button onClick={onRelease} className="rounded border px-3 py-1">
            Devolver ao agente
          </button>
        )}
        {withTeam && !isMine && (
          <p className="text-sm text-gray-600">Assumida por outra pessoa</p>
        )}
      </header>

      {/* role="alert": o leitor de tela anuncia assim que aparece. */}
      {warning && (
        <p role="alert" className="bg-yellow-100 p-2 text-sm">
          {warning}
        </p>
      )}

      <ol
        ref={listRef}
        onScroll={handleScroll}
        // focável para dar para rolar o histórico pelo teclado
        tabIndex={0}
        aria-label="Histórico da conversa"
        className="flex flex-1 flex-col gap-2 overflow-y-auto p-4"
      >
        {messages.map((m) => {
          const style = bubbleStyle[m.author];
          return (
            <li
              key={m.id}
              className={`max-w-[70%] rounded-lg p-2 ${style.className}`}
            >
              <p className="text-xs font-semibold text-gray-600">
                {style.label}
              </p>
              <p>{m.text}</p>
              <time dateTime={m.createdAt} className="text-xs text-gray-500">
                {formatTime(m.createdAt)}
              </time>
              {m.status && (
                <span className="ml-2 text-xs text-gray-500">
                  {statusLabel[m.status]}
                </span>
              )}
              {m.status === "failed" && (
                <button
                  onClick={() => onRetry(m)}
                  disabled={!isMine}
                  className="ml-2 text-xs text-red-700 underline disabled:opacity-50"
                >
                  tentar de novo
                </button>
              )}
            </li>
          );
        })}
      </ol>

      <form onSubmit={handleSubmit} className="flex gap-2 border-t p-3">
        <label htmlFor="draft" className="sr-only">
          Mensagem
        </label>
        <input
          id="draft"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={!isMine}
          placeholder={
            isMine
              ? "Escreva uma mensagem"
              : withTeam
                ? "Outra pessoa da equipe está respondendo."
                : "O agente está cuidando desta conversa. Assuma para responder."
          }
          className="flex-1 rounded border p-2 disabled:bg-gray-100"
        />
        <button
          type="submit"
          disabled={!isMine || !draft.trim()}
          className="rounded bg-green-600 px-4 text-white disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
