# Hey Pascal — Plan de producto y arquitectura (borrador v4, 2026-11-28)

> **Estado:** borrador para revisión del dueño. Nada de este plan se construye hasta que lo apruebes (regla de `CLAUDE.md`: no adelantar fases, preguntar antes de crear recursos que cuesten dinero, cambiar esquema en producción o escribir a números reales).
> Las respuestas que recibí en la entrevista del 2026-11-27 están marcadas **(dueño)**. Lo que propongo yo está marcado **(propuesta)** y se puede cambiar.

---

## 1. Qué es Hey Pascal

**Hey Pascal** es el asistente de PascalIA por WhatsApp. Pascal deja de ser solo el asistente de CuentaFacil y pasa a ser **un solo servicio, Hey Pascal, con habilidades acotadas**. **Wallet y Daily son habilidades del mismo servicio y se cobran juntas en una sola suscripción** (dueño). CuentaFacil sigue siendo una habilidad con su propio cobro por uso:

| Habilidad | Qué hace | Dominio |
|---|---|---|
| **CuentaFacil** (existe) | Cuentas de cobro para contratistas CPS. Se mantiene igual: $15.000 por configuración y $50.000 por informe. | `cuenta.pascalia.lat` |
| **Pascal Wallet** (nuevo) | Finanzas personales alimentadas por voz, texto, fotos de facturas y extractos. | `wallet.pascalia.lat` |
| **Pascal Daily** (nuevo) | Agenda, tareas, recordatorios, actas de reuniones grabadas y delegación. | `daily.pascalia.lat` |
| **Portal principal** (nuevo) | Un solo inicio de sesión. Muestra las habilidades habilitadas para cada persona: Wallet y Daily con la suscripción Hey Pascal, y CuentaFacil si tiene contratos. | `hey.pascalia.lat` |

**Decisiones de base (dueño):**
- **Mismo número** de WhatsApp (+57 312 388 5012). Se conservan usuarios, historial y calidad ante Meta. Solo cambia el nombre visible, y Meta lo revisa.
- **Público: cualquier persona**, no solo contratistas.
- **Habilidades acotadas.** Pascal atiende solo sus habilidades y responde con amabilidad que no puede ayudar con temas fuera de ellos. Es lo que exige la política de Meta vigente desde el 15-ene-2026, que prohíbe los asistentes de IA de propósito general en la API de WhatsApp Business.
- **"Hey Pascal" es la marca, no un comando.** «Gasté 2000 en un helado» funciona igual que «Hey Pascal, gasté 2000 en un helado».
- **Pascal responde solo con texto** (no envía notas de voz).
- **Mismo monorepo** (`danto0702/CuentaFacil`) y **mismo proyecto Supabase**, con esquemas `wallet` y `daily` aparte con RLS.
- **Orden: Wallet primero**, Daily después.
- **Prueba gratis de 7 días**, sin tarjeta. Al terminar se avisa con claridad y nada se renueva solo (`CUMPLIMIENTO.md`).
- **Usuarios actuales de CuentaFacil:** siguen igual, reciben un aviso de las novedades y su prueba de 7 días de Hey Pascal (Wallet y Daily).
- **Precio de Hey Pascal: $19.900/mes**, una sola suscripción que incluye Wallet y Daily; no hay precios por habilidad (dueño). Cobro prepagado para todos y débito automático opcional (dueño).
- **CuentaFacil y Wallet no se conectan:** cada servicio guarda sus datos aparte, aunque la persona tenga los dos (dueño).
- **Configuración de CuentaFacil gratis para suscriptores de Hey Pascal** (dueño): quien tiene la suscripción **pagada** activa no paga los $15.000 de configuración. Durante la prueba de 7 días la configuración sí se cobra (o queda en espera hasta que se suscriba). Los $50.000 por informe no cambian.
- **Pascal Sign y PascalPDF en el chat** (dueño): 10 documentos firmados y 10 conversiones al mes incluidos, y los servicios completos durante la prueba (§5).
- **Cupos de la suscripción:** 180 min de grabación y 40 recordatorios exactos al mes, con paquetes de 120 min extra a $4.900 (dueño).
- **Actas sin separar hablantes en la primera versión** (dueño): se usa Whisper/Groq, como hoy, y Pascal pregunta quién asumió los compromisos clave. Se reevalúa con el piloto.
- **Nombre visible en WhatsApp: «Hey Pascal de PascalIA»** (dueño). Se solicita a Meta en H0.
- **Audios de reuniones:** se borran a los 30 días; la transcripción y el acta siguen con la retención general (dueño).
- **Legal:** el mismo abogado revisa la política de datos y los términos nuevos antes de abrir al público.

---

## 2. Lo que ya existe y se reutiliza

Revisado en la rama desplegada `claude/fase-1a` y en el proyecto Supabase "CuentaFacil" el 2026-11-27.

| Pieza existente | Uso en Hey Pascal |
|---|---|
| `wa-webhook` (Edge Function) → colas pgmq → worker en Railway | Misma entrada para todos los servicios. |
| `deliver` + `aviso_pendiente` (ADR-043, ADR-060): respeta la ventana de 24 h | Recordatorios de Wallet y Daily. |
| Plantillas de utilidad y su registro desde el worker | Plantillas nuevas: resumen diario, recordatorio, invitación, tarea delegada. |
| Gestor / delegaciones con consentimiento por WhatsApp (ADR-042) | Modelo para que «Luis» acepte tareas delegadas y para las finanzas compartidas futuras. |
| Portal `cuenta.pascalia.lat`: Next.js, ruteo por host (`PORTAL_HOST`), Supabase Auth vinculado por código de WhatsApp (ADR-061, ADR-062) | Base del portal principal y de los dominios de cada aplicación. |
| Pagos: Wompi, transferencia y QR, códigos en efectivo (ADR-055) | Cobro de suscripciones. |
| `docgen` (DOCX → PDF con LibreOffice) | Actas formales en Word y PDF, incluso con la plantilla de la organización. |
| `packages/shared/money.ts` (montos en letras) | Base del parser inverso: «cuatro millones», «cincuenta mil», «2 lucas». |
| STT con adaptador (Groq Whisper / OpenAI) (ADR-053) | Notas de voz. Hay que agregar audios largos (§7.3). |
| `ai_usage` (costo real por llamada) | Medir el costo de cada función nueva desde el primer día. |
| pg_cron + `reminder_rules` | Recordatorios programados. |
| Tablas `plans` y `subscriptions` (vacías, atadas a `contract_id`) | Se reemplazan por suscripciones por persona (§6.4). |

