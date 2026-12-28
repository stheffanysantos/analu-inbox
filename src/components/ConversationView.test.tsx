import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { ConversationView } from "@/components/ConversationView";
import type { Conversation, UiMessage } from "@/types";

const conversation: Conversation = {
  id: "c1",
  patientName: "Ana Souza",
  phone: "(11) 90000-0001",
  assignee: "agent",
  lastMessage: "Oi",
  lastMessageAt: "2026-01-01T12:00:00.000Z",
  unread: 0,
};

function message(id: string): UiMessage {
  return {
    id,
    conversationId: "c1",
    author: "patient",
    text: id,
    createdAt: "2026-01-01T12:00:00.000Z",
  };
}

const noop = () => {};

function view(messages: UiMessage[]) {
  return (
    <ConversationView
      conversation={conversation}
      messages={messages}
      onBack={noop}
      onClaim={noop}
      onRelease={noop}
      onSend={noop}
      onRetry={noop}
    />
  );
}

// Monta a conversa com um histórico de 1000px numa janela de 200px.
function renderWithScroll() {
  const { rerender } = render(view([message("a")]));
  const list = screen.getByRole("list", { name: "Histórico da conversa" });
  Object.defineProperty(list, "scrollHeight", { value: 1000 });
  Object.defineProperty(list, "clientHeight", { value: 200 });
  Object.defineProperty(list, "scrollTop", { value: 0, writable: true });
  const receive = () => rerender(view([message("a"), message("b")]));
  return { list, receive };
}

test("mensagem nova rola para o fim se a pessoa estava no fim", () => {
  const { list, receive } = renderWithScroll();
  list.scrollTop = 800; // 1000 - 200: está no fim
  fireEvent.scroll(list);
  receive();
  expect(list.scrollTop).toBe(1000);
});

test("mensagem nova não rola se a pessoa subiu para ler", () => {
  const { list, receive } = renderWithScroll();
  list.scrollTop = 100;
  fireEvent.scroll(list);
  receive();
  expect(list.scrollTop).toBe(100);
});
