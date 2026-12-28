"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { use, useRef, useState } from "react";
import { browser } from "react-dom";
import { Avatar } from "@/components/Avatar";
import { formatTime } from "@/lib/format";
import type { Assignee, Conversation } from "@/types";

// "all" mostra todas; as outras filtram pelo assignee.
type Tab = "all" | Assignee;

const tabs: { value: Tab; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "team", label: "Com a equipe" },
  { value: "agent", label: "Com o agente" },
];

// Altura fixa de cada linha, em pixels. A virtualização usa para calcular
// quais linhas estão visíveis.
const ROW_HEIGHT = 72;

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
}: {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  // Os horários dependem do relógio e do fuso de quem está vendo, então a
  // lista é montada só no navegador (no servidor aparece o fallback do Suspense).
  use(browser("Horários dependem do relógio e do fuso do navegador."));

  const [tab, setTab] = useState<Tab>("all");

  // Filtra pela aba e ordena da mensagem mais recente para a mais antiga.
  // Datas ISO podem ser comparadas como texto.
  const visible = conversations
    .filter((c) => tab === "all" || c.assignee === tab)
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));

  // Virtualização: só as linhas visíveis (e algumas vizinhas) vão para a
  // página, então 500 conversas não travam.
  const scrollRef = useRef<HTMLDivElement>(null);
  // O aviso é do React Compiler, que este projeto não usa: ele só não saberia
  // otimizar este hook.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => visible[index].id,
    overscan: 5,
  });

  function selectTab(value: Tab) {
    setTab(value);
    virtualizer.scrollToOffset(0);
  }

  // Padrão de abas no teclado: Tab entra na aba ativa e as setas trocam.
  function handleTabKey(event: React.KeyboardEvent, index: number) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = (index + step + tabs.length) % tabs.length;
    selectTab(tabs[next].value);
    document.getElementById(`tab-${tabs[next].value}`)?.focus();
  }

  return (
    <div className="flex h-full flex-col">
      <div
        role="tablist"
        aria-label="Filtro de conversas"
        className="flex gap-1 border-b border-zinc-100 p-2"
      >
        {tabs.map((t, index) => (
          <button
            key={t.value}
            id={`tab-${t.value}`}
            role="tab"
            aria-selected={tab === t.value}
            aria-controls="conversation-panel"
            tabIndex={tab === t.value ? 0 : -1}
            onClick={() => selectTab(t.value)}
            onKeyDown={(event) => handleTabKey(event, index)}
            className={`flex-1 rounded-full px-2 py-1.5 text-sm whitespace-nowrap ${tab === t.value ? "bg-brand font-medium text-white" : "text-zinc-600 hover:bg-zinc-100"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        id="conversation-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="flex-1 overflow-y-auto"
      >
        {/* A altura total mantém a barra de rolagem do tamanho certo. */}
        <ul className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((row) => {
            const c = visible[row.index];
            return (
              <li
                key={row.key}
                // o leitor de tela informa "item 3 de 500", mesmo com poucos
                // itens na página
                aria-setsize={visible.length}
                aria-posinset={row.index + 1}
                className="absolute top-0 left-0 w-full border-b border-zinc-100"
                style={{
                  height: ROW_HEIGHT,
                  transform: `translateY(${row.start}px)`,
                }}
              >
                {/* Botão: dá para abrir com clique, Enter ou Espaço. */}
                <button
                  id={`conversation-${c.id}`}
                  onClick={() => onSelect(c.id)}
                  aria-current={c.id === selectedId ? "true" : undefined}
                  className={`flex h-full w-full items-center gap-3 px-3 text-left ${c.id === selectedId ? "bg-brand-soft" : "hover:bg-zinc-50"}`}
                >
                  <Avatar name={c.patientName} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.patientName}</p>
                    <p className="truncate text-sm text-zinc-600">
                      {c.lastMessage}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <time
                      dateTime={c.lastMessageAt}
                      className="text-xs text-zinc-500"
                    >
                      {formatTime(c.lastMessageAt)}
                    </time>
                    {c.unread > 0 && (
                      <span className="rounded-full bg-brand px-2 text-xs text-white">
                        {c.unread}
                        <span className="sr-only"> não lidas</span>
                      </span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
