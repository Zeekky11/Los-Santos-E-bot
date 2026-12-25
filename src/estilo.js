import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, StringSelectMenuBuilder } from "discord.js";
import { config } from "./config.js";

export const COLOR = { base: 0xf1f5f8, sube: 0x5fd3a8, baja: 0xef7d7d, gris: 0x1c3446 };
export const dinero = (n) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("es-ES", { useGrouping: "always" })}`;
export const numero = (n) => n.toLocaleString("es-ES", { useGrouping: "always" });
export const pct = (n) => { const v = Math.round(n * 10) / 10; return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("es-ES")} %`; };
export const flecha = (n) => (n > 0 ? "▲" : n < 0 ? "▼" : "■");
export const color = (n) => (n > 0 ? COLOR.sube : n < 0 ? COLOR.baja : COLOR.base);
export const cuando = (d, f = "R") => `<t:${Math.floor(new Date(d).getTime() / 1000)}:${f}>`;
export const corta = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** Evita que un nombre escrito por alguien se lea como formato o mención. */
export const limpio = (s) => String(s ?? "").replace(/([\\*_~`|>[\]()#<@])/g, "\\$1");
/** Columnas alineadas dentro de un bloque de código. derecha: índices alineados a la derecha. */
export function tabla(filas, derecha = []) {
  const anchos = filas[0].map((_, i) => Math.max(...filas.map((f) => String(f[i]).length)));
  return "```\n" + filas.map((f) => f.map((c, i) => (derecha.includes(i) ? String(c).padStart(anchos[i]) : String(c).padEnd(anchos[i]))).join("  ").trimEnd()).join("\n").replaceAll("`", "'") + "\n```";
}

export const tarjeta = (titulo, tono = COLOR.base) => new EmbedBuilder().setColor(tono).setTitle(corta(titulo, 256));
export const enlace = (texto, ruta) => (config.web.startsWith("http") ? [new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(texto).setURL(config.web + ruta)] : []);
export const boton = (texto, id, estilo = "Secondary", apagado = false) => new ButtonBuilder().setLabel(texto).setCustomId(id).setStyle(ButtonStyle[estilo]).setDisabled(apagado);
export const fila = (...botones) => new ActionRowBuilder().addComponents(...botones.flat());
export const lista = (id, texto, opciones, extra = {}) => {
  const m = new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(texto).addOptions(opciones.slice(0, 25).map((o) => ({ ...o, label: corta(o.label, 100), ...(o.description ? { description: corta(o.description, 100) } : {}) })));
  if (extra.min !== undefined) m.setMinValues(extra.min);
  if (extra.max !== undefined) m.setMaxValues(extra.max);
  return fila(m);
};

// ---- Recuadros ----
// Todos los mensajes salen en un recuadro gris de Discord, sin barra de color y con los botones dentro.
export const V2 = MessageFlags.IsComponentsV2;
export const VACIO = "\u200b"; // marca invisible: separa los campos y permite volver a leerlos al editar
export const texto = (content, id) => ({ type: 10, content, ...(id ? { id } : {}) });
/** Un campo en columnas sale como "Nombre: valor"; los demás, como un apartado con su título. */
export const textoCampos = (campos) => campos.map(({ name, value, inline }) => {
  const n = name.replaceAll(VACIO, "").trim(), v = value.replaceAll(VACIO, "").trim();
  if (!n) return VACIO + v;
  return inline ? `**${n}**${VACIO}:${v.includes("\n") ? "\n" : " "}${v}` : `### ${n}${VACIO}\n${v}`;
}).join("\n");
/** ids: números para reconocer cada parte más tarde (solo los usa /embed). */
export function recuadro({ autor, titulo, cuerpo, foto, campos = [], imagen, pie, filas = [] }, ids = {}) {
  const arriba = [autor && texto(autor, ids.autor), titulo && texto(titulo, ids.titulo), cuerpo && texto(cuerpo, ids.cuerpo)].filter(Boolean);
  // Discord solo deja poner la foto a la derecha si hay texto al lado.
  if (foto && !arriba.length) arriba.push(texto(VACIO));
  const c = foto ? [{ type: 9, components: arriba, accessory: { type: 11, media: { url: foto }, ...(ids.foto ? { id: ids.foto } : {}) } }] : arriba;
  if (campos.length) c.push(...(c.length ? [{ type: 14 }] : []), texto(textoCampos(campos), ids.campos));
  if (imagen) c.push({ type: 12, items: [{ media: { url: imagen } }], ...(ids.imagen ? { id: ids.imagen } : {}) });
  c.push(...filas);
  if (pie) c.push(texto(pie, ids.pie));
  return { type: 17, components: c, ...(ids.todo ? { id: ids.todo } : {}) };
}
const json = (x) => x.toJSON?.() ?? x;
export const pequeno = (s) => s.split("\n").map((l) => `-# ${l}`).join("\n");
export const esV2 = (m) => !!m?.flags?.has?.(V2);
/** Al pasar un mensaje antiguo a este formato hay que vaciarle el contenido y los embeds. */
export const limpiar = (m) => (m && !esV2(m) ? { content: null, embeds: [] } : {});

/** Convierte { content, embeds, components } en un recuadro. Lo que ya viene convertido no se toca. */
export function panel(mensaje) {
  const { content, embeds = [], components = [], flags = 0, ...resto } = typeof mensaje === "string" ? { content: mensaje } : mensaje;
  if (flags & V2) return mensaje;
  const e = embeds[0] ? json(embeds[0]) : {}, filas = components.map(json).filter((f) => f.components.length);
  const hora = e.timestamp && `<t:${Math.floor(new Date(e.timestamp) / 1000)}:R>`, pie = [e.footer?.text, hora].filter(Boolean).join(" · ");
  return { ...resto, flags: flags | V2, components: [recuadro({
    titulo: e.title && `${e.description?.startsWith("# ") ? "###" : "##"} ${limpio(e.title)}`, cuerpo: [content, e.description].filter(Boolean).join("\n\n"),
    foto: e.thumbnail?.url, campos: e.fields, imagen: e.image?.url, pie: pie && pequeno(pie), filas,
  })] };
}
/** El mismo mensaje sin botones ni menús, y con una línea más si se indica. */
export function sinBotones(m, linea) {
  if (!esV2(m)) return { content: linea ?? m.content, components: [] };
  return { flags: V2, components: m.components.map(json).map((c) => (c.type === 17 ? { ...c, components: [...c.components.filter((x) => x.type !== 1), ...(linea ? [texto(linea)] : [])] } : c)).filter((c) => c.type !== 1) };
}
/** Hace que todas las respuestas de una interacción salgan en un recuadro. */
export function vestir(i) {
  let mismo = false; // si editReply cambia el mensaje del botón pulsado, y no una respuesta nueva
  const { reply, editReply, update, deferUpdate } = i;
  const previo = () => limpiar(mismo ? i.message : null);
  if (reply) i.reply = (x) => reply.call(i, panel(x));
  if (editReply) i.editReply = (x) => editReply.call(i, { ...panel(x), ...previo() });
  if (update) i.update = (x) => { mismo = true; return update.call(i, { ...panel(x), ...previo() }); };
  if (deferUpdate) i.deferUpdate = (x) => { mismo = true; return deferUpdate.call(i, x); };
  if (i.message) i.quitarBotones = () => editReply.call(i, sinBotones(i.message));
}
