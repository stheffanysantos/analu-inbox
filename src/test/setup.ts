// Adiciona verificações como toBeDisabled() e toBeInTheDocument().
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Desmonta a tela depois de cada teste, para um não interferir no outro.
afterEach(() => cleanup());
