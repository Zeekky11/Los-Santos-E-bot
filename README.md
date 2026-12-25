# Bot de Los Santos Exchange

Consulta el mercado, compra y vende, avisa por privado y ayuda al staff. Los datos y los permisos salen siempre de la web.

## Puesta en marcha (Node 20.12 o superior)
1. En el portal de desarrolladores de Discord crea el bot e invítalo con `bot` y `applications.commands`.
   Permisos: ver canales, enviar mensajes, insertar enlaces y adjuntar archivos. Añade "Gestionar roles" solo si vas a sincronizar roles.
2. Copia `.env.example` a `.env` y rellénalo.
3. `npm install` y `npm start`.
4. En la web pon `DISCORD_BOT_TOKEN` y `DISCORD_BOT_SECRET` con los mismos valores. **Publica primero la web**: el bot necesita su API nueva.

Los comandos se registran solos al arrancar.

## Tenerlo encendido siempre, gratis (Wispbyte)
1. Crea una cuenta en https://wispbyte.com y un servidor gratuito de **Node.js** (versión 20 o 22).
2. En **Files** sube `index.js`, `package.json`, `package-lock.json` y la carpeta `src`. No subas `node_modules` ni `.env`.
3. En **Startup** pon como comando `node index.js`, añade el paquete `discord.js` y crea las variables `DISCORD_BOT_TOKEN`, `GUILD_ID`, `WEB_URL` y `DISCORD_BOT_SECRET` (y los `ROL_...` si los usas).
4. Arranca. Tiene que salir "Conectado como ...". Apaga entonces el bot de tu ordenador: no puede haber dos a la vez.
5. Entra en su panel al menos una vez cada 14 días, o pueden pararlo.

## Comandos
- Mercado: `/mercado`, `/empresa`, `/ranking`, `/servidor`
- Invertir: `/comprar`, `/vender`, `/ordenes`, `/alerta`
- Cuenta: `/cartera`, `/saldo`, `/movimientos`, `/perfil`, `/vip`, `/financiacion`, `/personaje`, `/avisos`, `/consulta`, `/vincular`, `/ayuda`
- Staff: `/staff pendientes`, `/staff usuario`, `/staff vip`, `/staff panel`, `/embed`

`/staff` exige ser staff **en la web**, aunque alguien vea el comando. `/embed` exige "Gestionar mensajes" en el canal. Todas sus opciones son voluntarias: rellena las que quieras y el resto no sale. Los campos se añaden con el botón de la vista previa. Con `plantilla` sale el anuncio de apertura ya hecho y con `editar` cambias uno enviado.

## Roles (opcional)
Pon los IDs en `.env` y el bot los da y quita cada 10 minutos. El rol del bot tiene que estar por encima de ellos. Con los campos vacíos no toca ningún rol.

## Si algo no va
- "La web rechaza la clave": `DISCORD_BOT_SECRET` no coincide.
- "La web no responde": revisa `WEB_URL`, o la web publicada todavía es la versión anterior.

## Aspecto de los mensajes
Todos salen en un recuadro gris de Discord, sin barra de color y con los botones y menús dentro. Se hace en `src/estilo.js` (`recuadro` y `panel`): los comandos no tienen que preocuparse de ello.
