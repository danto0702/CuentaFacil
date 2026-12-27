# Problemas y soluciones

| Qué se ve | Causa probable | Qué hacer |
|---|---|---|
| Llegó la hora y no pasó nada | No hay turno con esa fecha y hora, el flujo está apagado o la zona horaria es otra | Revisa `PLAN`, el estado y la zona en los ajustes del flujo |
| «falta el video o el texto en Drive» | Nombre distinto, documento de Word, o falta el título «Texto de la publicación» | Corrige la carpeta y publica ese video por el formulario |
| «No pude leer la carpeta de Drive» | No está compartida con enlace | Comparte la carpeta, no solo los archivos |
| «Enviar al publicador» da 401 o 403 | La credencial Basic Auth no es la misma | Elige la misma en los dos flujos |
| «Enviar al publicador» da 404 | El publicador está apagado o cambió el `slug` | Actívalo o corrige la dirección |
| «Falló: Facebook» o «Falló: Instagram» | Token vencido, falta un permiso o el video no se puede bajar | Revisa la credencial y que el video abra sin iniciar sesión |
| Instagram tarda | Está procesando el video | El flujo revisa cada 30 segundos, hasta unos 10 minutos |
| «Falló: TikTok» | Más de 64 MB, o venció la conexión | Baja el peso o vuelve a abrir la dirección `…-tiktok-conectar` |
| TikTok salió bien pero no se ve | Es un borrador | Terminarlo en la bandeja de entrada de la app |
| YouTube deja de subir a la semana | La app de Google está «En prueba» | Pasarla a producción y reconectar |
| YouTube queda privado | `privacidad` en `private` o proyecto sin verificar | Revisa ambos |

## Detalles del funcionamiento

- **Un turno solo se envía una vez.** El calendario recuerda lo ya enviado, aunque el publicador falle después. Es a propósito: evita duplicados. Para repetir uno, usa el formulario y marca solo las redes que faltaron. Las ejecuciones manuales del editor no guardan esa memoria: no pruebes el calendario con «Ejecutar flujo», porque a la hora de un turno enviaría el video.
- **El calendario en verde no prueba que se publicó.** Solo dice que entregó el video. El resultado está en el publicador.
- **Una red que falla no detiene a las otras.** Al final, «Revisar resultados» termina en error y da la lista.
- **Listas con emojis de números** (1️⃣ 2️⃣ 3️⃣): Drive las junta en un solo renglón al exportar. «Separar pasos por renglón» lo corrige.
- **Si solo hay video horizontal**, sale únicamente en YouTube.
- **El orden es** Facebook, TikTok, YouTube, Instagram, y tarda varios minutos.
- **La lectura de carpetas** usa la vista pública de Drive, que no es una API oficial. Si Google la cambia, reemplaza ese paso por el nodo de Google Drive.
