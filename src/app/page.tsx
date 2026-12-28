import { Suspense } from "react";
import { Inbox } from "@/components/Inbox";
import { Providers } from "@/components/Providers";

export default function Home() {
  return (
    <Providers>
      <Suspense fallback={<p className="p-3">Carregando...</p>}>
        <Inbox />
      </Suspense>
    </Providers>
  );
}