**Lo que hay que cambiar para Hey Pascal:**
1. La conversación hoy es una sola máquina de estados de CuentaFacil (`orchestrator.ts`, unas 4.900 líneas). Falta **un enrutador de servicios** antes de ella (§6.1).
2. La bienvenida y los términos hablan solo de cuentas de cobro. Una persona que no es contratista hoy no tiene salida.
3. El STT envía el audio completo en una sola llamada, así que no sirve para reuniones largas (§7.3).
4. **Impeccable no está instalado en este repo** (sí en `pascalia-web` y `si-aps-ccfp`). Hay que instalarlo antes de diseñar los dashboards.

---

## 3. Pascal Wallet

### 3.1 Cómo entran los movimientos (dueño)

| Fuente | Ejemplo | Qué hace Pascal |
|---|---|---|
| **Voz o texto** | «Gasté 2000 pesos en un helado», «Me pagaron de mi trabajo cuatro millones», «Le presté cincuenta mil a Pedro» | Extrae tipo, monto, cuenta, categoría, contraparte y fecha. **Guarda y permite deshacer** (dueño): «✅ Gasto $2.000 · Comida · Efectivo» con los botones *Cambiar* y *Deshacer*. |
| **Fotos de facturas y recibos** | Foto de un tiquete o de una factura electrónica con QR | Lee el valor, el comercio y la fecha. Si hay QR de la DIAN, toma el CUFE. Crea el movimiento o lo relaciona con uno ya anotado, y adjunta la imagen. |
| **XML de la factura electrónica** | ZIP del correo de la factura | Por WhatsApp (adjunto) **y** por un correo propio de reenvío (dueño), p. ej. `<código>@facturas.pascalia.lat` (§6.7). Es el dato más exacto: NIT, CUFE, IVA y valores. |
| **Extractos PDF o Excel** | Extracto mensual del banco o la tarjeta | Importa, propone categorías y **concilia** con lo ya anotado: marca coincidencias y pregunta por lo que sobra o falta. |

No se incluye el reenvío de SMS o notificaciones del banco (no fue elegido). Las finanzas abiertas con conexión directa al banco quedan fuera hasta que sean viables en Colombia para un servicio pequeño.

**Mezcla de servicios en un solo mensaje (dueño):** Pascal separa y confirma. «Almorcé con el cliente, pagué 80 mil y quedé en enviarle la propuesta el lunes» da «✅ Gasto $80.000 (Wallet) · ✅ Tarea lunes: enviar propuesta (Daily)», con *Deshacer* en cada una. Las dos habilidades vienen en la misma suscripción, así que no hay que ofrecer nada aparte.

### 3.2 Estructura financiera (dueño: varias cuentas y bolsillos)

- **Cuentas:** efectivo, bancos, Nequi y Daviplata, tarjetas de crédito (con cupo y fecha de corte y de pago) y bolsillos. Transferencias entre cuentas. El pago de la tarjeta es una transferencia, no un gasto.
- **Categorías propias:** con íconos y color, subcategorías, y reglas («Rappi → Domicilios»). Pascal aprende de las correcciones (§6.2).
- **Préstamos y deudas (dueño: mensaje listo para reenviar):** registra quién, cuánto, la fecha y los abonos («Pedro me abonó 20 mil»). Le recuerda al usuario que cobre y le arma un mensaje amable de cobro para que **él** lo reenvíe. Pascal nunca le escribe a Pedro.
- **Presupuestos y metas:** topes por categoría con alertas («llevas el 80 % de Comida») y metas de ahorro con avance.
- **Pagos recurrentes:** arriendo, servicios, cuotas y suscripciones. Los recuerda antes de que venzan y los marca como pagados cuando llegan por voz o factura.
- **Reportes:** resumen semanal y mensual por WhatsApp, tendencias, y exportación a Excel o PDF.
- **Preguntas por WhatsApp:** «¿cuánto gasté en comida este mes?», «¿cuánto me debe Pedro?», «¿cuánto me queda en Nequi?».

### 3.3 Impuestos (dueño: pre-cálculo de renta)

- Clasifica ingresos (laborales, honorarios, rentas), retenciones en la fuente y deducibles: dependientes, medicina prepagada, intereses de vivienda, AFC/FPV, aportes a seguridad social y el 1 % de compras con factura electrónica.
- Estima **si debe declarar** (topes en UVT del año, parametrizados) y la **fecha según los dos últimos dígitos de la cédula**.
- Entrega un **cálculo aproximado del formulario 210** con el aviso visible: «Es una estimación y no reemplaza a un contador».
- **Riesgo:** las reglas cambian cada año (reformas tributarias, UVT). Propuesta: las tablas viven en la base de datos con versión por año gravable y se revisan cada enero con un contador antes de activarlas. Es la última función de Wallet en construirse (§9).

### 3.4 Dashboard `wallet.pascalia.lat` (dueño: personalizable)

- **Widgets y orden:** saldo total y por cuenta, gastos del periodo, presupuestos, metas, deudas y préstamos, próximos pagos, últimas facturas y tendencia.
- **Categorías propias** editables desde la web.
- **Tema:** claro, oscuro (automático según el celular), color de acento y densidad.
- **Periodo y moneda:** mes calendario o «de quincena a quincena» (día de pago), COP con opción de USD.
- **Facturas relacionadas:** cada movimiento muestra su factura o recibo, y cada factura muestra a qué movimiento quedó unida.
- Se diseña con **Impeccable** (`/impeccable shape` y `craft`) dentro de este repo, con la paleta de PascalIA y la marca Pascal. Cumple `CUMPLIMIENTO.md`: contraste AA, teclado, foco visible, `lang="es-CO"`, cookies y franja legal.
- Pensado primero para el celular (los usuarios llegan desde el teléfono, PRODUCT.md).

