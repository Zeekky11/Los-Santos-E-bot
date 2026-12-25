import * as cuenta from "./comandos/cuenta.js";
import * as embed from "./comandos/embed.js";
import * as mercado from "./comandos/mercado.js";
import * as operar from "./comandos/operar.js";
import * as staff from "./comandos/staff.js";
import { vestir } from "./estilo.js";
import { Fallo } from "./web.js";

const modulos = [mercado, operar, cuenta, staff, embed];
export const comandos = new Map(modulos.flatMap((m) => m.comandos).map((c) => [c.data.name, c]));
const componentes = Object.assign({}, ...modulos.map((m) => m.componentes));

/** Lleva cada interacción a su función y explica los errores a la persona. */
export async function atender(i) {
  if (i.isAutocomplete()) {
    try { await comandos.get(i.commandName)?.sugerir?.(i); } catch { await i.respond([]).catch(() => {}); }
    return;
  }
  vestir(i);
  try {
    if (i.isChatInputCommand()) return await comandos.get(i.commandName)?.ejecutar(i);
    if (i.isMessageComponent() || i.isModalSubmit()) {
      const [nombre, ...datos] = i.customId.split(":");
      if (Object.hasOwn(componentes, nombre)) return await componentes[nombre](i, datos);
    }
  } catch (e) {
    if (!(e instanceof Fallo)) console.error(i.commandName ?? i.customId, e);
    const content = e instanceof Fallo ? e.message : "Algo ha fallado. Inténtalo de nuevo.";
    await (i.deferred || i.replied ? i.editReply({ content, embeds: [], components: [], files: [] }) : i.reply({ content, flags: 64 })).catch(() => {});
  }
}
