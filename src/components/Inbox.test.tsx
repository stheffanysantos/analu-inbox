import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Suspense } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { createApp } from "../../server/app";
import { Inbox } from "@/components/Inbox";
import type { Conversation } from "@/types";

// Sorteio previsível: os mesmos dados em toda execução.
function seededRandom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

let fake: ReturnType<typeof createApp>;

// Cada teste usa a API falsa de verdade, só que em memória:
// o fetch da tela é desviado para o app Hono, sem subir servidor.
beforeEach(() => {
  // O jsdom diz que a página não está visível, e o TanStack Query pausa o
  // polling em abas escondidas. Aqui avisamos que a página está em foco.
  focusManager.setFocused(true);
  fake = createApp({
    conversationCount: 5,
    failRate: 0,
    random: seededRandom(1),
  });
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    fake.app.request(url, init),
  );
});

async function apiConversations(): Promise<Conversation[]> {
  return (await fake.app.request("/conversations")).json();
}

async function renderInbox() {
  // retry: false para um erro aparecer na hora, sem novas tentativas
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Suspense fallback={null}>
        <Inbox />
      </Suspense>
    </QueryClientProvider>,
  );
  await screen.findByRole("button", { name: "Todas" });
}

// Telefones na ordem em que aparecem na lista (o telefone é único).
function listItems() {
  return within(screen.getAllByRole("list")[0]).getAllByRole("button");
}

test("lista ordenada pela mensagem mais recente", async () => {
  await renderInbox();
  const expected = (await apiConversations())
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
    .map((c) => c.patientName);
  expect(listItems().map((b) => b.querySelector("p")?.textContent)).toEqual(
    expected,
  );
});

test("aba Com a equipe mostra só conversas com a equipe", async () => {
  const user = userEvent.setup();
  await fake.app.request("/conversations/c2/claim", {
    method: "POST",
    body: JSON.stringify({ userId: "maria" }),
  });
  const [, c2] = await apiConversations();
  await renderInbox();
  await user.click(screen.getByRole("button", { name: "Com a equipe" }));
  expect(listItems()).toHaveLength(1);
  expect(listItems()[0]).toHaveTextContent(c2.patientName);
});

test("mensagem nova em conversa fechada sobe na lista e ganha contador", async () => {
  await renderInbox();
  const conversation = fake.addPatientMessage();
  // o polling traz a mudança em até 2 segundos
  await waitFor(
    () => {
      const first = listItems()[0];
      expect(first).toHaveTextContent(conversation.patientName);
      expect(first).toHaveTextContent(String(conversation.unread));
    },
    { timeout: 4000 },
  );
});

test("abrir a conversa zera o contador", async () => {
  const user = userEvent.setup();
  await renderInbox();
  const conversation = fake.addPatientMessage();
  await waitFor(
    () => expect(listItems()[0]).toHaveTextContent(conversation.patientName),
    {
      timeout: 4000,
    },
  );
  await user.click(listItems()[0]);
  await waitFor(async () => {
    const updated = (await apiConversations()).find(
      (c) => c.id === conversation.id,
    );
    expect(updated?.unread).toBe(0);
  });
});

test("assumir, responder e devolver", async () => {
  const user = userEvent.setup();
  await renderInbox();

  // abre a primeira conversa, que começa com o agente
  await user.click(listItems()[0]);
  const input = screen.getByLabelText("Mensagem");
  expect(input).toBeDisabled(); // com o agente, só leitura
  // histórico vindo da API, com balões de paciente e agente
  expect(await screen.findByText("Agente")).toBeInTheDocument();
  expect(screen.getByText("Paciente")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Assumir conversa" }));
  await waitFor(() => expect(input).toBeEnabled());

  await user.type(input, "Olá!{Enter}");
  expect(await screen.findByText("Equipe")).toBeInTheDocument();
  expect(screen.getAllByText("Olá!").length).toBeGreaterThan(0);

  await user.click(screen.getByRole("button", { name: "Devolver ao agente" }));
  await waitFor(() => expect(input).toBeDisabled());
});