---

## 4. Pascal Daily

### 4.1 Funciones (dueño)

- **Agenda propia**, sin sincronizar con Google ni Outlook (dueño). Así no hay verificaciones de Google ni permisos de terceros.
- **Reuniones con invitados:** por **correo con invitación `.ics`** a todos y **por WhatsApp** a quien ya habló con Pascal o lo autorizó (dueño: ambos).
- **Tareas y listas:** con fecha, prioridad y listas («mercado», «trabajo»). Se crean y se marcan por voz.
- **Recurrencias:** «cada lunes a las 8», «el último viernes de cada mes», cumpleaños.
- **Notas y búsqueda:** guardar ideas o notas de voz y luego preguntar «¿qué quedó de la reunión con Ana?». Usa búsqueda semántica con pgvector en el mismo Supabase.
- **Agenda compartida** para equipos pequeños, como un consultorio o una oficina (fase posterior, §9).
- **Delegar (dueño: Luis usa Pascal):** «Encárgale a Luis el informe para el viernes». Si Luis ya habló con Pascal o acepta la invitación con la plantilla de autorización, como el gestor de ADR-042, recibe la tarea por WhatsApp. Puede responder «listo» o «necesito más tiempo», y el usuario ve el avance. Si Luis no acepta, la tarea queda a su nombre y Pascal le recuerda al usuario hacer seguimiento.

### 4.2 Recordatorios y costo (dueño: cupo según el plan)

- Dentro de la ventana de 24 h los mensajes salen a la hora exacta.
- Fuera de la ventana, cada plan incluye **N recordatorios exactos al mes**, enviados como plantilla de utilidad. Lo demás va en un **resumen diario** por la mañana, en una sola plantilla con la agenda, las tareas y los pagos del día. Cuando la persona responde, se abre la ventana y el resto sale a su hora.
- En el dashboard se ve cuántos recordatorios exactos quedan en el mes.

### 4.3 Actas de reuniones grabadas

**Flujo:**
1. La persona graba la reunión con una nota de voz de WhatsApp. Para reuniones largas, graba con la grabadora del celular y envía el archivo como documento.
2. **Consentimiento (dueño: el usuario declara el aviso):** antes de procesar, Pascal pregunta «¿Informaste a los asistentes que la reunión se grabaría y estuvieron de acuerdo?». Sin un «sí», no transcribe. Al programar una reunión, Pascal le da un texto corto para leer al inicio. Lo revisa el abogado.
3. Pascal pregunta lo mínimo (título, asistentes) o lo toma de la reunión en la agenda.
4. **Entrega (dueño: las cuatro):**
   - **Acta formal en Word y PDF:** asistentes, orden del día, desarrollo, decisiones y compromisos con responsable y fecha. Usa `docgen`, y la organización puede subir su plantilla, como en CuentaFacil.
   - **Resumen por WhatsApp** con decisiones y compromisos.
   - **Transcripción completa**, con hablantes separados si el proveedor lo permite (§7.3).
   - **Compromisos convertidos en tareas** con recordatorio, delegables al responsable.
5. Igual que en CuentaFacil, **el acta es un borrador hasta que la persona la aprueba**. Pascal no inventa decisiones; si algo no se entiende, lo marca como «[inaudible]» o pregunta.

### 4.4 Dashboard `daily.pascalia.lat`

Vista de día, semana y mes; tareas y listas; actas con su audio, transcripción y documentos; personas delegadas y avance; cupo de recordatorios. Se diseña con Impeccable, igual que Wallet.

---

## 5. Pascal Sign y PascalPDF desde Hey Pascal

### 5.1 Lo que existe hoy (revisado el 2026-11-28)

- **Pascal Sign** (`pascalia.lat/PascalSign/`) es una app instalable para firmar PDF desde el celular.
  - Recibe el PDF compartido desde WhatsApp (`share_target` del manifiesto).
  - Las firmas viven **solo en el dispositivo**, cifradas en IndexedDB.
  - Permite pedir firma a otra persona con un enlace cifrado de extremo a extremo.
- **PascalPDF Studio** (`pascalia.lat/PascalPDF_Studio/`) es un editor de PDF en el navegador.
  - Edita texto, firma, sellos y firma por lotes.
  - Convierte Word a PDF de forma exacta con el convertidor de LibreOffice en Railway (`servicios/convertidor`, hasta 100 MB).
- **Cuentas y planes** (función `pascalpdf-firma`, tablas `pascalpdf_*` en el mismo Supabase):
  - entrada con código al correo o con Google, y prueba de 7 días;
  - **Pascal Sign Pro a $9.900/mes** y **PascalPDF Suite a $24.900/mes**, sin renovación automática;
  - cupo de solicitudes de firma: 3 en la prueba, 15 en Pro y 50 en Suite;
  - la tabla de usuarios ya tiene un campo `origen`, que sirve para medir cuántos llegan desde Hey Pascal.
- **Uso actual:** 7 cuentas (6 con plan activo), 541 firmas registradas en los últimos 30 días y 3 solicitudes de firma a terceros.

### 5.2 Decisiones (dueño)

- **Hey Pascal incluye 10 documentos firmados al mes con Pascal Sign y 10 conversiones al mes con PascalPDF**, directamente en el chat.
- **Durante la prueba de 7 días de Hey Pascal, la persona tiene los servicios completos** de Pascal Sign y PascalPDF (se activa su prueba). **Aplica aunque ya haya usado antes la prueba de Sign o PDF** (dueño).
- **Firma por enlace:** la firma nunca sale del celular. Pascal responde con un enlace que abre el PDF en Pascal Sign.
- **Una sola cuenta PascalIA:** teléfono y correo de la misma persona, vinculados con un código por WhatsApp, y una sola sesión para Hey Pascal, CuentaFacil, Pascal Sign y PascalPDF.
- **El objetivo es atraer usuarios** hacia Pascal Sign Pro y PascalPDF Suite: el chat resuelve lo frecuente, y lo avanzado o el uso por encima del cupo llevan a los planes de cada producto.

