import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, ModalBuilder, PermissionFlagsBits, SlashCommandBuilder, TextInputBuilder, TextInputStyle } from "discord.js";
import { config } from "../config.js";
import { boton, corta, esV2, fila, limpiar, lista, pequeno, recuadro, texto, V2, VACIO } from "../estilo.js";

// Borradores en memoria, uno por persona. Caducan a la hora.
const borradores = new Map();
const vacio = () => ({ campos: [], botones: [], hasta: Date.now() + 60 * 60_000 });
const deAlguien = (id) => { for (const [k, b] of borradores) if (b.hasta < Date.now()) borradores.delete(k); return borradores.get(id); };
const esUrl = (s) => { try { return ["http:", "https:"].includes(new URL(s).protocol); } catch { return false; } };
const deDiscord = (s) => ["cdn.discordapp.com", "media.discordapp.net"].includes(new URL(s).hostname) && new URL(s).pathname.includes("attachments/");

const enMadrid = (ms) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", dateStyle: "short", timeStyle: "medium", hourCycle: "h23" }).formatToParts(ms).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
/** "ahora" o "31/12/2026 21:30" en hora de España. Devuelve null si no se entiende. */
function leerFecha(s) {
  if (!s.trim()) return "";
  if (/^(ahora|hoy|s[ií])$/i.test(s.trim())) return "ahora";
  const [, d, m, a, h = 0, min = 0] = (/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(s.trim()) ?? []).map(Number).map((x) => (Number.isNaN(x) ? undefined : x));
  const t = Date.UTC(a, m - 1, d, h, min), f = new Date(t);
  if (!d || f.getUTCDate() !== d || f.getUTCMonth() !== m - 1 || h > 23 || min > 59) return null;
  return t - (enMadrid(t) - t);
}
const verFecha = (f) => { if (!f || f === "ahora") return f ?? ""; const x = new Date(enMadrid(f)), p = (n) => String(n).padStart(2, "0"); return `${p(x.getUTCDate())}/${p(x.getUTCMonth() + 1)}/${x.getUTCFullYear()} ${p(x.getUTCHours())}:${p(x.getUTCMinutes())}`; };

/** Textos ya preparados para no empezar de cero. */
const PLANTILLAS = {
  apertura: () => ({
    titulo: "LOS SANTOS EXCHANGE",
    texto: "¡La bolsa de **Los Santos** ya está abierta!\n> Compra acciones de los negocios de la ciudad con el dinero de tu personaje, sigue su precio en directo y véndelas cuando te convenga.",
    campos: [
      { name: "📂 Qué puedes hacer", value: [
        "📈 **Invertir**: Gráficos, libro de órdenes y dividendos",
        "🏢 **Sacar tu negocio a bolsa**: Tú decides cuántas acciones vendes y a qué precio",
        "💰 **Financiarte**: Hasta $70.000, a devolver en 15 días como máximo",
        "💎 **Ser VIP**: Paga menos comisión en cada operación",
        "🏆 **Competir**: Escala en el ranking de inversores",
        "🤖 **Usar Discord**: Conecta tu cuenta con `/vincular` y opera desde aquí",
      ].join("\n") },
      { name: "🚀 Cómo empezar", value: "1. Entra en la web con tu cuenta de VW-RP.\n2. Elige tu personaje e ingresa dinero.\n3. Compra tus primeras acciones." },
    ],
    botones: [{ texto: "Entrar en la web", url: `${config.web}/` }, { texto: "Sacar mi negocio a bolsa", url: `${config.web}/cotizar` }],
  }),
};

