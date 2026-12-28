// @vitest-environment node
import { expect, test } from "vitest";
import type { Conversation, Message } from "../src/types";
import { createApp } from "./app";

// Atalho para fazer POST com corpo JSON direto no app, sem subir servidor.
function post(
  app: ReturnType<typeof createApp>["app"],
  path: string,
  body: object = {},
) {
  return app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("lista 500 conversas", async () => {
  const { app } = createApp();
  const res = await app.request("/conversations");
  const list: Conversation[] = await res.json();
  expect(list).toHaveLength(500);
});

test("segunda pessoa que tenta assumir recebe 409", async () => {
  const { app } = createApp({ conversationCount: 1 });
  expect(
    (await post(app, "/conversations/c1/claim", { userId: "maria" })).status,
  ).toBe(200);
  expect(
    (await post(app, "/conversations/c1/claim", { userId: "joao" })).status,
  ).toBe(409);
  // quem já assumiu pode repetir sem erro
  expect(
    (await post(app, "/conversations/c1/claim", { userId: "maria" })).status,
  ).toBe(200);
});

test("depois de devolver, outra pessoa pode assumir", async () => {
  const { app } = createApp({ conversationCount: 1 });
  await post(app, "/conversations/c1/claim", { userId: "maria" });
  await post(app, "/conversations/c1/release", { userId: "maria" });
  expect(
    (await post(app, "/conversations/c1/claim", { userId: "joao" })).status,
  ).toBe(200);
});

test("não envia mensagem em conversa com o agente", async () => {
  const { app } = createApp({ conversationCount: 1, failRate: 0 });
  const res = await post(app, "/conversations/c1/messages", {
    clientId: "a",
    text: "oi",
    userId: "maria",
  });
  expect(res.status).toBe(409);
});

test("clientId repetido não duplica a mensagem", async () => {
  const { app } = createApp({ conversationCount: 1, failRate: 0 });
  await post(app, "/conversations/c1/claim", { userId: "maria" });
  const first: Message = await (
    await post(app, "/conversations/c1/messages", {
      clientId: "a",
      text: "oi",
      userId: "maria",
    })
  ).json();
  const second: Message = await (
    await post(app, "/conversations/c1/messages", {
      clientId: "a",
      text: "oi",
      userId: "maria",
    })
  ).json();
  expect(second.id).toBe(first.id);
  const list: Message[] = await (
    await app.request("/conversations/c1/messages")
  ).json();
  expect(list.filter((m) => m.clientId === "a")).toHaveLength(1);
});

test("envio falha quando o sorteio cai na faixa de falha", async () => {
  // random sempre 0: menor que qualquer failRate, então todo envio falha
  const { app } = createApp({
    conversationCount: 1,
    failRate: 0.15,
    random: () => 0,
  });
  await post(app, "/conversations/c1/claim", { userId: "maria" });
  const res = await post(app, "/conversations/c1/messages", {
    clientId: "a",
    text: "oi",
    userId: "maria",
  });
  expect(res.status).toBe(500);
});

test("mensagem nova de paciente sobe o contador e a última mensagem", async () => {
  const { app, addPatientMessage } = createApp({ conversationCount: 1 });
  await post(app, "/conversations/c1/read");
  addPatientMessage();
  const [conversation]: Conversation[] = await (
    await app.request("/conversations")
  ).json();
  expect(conversation.unread).toBe(1);
  const list: Message[] = await (
    await app.request("/conversations/c1/messages")
  ).json();
  expect(conversation.lastMessage).toBe(list.at(-1)!.text);
});

test("marcar como lida zera o contador", async () => {
  const { app, addPatientMessage } = createApp({ conversationCount: 1 });
  addPatientMessage();
  await post(app, "/conversations/c1/read");
  const [conversation]: Conversation[] = await (
    await app.request("/conversations")
  ).json();
  expect(conversation.unread).toBe(0);
});

test("nenhuma conversa começa com mensagem no futuro", async () => {
  // random sempre 0: a mensagem inicial cai o mais perto possível de agora
  const { app } = createApp({ conversationCount: 1, random: () => 0 });
  const [conversation]: Conversation[] = await (
    await app.request("/conversations")
  ).json();
  expect(Date.parse(conversation.lastMessageAt)).toBeLessThanOrEqual(
    Date.now(),
  );
});

test("outra pessoa não responde nem devolve a conversa assumida", async () => {
  const { app } = createApp({ conversationCount: 1, failRate: 0 });
  await post(app, "/conversations/c1/claim", { userId: "maria" });
  const send = await post(app, "/conversations/c1/messages", {
    clientId: "b",
    text: "oi",
    userId: "joao",
  });
  expect(send.status).toBe(409);
  const release = await post(app, "/conversations/c1/release", {
    userId: "joao",
  });
  expect(release.status).toBe(409);
});