### 5.3 Qué se puede hacer desde el chat

| Función | Cómo funciona en WhatsApp | Dónde corre | Cupo | Viabilidad |
|---|---|---|---|---|
| **Word a PDF** | Envías el `.docx` y Pascal te devuelve el PDF. | Convertidor de Railway (ya existe) | Conversión | Alta |
| **Fotos a PDF** («escáner») | Envías varias fotos y recibes un solo PDF, con recorte y mejora de contraste. | Worker (libvips, ya instalado) | Conversión | Alta |
| **Unir, dividir, extraer páginas, rotar, comprimir** | «Une estos tres PDF», «sácame la página 4», «compríme este PDF para SECOP». | Worker (qpdf y Ghostscript, ya instalados) | Conversión | Alta |
| **PDF a texto o imágenes** | «Pásame el texto de este PDF». | Worker (`pdftotext`) | Conversión | Alta |
| **Firmar un documento propio** | Envías el PDF y Pascal responde «✍️ Firmar en Pascal Sign» con un enlace. Firmas con tu firma del celular y el firmado vuelve al chat con *Enviar a Pascal*. | Pascal Sign (en el celular) | Firma | Alta |
| **Pedir firma a otra persona** | «Que Ana firme este contrato». Pascal crea la solicitud y te da el enlace para que **tú** se lo reenvíes, igual que con los préstamos de Wallet. Te avisa por WhatsApp cuando Ana firma y te envía el PDF firmado. | `pascalpdf-firma` (ya existe) | Firma (cada solicitud cuenta como uno) | Media-alta |
| **Verificar un PDF firmado** | Envías un PDF con hoja de evidencia y Pascal te dice si coincide con el registro (huella SHA-256). | Worker | Gratis | Alta |
| **Mi registro de firmas** | «¿Qué firmé este mes?» Pascal responde con la lista o un CSV. | `pascalpdf_eventos` | Gratis | Alta |
| **Editar texto, formularios, sellos, firma por lotes** | No se hace por chat. Pascal envía «Abrir en PascalPDF» con el documento cargado. | PascalPDF Studio | Suite | Alta (es solo un enlace) |

**Con las otras habilidades:**
- **CuentaFacil:** al entregar el informe, Pascal ofrece «✍️ Firmar con Pascal Sign» además de la firma que CuentaFacil ya estampa. Las firmas de los informes de CuentaFacil **no consumen el cupo** (dueño).
- **Daily:** un acta aprobada se puede enviar a firma de los asistentes con solicitudes de firma, que sí consumen el cupo.
- **Wallet:** «Firmé el contrato de arriendo» puede crear el pago recurrente a partir del documento (fase posterior).

### 5.4 Cómo funciona la firma por enlace

1. El PDF llega a Pascal por WhatsApp, así que el servidor ya lo tiene; la política de datos debe decirlo con claridad.
2. El worker lo cifra (AES-256-GCM) con una clave nueva y lo sube al bucket `pascalpdf-sobres`, que ya existe.
3. Pascal envía un enlace como `pascalia.lat/PascalSign/?abrir=<id>#k=<clave>`. La clave va después de `#`, así que el navegador no la envía al servidor al abrirlo.
4. Pascal Sign descarga el sobre, lo descifra en el celular, firma con la firma guardada en el dispositivo y registra el evento en `pascalpdf_eventos`. El sobre se borra al abrirse, o a las 24 horas si nadie lo abre.
5. Con *Enviar a Pascal*, el firmado vuelve cifrado y Pascal lo entrega en el chat. Se borra del servidor apenas se entrega.

La firma nunca sale del celular, que es la promesa de Pascal Sign. A diferencia del flujo web, aquí la clave la genera el servidor; los términos y la política lo explican.

### 5.5 Cuenta única

- **Hoy hay dos identidades.** CuentaFacil y Hey Pascal usan el teléfono (`public.users` y Supabase Auth para el portal). Pascal Sign y PascalPDF usan el correo (`pascalpdf_usuarios`, con su propia sesión en `pascalpdf-firma`).
- **Propuesta:**
  - una tabla de vínculo `hey_identities` (persona ↔ teléfono ↔ correo ↔ cuenta de PascalPDF);
  - en Pascal Sign y PascalPDF, la opción «Vincular con WhatsApp» muestra un código que se envía a Pascal, igual que en ADR-061;
  - las 7 cuentas existentes se vinculan sin perder plan, firmas ni registro;
  - `pascalpdf-firma` consulta `hey_state` (y, en H1, la tabla de habilidades habilitadas) para saber si la persona tiene Hey Pascal (cupos del chat y prueba) o su propio plan de Sign o Suite;
  - el portal `hey.pascalia.lat` muestra también las tarjetas de Pascal Sign y PascalPDF.
- **Sesión entre `pascalia.lat` y los subdominios: probada el 2026-11-28 y funciona.** Ver §6.5.

### 5.6 Cupos y embudo

- `hey_usage` cuenta `sign_documents` y `pdf_conversions` por mes calendario. Pascal dice cuántos quedan cuando faltan 2 y cuando se acaban.
- **Al agotar el cupo, o al pedir algo de la Suite:** «Usaste tus 10 firmas de este mes. Con Pascal Sign Pro firmas sin límite y pides 15 firmas a otras personas por $9.900/mes» y un botón para ver el plan.
  - Solo se dice dentro de la conversación, cuando aplica.
  - Sin mensajes de marketing proactivos y sin urgencia falsa (`CUMPLIMIENTO.md`).
- **Medición:** `origen = 'hey'` en las cuentas de PascalPDF creadas desde el chat, para medir cuántos pasan de Hey Pascal a Pro o Suite.
- **Costo:** las conversiones usan el convertidor y el worker existentes. Cuestan poco CPU y casi nada de almacenamiento, porque los archivos se borran al entregarse. No cambian el margen de §8.3 de forma apreciable.

