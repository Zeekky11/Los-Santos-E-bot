import { Client, Events, GatewayIntentBits } from "discord.js";
import { config } from "./src/config.js";
import { atender, comandos } from "./src/reparto.js";
import { arrancar } from "./src/tareas.js";

const cliente = new Client({ intents: [GatewayIntentBits.Guilds] });
cliente.once(Events.ClientReady, async (c) => {
  try {
    await c.application.commands.set([...comandos.values()].map((x) => x.data), config.servidor);
  } catch (e) {
    console.error("No se pudieron registrar los comandos. Revisa GUILD_ID y que el bot esté invitado con applications.commands:", e.message);
  }
  console.log(`Conectado como ${c.user.tag}, con ${comandos.size} comandos`);
  arrancar(c);
});
cliente.on(Events.InteractionCreate, atender);
cliente.on(Events.Error, (e) => console.error("Discord:", e.message));
process.on("unhandledRejection", (e) => console.error("Sin atender:", e));
for (const s of ["SIGINT", "SIGTERM"]) process.once(s, () => cliente.destroy().finally(() => process.exit(0)));
cliente.login(config.token);
