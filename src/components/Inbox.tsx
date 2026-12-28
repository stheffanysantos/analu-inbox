"use client";

import { useState } from "react";
import { ConversationList } from "@/components/ConversationList";
import { ConversationView } from "@/components/ConversationView";
import * as fixtures from "@/data/fixtures";
import type { Assignee, Message } from "@/types";

// Por enquanto tudo fica em estado local (useState), começando pelos dados
// fixos. Na tarefa 6 conversas e mensagens passam a vir da API.
export function Inbox() {
  const [conversations, setConversations] = useState(fixtures.conversations);
  const [messages, setMessages] = useState(fixtures.messages);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = conversations.find((c) => c.id === selectedId);
  const selectedMessages = messages
    .filter((m) => m.conversationId === selectedId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  // Troca quem cuida da conversa: "team" ao assumir, "agent" ao devolver.
  function setAssignee(id: string, assignee: Assignee) {
    setConversations((list) =>
      list.map((c) => (c.id === id ? { ...c, assignee } : c)),
    );
  }

  // Envio só local: a mensagem entra na lista e vira a última da conversa.
  function send(id: string, text: string) {
    const message: Message = {
      id: crypto.randomUUID(),
      conversationId: id,
      author: "team",
      text,
      createdAt: new Date().toISOString(),
    };
    setMessages((list) => [...list, message]);
    setConversations((list) =>
      list.map((c) =>
        c.id === id
          ? { ...c, lastMessage: text, lastMessageAt: message.createdAt }
          : c,
      ),
    );
  }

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
          // key: ao trocar de conversa o componente é recriado e o texto
          // digitado é limpo.
          <ConversationView
            key={selected.id}
            conversation={selected}
            messages={selectedMessages}
            onClaim={() => setAssignee(selected.id, "team")}
            onRelease={() => setAssignee(selected.id, "agent")}
            onSend={(text) => send(selected.id, text)}
          />
        ) : (
          <p className="p-4 text-gray-500">Selecione uma conversa</p>
        )}
      </section>
    </main>
  );
}