---

## 6. Arquitectura

### 6.1 Enrutador de servicios (pieza nueva más importante)

```
WhatsApp → wa-webhook → cola inbound → worker
                                         │
                              ┌──────────▼───────────┐
                              │ Enrutador de servicio │  (Haiku, salida estructurada Zod)
                              └──────────┬───────────┘
        ┌───────────────┬───────────────┼────────────────┬──────────────────┐
   CuentaFacil       Wallet          Daily        Cuenta/planes      Fuera de alcance
 (orchestrator.ts   (motor nuevo)  (motor nuevo)   (suscripción,      (respuesta amable,
   sin cambios)                                    prueba, pagos)      política de Meta)
```

- **Regla de precedencia:** si la conversación está en medio de un flujo de CuentaFacil (por ejemplo, esperando la PILA o la firma), el mensaje sigue en CuentaFacil. «Menú» y «cancelar» siguen saliendo de cualquier estado (ADR-047).
- Los comandos exactos y los botones se resuelven sin IA, como hoy.
- **Multi-acción:** el enrutador puede devolver varias intenciones; cada motor ejecuta la suya y el worker arma una sola respuesta.
- **Suscripción:** si la persona pide algo de Wallet o Daily y no tiene Hey Pascal activo (ni prueba), Pascal le ofrece la prueba de 7 días o la suscripción, sin bloquear la conversación. CuentaFacil sigue con su cobro por uso.
- **Menú nuevo:** «¿Qué quieres hacer? 💰 Wallet · 📅 Daily · 📄 CuentaFacil · ⚙️ Mi cuenta».

### 6.2 Motor de Wallet

- **Extracción estructurada** (Zod): `kind` (gasto, ingreso, transferencia, préstamo dado o recibido, abono, consulta), `amount` (entero en COP), `account`, `category`, `counterparty`, `date` y `confidence`.
- **Montos colombianos deterministas** antes de la IA: «2000», «2.000», «dos mil», «cuatro millones», «50 lucas», «un palo». Con pruebas de unidad como las de `packages/shared`.
- **Fechas relativas:** «ayer», «el sábado», «la semana pasada», en hora de Colombia.
- **Aprendizaje por correcciones:** cuando el usuario cambia una categoría, se guarda una regla por comercio o palabra clave. La próxima vez se aplica sin IA.
- **Recibos:** Sonnet con visión, más la lectura del QR de la DIAN cuando exista. Para XML, un parser determinista (UBL 2.1 de la DIAN) sin IA.
- **Extractos:** conversión de PDF a texto (`pdftotext`, ya está en la imagen) y Excel con `xlsx` (ya se usa en `registry-xlsx.ts`). La IA mapea columnas por banco una sola vez y la plantilla de cada banco se reutiliza. Luego concilia por monto, fecha (±3 días) y comercio.

### 6.3 Motor de Daily

- Eventos, tareas y recordatorios con zona horaria America/Bogota y recurrencias en formato RRULE (estándar `.ics`).
- Recordatorios con pg_cron, que encola en `outbound` y sale por `deliver`, respetando la ventana y el cupo.
- Invitaciones `.ics` por correo con Resend (ya se usa en pascalia.lat) y la plantilla de correo de PascalIA (`CUMPLIMIENTO.md`).

### 6.4 Datos (mismo proyecto Supabase, esquemas aparte)

**Identidad y planes (compartido).** Implementado en H0 como tablas `hey_*` en `public`, con el prefijo de `pascalpdf_*` y no en un esquema `core`, para no exponer otro esquema en la API (ADR-075):
- `public.users` sigue siendo la persona (teléfono, nombre). Los campos de contratista (cédula cifrada, banco, firma) siguen siendo solo de CuentaFacil.
- `hey_plans` (hoy uno solo: Hey Pascal), `hey_subscriptions` (una por persona, con la prueba y el tiempo pagado), `hey_payments`, `hey_usage` (cupos por mes) y `hey_identities`. El estado (prueba, activa, vencida) lo calcula `hey_state`.

**`wallet`:**
- `accounts`, `categories`, `category_rules`, `transactions` (monto `bigint`, `direction`, `source`, `source_message_id` idempotente como en ADR-044), `counterparties`, `loans` y `loan_payments`, `budgets`, `goals`, `recurring_bills`.
- `receipts` (CUFE, NIT, ruta en Storage), `statement_imports`, `tax_years` (reglas por año), `dashboard_prefs` (`jsonb` con widgets, orden, tema y periodo).

**`daily`:**
- `events`, `event_attendees`, `tasks`, `task_lists`, `delegations` (o reusar `public.delegations` con un tipo), `notes` (con `embedding vector`), `recordings`, `minutes` (actas), `reminders`, `teams` y `team_members`.

**Reglas:**
- RLS por persona en todo, con pruebas pgTAP como `supabase/tests/portal.test.sql`.
- Montos en enteros.
- Nada personal en los registros.
- Storage privado por carpeta de usuario (facturas, extractos, audios).

### 6.5 Portal principal, dominios y sesión única (dueño)

**`hey.pascalia.lat`, el «centro comercial» de Pascal (dueño).** Es una página con un tablero de **todos los servicios de Pascal que se pueden activar**. La persona entra al que le interese.

| Tarjeta | Estados que muestra | Acción |
|---|---|---|
| **Wallet** (Hey Pascal) | Activo · En prueba (días que quedan) · Vencido · Disponible | Entrar a `wallet.` · Activar prueba · Suscribirme |
| **Daily** (Hey Pascal) | Igual que Wallet (misma suscripción) | Entrar a `daily.` |
| **CuentaFacil** | Contratos activos e informe en curso · Disponible | Entrar a `cuenta.` · Empezar (configuración $0 con Hey Pascal pagado) |
| **Pascal Sign** | Cupo del mes en el chat (p. ej. 7 de 10 firmas) · Plan Pro · Disponible | Abrir Pascal Sign · Ver Pro |
| **PascalPDF** | Conversiones del mes (p. ej. 3 de 10) · Plan Suite · Disponible | Abrir PascalPDF · Ver Suite |

