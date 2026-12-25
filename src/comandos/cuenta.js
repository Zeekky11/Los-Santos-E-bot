import { ActionRowBuilder, AttachmentBuilder, EmbedBuilder, ModalBuilder, SlashCommandBuilder, TextInputBuilder, TextInputStyle } from "discord.js";
import { boton, COLOR, color, corta, cuando, dinero, enlace, fila, limpio, lista, numero, tabla, tarjeta } from "../estilo.js";
import { Fallo, perfilDe, vincular, web } from "../web.js";
import { empresa, resolver, sugerir } from "./mercado.js";
import { leer } from "./operar.js";

const privado = { flags: 64 };
const sacarImagen = (dato, nombre) => {
  const m = /^data:image\/(png|jpeg|webp|gif);base64,(.+)$/.exec(dato ?? "");
  return m ? new AttachmentBuilder(Buffer.from(m[2], "base64"), { name: `${nombre}.${m[1]}` }) : null;
};

async function verCartera(i) {
  const c = await web("cartera", i.user.id);
  const valor = c.lista.reduce((t, p) => t + p.precio * p.acciones, 0), g = valor - c.lista.reduce((t, p) => t + p.coste, 0);
  const t = tarjeta(`Cartera de ${c.nombre}`, color(g)).setDescription(`# ${dinero(c.saldo + valor + c.apartado)}\nEn total, nivel ${c.nivel}`)
    .addFields({ name: "Disponible", value: dinero(c.saldo), inline: true }, { name: "En acciones", value: dinero(valor), inline: true }, { name: "Ganancia o pérdida", value: `${g > 0 ? "+" : ""}${dinero(g)}`, inline: true });
  if (c.lista.length) t.addFields({ name: "Tus acciones", value: tabla(c.lista.slice(0, 15).map((p) => { const x = p.precio * p.acciones - p.coste; return [p.simbolo ?? corta(p.nombre, 8), numero(p.acciones), dinero(p.precio * p.acciones), `${x > 0 ? "+" : ""}${dinero(x)}`]; }), [1, 2, 3]) });
  if (c.ordenes) t.addFields({ name: "Órdenes en espera", value: `${c.ordenes}${c.apartado ? `, con ${dinero(c.apartado)} apartados` : ""}` });
  await i.editReply({ embeds: [t], components: [fila(...(c.ordenes ? [boton("Mis órdenes", "ord")] : []), boton("Movimientos", "mov"), enlace("Depositar o retirar", "/cartera#billetera"))] });
}
async function verMovimientos(i) {
  const m = await web("movimientos", i.user.id);
  await i.editReply({ embeds: [tarjeta("Últimos movimientos").setFooter({ text: `Personaje: ${m.nombre}` })
    .setDescription(m.lista.length ? m.lista.map((x) => `**${x.cantidad > 0 ? "+" : ""}${dinero(x.cantidad)}** ${x.tipo}, ${cuando(x.creado)}`).join("\n") : "Todavía no hay movimientos.")] });
}
async function verAvisos(i, datos) {
  const { lista: l } = await web("avisos", i.user.id, datos);
  await i.editReply({ embeds: [tarjeta("Avisos por mensaje privado").setDescription(l.map((a) => `${a.activo ? "🔔" : "🔕"} ${a.nombre}`).join("\n") + "\n\nElige abajo los que quieres recibir. Las alertas de precio van aparte, con `/alerta`.")],
    components: [lista("avi", "Qué avisos quieres", l.map((a) => ({ label: a.nombre, value: a.id, default: a.activo })), { min: 0, max: l.length })] });
}
async function verAlertas(i, aviso = "") {
  const { lista: l } = await web("alertas", i.user.id);
  await i.editReply({ embeds: [tarjeta("Tus alertas de precio").setDescription(aviso + (l.length ? l.map((a) => `${limpio(a.empresa)}: cuando ${a.sube ? "suba" : "baje"} a **${dinero(a.precio)}**`).join("\n") : "No tienes ninguna. Crea una con `/alerta crear`."))],
    components: l.length ? [lista("qal", "Quitar una alerta", l.map((a) => ({ label: `${a.empresa}, ${dinero(a.precio)}`, value: a.id })))] : [] });
}
async function crearAlerta(i, id, precio) {
  const a = await web("alertar", i.user.id, { id, precio });
  await i.editReply({ embeds: [tarjeta("Alerta creada", COLOR.sube).setDescription(`Te escribiré por privado cuando **${limpio(a.empresa)}** ${a.sube ? "suba" : "baje"} a **${dinero(a.precio)}**. Ahora está a ${dinero(a.actual)}.`)], components: [fila(boton("Ver mis alertas", "val"))] });
}

