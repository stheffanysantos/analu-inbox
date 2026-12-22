import { Suspense } from "react";
import { ConversationList } from "@/components/ConversationList";
import { conversations } from "@/data/fixtures";

export default function Home() {
  return (
    <main className="flex h-screen">
      <aside className="w-80 overflow-y-auto border-r">
        <Suspense fallback={<p className="p-3">Carregando...</p>}>
          <ConversationList conversations={conversations} />
        </Suspense>
      </aside>
      <section className="flex-1 p-4 text-gray-500">
        Selecione uma conversa
      </section>
    </main>
  );
}
