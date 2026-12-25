import { ActionRowBuilder, ModalBuilder, SlashCommandBuilder, TextInputBuilder, TextInputStyle } from "discord.js";
import { boton, COLOR, cuando, dinero, enlace, fila, limpio, lista, numero, tarjeta } from "../estilo.js";
import { web } from "../web.js";
import { empresa, resolver, sugerir } from "./mercado.js";

const LADO = { C: "COMPRA", V: "VENTA" };
const campo = (id, texto, ejemplo, obligatorio = true) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(texto).setPlaceholder(ejemplo).setStyle(TextInputStyle.Short).setRequired(obligatorio).setMaxLength(9));
/** "1.500", "$ 1500" → 1500; vacío → null; otra cosa → NaN (la web lo rechaza). */
export const leer = (s) => { const t = (s ?? "").replace(/[\s.$]/g, ""); return t === "" ? null : /^\d+$/.test(t) ? Number(t) : NaN; };

async function resumen(i, l, id, cantidad, precio) {
  const r = await web("preparar", i.user.id, { lado: LADO[l], id, cantidad, ...(precio == null ? {} : { precio }) });
  const compra = l === "C", quedan = r.cantidad - r.ya;
  const t = tarjeta(`${compra ? "Comprar" : "Vender"} ${numero(r.cantidad)} de ${r.nombre}`, compra ? COLOR.sube : COLOR.baja)
    .setDescription(r.ya === 0 ? `Ahora nadie ${compra ? "vende" : "compra"} a ese precio. La orden quedará esperando y podrás cancelarla.`
      : `Se ${r.ya === 1 ? "completaría" : "completarían"} ahora **${numero(r.ya)}** a ${dinero(r.media)} de media${quedan ? `, y ${numero(quedan)} ${quedan === 1 ? "quedaría" : "quedarían"} esperando` : ""}.`)
    .addFields({ name: compra ? "Pagas por acción, como máximo" : "Aceptas por acción, como mínimo", value: dinero(r.precio), inline: true },
      { name: `Comisión (${r.comisionPct.toLocaleString("es-ES")} %)`, value: dinero(r.comision), inline: true },
      { name: compra ? "Total máximo" : "Recibes como mínimo", value: `**${dinero(r.total)}**`, inline: true })
    .setFooter({ text: `Con el personaje ${r.personaje}` });
  // Todo va en el botón, con una clave única: pulsarlo dos veces no crea dos órdenes.
  await i.editReply({ embeds: [t], components: [fila(boton(compra ? "Confirmar compra" : "Confirmar venta", `ok:${l}:${r.id}:${r.clave}:${r.cantidad}:${r.precio}`, compra ? "Success" : "Danger"), boton("No, dejarlo", "no"))] });
}

const comando = (nombre, l, desc) => ({
  data: new SlashCommandBuilder().setName(nombre).setDescription(desc).addStringOption(empresa)
    .addIntegerOption((o) => o.setName("cantidad").setDescription("Cuántas acciones").setRequired(true).setMinValue(1).setMaxValue(100_000))
    .addIntegerOption((o) => o.setName("precio").setDescription(l === "C" ? "Máximo por acción (si no, el mejor de ahora)" : "Mínimo por acción (si no, el mejor de ahora)").setMinValue(1).setMaxValue(100_000_000)),
  sugerir,
  async ejecutar(i) {
    await i.deferReply({ flags: 64 });
    await resumen(i, l, await resolver(i.options.getString("empresa", true)), i.options.getInteger("cantidad", true), i.options.getInteger("precio"));
  },
});

async function verOrdenes(i, aviso = "") {
  const { nombre, lista: l } = await web("ordenes", i.user.id);
  const t = tarjeta("Tus órdenes en espera").setFooter({ text: `Personaje: ${nombre}` })
    .setDescription(aviso + (l.length ? l.map((o) => `**${o.lado === "COMPRA" ? "Compra" : "Venta"}** de ${numero(o.quedan)} de ${limpio(o.empresa)} a ${dinero(o.precio)}, ${cuando(o.creado)}`).join("\n") : "No tienes ninguna."));
  await i.editReply({ embeds: [t], components: l.length ? [lista("can", "Cancelar una orden", l.map((o) => ({ label: `${o.lado === "COMPRA" ? "Compra" : "Venta"} de ${o.quedan}, ${o.empresa}`, description: `A ${dinero(o.precio)}`, value: o.id })))] : [] });
}

export const comandos = [
  comando("comprar", "C", "Compra acciones de una empresa"),
  comando("vender", "V", "Vende acciones de una empresa"),
  {
    data: new SlashCommandBuilder().setName("ordenes").setDescription("Tus órdenes en espera, para verlas o cancelarlas"),
    async ejecutar(i) { await i.deferReply({ flags: 64 }); await verOrdenes(i); },
  },
];

export const componentes = {
  // Botones Comprar y Vender de una ficha: piden la cantidad en una ventana.
  async op(i, [l, id]) {
    await i.showModal(new ModalBuilder().setCustomId(`mop:${l}:${id}`).setTitle(l === "C" ? "Comprar acciones" : "Vender acciones")
      .addComponents(campo("cantidad", "Cuántas acciones", "Ej. 10"), campo("precio", l === "C" ? "Máximo por acción (opcional)" : "Mínimo por acción (opcional)", "Vacío: el mejor precio de ahora", false)));
  },
  async mop(i, [l, id]) {
    await i.deferReply({ flags: 64 });
    await resumen(i, l, id, leer(i.fields.getTextInputValue("cantidad")), leer(i.fields.getTextInputValue("precio")));
  },
  async ok(i, [l, id, clave, n, p]) {
    await i.deferUpdate();
    await i.quitarBotones();
    const r = await web("ordenar", i.user.id, { lado: LADO[l], id, clave, cantidad: Number(n), precio: Number(p) });
    const compra = l === "C", quedan = r.cantidad - r.hecha;
    const t = tarjeta(r.hecha === 0 ? "Orden publicada" : `Has ${compra ? "comprado" : "vendido"} ${numero(r.hecha)} de ${r.nombre}`, COLOR.sube)
      .setDescription([r.hecha > 0 && `A ${dinero(r.media)} de media.`, quedan > 0 && `${numero(quedan)} ${quedan === 1 ? "queda" : "quedan"} esperando a ${dinero(r.precio)}. Te aviso por privado cuando se ${quedan === 1 ? "complete" : "completen"}.`, `Saldo disponible: **${dinero(r.saldo)}**`].filter(Boolean).join("\n"));
    await i.editReply({ embeds: [t], components: [fila(...(quedan ? [boton("Ver mis órdenes", "ord")] : []), boton("Ver mi cartera", "car"), enlace("Abrir empresa", `/mercado/${id}`))] });
  },
  async no(i) { await i.update({ content: "No se ha hecho nada.", embeds: [], components: [] }); },
  async ord(i) { await i.deferReply({ flags: 64 }); await verOrdenes(i); },
  async can(i) {
    await i.deferUpdate();
    await web("cancelar", i.user.id, { id: i.values[0] });
    await verOrdenes(i, "Orden cancelada: lo apartado ha vuelto a tu cuenta.\n\n");
  },
};
