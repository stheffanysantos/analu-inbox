// Adiciona verificações como toBeDisabled() e toBeInTheDocument().
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Desmonta a tela depois de cada teste, para um não interferir no outro.
afterEach(() => cleanup());

// O jsdom não calcula tamanhos (tudo é 0), e a lista virtualizada não
// mostraria nenhuma linha. Aqui fingimos um tamanho de tela.
// Os testes da API rodam sem navegador, por isso o "if".
if (typeof HTMLElement !== "undefined") {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { value: 600 });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { value: 320 });
  HTMLElement.prototype.scrollTo = () => {};
}
