// Círculo com as iniciais do paciente. É só enfeite: o nome completo aparece
// ao lado, então o leitor de tela ignora (aria-hidden).
export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-medium text-white"
    >
      {initials}
    </span>
  );
}
