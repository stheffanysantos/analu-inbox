"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Announcer } from "@/components/Announcer";
import { ConversationList } from "@/components/ConversationList";
import { ConversationView } from "@/components/ConversationView";
import { api, ApiError } from "@/lib/api";
import type { Conversation, UiMessage } from "@/types";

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
    // Se a API recusar (409), busca de novo para mostrar quem está com ela.
    onError: () =>
      queryClient.invalidateQueries({ queryKey: ["conversations"] }),
  });
  const release = useMutation({
    mutationFn: api.release,
    onSuccess: updateConversation,
  });
  const markRead = useMutation({
    mutationFn: api.markRead,
    onSuccess: updateConversation,
  });

  // Caixa de saída: mensagens enviadas por esta aba, com o estado de envio.
  // Fica fora do cache porque o polling substitui o cache a cada 2 segundos
  // e apagaria as mensagens que falharam.
  const [outbox, setOutbox] = useState<UiMessage[]>([]);

  function setStatus(clientId: string, status: UiMessage["status"]) {
    setOutbox((list) =>
      list.map((m) => (m.clientId === clientId ? { ...m, status } : m)),
    );
  }

  // Envio otimista: a mensagem aparece antes de a API responder.
  const send = useMutation({
    mutationFn: (m: UiMessage) =>
      api.sendMessage(m.conversationId, m.clientId!, m.text),
    // Sem internet, falha na hora em vez de ficar esperando a conexão voltar.
    networkMode: "always",
    onMutate: (m) => {
      // Numa nova tentativa a mensagem já existe: troca em vez de repetir.
      setOutbox((list) => [
        ...list.filter((other) => other.clientId !== m.clientId),
        { ...m, status: "sending" },
      ]);
    },
    onSuccess: (_saved, m) => {
      setStatus(m.clientId!, "sent");
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (_error, m) => setStatus(m.clientId!, "failed"),
  });

  function sendText(conversationId: string, text: string) {
    const clientId = crypto.randomUUID();
    send.mutate({
      id: clientId,
      clientId,
      conversationId,
      author: "team",
      text,
      createdAt: new Date().toISOString(),
    });
  }

  // Junta o que veio do servidor com a caixa de saída. O clientId evita
  // mostrar duas vezes: se o servidor já tem a mensagem, vale a dele.
  const serverMessages: UiMessage[] = (messagesQuery.data ?? []).map((m) =>
    m.clientId ? { ...m, status: "sent" } : m,
  );
  const savedIds = new Set(serverMessages.map((m) => m.clientId));
  const pending = outbox.filter(
    (m) => m.conversationId === selectedId && !savedIds.has(m.clientId),
  );
  const messages = [...serverMessages, ...pending].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  // Aviso de 409: só na conversa em que a tentativa aconteceu.
  const claimRefused =
    claim.error instanceof ApiError &&
    claim.error.status === 409 &&
    claim.variables === selectedId &&
    selected?.assignee === "team";

  // Conversa aberta com não lidas: marca como lida. Também vale para
  // mensagens que chegam enquanto ela está aberta.
  const selectedUnread = selected?.unread ?? 0;
  const markReadMutate = markRead.mutate;
  useEffect(() => {
    if (selectedId && selectedUnread > 0) markReadMutate(selectedId);
  }, [selectedId, selectedUnread, markReadMutate]);

  // Só no celular: volta para a lista e devolve o foco à conversa que estava
  // aberta, para quem usa teclado não se perder.
  function backToList() {
    const id = selectedId;
    setSelectedId(null);
    requestAnimationFrame(() =>
      document.getElementById(`conversation-${id}`)?.focus(),
    );
  }

  if (conversationsQuery.isPending) return <p className="p-3">Carregando...</p>;
  // Só mostra a tela de erro se nada carregou ainda. Se um polling falhar
  // depois, a tela continua com os últimos dados e tenta de novo.
  if (conversationsQuery.isLoadingError) {
    return <p className="p-3">Não foi possível carregar as conversas.</p>;
  }

  return (
    // h-dvh desconta a barra do navegador no celular.
    <main className="flex h-dvh bg-zinc-100 md:gap-3 md:p-3">
      <Announcer conversations={conversations} />
      {/* Abaixo de 768px (md) aparece um painel por vez: a lista ou a conversa.
          A partir daí, os dois lado a lado. No celular a conversa cobre a lista,
          que fica "invisible": sai do teclado e do leitor de tela, mas mantém o
          tamanho, então a lista virtualizada não se perde. */}
      <aside
        className={`w-full shrink-0 overflow-hidden bg-white shadow-sm md:w-80 md:rounded-2xl ${selected ? "max-md:invisible" : ""}`}
      >
        <ConversationList
          conversations={conversations}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </aside>
      <section
        className={`min-w-0 flex-1 overflow-hidden bg-white shadow-sm max-md:absolute max-md:inset-0 md:rounded-2xl ${selected ? "" : "max-md:hidden"}`}
      >
        {selected ? (
          // key: ao trocar de conversa o componente é recriado e o texto
          // digitado é limpo.
          <ConversationView
            key={selected.id}
            conversation={selected}
            messages={messages}
            warning={claimRefused ? claim.error!.message : undefined}
            onBack={backToList}
            onClaim={() => claim.mutate(selected.id)}
            onRelease={() => release.mutate(selected.id)}
            onSend={(text) => sendText(selected.id, text)}
            onRetry={(message) => send.mutate(message)}
          />
        ) : (
          <p className="p-4 text-zinc-500">Selecione uma conversa</p>
        )}
      </section>
    </main>
  );
}
