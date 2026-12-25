import { AttachmentBuilder, SlashCommandBuilder } from "discord.js";
import { boton, color, COLOR, corta, cuando, dinero, enlace, fila, flecha, limpio, lista, numero, pct, tabla, tarjeta } from "../estilo.js";
import { grafico, mercado, web } from "../web.js";

const empresa = (o) => o.setName("empresa").setDescription("Nombre o símbolo").setRequired(true).setAutocomplete(true);
const sinAcentos = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export async function sugerir(i) {
  const q = sinAcentos(i.options.getFocused());
  const l = (await mercado()).filter((e) => sinAcentos(`${e.simbolo ?? ""} ${e.nombre}`).includes(q));
  await i.respond(l.slice(0, 25).map((e) => ({ name: corta(`${e.simbolo ? `${e.simbolo}, ` : ""}${e.nombre} (${dinero(e.precio)})`, 100), value: e.id })));
}
/** Acepta lo elegido en la lista, y también el símbolo o el nombre escritos a mano. */
export async function resolver(valor) {
  const l = await mercado(), q = sinAcentos(valor.trim());
  return (l.find((e) => e.id === valor) ?? l.find((e) => sinAcentos(e.simbolo ?? "") === q) ?? l.find((e) => sinAcentos(e.nombre) === q) ?? { id: valor }).id;
}

export function tablon(l) {
  const e = tarjeta("Mercado").setTimestamp();
  if (!l.length) return e.setDescription("Todavía no cotiza ningún negocio.");
  const orden = [...l].sort((a, b) => b.cambio - a.cambio), filas = orden.slice(0, 20).map((x) => [x.simbolo ?? "–", corta(x.nombre, 18), dinero(x.precio), `${flecha(Math.round(x.cambio * 10))} ${pct(x.cambio)}`]);
  return e.setDescription(tabla([["", "Empresa", "Precio", "24 h"], ...filas], [2, 3]) + (l.length > 20 ? `Y ${l.length - 20} más en la web.` : ""));
}
export const menuEmpresas = (l) => l.length ? [lista("emp:ver", "Ver una empresa", l.map((x) => ({ label: x.nombre, description: `${dinero(x.precio)}, ${pct(x.cambio)} en 24 h`, value: x.id })))] : [];

export async function ficha(id, usuario) {
  const [e, png] = await Promise.all([web("empresa", usuario, { id }), grafico(id)]);
  const nivel = (l) => (l.length ? l.map((n) => `${dinero(n.precio)} × ${numero(n.n)}`).join("\n") : "Nadie ahora");
  const t = tarjeta(`${e.simbolo ? `${e.simbolo}  ` : ""}${e.nombre}`, color(e.cambio))
    .setDescription(`# ${dinero(e.precio)}\n${flecha(Math.round(e.cambio * 10))} **${pct(e.cambio)}** en 24 horas${e.descripcion ? `\n\n${limpio(corta(e.descripcion, 300))}` : ""}`)
    .addFields({ name: "Venden", value: nivel(e.ventas), inline: true }, { name: "Compran", value: nivel(e.compras), inline: true },
      { name: "Movidas en 24 h", value: `${numero(e.movidas)} acciones`, inline: true }, { name: "Sector", value: limpio(e.sector ?? "–"), inline: true }, { name: "Dueño", value: limpio(e.dueno), inline: true }, { name: "Máximo por persona", value: numero(e.maximo), inline: true });
  if (e.mia) {
    const valor = e.mia.precio * e.mia.acciones, g = valor - e.mia.coste;
    t.addFields({ name: "Tu inversión", value: `${numero(e.mia.acciones)} acciones, **${dinero(valor)}** (${g >= 0 ? "+" : ""}${dinero(g)})` });
  }
  if (png) t.setImage("attachment://precio.png");
  return { embeds: [t], files: png ? [new AttachmentBuilder(png, { name: "precio.png" })] : [],
    components: [fila(boton("Comprar", `op:C:${id}`, "Success"), boton("Vender", `op:V:${id}`, "Danger"), boton("Crear alerta", `al:${id}`), enlace("Abrir", `/mercado/${id}`))] };
}

export const comandos = [
  {
    data: new SlashCommandBuilder().setName("mercado").setDescription("Todas las empresas que cotizan, con su precio"),
    async ejecutar(i) {
      await i.deferReply();
      const l = await mercado();
      await i.editReply({ embeds: [tablon(l)], components: [...menuEmpresas(l), ...(enlace("Abrir el mercado", "/mercado").length ? [fila(enlace("Abrir el mercado", "/mercado"))] : [])] });
    },
  },
  {
    data: new SlashCommandBuilder().setName("empresa").setDescription("Precio, gráfico y órdenes de una empresa").addStringOption(empresa),
    sugerir,
    async ejecutar(i) {
      await i.deferReply();
      const f = await ficha(await resolver(i.options.getString("empresa", true)), i.user.id);
      // En un canal lo ve todo el mundo: la inversión propia no se enseña.
      f.embeds[0].spliceFields(6, 1);
      await i.editReply(f);
    },
  },
  {
    data: new SlashCommandBuilder().setName("ranking").setDescription("Los 10 mayores inversores"),
    async ejecutar(i) {
      await i.deferReply();
      const { lista: l } = await web("ranking", i.user.id);
      const t = tarjeta("Mayores inversores").setDescription(l.length ? l.map((x, n) => `**${n + 1}.** ${limpio(x.nombre)}, **${dinero(x.valor)}**`).join("\n") : "Todavía no hay inversores.");
      await i.editReply({ embeds: [t], components: enlace("Ver ranking", "/ranking").length ? [fila(enlace("Ver ranking", "/ranking"))] : [] });
    },
  },
  {
    data: new SlashCommandBuilder().setName("servidor").setDescription("Estado del servidor de rol VW-RP"),
    async ejecutar(i) {
      await i.deferReply();
      const s = await web("servidor", i.user.id);
      await i.editReply({ embeds: [tarjeta(`VW-RP: ${s.nombre.toLowerCase()}`, s.abierto ? COLOR.sube : COLOR.gris).setDescription(s.jugadores != null && s.maximo != null ? `**${s.jugadores}** de ${s.maximo} jugadores conectados.` : "VW-RP no da datos ahora mismo.")] });
    },
  },
];
export const componentes = {
  async emp(i) {
    await i.deferReply({ flags: 64 });
    await i.editReply(await ficha(i.values[0], i.user.id));
  },
};
export { empresa, cuando };
