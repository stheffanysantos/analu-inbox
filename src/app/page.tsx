import { Suspense } from "react";
import { Inbox } from "@/components/Inbox";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-3">Carregando...</p>}>
      <Inbox />
    </Suspense>
  );
}
