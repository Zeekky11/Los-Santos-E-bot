// Lee el .env también al arrancar con "node index.js", como hacen los alojamientos. Lo que ponga el panel manda.
try { process.loadEnvFile(); } catch (e) { if (e.code !== "ENOENT") throw e; }

const { DISCORD_BOT_TOKEN, GUILD_ID, WEB_URL, DISCORD_BOT_SECRET } = process.env;
for (const [k, v] of Object.entries({ DISCORD_BOT_TOKEN, GUILD_ID, WEB_URL, DISCORD_BOT_SECRET }))
  if (!v) throw new Error(`Falta ${k} en .env o en las variables del alojamiento`);

const rol = (k) => (/^\d{15,22}$/.test(process.env[k] ?? "") ? process.env[k] : null);
export const config = {
  token: DISCORD_BOT_TOKEN, servidor: GUILD_ID, secreto: DISCORD_BOT_SECRET, web: WEB_URL.trim().replace(/\/+$/, ""),
  // Opcionales: si están vacíos, el bot no toca los roles.
  roles: { vinculado: rol("ROL_VINCULADO"), staff: rol("ROL_STAFF"), niveles: [null, rol("ROL_BRONCE"), rol("ROL_PLATA"), rol("ROL_ORO"), rol("ROL_PLATINO"), rol("ROL_DIAMANTE")] },
};
