"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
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
  patient: {
    label: "Paciente",
    className: "self-start rounded-bl-sm border border-zinc-200 bg-white",
  },
  agent: { label: "Agente", className: "self-end rounded-br-sm bg-brand-soft" },
  team: {
    label: "Equipe",
    className: "self-end rounded-br-sm bg-ink text-white",
  },
};

export function ConversationView({
  conversation,
  messages,
  warning,
  onBack,
  onClaim,
  onRelease,
  onSend,
  onRetry,
}: {
  conversation: Conversation;
  messages: UiMessage[];
  warning?: string;
  onBack: () => void;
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

  // No celular a lista some ao abrir a conversa, então o foco vai para o
  // "Voltar". Em tela grande o botão está escondido e focus() não faz nada.
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => backRef.current?.focus(), []);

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
      <header className="flex items-center gap-3 border-b border-zinc-100 p-3">
        <button
          ref={backRef}
          onClick={onBack}
          aria-label="Voltar para a lista"
          className="rounded-full px-2 py-1 text-xl hover:bg-zinc-100 md:hidden"
        >
          ←
        </button>
        {/* sem avatar em telas bem estreitas, para sobrar espaço ao nome */}
        <div className="hidden sm:block">
          <Avatar name={conversation.patientName} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{conversation.patientName}</h2>
          <p className="text-sm text-zinc-500">{conversation.phone}</p>
        </div>
        {!withTeam && (
          <button
            onClick={onClaim}
            className="rounded-full bg-brand px-4 py-1.5 text-sm font-medium text-white"
          >
            Assumir conversa
          </button>
        )}
        {isMine && (
          <button
            onClick={onRelease}
            className="rounded-full border border-zinc-300 px-4 py-1.5 text-sm font-medium hover:bg-zinc-100"
          >
            Devolver ao agente
          </button>
        )}
        {withTeam && !isMine && (
          <p className="text-sm text-zinc-600">Assumida por outra pessoa</p>
        )}
      </header>

      {/* role="alert": o leitor de tela anuncia assim que aparece. */}
      {warning && (
        <p
          role="alert"
          className="bg-amber-100 px-3 py-2 text-sm text-amber-950"
        >
          {warning}
        </p>
      )}

      <ol
        ref={listRef}
        onScroll={handleScroll}
        // focável para dar para rolar o histórico pelo teclado
        tabIndex={0}
        aria-label="Histórico da conversa"
        className="flex flex-1 flex-col gap-2 overflow-y-auto bg-zinc-50 p-4"
      >
        {messages.map((m) => {
          const style = bubbleStyle[m.author];
          return (
            <li
              key={m.id}
              className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-3 py-2 ${style.className}`}
            >
              <p className="text-xs font-semibold opacity-75">{style.label}</p>
              <p>{m.text}</p>
              <time dateTime={m.createdAt} className="text-xs opacity-70">
                {formatTime(m.createdAt)}
              </time>
              {m.status && (
                <span className="ml-2 text-xs opacity-70">
                  {statusLabel[m.status]}
                </span>
              )}
              {m.status === "failed" && (
                <button
                  onClick={() => onRetry(m)}
                  disabled={!isMine}
                  className="ml-2 text-xs font-semibold text-orange-300 underline disabled:opacity-50"
                >
                  tentar de novo
                </button>
              )}
            </li>
          );
        })}
      </ol>

      <form
        onSubmit={handleSubmit}
        className="m-3 flex gap-2 rounded-2xl border border-zinc-200 p-2 focus-within:border-brand"
      >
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
                ? "Outra pessoa assumiu."
                : "Assuma para responder."
          }
          className="min-w-0 flex-1 rounded-xl px-2 disabled:bg-zinc-100"
        />
        <button
          type="submit"
          disabled={!isMine || !draft.trim()}
          className="rounded-xl bg-brand px-4 py-2 font-medium text-white disabled:opacity-40"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
