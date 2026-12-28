"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ConversationList } from "@/components/ConversationList";
import { ConversationView } from "@/components/ConversationView";
import { api } from "@/lib/api";
import type { Conversation } from "@/types";

// Estado do servidor (conversas e mensagens) fica no cache do TanStack Query.
// Estado local da tela (conversa aberta, aba, texto digitado) fica em useState.
//
// Mensagens novas chegam por polling: a cada 2 segundos a tela busca de novo.
// É o mais simples, não precisa manter conexão aberta e se recupera sozinho
// se a API cair e voltar. SSE ou WebSocket seriam melhores em escala.
const POLL_MS = 2000;

export function Inbox() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const conversationsQuery = useQuery({
    queryKey: ["conversations"],
    queryFn: api.getConversations,
    refetchInterval: POLL_MS,
  });

  // Só busca mensagens quando há conversa aberta (enabled).
  const messagesQuery = useQuery({
    queryKey: ["messages", selectedId],
    queryFn: () => api.getMessages(selectedId!),
    enabled: selectedId !== null,
    refetchInterval: POLL_MS,
  });

  const conversations = conversationsQuery.data ?? [];
  const selected = conversations.find((c) => c.id === selectedId);

  // Troca uma conversa no cache pela versão que a API devolveu,
  // sem esperar o próximo polling.
  function updateConversation(updated: Conversation) {
    queryClient.setQueryData<Conversation[]>(["conversations"], (list) =>
      list?.map((c) => (c.id === updated.id ? updated : c)),
    );
  }

  const claim = useMutation({
    mutationFn: api.claim,
    onSuccess: updateConversation,
  });
  const release = useMutation({
    mutationFn: api.release,
    onSuccess: updateConversation,
  });
  const markRead = useMutation({
    mutationFn: api.markRead,
    onSuccess: updateConversation,
  });

  // Envio simples por enquanto: espera a API e busca de novo.
  // O envio otimista e o tratamento de falha entram na tarefa 7.
  const send = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      api.sendMessage(id, crypto.randomUUID(), text),
    onSuccess: (_message, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["messages", id] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  // Conversa aberta com não lidas: marca como lida. Também vale para
  // mensagens que chegam enquanto ela está aberta.
  const selectedUnread = selected?.unread ?? 0;
  const markReadMutate = markRead.mutate;
  useEffect(() => {
    if (selectedId && selectedUnread > 0) markReadMutate(selectedId);
  }, [selectedId, selectedUnread, markReadMutate]);

  if (conversationsQuery.isPending) return <p className="p-3">Carregando...</p>;
  if (conversationsQuery.isError) {
    return <p className="p-3">Não foi possível carregar as conversas.</p>;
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
            messages={messagesQuery.data ?? []}
            onClaim={() => claim.mutate(selected.id)}
            onRelease={() => release.mutate(selected.id)}
            onSend={(text) => send.mutate({ id: selected.id, text })}
          />
        ) : (
          <p className="p-4 text-gray-500">Selecione uma conversa</p>
        )}
      </section>
    </main>
  );
}