// Cada parte lleva un número para reconocerla al editar el mensaje más tarde.
const ID = { mensaje: 700, todo: 701, autor: 702, titulo: 703, cuerpo: 704, foto: 705, campos: 706, imagen: 707, pie: 708 };
const MAXIMO = 3500; // Discord permite 4000 por mensaje; el resto se deja para las líneas de la vista previa
const conEnlace = (s, url) => (url ? `[${s}](${url})` : s);
const hora = (f) => `<t:${Math.floor((f === "ahora" ? Date.now() : f) / 1000)}:f>`;
export function construir(b, filas = []) {
  const foto = (f) => f && (b.enviando && f.nombre ? `attachment://${f.nombre}` : f.url);
  return recuadro({
    autor: b.autor && pequeno(conEnlace(b.autor, b.autorUrl)), titulo: b.titulo && `# ${conEnlace(b.titulo, b.url)}`, cuerpo: b.texto, foto: foto(b.miniatura), campos: b.campos, imagen: foto(b.imagen),
    pie: (b.pie || b.fecha) && pequeno([b.pie, b.fecha && hora(b.fecha)].filter(Boolean).join(" · ")), filas: [...enlaces(b), ...filas].map((x) => x.toJSON()),
  }, ID);
}
const letras = (b) => { const suma = (c) => (c.content?.length ?? 0) + (c.components ?? []).reduce((n, x) => n + suma(x), 0); return suma(construir(b)) + (b.mensaje?.length ?? 0); };
const lleno = (b) => !!(b.titulo || b.texto || b.autor || b.pie || b.fecha || b.campos.length || b.imagen || b.miniatura);
const enlaces = (b) => (b.botones.length ? [fila(b.botones.map((x) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(x.texto).setURL(x.url)))] : []);
const vista = (b, extra = "") => {
  const n = letras(b), cabe = n <= MAXIMO;
  const estado = !lleno(b) ? "Está vacío: empieza por Texto." : cabe ? "Así quedará:" : "Es demasiado largo para Discord: recorta algo para verlo y enviarlo.";
  const linea = `${b.editar ? "Editando un mensaje de" : "Borrador para"} <#${b.canal}>${b.rol && !b.editar ? `, avisando a <@&${b.rol}>` : ""} · ${n}/${MAXIMO} letras. ${estado} ${avisos(b)} ${extra}`.replace(/ +/g, " ").trim();
  return {
    flags: V2, allowedMentions: { parse: [] },
    components: [
      texto(corta(linea, 480)), ...(cabe && b.mensaje ? [texto(b.mensaje)] : []), ...(lleno(b) && cabe ? [construir(b)] : []),
      fila(boton("Texto", "emb:texto", "Primary"), boton("Autor y pie", "emb:firma"), boton("Imágenes", "emb:estilo"), boton("Botones", "emb:botones"), boton("Añadir campo", "emb:campo", "Secondary", b.campos.length >= 25)),
      ...(b.campos.length ? [lista("emb:elegir", "Cambiar o quitar un campo", b.campos.map((c, i) => ({ label: `${i + 1}. ${c.name}`, description: c.value.replace(/\s+/g, " "), value: String(i) })))] : []),
      fila(boton("Fecha", "emb:fecha"), boton(b.editar ? "Guardar cambios" : "Enviar", "emb:enviar", "Success", !lleno(b) || !cabe), boton("Descartar", "emb:fuera", "Danger")),
    ],
  };
};
const caja = (id, nombre, max, valor, extra = {}) => {
  const t = new TextInputBuilder().setCustomId(id).setLabel(nombre).setMaxLength(max).setRequired(!!extra.obligatorio).setStyle(extra.largo ? TextInputStyle.Paragraph : TextInputStyle.Short);
  if (valor) t.setValue(valor);
  if (extra.ejemplo) t.setPlaceholder(extra.ejemplo);
  return new ActionRowBuilder().addComponents(t);
};
const ventana = (id, titulo, ...cajas) => new ModalBuilder().setCustomId(id).setTitle(titulo).addComponents(...cajas);
const ventanaCampo = (id, titulo, c) => ventana(id, titulo,
  caja("nombre", "Título del campo", 256, c?.name.replace(VACIO, "")), caja("valor", c ? "Texto (vacía los dos para quitarlo)" : "Texto", 1024, c?.value.replace(VACIO, ""), { largo: true }), caja("linea", "¿En columnas? Escribe sí o déjalo vacío", 2, c?.inline ? "sí" : ""));
const caducado = (i) => i.reply({ flags: 64, content: "Ese borrador ha caducado. Empieza otro con `/embed`." });
const puede = (canal, miembro) => canal?.permissionsFor(miembro)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages]);
const no = (i, content) => i.reply({ flags: 64, content });

