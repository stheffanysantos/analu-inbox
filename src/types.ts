// Quem está cuidando da conversa no momento.
export type Assignee = "agent" | "team";

// Quem escreveu a mensagem: define a cor e o lado do balão.
export type Author = "patient" | "agent" | "team";

export type Conversation = {
  id: string;
  patientName: string;
  phone: string;
  assignee: Assignee;
  // id da pessoa da equipe que assumiu (só existe quando assignee = "team")
  assignedTo?: string;
  lastMessage: string;
  lastMessageAt: string; // data ISO, usada para ordenar a lista
  unread: number;
};

export type Message = {
  id: string;
  // gerado no navegador antes do envio; a API usa para ignorar envios repetidos
  clientId?: string;
  conversationId: string;
  author: Author;
  text: string;
  createdAt: string; // data ISO
};

// Estado de envio: só existe no navegador, a API não conhece.
export type SendStatus = "sending" | "sent" | "failed";

// Mensagem como a tela mostra. O status só existe nas enviadas pela equipe
// por este sistema; mensagens de paciente e agente não têm.
export type UiMessage = Message & { status?: SendStatus };