- Arriba del tablero: el estado de la suscripción Hey Pascal (activa hasta, en prueba, vencida) con *Renovar* o *Suscribirme*, y un acceso a «Escribirle a Pascal» (enlace `wa.me`).
- Lo que no está activo se muestra como **disponible**, con lo que hace y su precio total, nunca bloqueado ni con urgencia falsa (`CUMPLIMIENTO.md`).
- El tablero se arma con `hey_state` (y, en H1, la tabla de habilidades habilitadas) y `hey_usage`. Las tarjetas son datos: agregar un servicio nuevo de PascalIA es agregar una fila, no programar una página.
- Se diseña con **Impeccable** junto con los dashboards de Wallet y Daily, para que los cuatro sitios se sientan del mismo sistema.

**Dominios:**
- `hey.pascalia.lat` (portal), `wallet.pascalia.lat`, `daily.pascalia.lat` y `cuenta.pascalia.lat` (ya existe), en **la misma app Next.js** con ruteo por host, como hoy con `PORTAL_HOST`. Un solo despliegue en Railway.
- Pascal Sign y PascalPDF siguen en `pascalia.lat` (GitHub Pages).
- DNS en Porkbun: tres registros CNAME nuevos hacia Railway.
- Acceso igual que hoy: correo y contraseña, o código al correo, vinculados con un código por WhatsApp (ADR-061).

**Sesión única: prueba técnica (2026-11-28, Chromium, en local).** Se simularon `pascalia.lat` (sitio estático), `hey.`, `wallet.`, `daily.` y `cuenta.` (una app con ruteo por host) y un sitio ajeno.

| Prueba | Resultado |
|---|---|
| Entrar en `hey.` deja una cookie `HttpOnly`, `SameSite=Lax`, con dominio `.pascalia.lat` | ✅ `wallet.`, `daily.` y `cuenta.` la reciben sin volver a entrar |
| JavaScript de la página (`document.cookie`) puede leer la sesión | ✅ No puede (`HttpOnly`): un script inyectado no la roba |
| Pascal Sign o PascalPDF, en `pascalia.lat`, piden un token corto a `hey.pascalia.lat/api/token` con `credentials: 'include'` | ✅ Lo reciben: es el mismo sitio, así que la cookie viaja |
| Un sitio ajeno pide el mismo token | ✅ Bloqueado (CORS solo permite `https://pascalia.lat`) |
| `localStorage` de `pascalia.lat` (donde hoy PascalPDF guarda su token) se ve desde `hey.` | No se comparte. Por eso hace falta el intercambio de token |

**Diseño resultante:**
1. Un solo inicio de sesión en `hey.pascalia.lat`, con Supabase Auth (`@supabase/ssr` con `cookieOptions.domain = '.pascalia.lat'`, `Secure` en producción).
2. Pascal Sign y PascalPDF, al abrir, llaman a `hey.pascalia.lat/api/token`. Si hay sesión, reciben un **token corto** (15 minutos) que `pascalpdf-firma` acepta en lugar de su sesión por correo. Si no hay sesión, siguen funcionando como hoy, con su entrada por código al correo.
3. «Salir» en cualquiera de los sitios borra la cookie del dominio y el token local de PascalPDF.
4. Falta probar en producción con HTTPS, en Safari de iPhone y en la app instalada de Pascal Sign. Por ser el mismo dominio registrable, no deberían aplicar los bloqueos de cookies de terceros, pero se comprueba en H0 antes de construir el resto.

### 6.6 Política de Meta (riesgo principal)

- Pascal se presenta como el asistente de **servicios concretos** de PascalIA, no como un asistente general.
- **Lista cerrada de intenciones.** Lo que está fuera de alcance («escríbeme un poema», «quién ganó el partido») recibe una respuesta fija y amable que muestra el menú.
- El cambio de nombre visible a «Pascal» o «Hey Pascal» pasa por la revisión de Meta. Se pide antes del lanzamiento.
- Las plantillas son siempre de **utilidad**, nunca de marketing disfrazado.

---

### 6.7 Correo entrante para facturas (evaluación)

| Opción | A favor | En contra |
|---|---|---|
| **Resend Inbound** (recomendada) | Ya se usa para enviar correos desde pascalia.lat, así que no suma otra empresa. Recibe en un subdominio con su propio MX, sin tocar el correo actual del dominio. Avisa por webhook y entrega los adjuntos por API, lo que sirve para ZIP grandes. | No encontré su precio específico para recibir; hay que confirmarlo en su página de precios antes de H2. |
| Cloudflare Email Routing + Email Worker | Gratis; hasta 25 MiB por mensaje con adjuntos. | Exige que el DNS del dominio pase de Porkbun a Cloudflare, y el plan gratuito tiene límites de CPU estrechos para procesar adjuntos. |
| Postmark Inbound | Producto maduro y estable. | Otro proveedor y otro encargado; costo mensual adicional. |