const MAL = { fecha: "La fecha tiene que ser `ahora` o como 31/12/2026 21:30.", botones: "Caben 5 botones, uno por línea, así: Entrar en la web | https://…" };
function leerBotones(s) {
  const l = s.split("\n").filter((x) => x.trim()).map((x) => { const p = x.lastIndexOf("|"); return { texto: x.slice(0, Math.max(p, 0)).trim(), url: x.slice(p + 1).trim() }; });
  return l.length > 5 || l.some((x) => !x.texto || x.texto.length > 80 || x.url.length > 512 || !esUrl(x.url)) ? null : l;
}
/** Lo que Discord esconde si falta otra parte. */
const avisos = (b) => [!b.titulo && b.url && "El enlace del título no se verá sin título.", !b.autor && b.autorUrl && "El enlace del autor no se verá sin autor."].filter(Boolean).join(" ");

/** Las fotos subidas a Discord se vuelven a subir al guardar. */
const fotoDe = (url, k) => (!url ? undefined : deDiscord(url) ? { url, nombre: `${k}.${/\.(\w{3,4})$/.exec(new URL(url).pathname)?.[1] ?? "png"}` } : { url });
const sinEnlace = (s) => { const [, a, url] = /^\[([^]*)\]\((\S+)\)$/.exec(s) ?? []; return url ? [a, url] : [s, ""]; };
function leerCampos(s) {
  const l = [];
  for (const x of s.split("\n")) {
    let m;
    if (x.startsWith(VACIO)) l.push({ name: VACIO, value: x.slice(1) });
    else if ((m = /^### (.*)\u200b$/.exec(x))) l.push({ name: m[1], value: "" });
    else if ((m = /^\*\*(.*)\*\*\u200b:(.*)$/.exec(x))) l.push({ name: m[1], value: m[2].trim(), inline: true });
    else if (l.length) l.at(-1).value += `${l.at(-1).value ? "\n" : ""}${x}`;
  }
  return l.map((c) => ({ ...c, value: c.value || VACIO }));
}
/** Pasa un mensaje ya enviado a borrador. Devuelve null si no es de /embed. */
function desdeMensaje(m) {
  const base = { ...vacio(), editar: m.id, canal: m.channelId };
  if (esV2(m)) {
    const partes = new Map(), botones = [];
    const mirar = (c) => { partes.set(c.id, c); if (c.type === 2) botones.push(c); [...(c.components ?? []), c.accessory].filter(Boolean).forEach(mirar); };
    m.components.map((c) => c.toJSON()).forEach(mirar);
    if (!partes.has(ID.todo) || botones.some((x) => !x.url)) return null;
    const de = (k) => partes.get(ID[k])?.content ?? "", quitar = (s) => s.replace(/^-# /gm, "");
    const [autor, autorUrl] = sinEnlace(quitar(de("autor"))), [titulo, url] = sinEnlace(de("titulo").replace(/^# /, ""));
    const [, pie, seg] = /^([^]*?)(?:(?:^| · )<t:(\d+):f>)?$/.exec(quitar(de("pie")));
    return { ...base, mensaje: de("mensaje"), autor, autorUrl, titulo, url, texto: de("cuerpo"), pie, fecha: seg ? seg * 1000 : "", campos: leerCampos(de("campos")),
      imagen: fotoDe(partes.get(ID.imagen)?.items[0].media.url, "imagen"), miniatura: fotoDe(partes.get(ID.foto)?.media.url, "miniatura"), botones: botones.map((x) => ({ texto: x.label, url: x.url })) };
  }
  // Mensajes enviados con el formato antiguo: al guardar pasan al nuevo.
  const botones = m.components.flatMap((f) => f.components), e = m.embeds[0];
  if (m.embeds.length > 1 || botones.some((x) => !x.url)) return null;
  return {
    ...base, mensaje: m.content, titulo: e?.title, url: e?.url, texto: e?.description, fecha: e?.timestamp ? new Date(e.timestamp).getTime() : "", autor: e?.author?.name, autorUrl: e?.author?.url, pie: e?.footer?.text,
    campos: (e?.fields ?? []).map(({ name, value, inline }) => ({ name, value, inline: !!inline })), imagen: fotoDe(e?.image?.url, "imagen"), miniatura: fotoDe(e?.thumbnail?.url, "miniatura"),
    botones: botones.map((c) => ({ texto: c.label, url: c.url })),
  };
}

export const comandos = [{
  data: new SlashCommandBuilder().setName("embed").setDescription("Crea o edita un mensaje con formato y míralo antes de enviarlo").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((o) => o.setName("titulo").setDescription("Título").setMaxLength(256))
    .addStringOption((o) => o.setName("texto").setDescription("Texto principal. Escribe \\n para saltar de línea").setMaxLength(3400))
    .addAttachmentOption((o) => o.setName("imagen").setDescription("Imagen grande, subida"))
    .addAttachmentOption((o) => o.setName("miniatura").setDescription("Imagen pequeña a la derecha, subida"))
    .addStringOption((o) => o.setName("enlace").setDescription("Enlace al pulsar el título").setMaxLength(500))
    .addStringOption((o) => o.setName("autor").setDescription("Autor, encima del título").setMaxLength(256))
    .addStringOption((o) => o.setName("autor_enlace").setDescription("Enlace al pulsar el autor").setMaxLength(500))
    .addStringOption((o) => o.setName("pie").setDescription("Texto pequeño del final").setMaxLength(2048))
    .addStringOption((o) => o.setName("fecha").setDescription("ahora, o una fecha como 31/12/2026 21:30").setMaxLength(20))
    .addStringOption((o) => o.setName("imagen_enlace").setDescription("Imagen grande, por enlace").setMaxLength(1000))
    .addStringOption((o) => o.setName("miniatura_enlace").setDescription("Imagen pequeña: enlace, o logo para el del servidor").setMaxLength(1000))
    .addStringOption((o) => o.setName("boton").setDescription("Botón con enlace: Texto | https://…").setMaxLength(600))
    .addStringOption((o) => o.setName("mensaje").setDescription("Texto normal, fuera del recuadro").setMaxLength(1900))
    .addChannelOption((o) => o.setName("canal").setDescription("Dónde enviarlo (por defecto, aquí)").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addRoleOption((o) => o.setName("avisar").setDescription("Rol al que avisar al enviarlo"))
    .addStringOption((o) => o.setName("plantilla").setDescription("Empieza con un texto ya hecho").addChoices({ name: "Anuncio de apertura", value: "apertura" }))
    .addStringOption((o) => o.setName("editar").setDescription("Enlace de un mensaje del bot que quieras cambiar")),
  async ejecutar(i) {
    const enlace = i.options.getString("editar"), rol = i.options.getRole("avisar");
    let b, canal = i.options.getChannel("canal") ?? i.channel;
    if (enlace) {
      const [, servidor, c, m] = /\/channels\/(\d+)\/(\d+)\/(\d+)\/?$/.exec(enlace.trim()) ?? [];
      if (servidor !== i.guildId) return no(i, "Pega el enlace de un mensaje de este servidor: clic derecho en el mensaje → Copiar enlace del mensaje.");
      canal = await i.client.channels.fetch(c).catch(() => null);
      if (!puede(canal, i.member)) return no(i, "No tienes permiso para publicar en ese canal.");
      const viejo = await canal.messages.fetch(m).catch(() => null);
      // Los mensajes con botones propios (como el panel del mercado) los lleva el bot solo.
      b = viejo?.author.id === i.client.user.id ? desdeMensaje(viejo) : null;
      if (!b) return no(i, "Solo puedo editar mensajes enviados con `/embed`.");
    } else {
      if (!puede(canal, i.member)) return no(i, "No tienes permiso para publicar en ese canal.");
      const plantilla = PLANTILLAS[i.options.getString("plantilla")]?.(), logo = i.guild?.iconURL({ size: 256 });
      b = { ...vacio(), ...plantilla, canal: canal.id };
      if (plantilla && logo) b.miniatura = { url: logo };
      if (rol) {
        if (!rol.mentionable && !canal.permissionsFor(i.member).has(PermissionFlagsBits.MentionEveryone)) return no(i, "No tienes permiso para avisar a ese rol.");
        b.rol = rol.id;
      }
    }
    // Todo es opcional: solo se cambia lo que se haya escrito.
    const mal = [], o = (k) => i.options.getString(k)?.trim().replaceAll("\\n", "\n");
    for (const k of ["titulo", "texto", "autor", "pie", "mensaje"]) if (o(k)) b[k] = o(k);
    for (const [k, campo] of [["enlace", "url"], ["autor_enlace", "autorUrl"], ["imagen_enlace", "imagen"], ["miniatura_enlace", "miniatura"]]) {
      const s = o(k);
      if (!s) continue;
      const x = /^logo$/i.test(s) ? i.guild?.iconURL({ size: 256 }) : s;
      if (x && esUrl(x)) b[campo] = campo === "imagen" || campo === "miniatura" ? { url: x } : x;
      else mal.push(x ? `\`${k}\` tiene que empezar por https://.` : "El servidor no tiene logo.");
    }
    if (o("fecha")) { const f = leerFecha(o("fecha")); if (f === null) mal.push(MAL.fecha); else b.fecha = f; }
    if (o("boton")) { const l = leerBotones(o("boton")); if (l && b.botones.length + l.length <= 5) b.botones.push(...l); else mal.push(MAL.botones); }
    for (const k of ["imagen", "miniatura"]) {
      const a = i.options.getAttachment(k);
      if (!a) continue;
      if (!a.contentType?.startsWith("image/") || a.size > 8 * 1024 * 1024) return no(i, "Sube una imagen de hasta 8 MB.");
      b[k] = { url: a.url, nombre: `${k}.${a.contentType.slice(6).replace(/[^a-z]/g, "") || "png"}` };
    }
    borradores.set(i.user.id, b);
    try { const x = vista(b, mal.join(" ")); await i.reply({ ...x, flags: 64 | V2 }); } catch (e) {
      if (e.code !== 50035) throw e;
      await no(i, "Discord no acepta alguno de esos enlaces. Revísalos y repite el comando.");
    }
  },
}];

export const componentes = {
  async emb(i, [que]) {
    const b = deAlguien(i.user.id);
    if (!b) return caducado(i);
    const web = { ejemplo: "https://" }, icono = { ejemplo: "https://… o escribe logo para usar el del servidor" };
    if (que === "texto") return i.showModal(ventana("mem:texto", "Texto", caja("titulo", "Título", 256, b.titulo), caja("url", "Enlace del título", 500, b.url, web), caja("texto", "Texto", 4000, b.texto, { largo: true }), caja("mensaje", "Mensaje fuera del recuadro", 1900, b.mensaje, { largo: true })));
    if (que === "firma") return i.showModal(ventana("mem:firma", "Autor y pie", caja("autor", "Autor, encima del título", 256, b.autor), caja("autorUrl", "Enlace del autor", 500, b.autorUrl, web), caja("pie", "Pie", 2048, b.pie)));
    if (que === "estilo") return i.showModal(ventana("mem:estilo", "Imágenes", caja("imagen", "Imagen grande", 1000, b.imagen?.url, web), caja("miniatura", "Imagen pequeña, a la derecha", 1000, b.miniatura?.url, icono)));
    if (que === "botones") return i.showModal(ventana("mem:botones", "Botones con enlace", caja("botones", "Uno por línea, hasta 5: Texto | enlace", 3000, b.botones.map((x) => `${x.texto} | ${x.url}`).join("\n"), { largo: true, ejemplo: "Entrar en la web | https://…" })));
    if (que === "fecha") return i.showModal(ventana("mem:fecha", "Fecha", caja("fecha", "Fecha junto al pie (vacío: sin fecha)", 20, verFecha(b.fecha), { ejemplo: "ahora, o 31/12/2026 21:30" })));
    if (que === "campo") return i.showModal(ventanaCampo("mem:campo", "Añadir campo"));
    if (que === "elegir") {
      const n = Number(i.values[0]);
      return b.campos[n] ? i.showModal(ventanaCampo(`mem:cambiar:${n}`, `Campo ${n + 1}`, b.campos[n])) : i.update(vista(b));
    }
    if (que === "fuera") { borradores.delete(i.user.id); return i.update("Borrador descartado."); }
    if (que !== "enviar") return i.update(vista(b));

    await i.deferUpdate();
    const canal = await i.client.channels.fetch(b.canal).catch(() => null);
    if (!puede(canal, i.member)) return i.editReply("Ya no tienes permiso para publicar en ese canal.");
    try {
      // Se vuelven a subir: los enlaces de los adjuntos de Discord caducan y la imagen desaparecería.
      const files = await Promise.all(["imagen", "miniatura"].filter((k) => b[k]?.nombre).map(async (k) => {
        const r = await fetch(b[k].url, { signal: AbortSignal.timeout(15_000) });
        if (!r.ok) throw new Error("la imagen ha caducado, vuelve a subirla");
        return { attachment: Buffer.from(await r.arrayBuffer()), name: b[k].nombre };
      }));
      const mensaje = [!b.editar && b.rol && `<@&${b.rol}>`, b.mensaje].filter(Boolean).join("\n");
      const cuerpo = { flags: V2, components: [...(mensaje ? [texto(mensaje, ID.mensaje)] : []), construir({ ...b, enviando: true })], files };
      const m = b.editar
        ? await canal.messages.fetch(b.editar).then((x) => x.edit({ ...cuerpo, ...limpiar(x), attachments: [], allowedMentions: { parse: [] } }))
        : await canal.send({ ...cuerpo, allowedMentions: { parse: ["users"], roles: b.rol ? [b.rol] : [] } });
      borradores.delete(i.user.id);
      await i.editReply(`${b.editar ? "Cambios guardados" : "Enviado"}: ${m.url}`);
    } catch (e) {
      await i.editReply(vista(b, `No se pudo enviar: ${corta(e.message, 200)}`));
    }
  },
  async mem(i, [que, n]) {
    const b = deAlguien(i.user.id);
    if (!b) return caducado(i);
    const antes = structuredClone(b), v = (k) => i.fields.getTextInputValue(k).trim(), mal = [];
    const url = (k, nombre) => {
      const s = v(k), x = /^logo$/i.test(s) ? i.guild?.iconURL({ size: 256 }) : s;
      if (!x && s) mal.push("El servidor no tiene logo.");
      else if (x && !esUrl(x)) mal.push(`${nombre} tiene que empezar por https://.`);
      else return x;
      return null;
    };
    const poner = (k, nombre) => { const x = url(k, nombre); if (x !== null) b[k] = x; };
    if (que === "texto") { Object.assign(b, { titulo: v("titulo"), texto: v("texto"), mensaje: v("mensaje") }); poner("url", "El enlace"); }
    if (que === "firma") { Object.assign(b, { autor: v("autor"), pie: v("pie") }); poner("autorUrl", "El enlace del autor"); }
    if (que === "estilo") {
      for (const k of ["imagen", "miniatura"]) { const x = url(k, "La imagen"); if (x !== null && x !== b[k]?.url) b[k] = x ? { url: x } : undefined; }
    }
    if (que === "fecha") { const f = leerFecha(v("fecha")); if (f === null) mal.push(MAL.fecha); else b.fecha = f; }
    if (que === "botones") {
      const l = leerBotones(v("botones"));
      if (l) b.botones = l; else mal.push(MAL.botones);
    }
    if (que === "campo" || (que === "cambiar" && b.campos[n])) {
      const c = { name: v("nombre"), value: v("valor"), inline: /^s[ií]$/i.test(v("linea")) };
      if (c.name || c.value) { c.name ||= VACIO; c.value ||= VACIO; if (que === "campo") b.campos.push(c); else b.campos[n] = c; }
      else if (que === "cambiar") b.campos.splice(n, 1);
      else mal.push("Escribe el título o el texto del campo.");
    }
    try { await i.update(vista(b, mal.join(" "))); } catch {
      // Discord no lo ha aceptado (por ejemplo, un enlace raro): se deja como estaba.
      for (const k of Object.keys(b)) delete b[k];
      Object.assign(b, antes);
      await no(i, "Discord no acepta ese cambio. Revisa los enlaces; el borrador sigue como estaba.");
    }
  },
};
