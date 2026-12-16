# Herramientas de la serie de la semana (videos verticales y horizontales)

- `semana.py`: constructor común (1080×1920, paleta PascalIA, subtítulos, flor, tarjeta final con el logo).
- `voces_fish.py`: voz clonada del dueño (Fish Audio) para cada línea de `tools/lineas.txt`.
- `musica_semana.py`: música de fondo según `tools/timing.json`.
- `horizontal.py`: versión 16:9 para YouTube.
- `captura.js`: captura de una página HTML (miniaturas y fondo horizontal).
- `marca/`: logo, QR a https://pascalia.lat (verificado) y el personaje Pascal.

## Regla de cierre (pedido del dueño)
Todo video termina con la página de PascalIA y su QR, **nunca con el número de teléfono**:

1. En `tools/lineas.txt`, añade la línea del cierre: `sm.contact_line('<tema del video>')`
   (voz: "Si quieres que te ayudemos a <tema>, entra a pascalia punto lat, o escanea el código").
2. En `tools/build.py`, antes de `P.build(S)`: `S.append(sm.contact())`, o `sm.contact(pascal=True)` para cerrar con Pascal.
3. En el texto de la publicación, antes de los hashtags: `sm.contact_post('<tema>')`
   ("¿Quieres que te ayudemos a <tema>? Entra a 👉 pascalia.lat").

## Versión horizontal para YouTube
Después del render vertical (`renders/<proyecto>.mp4`):

    python3 herramientas/horizontal.py videos/<proyecto> "Título con [palabra en amarillo]"

Crea `renders/<proyecto>-horizontal.mp4` (1920×1080): el video vertical al centro, título y logo a la izquierda,
QR y pascalia.lat a la derecha, mismo audio. El flujo «Videos a Drive» lo sube como `video-horizontal.mp4` en la
misma carpeta que `video.mp4`. No se publica nada: YouTube (@pascalia-lat) pasa por n8n con aprobación del dueño.
