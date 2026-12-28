import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Conversation, Message } from "../src/types";

const firstNames = [
  "Ana",
  "Bruno",
  "Carla",
  "Diego",
  "Elisa",
  "Fábio",
  "Gabriela",
  "Hugo",
  "Isabela",
  "João",
  "Larissa",
  "Marcos",
  "Natália",
  "Otávio",
  "Paula",
  "Rafael",
  "Sofia",
  "Tiago",
  "Vanessa",
  "Yuri",
];
const lastNames = [
  "Souza",
  "Lima",
  "Mendes",
  "Rocha",
  "Freitas",
  "Nunes",
  "Alves",
  "Costa",
  "Pereira",
  "Ribeiro",
  "Carvalho",
  "Gomes",
  "Martins",
  "Araújo",
  "Barbosa",
];
const patientTexts = [
  "Oi, tudo bem?",
  "Vocês atendem sábado?",
  "Quero remarcar minha consulta",
  "Qual o valor da consulta?",
  "O resultado do exame saiu?",
  "Quero falar com uma pessoa, por favor",
  "Vocês aceitam convênio?",
  "Obrigado!",
  "Posso levar acompanhante?",
  "Que horas abre amanhã?",
];

type Options = {
  conversationCount?: number;
  failRate?: number; // fração dos envios que falham (0.15 = 15%)
  random?: () => number; // trocável nos testes para não depender da sorte
};

// Cria a API com os dados em memória. Cada chamada começa do zero,
// o que deixa cada teste independente.
export function createApp({
  conversationCount = 500,
  failRate = 0.15,
  random = Math.random,
}: Options = {}) {
  const conversations = new Map<string, Conversation>();
  const messages = new Map<string, Message[]>(); // por conversa

  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];

  // Gera as conversas com a última mensagem nas últimas 72 horas.
  for (let i = 1; i <= conversationCount; i++) {
    const id = `c${i}`;
    // Menos 1 minuto: a resposta do agente (1 minuto depois) nunca fica no futuro.
    const createdAt = new Date(
      Date.now() - 60_000 - random() * 72 * 3600_000,
    ).toISOString();
    const first: Message = {
      id: `${id}-m1`,
      conversationId: id,
      author: "patient",
      text: pick(patientTexts),
      createdAt,
    };
    // O agente responde um minuto depois, para o histórico ter os dois lados.
    const reply: Message = {
      id: `${id}-m2`,
      conversationId: id,
      author: "agent",
      text: "Olá! Sou a assistente virtual da clínica. Como posso ajudar?",
      createdAt: new Date(Date.parse(createdAt) + 60_000).toISOString(),
    };
    conversations.set(id, {
      id,
      patientName: `${pick(firstNames)} ${pick(lastNames)}`,
      phone: `(11) 90000-${String(i).padStart(4, "0")}`, // telefone fictício, único
      assignee: "agent",
      lastMessage: reply.text,
      lastMessageAt: reply.createdAt,
      unread: random() < 0.3 ? 1 : 0,
    });
    messages.set(id, [first, reply]);
  }

  // Grava uma mensagem e atualiza o resumo da conversa.
  function addMessage(conversation: Conversation, message: Message) {
    messages.get(conversation.id)!.push(message);
    conversation.lastMessage = message.text;
    conversation.lastMessageAt = message.createdAt;
  }

  // Simula um paciente escrevendo numa conversa qualquer.
  function addPatientMessage() {
    const conversation = conversations.get(
      `c${1 + Math.floor(random() * conversationCount)}`,
    )!;
    addMessage(conversation, {
      id: crypto.randomUUID(),
      conversationId: conversation.id,
      author: "patient",
      text: pick(patientTexts),
      createdAt: new Date().toISOString(),
    });
    conversation.unread += 1;
    return conversation;
  }

  const app = new Hono();
  // O Next roda em outra porta (3000), então a API precisa liberar CORS.
  app.use("*", cors());

  app.get("/conversations", (c) => c.json([...conversations.values()]));

  app.get("/conversations/:id/messages", (c) => {
    const list = messages.get(c.req.param("id"));
    if (!list) return c.json({ error: "Conversa não encontrada" }, 404);
    return c.json(list);
  });

  // Assumir: recusa (409) se outra pessoa da equipe já assumiu.
  app.post("/conversations/:id/claim", async (c) => {
    const conversation = conversations.get(c.req.param("id"));
    if (!conversation) return c.json({ error: "Conversa não encontrada" }, 404);
    const { userId } = await c.req.json<{ userId: string }>();
    if (
      conversation.assignee === "team" &&
      conversation.assignedTo !== userId
    ) {
      return c.json(
        { error: "Outra pessoa da equipe já assumiu esta conversa" },
        409,
      );
    }
    conversation.assignee = "team";
    conversation.assignedTo = userId;
    return c.json(conversation);
  });

  // Devolver ao agente: só quem assumiu pode devolver.
  app.post("/conversations/:id/release", async (c) => {
    const conversation = conversations.get(c.req.param("id"));
    if (!conversation) return c.json({ error: "Conversa não encontrada" }, 404);
    const { userId } = await c.req.json<{ userId: string }>();
    if (
      conversation.assignee === "team" &&
      conversation.assignedTo !== userId
    ) {
      return c.json({ error: "Só quem assumiu pode devolver" }, 409);
    }
    conversation.assignee = "agent";
    delete conversation.assignedTo;
    return c.json(conversation);
  });

  // Marcar como lida: zera o contador.
  app.post("/conversations/:id/read", (c) => {
    const conversation = conversations.get(c.req.param("id"));
    if (!conversation) return c.json({ error: "Conversa não encontrada" }, 404);
    conversation.unread = 0;
    return c.json(conversation);
  });

  // Enviar mensagem da equipe.
  app.post("/conversations/:id/messages", async (c) => {
    const conversation = conversations.get(c.req.param("id"));
    if (!conversation) return c.json({ error: "Conversa não encontrada" }, 404);
    const { clientId, text, userId } = await c.req.json<{
      clientId: string;
      text: string;
      userId: string;
    }>();

    // Mesmo clientId já gravado: é uma repetição, devolve a mensagem existente.
    const existing = messages
      .get(conversation.id)!
      .find((m) => m.clientId === clientId);
    if (existing) return c.json(existing);

    // Só quem assumiu responde. Com o agente, assignedTo não existe.
    if (conversation.assignedTo !== userId) {
      return c.json({ error: "Assuma a conversa para responder" }, 409);
    }
    // Falha de propósito em parte dos envios.
    if (random() < failRate) {
      return c.json({ error: "Falha simulada no envio" }, 500);
    }

    const message: Message = {
      id: crypto.randomUUID(),
      clientId,
      conversationId: conversation.id,
      author: "team",
      text,
      createdAt: new Date().toISOString(),
    };
    addMessage(conversation, message);
    return c.json(message, 201);
  });

  return { app, addPatientMessage };
}
