import { createApp } from "./app";

const { app, addPatientMessage } = createApp();

// A cada 3 segundos um paciente manda mensagem numa conversa qualquer.
setInterval(addPatientMessage, 3000);

console.log("API falsa em http://localhost:3001");

// O Bun sobe um servidor HTTP com o que for exportado assim.
const server = { port: 3001, fetch: app.fetch };
export default server;
