"use client";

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
}: {
  conversation: Conversation;
  messages: Message[];
}) {
  return (
    <div className="flex h-full flex-col">
      <header className="border-b p-3">
        <h2 className="font-semibold">{conversation.patientName}</h2>
        <p className="text-sm text-gray-500">{conversation.phone}</p>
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
    </div>
  );
}
