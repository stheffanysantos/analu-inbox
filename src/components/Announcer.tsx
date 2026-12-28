"use client";

import { useEffect, useRef } from "react";
import type { Conversation } from "@/types";

// Região invisível que o leitor de tela lê quando o conteúdo muda.
// Percebe mensagem nova quando o contador de não lidas de alguém aumenta.
export function Announcer({
  conversations,
}: {
  conversations: Conversation[];
}) {
  const regionRef = useRef<HTMLParagraphElement>(null);
  // contadores vistos na atualização anterior
  const previousRef = useRef<Map<string, number> | null>(null);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = new Map(conversations.map((c) => [c.id, c.unread]));
    if (!previous) return; // no primeiro carregamento nada é "novo"

    const names = conversations
      .filter((c) => c.unread > (previous.get(c.id) ?? 0))
      .map((c) => c.patientName);
    if (names.length > 0) {
      regionRef.current!.textContent = `Nova mensagem de ${names.join(", ")}`;
    }
  }, [conversations]);

  // role="status" já é uma região "polite": não interrompe a leitura atual.
  return <p ref={regionRef} role="status" className="sr-only" />;
}
