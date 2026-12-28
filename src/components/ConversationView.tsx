"use client";

import { useState } from "react";
import { formatTime } from "@/lib/format";
import type { Author, Conversation, Message } from "@/types";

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
  onClaim,
  onRelease,
  onSend,
}: {
  conversation: Conversation;
  messages: Message[];
  onClaim: () => void;
  onRelease: () => void;
  onSend: (text: string) => void;
}) {
  // Texto sendo digitado: estado local deste componente.
  const [draft, setDraft] = useState("");
  // Com o agente, a equipe só lê: o campo e o botão de enviar ficam bloqueados.
  const withTeam = conversation.assignee === "team";

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); // impede o formulário de recarregar a página
    const text = draft.trim();
    if (!text) return;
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
        {withTeam ? (
          <button onClick={onRelease} className="rounded border px-3 py-1">
            Devolver ao agente
          </button>
        ) : (
          <button
            onClick={onClaim}
            className="rounded bg-black px-3 py-1 text-white"
          >
            Assumir conversa
          </button>
        )}
      </header>

      <ol className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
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
          disabled={!withTeam}
          placeholder={
            withTeam
              ? "Escreva uma mensagem"
              : "O agente está cuidando desta conversa. Assuma para responder."
          }
          className="flex-1 rounded border p-2 disabled:bg-gray-100"
        />
        <button
          type="submit"
          disabled={!withTeam || !draft.trim()}
          className="rounded bg-green-600 px-4 text-white disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
