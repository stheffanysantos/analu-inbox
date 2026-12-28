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
  await screen.findByRole("tab", { name: "Todas" });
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
  await user.click(screen.getByRole("tab", { name: "Com a equipe" }));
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

  // a API gravou quem assumiu e a resposta
  const claimed = (await apiConversations()).find((c) => c.assignee === "team");
  expect(claimed?.assignedTo).toBeDefined();
  expect(claimed?.lastMessage).toBe("Olá!");

  await user.click(screen.getByRole("button", { name: "Devolver ao agente" }));
  await waitFor(() => expect(input).toBeDisabled());
  const released = (await apiConversations()).find((c) => c.id === claimed!.id);
  expect(released?.assignee).toBe("agent");
});

// Abre a primeira conversa, assume e devolve o campo de texto liberado.
async function openAndClaim(user: ReturnType<typeof userEvent.setup>) {
  await user.click(listItems()[0]);
  await user.click(screen.getByRole("button", { name: "Assumir conversa" }));
  const input = screen.getByLabelText("Mensagem");
  await waitFor(() => expect(input).toBeEnabled());
  return input;
}

// Troca o fetch só para o envio de mensagens; o resto continua normal.
function interceptSend(
  handle: (send: () => Promise<Response>) => Promise<Response>,
) {
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    const send = async () => fake.app.request(url, init);
    const isSend = init?.method === "POST" && url.endsWith("/messages");
    return isSend ? handle(send) : send();
  });
}

const failure = () => Response.json({ error: "falha" }, { status: 500 });

// Quantas mensagens com esse texto a API gravou.
async function savedCount(text: string) {
  const all = await Promise.all(
    (await apiConversations()).map(async (c) =>
      (await fake.app.request(`/conversations/${c.id}/messages`)).json(),
    ),
  );
  return all.flat().filter((m) => m.text === text).length;
}

test("mensagem aparece como enviando e vira enviada", async () => {
  const user = userEvent.setup();
  let respond = () => {};
  const waiting = new Promise<void>((resolve) => (respond = resolve));
  interceptSend(async (send) => {
    await waiting; // segura a resposta até o teste liberar
    return send();
  });
  await renderInbox();
  await user.type(await openAndClaim(user), "Já vou ver{Enter}");

  expect(screen.getByText("enviando")).toBeInTheDocument();
  respond();
  expect(await screen.findByText("enviada")).toBeInTheDocument();
});

test("envio que falha pode ser tentado de novo, sem duplicar", async () => {
  const user = userEvent.setup();
  let attempts = 0;
  interceptSend(async (send) => (++attempts === 1 ? failure() : send()));
  await renderInbox();
  await user.type(await openAndClaim(user), "Já vou ver{Enter}");

  expect(await screen.findByText("falhou")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "tentar de novo" }));
  expect(await screen.findByText("enviada")).toBeInTheDocument();
  expect(screen.queryByText("falhou")).not.toBeInTheDocument();
  expect(await savedCount("Já vou ver")).toBe(1);
});

test("se a API gravou mas a resposta se perdeu, não duplica", async () => {
  const user = userEvent.setup();
  interceptSend(async (send) => {
    await send();
    return failure();
  });
  await renderInbox();
  await user.type(await openAndClaim(user), "Já vou ver{Enter}");

  // o polling traz a mensagem gravada, que substitui a marcada como falha
  expect(
    await screen.findByText("enviada", {}, { timeout: 4000 }),
  ).toBeInTheDocument();
  expect(screen.queryByText("falhou")).not.toBeInTheDocument();
  expect(await savedCount("Já vou ver")).toBe(1);
});

test("avisa quando outra pessoa já assumiu a conversa (409)", async () => {
  const user = userEvent.setup();
  await renderInbox();
  await user.click(listItems()[0]);
  // outra pessoa assume antes de a tela ficar sabendo
  const first = (await apiConversations()).sort((a, b) =>
    b.lastMessageAt.localeCompare(a.lastMessageAt),
  )[0];
  await fake.app.request(`/conversations/${first.id}/claim`, {
    method: "POST",
    body: JSON.stringify({ userId: "outra-pessoa" }),
  });
  await user.click(screen.getByRole("button", { name: "Assumir conversa" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("já assumiu");
});

test("conversa assumida por outra pessoa fica só para leitura", async () => {
  const user = userEvent.setup();
  await fake.app.request("/conversations/c1/claim", {
    method: "POST",
    body: JSON.stringify({ userId: "outra-pessoa" }),
  });
  await renderInbox();
  await user.click(screen.getByRole("tab", { name: "Com a equipe" }));
  await user.click(listItems()[0]);

  expect(screen.getByText("Assumida por outra pessoa")).toBeInTheDocument();
  expect(screen.getByLabelText("Mensagem")).toBeDisabled();
  expect(
    screen.queryByRole("button", { name: "Devolver ao agente" }),
  ).not.toBeInTheDocument();
});

test("lista com 500 conversas coloca poucas linhas na página", async () => {
  fake = createApp({ conversationCount: 500, random: seededRandom(1) });
  await renderInbox();
  expect(listItems().length).toBeLessThan(30);
  expect(listItems()[0].closest("li")).toHaveAttribute("aria-setsize", "500");
});

test("setas do teclado trocam de aba", async () => {
  const user = userEvent.setup();
  await renderInbox();
  screen.getByRole("tab", { name: "Todas" }).focus();
  await user.keyboard("{ArrowRight}");
  const next = screen.getByRole("tab", { name: "Com a equipe" });
  expect(next).toHaveFocus();
  expect(next).toHaveAttribute("aria-selected", "true");
});

test("anuncia mensagem nova para o leitor de tela", async () => {
  await renderInbox();
  const conversation = fake.addPatientMessage();
  await waitFor(
    () =>
      expect(screen.getByRole("status")).toHaveTextContent(
        `Nova mensagem de ${conversation.patientName}`,
      ),
    { timeout: 4000 },
  );
});

test("se a API cair depois de carregar, a lista continua na tela", async () => {
  await renderInbox();
  const down = vi.fn(() => Promise.reject(new Error("API fora do ar")));
  vi.stubGlobal("fetch", down);
  // espera o polling falhar
  await waitFor(() => expect(down).toHaveBeenCalled(), { timeout: 4000 });
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(listItems()).toHaveLength(5);
});

// O jsdom não aplica o CSS; aqui só testamos o que o botão faz.
test("Voltar fecha a conversa e volta para a lista", async () => {
  const user = userEvent.setup();
  await renderInbox();
  await user.click(listItems()[0]);
  await user.click(screen.getByRole("button", { name: "Voltar para a lista" }));
  expect(screen.getByText("Selecione uma conversa")).toBeInTheDocument();
});