**Propuesta:** Resend Inbound en el subdominio `facturas.pascalia.lat`, con una dirección por persona (`<código>@facturas.pascalia.lat`). Así el código identifica a la persona y nadie más puede cargarle facturas. Fuentes: [Resend: recibir correos](https://www.resend.com/docs/dashboard/receiving/introduction), [Cloudflare: límites de Email Routing](https://developers.cloudflare.com/email-routing/limits/).

## 7. Límites técnicos verificados

### 7.1 Audio de WhatsApp
- Meta acepta audios de hasta **16 MB** por archivo (AAC, AMR, MP3, M4A, OGG con Opus mono). Los documentos llegan hasta 100 MB. Fuente: [Meta: tipos de medios admitidos](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media).
- **10 minutos: sí.** Una nota de voz de WhatsApp es Opus a baja tasa, así que 16 MB deberían alcanzar para mucho más (estimo del orden de una hora). **No está medido.** Prueba propuesta: envíale a Pascal notas de voz de 10, 30 y 60 minutos para registrar el tamaño real.
- **Reuniones de más de una hora:** se graban con la grabadora del celular (M4A) y se envían como documento, hasta 100 MB, que alcanzan para varias horas.

### 7.2 Política de Meta sobre IA
- Desde el 15-ene-2026 quedan prohibidos en la API de WhatsApp Business los proveedores cuya función principal es un asistente de IA de propósito general. Siguen permitidos los bots de servicio de una empresa. Fuentes: [TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/) y [respond.io](https://respond.io/blog/whatsapp-general-purpose-chatbots-ban). Hay que releer los términos vigentes de Meta antes del lanzamiento.

### 7.3 Transcripción de audios largos (cambio necesario)
- Hoy `openai-stt.ts` envía el archivo completo. Los proveedores tienen un tope por llamada (del orden de 25 MB en OpenAI y Groq), así que una reunión larga fallaría.
- **Cambio:** el worker divide el audio con `ffmpeg` en tramos de unos 10 minutos con un pequeño solape, transcribe cada tramo y los une. La duración deja de estar limitada por el proveedor.
- **Hablantes separados:** Whisper no los separa. La primera versión va sin separarlos (dueño). Si el piloto lo pide, la opción es Deepgram Nova-3 (ya prevista en ADR-006), que sería un encargado nuevo en la política de datos.
- La IA redacta el acta a partir de la transcripción; para reuniones muy largas se resume por tramos y luego en conjunto.

---

## 8. Costos y precios (propuesta)

### 8.1 Base de cálculo
- **Costos reales medidos** en `ai_usage` (CuentaFacil, octubre y noviembre de 2026), por llamada:

  | Uso | Costo medido |
  |---|--:|
  | Interpretar un mensaje (Haiku) | ≈ US$0,00006 |
  | Clasificar una nota (Haiku) | ≈ US$0,00017 |
  | Redactar una obligación (Sonnet) | ≈ US$0,0019 |
  | Leer un soporte o una PILA (Sonnet) | ≈ US$0,011 |

- Uso un factor de seguridad de ×3, porque Wallet necesita más contexto: cuentas, categorías y reglas.
- **Meta:** US$0,0008 por mensaje de utilidad o de servicio en Colombia, con los primeros 1.000 de servicio gratis por número al mes (PLAN.md §4; hay que confirmarlo en la tabla oficial de Meta).
- **Transcripción:** del orden de US$0,006 por minuto (OpenAI) o menos con Groq.
- TRM de referencia: COP 4.000.

### 8.2 Costo variable estimado por usuario activo al mes

| | Wallet (uso medio) | Daily (4 reuniones de 1 h) |
|---|--:|--:|
| Mensajes de WhatsApp (≈ 120 salientes) | US$0,10 | US$0,10 |
| IA para interpretar (≈ 90 mensajes, ×3) | US$0,05 | US$0,05 |
| Notas de voz cortas (≈ 15 min) | US$0,09 | US$0,09 |
| Facturas y recibos (≈ 15) | US$0,17 | — |
| Extractos (≈ 2) | US$0,10 | — |
| Reportes y resúmenes | US$0,05 | US$0,05 |
| Transcripción de reuniones (240 min) | — | US$1,44 |
| Redacción de actas (4) | — | US$0,40 |
| Recordatorios exactos (≈ 20 plantillas) | US$0,02 | US$0,02 |
| Almacenamiento (facturas, audios) | US$0,01 | US$0,03 |
| **Total** | **≈ US$0,59 (≈ COP 2.400)** | **≈ US$2,18 (≈ COP 8.700)** |

Fijo adicional estimado: unos US$20–40 al mes (más réplicas del worker en Railway y más almacenamiento en Supabase). Wompi cobra comisión por transacción, en el orden de 2,65 % + COP 700 + IVA (PLAN.md §4).

### 8.3 Precio (dueño: una sola suscripción)

| Plan | Incluye | Precio (COP, IVA incluido) | Margen aprox. con uso medio |
|---|---|--:|--:|
| **Hey Pascal** (dueño) | Wallet + Daily, 180 min de grabación y 40 recordatorios exactos al mes | **$19.900/mes** | ≈ 36 % |
| Minutos extra de grabación (dueño) | Paquete de 120 min | **$4.900** | ≈ 40 % |
| Anual | No se ofrece: solo mensual (dueño, ADR-098) | — | — |
| **Equipo** (fase posterior) | Agenda compartida, por persona | por definir | por calcular |
| **CuentaFacil** | Cobro por uso. Con Hey Pascal pagado, la configuración es gratis | $15.000 ($0 con Hey Pascal) / $50.000 | — |
| **Incluido en Hey Pascal** | 10 firmas con Pascal Sign y 10 conversiones con PascalPDF al mes (§5) | — | — |

- El margen se calcula sobre el precio sin IVA (19 %), después de la comisión de Wompi y del costo variable de §8.2 (con 180 min de grabación en lugar de 240). No incluye los costos fijos ni tu tiempo de soporte.
- **Con $19.900, las grabaciones mandan el margen.** Con 300 min incluidos, el margen bajaría a ≈ 25 %; por eso propongo 180 min y paquetes de minutos extra. Palanca principal: transcribir con Groq (ADR-053), que es varias veces más barato que OpenAI; con Groq el margen sube de forma notable. Se confirma con precios vigentes y datos del piloto.
- Los minutos de grabación se cuentan en `hey_usage` y Pascal avisa antes de agotarlos.
- **Cobro (dueño: ambos):**
  - **Prepago mensual para todos:** enlace de Wompi, transferencia o código en efectivo, como hoy, con aviso tres días antes del vencimiento. Sin renovación automática.
  - **Débito automático opcional:** tarjeta guardada en Wompi, solo si la persona lo activa. Se avisa antes de cada cobro, y se cancela con un mensaje o un botón, tan fácil como se activó (`CUMPLIMIENTO.md`). Antes de construirlo hay que verificar que Wompi permite cobros recurrentes con tarjeta guardada y en qué condiciones.
- IVA: CuentaFacil ya prevé superar 3.500 UVT. Los precios se publican con IVA incluido.

---

## 9. Fases (propuesta)

| Fase | Contenido | Recursos que cuestan dinero (pido autorización antes) |
|---|---|---|
| **H0 — Base de Hey Pascal** | Enrutador de servicios y menú nuevo; tablas `hey_*` (planes, suscripciones, pagos, cupos, identidades; ADR-075); prueba de 7 días; respuesta fuera de alcance; audios largos por tramos y medición real de 10, 30 y 60 min; borradores de la política de datos 1.4 y los términos 2.0 para el abogado; solicitud a Meta del nombre visible; instalar Impeccable en este repo. **Cuenta única PascalIA** (vínculo teléfono ↔ correo ↔ cuenta de PascalPDF, §5.5) con la prueba de sesión única en producción (HTTPS, Safari de iPhone, app instalada; §6.5) y **configuración de CuentaFacil en $0 con Hey Pascal pagado**. | Ninguno nuevo |
| **H1 — Wallet núcleo** | Movimientos por voz y texto con *Deshacer*; cuentas y bolsillos; categorías y reglas; préstamos con mensaje para reenviar; preguntas («¿cuánto gasté…?»); multi-acción dentro de Wallet; `hey.pascalia.lat` y `wallet.pascalia.lat` con dashboard personalizable (Impeccable); cobro de la suscripción. **Piloto interno** con tu número y 3 a 5 personas de confianza. | DNS (sin costo); plantillas de utilidad |
| **H1b — Firmar y convertir en el chat** | Word y fotos a PDF; unir, dividir, extraer, rotar y comprimir; PDF a texto; firma por enlace en Pascal Sign con *Enviar a Pascal*; pedir firma a otra persona con aviso por WhatsApp; verificar un PDF; registro de firmas; cupos de 10 firmas y 10 conversiones; prueba completa de Sign y PDF; «Abrir en PascalPDF»; medición del paso a Pro o Suite (§5). Reutiliza el convertidor, el worker y `pascalpdf-firma`, así que es la fase más barata y la que más usuarios atrae a Sign y PDF. | — |
| **H2 — Wallet documentos** | Fotos de recibos y facturas; XML de la DIAN por WhatsApp y por correo; extractos PDF y Excel con conciliación; presupuestos y metas; pagos recurrentes; reportes semanales y mensuales y exportación. Aviso a los usuarios de CuentaFacil con su prueba. **Lanzamiento público de Wallet** cuando el abogado apruebe los textos. | Resend Inbound (§6.7) |
| **H3 — Daily núcleo** | Agenda propia; tareas y listas; recurrencias; recordatorios con cupo y resumen diario; notas y búsqueda; invitaciones por correo `.ics` y WhatsApp; delegación con consentimiento; `daily.pascalia.lat`; multi-acción entre Wallet y Daily. | — |
| **H4 — Actas** | Grabación con declaración de consentimiento; transcripción por tramos (sin separar hablantes en la primera versión); acta Word y PDF con `docgen` y plantilla de la organización; resumen; transcripción; compromisos a tareas. | — |
| **H5 — Impuestos** | Pre-cálculo de renta (formulario 210), deducibles, tope para declarar y fecha por cédula, con revisión de un contador cada año gravable. | Honorarios del contador (revisión anual) |
| **H6 — Equipos** | Agenda compartida y plan Equipo. | — |

Cada fase termina con su cierre (como `FASE0_CIERRE.md`), pruebas automáticas (conversaciones grabadas, RLS, golden de documentos) y tu aprobación antes de pasar a la siguiente.

---

## 10. Legal y cumplimiento

- **Política de datos 1.4 y términos 2.0 (borradores para el abogado):**
  - datos financieros y facturas;
  - grabaciones con datos de terceros y la declaración de aviso del usuario;
  - invitados y delegados que reciben mensajes;
  - el correo de reenvío de facturas;
  - el uso de Resend también para recibir correos (si ya figura como encargado, solo se amplía la finalidad);
  - suscripciones: precio total, renovación y cancelación tan fácil como la compra;
  - la cuenta web compartida entre dominios;
  - la retención de audios: el original se borra a los 30 días (dueño);
  - los documentos que llegan por WhatsApp para firmar o convertir: se procesan en el servidor y se borran apenas se entregan (máximo 24 horas si nadie abre el enlace); para la firma por enlace, la clave la genera el servidor (§5.4);
  - la cuenta única PascalIA, que une los datos de Hey Pascal, CuentaFacil, Pascal Sign y PascalPDF.
- **Términos de CuentaFacil (hoy versión 1.3):** agregar que la configuración no tiene costo para quien tenga Hey Pascal pagado y activo.
- **Términos de Pascal Sign y PascalPDF:** agregar el cupo incluido en Hey Pascal y cómo se combina con sus planes propios.
- **Mayores de 18 años** (`CUMPLIMIENTO.md`).
- **Cancelar la suscripción** con un mensaje («cancelar Hey Pascal») o un botón en el portal, sin rodeos.
- **«Borrar mis datos»** se extiende a Wallet y Daily, y se mantiene la retención de 24 meses o la que indique el abogado.
- Las páginas nuevas cumplen `CUMPLIMIENTO.md`: `legal.js` o equivalente, cookies, `lang="es-CO"`, contraste AA y SDK de terceros listados.
- **pascalia.lat:** la página teaser `/pascal/` («tu próximo compañero para la cuenta de cobro») se reemplaza por la página de Hey Pascal en el lanzamiento, diseñada con `/pascalia-web:impeccable`, sin cifras ni testimonios inventados (PRODUCT.md).

---

## 11. Pendientes

1. **Prueba real de audio:** envíale a Pascal notas de voz de 10, 30 y 60 minutos para medir el tamaño real (§7.1).
2. **Precio de Resend Inbound:** confirmarlo antes de H2 (§6.7).
3. **Aprobación del plan:** con tu visto bueno empieza la fase H0. Antes de crear cualquier recurso pago, te pido autorización.
