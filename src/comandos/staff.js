import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { boton, COLOR, corta, cuando, dinero, enlace, fila, limpio, lista, numero, sinBotones, tarjeta } from "../estilo.js";
import { publicar } from "../tareas.js";
import { web } from "../web.js";

const NIVELES = ["Quitar pase", "Bronce", "Plata", "Oro", "Platino", "Diamante"];
const persona = (o) => o.setName("persona").setDescription("Nombre del personaje o ID de UCP").setRequired(true).setAutocomplete(true);
const VERBO = { pagar: "marcar como pagada", rechazar: "rechazar", aprobar: "aprobar" };
const HECHO = { pagar: "Pagada", rechazar: "Rechazada", aprobar: "Aprobada" };

async function verPendientes(i, aviso = "") {
  const p = await web("pendientes", i.user.id);
  const t = tarjeta("Pendiente del staff").setDescription(aviso || "El dinero se transfiere en el juego antes de marcar una retirada como pagada.").addFields(
    { name: `Retiradas (${p.retiradas.length})`, value: corta(p.retiradas.slice(0, 10).map((w) => `**${dinero(w.monto)}** a ${limpio(w.nombre)}, cuenta \`${w.cuenta ?? "sin indicar"}\`, ${cuando(w.creado)}`).join("\n") || "Ninguna", 1024) },
    { name: `Negocios por aprobar (${p.negocios.length})`, value: corta(p.negocios.slice(0, 10).map((n) => `**${limpio(n.nombre)}** (${n.simbolo ?? "–"}) de ${limpio(n.dueno)}, a ${dinero(n.precio)}`).join("\n") || "Ninguno", 1024) },
    { name: `Consultas sin responder (${p.consultas.length})`, value: corta(p.consultas.slice(0, 10).map((c) => `${limpio(c.asunto)} (${c.categoria})`).join("\n") || "Ninguna", 1024) },
    { name: "Financiaciones por revisar", value: String(p.creditos) });
  const c = [];
  if (p.retiradas.length) c.push(lista("sel:ret", "Resolver una retirada", p.retiradas.map((w) => ({ label: `${dinero(w.monto)}, ${w.nombre}`, description: `Cuenta ${w.cuenta ?? "sin indicar"}`, value: w.id }))));
  if (p.negocios.length) c.push(lista("sel:neg", "Resolver un negocio", p.negocios.map((n) => ({ label: n.nombre, description: `De ${n.dueno}, a ${dinero(n.precio)}`, value: n.id }))));
  const ver = enlace("Abrir el panel", "/admin");
  if (ver.length) c.push(fila(ver));
  await i.editReply({ embeds: [t], components: c });
}

