import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Suspense } from "react";
import { expect, test } from "vitest";
import { Inbox } from "@/components/Inbox";

// Igual à page.tsx: o Suspense é necessário por causa do use(browser()).
async function renderInbox() {
  render(
    <Suspense fallback={null}>
      <Inbox />
    </Suspense>,
  );
  // espera a lista aparecer
  await screen.findByRole("button", { name: /Diego Rocha/ });
}

// Nomes dos pacientes na ordem em que aparecem na lista.
function namesInList() {
  return within(screen.getByRole("list"))
    .getAllByRole("button")
    .map((b) => b.querySelector("p")?.textContent);
}

test("lista ordenada pela mensagem mais recente", async () => {
  await renderInbox();
  expect(namesInList()).toEqual([
    "Diego Rocha",
    "Bruno Lima",
    "Ana Souza",
    "Fábio Nunes",
    "Carla Mendes",
    "Elisa Freitas",
  ]);
});

test("aba Com a equipe mostra só conversas com a equipe", async () => {
  const user = userEvent.setup();
  await renderInbox();
  await user.click(screen.getByRole("button", { name: "Com a equipe" }));
  expect(namesInList()).toEqual(["Bruno Lima", "Elisa Freitas"]);
});

test("contador aparece só quando há não lidas", async () => {
  await renderInbox();
  const elisa = screen.getByRole("button", { name: /Elisa Freitas/ });
  const fabio = screen.getByRole("button", { name: /Fábio Nunes/ });
  expect(elisa).toHaveTextContent("3");
  expect(within(fabio).queryByText("0")).not.toBeInTheDocument();
});

test("conversa aberta mostra os três tipos de balão", async () => {
  const user = userEvent.setup();
  await renderInbox();
  await user.click(screen.getByRole("button", { name: /Bruno Lima/ }));
  const balloons = within(screen.getAllByRole("list")[1]);
  expect(balloons.getAllByText("Paciente").length).toBeGreaterThan(0);
  expect(balloons.getByText("Agente")).toBeInTheDocument();
  expect(balloons.getByText("Equipe")).toBeInTheDocument();
});

test("assumir, responder e devolver", async () => {
  const user = userEvent.setup();
  await renderInbox();

  // abre a conversa do Diego, que está com o agente
  await user.click(screen.getByRole("button", { name: /Diego Rocha/ }));
  const input = screen.getByLabelText("Mensagem");
  expect(input).toBeDisabled(); // com o agente, só leitura

  await user.click(screen.getByRole("button", { name: "Assumir conversa" }));
  expect(input).toBeEnabled();

  await user.type(input, "Olá, Diego!{Enter}");
  expect(screen.getAllByText("Olá, Diego!").length).toBeGreaterThan(0);

  await user.click(screen.getByRole("button", { name: "Devolver ao agente" }));
  expect(input).toBeDisabled();
});
