"use client";

import { useState } from "react";
import { ConversationList } from "@/components/ConversationList";
import { ConversationView } from "@/components/ConversationView";
import { conversations, messages } from "@/data/fixtures";

// Junta a lista e a conversa aberta. Guarda qual conversa está selecionada:
// é estado local da tela, não vem do servidor.
export function Inbox() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = conversations.find((c) => c.id === selectedId);
  const selectedMessages = messages
    .filter((m) => m.conversationId === selectedId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <main className="flex h-screen">
      <aside className="w-80 overflow-y-auto border-r">
        <ConversationList
          conversations={conversations}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </aside>
      <section className="flex-1">
        {selected ? (
          <ConversationView
            conversation={selected}
            messages={selectedMessages}
          />
        ) : (
          <p className="p-4 text-gray-500">Selecione uma conversa</p>
        )}
      </section>
    </main>
  );
}