const AYUDA = [
  ["Mercado", "`/mercado` todas las empresas\n`/empresa` precio, gráfico y órdenes\n`/ranking` mayores inversores\n`/servidor` estado de VW-RP"],
  ["Invertir", "`/comprar` y `/vender` con confirmación\n`/ordenes` ver o cancelar las que esperan\n`/alerta` avisos de precio"],
  ["Tu cuenta", "`/cartera` saldo y acciones\n`/movimientos` últimos movimientos\n`/perfil` tarjeta de perfil\n`/vip` tu nivel\n`/financiacion` tu préstamo\n`/personaje` cambiar de personaje\n`/avisos` mensajes privados"],
  ["Ayuda", "`/consulta` escribir al staff\n`/vincular` unir tu Discord con la web"],
];

export const comandos = [
  { data: new SlashCommandBuilder().setName("cartera").setDescription("Tu saldo, tus acciones y lo que ganas (solo lo ves tú)"), async ejecutar(i) { await i.deferReply(privado); await verCartera(i); } },
  { data: new SlashCommandBuilder().setName("saldo").setDescription("Tu saldo disponible (solo lo ves tú)"), async ejecutar(i) { await i.deferReply(privado); const c = await web("cartera", i.user.id); await i.editReply(`**${limpio(c.nombre)}** tiene **${dinero(c.saldo)}** disponibles.`); } },
  { data: new SlashCommandBuilder().setName("movimientos").setDescription("Tus últimos movimientos de dinero"), async ejecutar(i) { await i.deferReply(privado); await verMovimientos(i); } },
  { data: new SlashCommandBuilder().setName("avisos").setDescription("Elige qué te aviso por mensaje privado"), async ejecutar(i) { await i.deferReply(privado); await verAvisos(i); } },
  {
    data: new SlashCommandBuilder().setName("alerta").setDescription("Avisos cuando una empresa llegue a un precio")
      .addSubcommand((s) => s.setName("crear").setDescription("Crea una alerta").addStringOption(empresa).addIntegerOption((o) => o.setName("precio").setDescription("Precio que esperas").setRequired(true).setMinValue(1).setMaxValue(100_000_000)))
      .addSubcommand((s) => s.setName("ver").setDescription("Mira o quita tus alertas")),
    sugerir,
    async ejecutar(i) {
      await i.deferReply(privado);
      if (i.options.getSubcommand() === "ver") return verAlertas(i);
      await crearAlerta(i, await resolver(i.options.getString("empresa", true)), i.options.getInteger("precio", true));
    },
  },
  {
    data: new SlashCommandBuilder().setName("personaje").setDescription("Elige con qué personaje usas el bot"),
    async ejecutar(i) {
      await i.deferReply(privado);
      const { lista: l } = await web("personajes", i.user.id);
      await i.editReply({ embeds: [tarjeta("Tus personajes").setDescription(l.map((p) => `${p.actual ? "**➤ " : ""}${limpio(p.nombre)}${p.actual ? "**" : ""}, ${dinero(p.saldo)}`).join("\n"))],
        components: l.length > 1 ? [lista("per", "Cambiar de personaje", l.map((p) => ({ label: p.nombre, description: dinero(p.saldo), value: p.id, default: p.actual })))] : [] });
    },
  },
  {
    data: new SlashCommandBuilder().setName("vip").setDescription("Tu nivel VIP y lo que falta para el siguiente"),
    async ejecutar(i) {
      await i.deferReply(privado);
      const v = await web("vip", i.user.id);
      const t = tarjeta(`Nivel ${v.nivel}`, parseInt(v.color.slice(1), 16)).setFooter({ text: `Personaje: ${v.nombre}` })
        .setDescription([v.descuento ? `Pagas un ${v.descuento} % menos de comisión.` : "Con un nivel VIP pagas menos comisión.", v.hasta && `Tu pase ${v.pase} vence ${cuando(v.hasta)}.`].filter(Boolean).join("\n"));
      if (v.siguiente) {
        const x = Math.min(1, v.volumen / v.siguiente.volumen);
        t.addFields({ name: `Camino a ${v.siguiente.nombre}`, value: `\`${"█".repeat(Math.round(x * 16)).padEnd(16, "░")}\` ${Math.floor(x * 100)} %\n${dinero(v.volumen)} de ${dinero(v.siguiente.volumen)} operados, o el pase por ${dinero(v.siguiente.precio)}.` });
      }
      await i.editReply({ embeds: [t], components: enlace("Tienda VIP", "/vip").length ? [fila(enlace("Tienda VIP", "/vip"))] : [] });
    },
  },
  {
    data: new SlashCommandBuilder().setName("financiacion").setDescription("Cómo va tu préstamo"),
    async ejecutar(i) {
      await i.deferReply(privado);
      const { prestamo: p } = await web("financiacion", i.user.id);
      const ver = enlace(p?.vence ? "Pagar en la web" : "Financiaciones", "/financiaciones");
      const pie = ver.length ? [fila(ver)] : [];
      if (!p) return i.editReply({ embeds: [tarjeta("No tienes ninguna financiación").setDescription("Puedes solicitar una en la web.")], components: pie });
      const mal = p.estado === "IMPAGO" || p.estado === "EMBARGO";
      const t = tarjeta({ SOLICITADO: "Financiación en revisión", ACTIVO: "Financiación en curso", IMPAGO: "Financiación en impago", EMBARGO: "Financiación en embargo" }[p.estado], mal ? COLOR.baja : COLOR.base)
        .addFields({ name: "Importe", value: dinero(p.monto), inline: true }, { name: "Cuota", value: `${dinero(p.cuota)} al día, ${p.dias} días`, inline: true });
      if (p.vence) t.addFields({ name: "Pagado", value: dinero(p.pagado), inline: true }, { name: "Pendiente", value: `**${dinero(p.pendiente)}**${p.recargos ? ` (${dinero(p.recargos)} de recargos)` : ""}`, inline: true }, { name: "Fecha límite", value: cuando(p.vence, "D"), inline: true });
      await i.editReply({ embeds: [t], components: pie });
    },
  },
  {
    data: new SlashCommandBuilder().setName("perfil").setDescription("Tu tarjeta de perfil o la de otra persona").addUserOption((o) => o.setName("usuario").setDescription("De quién")),
    async ejecutar(i) {
      const de = i.options.getUser("usuario") ?? i.user;
      await i.deferReply();
      const p = await perfilDe(de.id).catch((e) => {
        if (e.codigo === "sin_vincular" && de.id !== i.user.id) e.message = "Esa persona no ha vinculado su cuenta.";
        if (e.codigo === "oculto" && de.id === i.user.id) e.message = "Tu perfil está oculto. Quita la privacidad en la web para enseñarlo.";
        throw e;
      });
      const foto = sacarImagen(p.foto, "foto"), portada = sacarImagen(p.portada, "portada");
      const t = new EmbedBuilder().setColor(parseInt(p.color.slice(1), 16)).setTitle(p.nombre)
        .setDescription([[p.titulo && `**${limpio(p.titulo)}**`, p.marcas.map((m) => `\`${m.toUpperCase()}\``).join(" ")].filter(Boolean).join("\n"), p.estado && `💬 ${limpio(p.estado)}`, p.bio && limpio(p.bio)].filter(Boolean).join("\n\n"))
        .addFields({ name: "Operaciones", value: numero(p.operaciones), inline: true }, { name: "En la bolsa desde", value: cuando(p.desde, "D"), inline: true })
        .setThumbnail(foto ? `attachment://${foto.name}` : de.displayAvatarURL());
      if (p.favoritos?.length) t.addFields({ name: "Favoritos", value: p.favoritos.map(limpio).join(", ") });
      if (portada) t.setImage(`attachment://${portada.name}`);
      const ver = enlace("Ver perfil", `/u/${p.id}`);
      await i.editReply({ embeds: [t], files: [foto, portada].filter(Boolean), components: ver.length ? [fila(ver)] : [] });
    },
  },
  {
    data: new SlashCommandBuilder().setName("consulta").setDescription("Escribe al staff; te aviso cuando respondan"),
    async ejecutar(i) {
      await i.deferReply(privado);
      const { lista: l } = await web("categorias", i.user.id);
      await i.editReply({ embeds: [tarjeta("Nueva consulta").setDescription("¿Sobre qué es?")], components: [lista("cat", "Elige un tema", l.map((c, n) => ({ label: c, value: String(n) })))] });
    },
  },
  {
    data: new SlashCommandBuilder().setName("vincular").setDescription("Une tu Discord con tu cuenta de la web").addStringOption((o) => o.setName("codigo").setDescription("El código que te da tu perfil en la web").setRequired(true).setMinLength(8).setMaxLength(8)),
    async ejecutar(i) {
      await i.deferReply(privado);
      const r = await vincular(i.options.getString("codigo", true), i.user);
      await i.editReply({ embeds: [tarjeta("Cuenta vinculada", COLOR.sube).setDescription(`Ya puedes usar el bot con **${limpio(r.nombre)}**. Te avisaré por privado de tus órdenes, depósitos y dividendos; lo cambias con \`/avisos\`.`)], components: [fila(boton("Ver mi cartera", "car"), boton("Elegir avisos", "avisos"))] });
    },
  },
  { data: new SlashCommandBuilder().setName("ayuda").setDescription("Qué puede hacer el bot"), async ejecutar(i) { const ver = enlace("Abrir la web", "/"); await i.reply({ ...privado, embeds: [tarjeta("Qué puedo hacer").addFields(AYUDA.map(([name, value]) => ({ name, value })))], components: ver.length ? [fila(ver)] : [] }); } },
];