export const comandos = [{
  data: new SlashCommandBuilder().setName("staff").setDescription("Herramientas del staff de la web").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addSubcommand((s) => s.setName("pendientes").setDescription("Retiradas, negocios y consultas por resolver"))
    .addSubcommand((s) => s.setName("usuario").setDescription("Datos de un personaje").addStringOption(persona))
    .addSubcommand((s) => s.setName("vip").setDescription("Da o quita una membresía VIP").addStringOption(persona)
      .addIntegerOption((o) => o.setName("nivel").setDescription("Qué nivel").setRequired(true).addChoices(...NIVELES.map((name, value) => ({ name, value }))))
      .addIntegerOption((o) => o.setName("dias").setDescription("Cuántos días (30 si no pones nada)").setMinValue(1).setMaxValue(365)))
    .addSubcommand((s) => s.setName("panel").setDescription("Publica un tablón de precios que se actualiza solo")
      .addChannelOption((o) => o.setName("canal").setDescription("Dónde (por defecto, aquí)").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))),
  async sugerir(i) {
    const q = i.options.getFocused().trim();
    const { lista: l } = q.length < 1 ? { lista: [] } : await web("buscar", i.user.id, { q });
    await i.respond(l.map((u) => ({ name: corta(`${u.nombre} (UCP ${u.cuenta})`, 100), value: u.id })));
  },
  async ejecutar(i) {
    await i.deferReply({ flags: 64 });
    const cual = i.options.getSubcommand();
    if (cual === "pendientes") return verPendientes(i);
    if (cual === "usuario") {
      const u = await web("ficha", i.user.id, { id: i.options.getString("persona", true) });
      const ver = [...enlace("Saldo", `/admin/usuarios?q=${encodeURIComponent(u.nombre)}`), ...enlace("Perfil", `/u/${u.id}`)];
      return i.editReply({ embeds: [tarjeta(u.nombre, u.suspendido ? COLOR.baja : COLOR.base).setDescription([u.suspendido && "**Suspendido**", u.staff && "Es del staff", u.discord ? `Discord: <@${u.discord}>` : "Sin Discord vinculado"].filter(Boolean).join("\n"))
        .addFields({ name: "UCP", value: u.cuenta, inline: true }, { name: "Saldo", value: dinero(u.saldo), inline: true }, { name: "En acciones", value: `${dinero(u.acciones)} en ${u.empresas}`, inline: true },
          { name: "Nivel", value: u.hasta ? `${u.nivel}, pase hasta ${cuando(u.hasta, "d")}` : u.nivel, inline: true }, { name: "Operado", value: dinero(u.volumen), inline: true }, { name: "Financiación", value: u.credito?.toLowerCase() ?? "Ninguna", inline: true }, { name: "Desde", value: cuando(u.creado, "D"), inline: true })],
        components: ver.length ? [fila(ver)] : [] });
    }
    if (cual === "vip") {
      const nivel = i.options.getInteger("nivel", true);
      const r = await web("darvip", i.user.id, { id: i.options.getString("persona", true), nivel, dias: i.options.getInteger("dias") ?? 30 });
      return i.editReply({ embeds: [tarjeta(nivel ? `${r.nombre} ya tiene ${r.nivel}` : `${r.nombre} ya no tiene pase`, COLOR.sube).setDescription(r.hasta ? `Hasta el ${cuando(r.hasta, "D")}. Le he avisado por privado si tiene Discord vinculado.` : null)] });
    }
    const canal = i.options.getChannel("canal") ?? i.channel;
    if (!canal.permissionsFor(i.client.user)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) return i.editReply("No tengo permiso para escribir ahí: necesito ver el canal, enviar mensajes e insertar enlaces.");
    await web("pendientes", i.user.id); // comprueba que es staff antes de publicar
    await publicar(i.client, canal, i.user.id);
    await i.editReply(`Tablón publicado en ${canal}. Se actualiza cada minuto; si lo borras, deja de actualizarse.`);
  },
}];

const confirmar = (tipo, decision, id, mensaje = "") => [fila(boton(`Sí, ${VERBO[decision]}`, `res:${tipo}:${decision}:${id}:${mensaje}`, decision === "rechazar" ? "Danger" : "Success"), boton("No", "no"))];
export const componentes = {
  // Botones de los registros que publica la web en los canales del staff.
  async ret(i, [decision, id]) { await i.reply({ flags: 64, content: decision === "pagar" ? "¿Has transferido ya el dinero en el juego? No se puede deshacer." : "Se rechaza y el dinero vuelve al saldo de la persona. No se puede deshacer.", components: confirmar("ret", decision, id, i.message.id) }); },
  async neg(i, [decision, id]) { await i.reply({ flags: 64, content: decision === "aprobar" ? "¿Has comprobado en el juego que es el dueño? Al aprobar, empieza a cotizar." : "¿Rechazar esta solicitud?", components: confirmar("neg", decision, id, i.message.id) }); },
  async sel(i, [tipo]) {
    const id = i.values[0];
    await i.update({ content: tipo === "ret" ? "Si la marcas como pagada, el dinero ya tiene que estar transferido en el juego. No se puede deshacer." : "Comprueba en el juego que quien lo pide es el dueño.", embeds: [],
      components: [fila(boton(tipo === "ret" ? "Marcar pagada" : "Aprobar", `res:${tipo}:${tipo === "ret" ? "pagar" : "aprobar"}:${id}:`, "Success"), boton("Rechazar", `res:${tipo}:rechazar:${id}:`, "Danger"), boton("Volver", "pen"))] });
  },
  async pen(i) { await i.deferUpdate(); await verPendientes(i); },
  async res(i, [tipo, decision, id, mensaje]) {
    await i.deferUpdate();
    await i.quitarBotones();
    const r = await web(tipo === "ret" ? "retirada" : "negocio", i.user.id, { id, decision });
    const quien = `${HECHO[decision]} por ${r.staff}.`;
    if (!mensaje) return verPendientes(i, quien);
    // Quita los botones del registro para que nadie lo intente otra vez.
    await i.channel?.messages.fetch(mensaje).then((m) => m.edit({ ...sinBotones(m, `**${quien}**`), allowedMentions: { parse: [] } })).catch(() => {});
    await i.editReply(quien);
  },
};
export { numero };
