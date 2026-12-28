import type { Conversation, Message } from "@/types";

// Endereço da API falsa (server/index.ts).
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

// Identifica a pessoa da equipe. Cada aba do navegador ganha um id próprio
// (sessionStorage é por aba), então duas abas fazem papel de duas pessoas.
export function getUserId() {
  let id = sessionStorage.getItem("userId");
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem("userId", id);
  }
  return id;
}

// Erro com o status HTTP, para a tela saber diferenciar 409 de 500.
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Erro na API");
  return data;
}

export const api = {
  getConversations: () => request<Conversation[]>("/conversations"),
  getMessages: (id: string) =>
    request<Message[]>(`/conversations/${id}/messages`),
  claim: (id: string) =>
    request<Conversation>(`/conversations/${id}/claim`, {
      userId: getUserId(),
    }),
  release: (id: string) =>
    request<Conversation>(`/conversations/${id}/release`, {
      userId: getUserId(),
    }),
  markRead: (id: string) =>
    request<Conversation>(`/conversations/${id}/read`, {}),
  sendMessage: (id: string, clientId: string, text: string) =>
    request<Message>(`/conversations/${id}/messages`, {
      clientId,
      text,
      userId: getUserId(),
    }),
};
