import { ActivityType } from "discord.js";
import { menuEmpresas, tablon } from "./comandos/mercado.js";
import { config } from "./config.js";
import { dinero, flecha, limpiar, panel, pct } from "./estilo.js";
import { mercado, web } from "./web.js";

let anterior = "", turno = 0;
const contenido = (l) => panel({ embeds: [tablon(l)], components: menuEmpresas(l) });
const firma = (l) => JSON.stringify(l.map((e) => [e.id, e.nombre, e.precio, Math.round(e.cambio * 10)]));

export async function publicar(cliente, canal, discordId) {
  const l = await mercado(), viejo = await web("panel");
  const m = await canal.send(contenido(l));
  await web("panel", discordId, { canal: canal.id, mensaje: m.id });
  anterior = firma(l);
  if (viejo.canal) (await cliente.channels.fetch(viejo.canal).catch(() => null))?.messages?.delete(viejo.mensaje).catch(() => {});
}

async function actualizar(cliente) {
  const l = await mercado();
  if (l.length) {
    const e = l[turno++ % l.length];
    cliente.user.setActivity({ name: `${e.simbolo ?? e.nombre} ${dinero(e.precio)} ${flecha(Math.round(e.cambio * 10))} ${pct(e.cambio)}`, type: ActivityType.Watching });
  }
  if (firma(l) === anterior) return;
  const p = await web("panel");
  if (p.canal) {
    try {
      const canal = await cliente.channels.fetch(p.canal);
      const m = await canal.messages.fetch({ message: p.mensaje, force: true });
      await m.edit({ ...contenido(l), ...limpiar(m) });
    } catch (e) {
      // 10003 canal borrado, 10008 mensaje borrado: se deja de actualizar.
      if (e.code !== 10003 && e.code !== 10008) throw e;
      await web("panel", null, { canal: "", quitar: true });
    }
  }
  anterior = firma(l);
}

const { vinculado, staff, niveles } = config.roles;
const gestionados = [vinculado, staff, ...niveles].filter(Boolean);
async function roles(cliente) {
  const servidor = await cliente.guilds.fetch(config.servidor);
  const { lista, bajas } = await web("roles");
  const ajustar = async (id, deseados) => {
    const m = await servidor.members.fetch(id).catch((e) => { if (e.code === 10007 || e.code === 10013) return null; throw e; });
    if (!m) return;
    const poner = deseados.filter((r) => r && !m.roles.cache.has(r)), quitar = gestionados.filter((r) => !deseados.includes(r) && m.roles.cache.has(r));
    if (poner.length) await m.roles.add(poner, "Sincronizado con la web");
    if (quitar.length) await m.roles.remove(quitar, "Sincronizado con la web");
  };
  for (const p of lista) await ajustar(p.id, [vinculado, p.staff ? staff : null, niveles[p.nivel]]);
  for (const id of bajas) await ajustar(id, []);
  if (bajas.length) await web("roles", null, { quitados: bajas });
}

/** Repite sin solaparse, y un fallo no detiene las siguientes. */
function cada(ms, nombre, tarea) {
  const vuelta = async () => {
    await tarea().catch((e) => console.error(`${nombre}:`, e.message));
    setTimeout(vuelta, ms);
  };
  void vuelta();
}
export function arrancar(cliente) {
  cada(60_000, "Tablón", () => actualizar(cliente));
  if (gestionados.length) cada(10 * 60_000, "Roles", () => roles(cliente));
}