const TEMA = (n) => /^\d$/.test(n);
export const componentes = {
  async car(i) { await i.deferReply(privado); await verCartera(i); },
  async mov(i) { await i.deferReply(privado); await verMovimientos(i); },
  async avisos(i) { await i.deferReply(i.inGuild() ? privado : {}); await verAvisos(i); },
  async avi(i) { await i.deferUpdate(); await verAvisos(i, { activos: i.values }); },
  async val(i) { await i.deferReply(privado); await verAlertas(i); },
  async qal(i) { await i.deferUpdate(); await web("desalertar", i.user.id, { id: i.values[0] }); await verAlertas(i, "Alerta quitada.\n\n"); },
  async per(i) { await i.deferUpdate(); const r = await web("elegir", i.user.id, { id: i.values[0] }); await i.editReply({ embeds: [tarjeta("Personaje cambiado", COLOR.sube).setDescription(`Ahora usas el bot con **${limpio(r.nombre)}**.`)], components: [] }); },
  async al(i, [id]) {
    await i.showModal(new ModalBuilder().setCustomId(`mal:${id}`).setTitle("Alerta de precio").addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("precio").setLabel("Avísame cuando llegue a").setPlaceholder("Ej. 1200").setStyle(TextInputStyle.Short).setMaxLength(9))));
  },
  async mal(i, [id]) { await i.deferReply(privado); await crearAlerta(i, id, leer(i.fields.getTextInputValue("precio")) ?? NaN); },
  async cat(i) {
    const caja = (id, texto, estilo, min, max) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(texto).setStyle(estilo).setMinLength(min).setMaxLength(max));
    await i.showModal(new ModalBuilder().setCustomId(`mca:${i.values[0]}`).setTitle("Consulta al staff").addComponents(caja("asunto", "Asunto", TextInputStyle.Short, 3, 100), caja("mensaje", "Cuéntanos qué pasa", TextInputStyle.Paragraph, 10, 2000)));
  },
  async mca(i, [n]) {
    await i.deferReply(privado);
    const { lista: l } = await web("categorias", i.user.id);
    if (!TEMA(n) || !l[n]) throw new Fallo("datos");
    const { id } = await web("consulta", i.user.id, { categoria: l[n], asunto: i.fields.getTextInputValue("asunto"), mensaje: i.fields.getTextInputValue("mensaje") });
    const ver = enlace("Ver consulta", `/soporte/consultas/${id}`);
    await i.editReply({ embeds: [tarjeta("Consulta enviada", COLOR.sube).setDescription("Te aviso por privado cuando el staff responda.")], components: ver.length ? [fila(ver)] : [] });
  },
};
