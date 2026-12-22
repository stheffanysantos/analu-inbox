"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import { formatTime } from "@/lib/format";
import type { Assignee, Conversation } from "@/types";

// "all" mostra todas; as outras filtram pelo assignee.
type Tab = "all" | Assignee;

const tabs: { value: Tab; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "team", label: "Com a equipe" },
  { value: "agent", label: "Com o agente" },
];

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

  return (
    <div className="flex flex-col">
      <div className="flex border-b">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={`flex-1 p-2 text-sm ${tab === t.value ? "border-b-2 border-black font-semibold" : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ul>
        {visible.map((c) => (
          <li key={c.id} className="border-b">
            {/* Botão: dá para abrir com clique, Enter ou Espaço. */}
            <button
              onClick={() => onSelect(c.id)}
              aria-current={c.id === selectedId ? "true" : undefined}
              className={`flex w-full gap-2 p-3 text-left ${c.id === selectedId ? "bg-gray-100" : ""}`}
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.patientName}</p>
                <p className="truncate text-sm text-gray-600">
                  {c.lastMessage}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <time
                  dateTime={c.lastMessageAt}
                  className="text-xs text-gray-500"
                >
                  {formatTime(c.lastMessageAt)}
                </time>
                {c.unread > 0 && (
                  <span className="rounded-full bg-green-600 px-2 text-xs text-white">
                    {c.unread}
                  </span>
                )}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
