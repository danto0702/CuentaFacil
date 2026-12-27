# Conectar las cuentas

Todo esto lo hace la persona, en sus propias pantallas. Tú la guías; no pidas ni recibas claves. Los menús de Meta, Google y TikTok cambian: si no coinciden, consulta su documentación oficial antes de seguir.

## n8n

Necesita una dirección `https` pública, porque TikTok regresa a ella y el formulario se abre desde internet. Sirve n8n Cloud o uno propio. Ambos pueden tener costo.

## Credenciales que se crean en n8n

| Credencial | Pasos que la usan |
|---|---|
| **Basic Auth** (usuario y contraseña inventados, largos y propios de este proyecto) | «Nueva publicación», «Publicar automático», «Configurar TikTok», «Conectar TikTok», y «Enviar al publicador» en el calendario |
| **Facebook Graph API** | «Facebook: token de página» y los pasos de Instagram |
| **YouTube OAuth2 API** | «YouTube: subir video», «YouTube: poner portada», «YouTube Short: subir vertical» |

Basic Auth debe ser la misma en los dos flujos; si no, el calendario recibe un error 401 o 403.

## Facebook e Instagram

1. La cuenta de Instagram debe ser profesional y estar vinculada a la página de Facebook.
2. En Meta for Developers, crear una app de empresa.
3. En Business Manager, crear un usuario del sistema, asignarle la página y la cuenta de Instagram, y generar un token con: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish` y `business_management`.
4. Pegar ese token en la credencial de n8n.

Los tokens del explorador de Graph duran poco: sirven para probar, no para un calendario. Los dos ID no son secretos:

- Página: `me/accounts`, o la sección de información de la página.
- Instagram: `ID_DE_PÁGINA?fields=instagram_business_account`. No es el nombre de usuario.

## YouTube

1. En Google Cloud, crear un proyecto y activar **YouTube Data API v3**.
2. Configurar la pantalla de consentimiento y crear un cliente OAuth de tipo web con la dirección de retorno que muestra n8n.
3. Poner el ID y el secreto en la credencial y pulsar «Conectar», eligiendo el canal correcto.

Atención:

- Si la app queda «En prueba», Google vence la conexión a los 7 días. Para un calendario largo, pásala a producción.
- Google puede dejar en privado los videos subidos por proyectos que no ha verificado. Compruébalo con la prueba.
- Hay un cupo diario de subidas. Cada video con versión horizontal y vertical cuenta como dos.
- La portada propia exige un canal con teléfono verificado.

## TikTok

1. En TikTok for Developers, crear una app con **Login Kit** y **Content Posting API**, permisos `user.info.basic` y `video.upload`.
2. Dirección de retorno: `https://SU-N8N/webhook/SLUG-tiktok-callback`.
3. Activar el publicador. TikTok guarda sus llaves dentro del flujo, y eso solo funciona con el flujo activo.
4. Abrir `https://SU-N8N/form/SLUG-tiktok-configurar` y escribir ahí el Client key y el Client secret.
5. Abrir `https://SU-N8N/webhook/SLUG-tiktok-conectar` e iniciar sesión.

Las llaves de TikTok quedan en la memoria interna del flujo, no en una credencial cifrada. Quien administre ese n8n podría leerlas: conviene que solo la persona dueña tenga acceso.

En modo de prueba (sandbox), la cuenta de TikTok debe estar agregada como usuario de prueba.
