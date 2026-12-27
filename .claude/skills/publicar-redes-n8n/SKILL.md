---
name: publicar-redes-n8n
description: Monta en cualquier proyecto la publicación automática de videos en Facebook, Instagram, TikTok (borrador) y YouTube con n8n y Google Drive, con aprobación previa y calendario por fecha y hora. Úsala cuando pidan automatizar o programar publicaciones en redes, "publicar con n8n", un calendario de videos, conectar redes a n8n, agregar videos a un calendario ya montado, o averiguar por qué un video no salió. No es para escribir los textos ni crear los videos.
---

# Publicar en redes con n8n

Crea dos flujos de n8n para un proyecto:

1. **Publicador.** Recibe una carpeta de Drive, el texto, el título y las redes, y publica. Entra por un formulario con pantalla de aprobación, o por una dirección interna que usa el calendario.
2. **Calendario.** A cada hora programada busca el video que toca, lee su texto en Drive y se lo manda al publicador.

| Red | Qué sale |
|---|---|
| Facebook | Reel en la página, con portada |
| Instagram | Reel, con portada |
| TikTok | Borrador en la bandeja de la app; la persona lo termina a mano |
| YouTube | Video horizontal y además un Short con el vertical. Si solo hay vertical, sube ese |

## Reglas que no se rompen

- **Nada se publica sin un sí explícito** a esa lista exacta: video, redes, fecha y hora. Activar el calendario cuenta como publicar.
- **Las claves nunca pasan por el chat ni por archivos.** La persona las escribe directamente en n8n. Si pega una, pídele cambiarla.
- **No abras los datos de una ejecución del paso «Publicar automático»**: guardan usuario y contraseña. Pide solo el estado o el error, u otros pasos por su nombre. Los pasos de TikTok y «Facebook: token de página» también tienen llaves.
- No toques otros flujos de esa instancia de n8n.
- Una publicación que falló no se repite completa: primero mira en qué redes sí salió y repite solo en las demás.
- Avisa antes de cualquier paso que cueste dinero (por ejemplo, alojar n8n).

## Paso 1. Reunir los datos

Pregunta solo lo que falte: nombre del proyecto, dirección de su n8n, zona horaria, redes, ID de la página de Facebook, ID de la cuenta de Instagram, página web o frase de cierre, y el calendario. Si aún no tiene n8n o las cuentas, sigue `referencias/conectar-cuentas.md`.

Copia `plantillas/proyecto.ejemplo.json` como `proyecto.json` en su proyecto y llénalo:

- `slug`: nombre corto para las direcciones, como `mi-negocio`. Debe ser distinto en cada proyecto que comparta el mismo n8n.
- `youtube.privacidad`: empieza en `private`; pasa a `public` después de la prueba.
- `youtube.categoria`: 22 personas y blogs, 26 cómo hacerlo, 27 educación, 28 ciencia y tecnología.
- `cierre`: frase que se agrega antes de los hashtags si el texto no contiene `si_ya_contiene`. Deja `texto` vacío para no agregar nada.
- `calendario`: un video por hora. Cada uno puede llevar sus propias `redes`.

## Paso 2. Preparar Drive

Una carpeta por video, compartida como «cualquiera con el enlace puede ver»:

- `video.mp4`: vertical 9:16, de hasta 64 MB si va a TikTok.
- `video-horizontal.mp4`: 16:9, para YouTube. Opcional.
- `miniatura.jpg` y `miniatura-horizontal.jpg`. Opcionales.
- Un **documento de Google** (no Word) cuyo nombre empiece por «Texto de la publicación», con el título `Texto de la publicación`, debajo el texto que se publica, y después `Opción corta` si la hay. Todo lo que sigue a «Opción corta» no se publica.

Cualquiera con el enlace puede ver la carpeta: no guardes ahí nada privado.

## Paso 3. Crear los flujos

    python3 scripts/preparar.py proyecto.json --salida n8n/

Revisa los datos, quita las redes que no se usan y deja `publicador.json` y `calendario.json`. Corrige lo que marque como «Corrige» y cuéntale a la persona lo que marque como «Aviso».

Luego, en n8n: nuevo flujo → menú de tres puntos → **Importar desde archivo**. Los dos entran apagados y sin credenciales. La persona elige en cada paso con aviso rojo su credencial (la tabla está en `referencias/conectar-cuentas.md`).

Si hay herramientas de n8n conectadas (MCP), úsalas para revisar los flujos después de importarlos. Crear o cambiar flujos con ellas también necesita el sí de la persona.

## Paso 4. Probar sin público

1. Con `youtube.privacidad` en `private`, activa solo el **publicador**.
2. Abre `https://SU-N8N/form/SLUG-publicar`, pega la carpeta de un video, marca **solo YouTube** y aprueba.
3. Confirma en YouTube Studio que quedó privado, con título, texto y portada correctos.
4. TikTok: conéctalo (ver referencias) y prueba; queda como borrador, así que tampoco sale al público.
5. Facebook e Instagram no tienen modo privado: la primera prueba es una publicación real. Pide permiso para ese video en concreto.
6. Cambia YouTube a `public` cuando esté aprobado, en los dos pasos de subida de YouTube dentro de n8n.

## Paso 5. Programar

1. Muestra la lista que imprime `preparar.py` (fecha, hora, título y redes) y pide un sí a esa lista.
2. Verifica cada carpeta: que abra sin iniciar sesión y tenga el video y el documento.
3. Con el sí, activa el **calendario**.
4. Después del primer turno, revisa la ejecución y mira la publicación en cada red. Di qué comprobaste y qué no.

Para agregar videos más adelante: cambia `proyecto.json`, vuelve a correr `preparar.py` y pega en n8n el nuevo `PLAN` del paso «Elegir video del turno»; si hay horas nuevas, agrégalas en «Horario». Así se conserva la memoria de lo ya enviado. No vuelvas a importar el publicador: perdería la conexión de TikTok.

## Si algo falla

Lee `referencias/problemas.md`. El paso «Revisar resultados» dice en qué redes falló y en cuáles salió bien.
