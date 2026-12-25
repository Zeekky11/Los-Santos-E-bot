import { config } from "./config.js";

const cabeceras = { "Content-Type": "application/json", Authorization: `Bearer ${config.secreto}` };
const MENSAJES = {
  sin_vincular: "Primero vincula tu cuenta: entra en la web, abre tu perfil, pulsa **Vincular Discord** y usa aquí `/vincular` con el código.",
  staff: "Esto es solo para el staff de la web.", suspendido: "Tu cuenta está suspendida.", operar_apagado: "Ahora mismo no se puede operar desde Discord. Hazlo en la web.",
  saldo: "No tienes saldo suficiente.", acciones: "No tienes tantas acciones libres.", maximo: "Superas el máximo de acciones por persona.",
  limite: "Ese precio se aleja demasiado del último. Prueba con uno más cercano.", propia: "Se cruzaría con una orden de tu propia cuenta.",
  repetida: "Esa orden ya se había enviado.", cerrado: "Ese negocio no cotiza ahora. Elige uno de la lista que aparece al escribir.", datos: "Revisa los datos.",
  no_pendiente: "Eso ya no está pendiente.", ya_resuelta: "Alguien del staff ya lo había resuelto.", nadie: "No encuentro a esa persona. Elígela de la lista que aparece al escribir.",
  alerta_precio: "Pon un precio distinto al actual.", alerta_max: "Tienes 10 alertas, el máximo. Quita alguna con `/alerta ver`.",
  consultas_max: "Ya tienes 3 consultas abiertas. Espera respuesta o cierra alguna en la web.",
  codigo: "Ese código no existe o ha caducado. Genera otro en tu perfil de la web.", discord_usado: "Este Discord ya está vinculado a otra cuenta.",
  cuenta_usada: "Esa cuenta de la web ya tiene un Discord vinculado.", oculto: "Ese perfil es privado.",
};
/** Fallo con un texto que se le puede enseñar a la persona. */
export class Fallo extends Error {
  constructor(codigo) { super(MENSAJES[codigo] ?? "La web no responde ahora. Inténtalo en un momento."); this.codigo = codigo; }
}

async function pedir(ruta, opciones = {}) {
  let r;
  try {
    r = await fetch(config.web + ruta, { ...opciones, headers: cabeceras, signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    console.error("Web:", ruta, e.message);
    throw new Fallo("red");
  }
  if (r.ok) return r;
  const { error } = await r.json().catch(() => ({}));
  if (r.status === 401) console.error("La web rechaza la clave: DISCORD_BOT_SECRET tiene que ser igual en el bot y en la web.");
  else if (!MENSAJES[error]) console.error("Web:", ruta, r.status, error ?? "");
  throw new Fallo(error);
}

const SISTEMA = "000000000000000000"; // tareas del bot que no son de nadie
/** Llama a una acción de la web en nombre de una persona de Discord. */
export const web = async (accion, discordId, datos = {}) =>
  (await pedir("/api/discord/bot", { method: "POST", body: JSON.stringify({ ...datos, accion, discordId: discordId ?? SISTEMA }) })).json();

export const vincular = async (codigo, usuario) =>
  (await pedir("/api/discord/vincular", { method: "POST", body: JSON.stringify({ codigo, discordId: usuario.id, nombre: usuario.username }) })).json();
export const perfilDe = async (id) => (await pedir(`/api/discord/perfil?discordId=${id}&propio=0`)).json();

/** PNG con la evolución del precio, o null: si falla, la ficha sale sin gráfico. */
export const grafico = async (id) => {
  try { return Buffer.from(await (await pedir(`/api/discord/grafico?id=${encodeURIComponent(id)}`)).arrayBuffer()); } catch { return null; }
};

// La lista de empresas se usa en cada letra del autocompletado: se guarda 30 segundos.
let guardada = { lista: [], hasta: 0 };
export async function mercado() {
  if (Date.now() > guardada.hasta) guardada = { lista: (await web("mercado")).lista, hasta: Date.now() + 30_000 };
  return guardada.lista;
}
