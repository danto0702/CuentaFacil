# Decisiones de arquitectura (ADR) — CuentasBot

> Todas en estado **Propuesta** hasta que el dueño apruebe el plan.

## ADR-001 — Colas en Postgres con pgmq
- **Contexto:** webhooks de Meta deben responder rápido; el trabajo pesado (IA, LibreOffice) es lento y debe reintentarse.
- **Decisión:** colas `inbound`, `jobs`, `outbound` en pgmq (Supabase). Reintento por *visibility timeout*, máximo 5 intentos, luego `job_failures` (DLQ visible en el panel).
- **Alternativas:** Redis/BullMQ (otra pieza que operar), SQS (otro proveedor).
- **Consecuencias:** una sola base de datos; transaccionalidad entre "guardar mensaje" y "encolar". A 10× (5.000 cuentas) sigue holgado.

## ADR-002 — Worker y panel en Railway
- **Decisión:** worker (Docker con LibreOffice) y panel Next.js en Railway, región US East, misma región que Supabase `us-east-1`.
- **Alternativas:** Fly.io (más operación), Render (instancias fijas más caras con 2 GB RAM), Vercel para el panel (Hobby no permite uso comercial; Pro suma US$20/mes).
- **Consecuencias:** un proveedor, red privada, despliegue desde GitHub.

## ADR-003 — Motor de plantillas docx-templates
- **Decisión:** `docx-templates` (MIT): bucles, condicionales, imágenes, etiquetas en encabezados. Los DOCX los sube solo el superadmin; el código JS en plantillas se desactiva/limita y se valida contra el catálogo de etiquetas.
- **Alternativas:** docxtemplater (imágenes = módulo de pago), Carbone (servidor adicional), generar DOCX por código (cada entidad requeriría programar).
- **Riesgo a verificar en Fase 0:** imágenes en tabla de 2 columnas y etiquetas en encabezado repetido.

## ADR-004 — Conversión DOCX→PDF con LibreOffice headless
- **Decisión:** `soffice --headless --convert-to pdf`, un proceso por réplica con cola interna y timeout; fuentes métricamente compatibles instaladas en la imagen.
- **Consecuencias:** fidelidad visual depende de fuentes; golden tests por texto + revisión visual.

## ADR-005 — Cifrado de columnas en la aplicación
- **Decisión:** AES-256-GCM en el worker/panel con `ENCRYPTION_KEY` (versionada en el texto cifrado); índice ciego HMAC para búsquedas exactas por documento; valores enmascarados (últimos 4) en columnas separadas.
- **Alternativas:** pgsodium (marcado en desuso por Supabase), Vault (pensado para secretos, no para datos de filas).
- **Consecuencias:** la base de datos nunca ve texto plano de datos sensibles; rotación de clave por re-cifrado en lote.

## ADR-006 — Transcripción con OpenAI gpt-4o-transcribe tras adaptador
- **Decisión:** `STT_PROVIDER=openai` modelo `gpt-4o-transcribe` con pista de vocabulario; adaptador para `gpt-4o-mini-transcribe` y Deepgram Nova-3.
- **Consecuencias:** evaluación con ~30 audios reales en Fase 1 decide el modelo definitivo.

## ADR-007 — Máquina de estados de conversación hecha a mano
- **Decisión:** reductores tipados por flujo (`flow`, `step`, `context`) en `packages/conversation`, independientes del canal; la IA solo interpreta texto libre, clasifica, extrae y redacta.
- **Alternativas:** XState (más abstracción de la necesaria), agente LLM libre (no determinístico, difícil de probar).
- **Consecuencias:** conversaciones grabadas como tests; simulador y WhatsApp comparten código.

## ADR-008 — Montos en pesos enteros (bigint)
- **Decisión:** todos los valores en COP como `bigint`; prorrateo con redondeo explícito y ajuste en el último pago (convención configurable por entidad).

## ADR-009 — Monorepo pnpm + Turborepo, Biome, Vitest
- **Decisión:** `apps/{worker,panel,simulator}`, `packages/{shared,docgen,conversation}`, `supabase/`. Biome para lint/formato (una herramienta, rápida), Vitest para tests, pgTAP para RLS.

## ADR-010 — Variables definidas por la entidad en las plantillas
- **Contexto:** cada institución tiene formatos con datos propios (código y versión del formato, lugar de reunión, radicado…). El dueño pidió poder cargarlos desde el panel.
- **Decisión:** tabla `entity_variables` (tipo, alcance `entity|contract|period|user`, origen `admin|ask_contractor|computed`) y valores en `entity_variable_values`. En el DOCX se usan como `{{ var_<key> }}`. Las variables calculadas usan un evaluador de expresiones seguro (sin `eval`).
- **Actualización (Fase 0):** la sintaxis es `{{ var_<clave> }}` y no `{{ var.<clave> }}`, porque `var` es palabra reservada en las expresiones del motor.
- **Consecuencias:** incorporar una entidad nueva no requiere código; el validador bloquea la activación de una plantilla con etiquetas desconocidas.

## ADR-011 — Modo de corte elegido por el contratista
- **Decisión:** `contracts.period_mode` ∈ {`month_end`, `date_to_date`}, editable en cualquier momento. Al cambiarlo se recalculan solo los periodos no entregados, con confirmación y registro en `events`.
- **Consecuencias:** `buildPeriods` es una función pura y determinística; los periodos entregados son inmutables.

## ADR-012 — El clausulado define el calendario y el valor de los pagos
- **Contexto:** los clausulados de HRNO traen una tabla explícita de pagos con conceptos (honorarios, auxilio de transporte) y primer pago parcial calculado con mes comercial de 30 días; los certificados de cumplimiento pueden fijar un % de ejecución menor a 100 %.
- **Decisión:** `payment_schedule` (+ conceptos) extraído del clausulado y confirmado por el contratista es la fuente del valor de cada cuenta. Prioridad del valor del periodo: certificado de cumplimiento > calendario del clausulado > valor informado por el contratista > cálculo (30 días comerciales). `periods.amount_source` registra el origen.
- **Consecuencias:** el prorrateo calculado es solo respaldo; el IBC se calcula sobre los conceptos marcados `counts_for_ibc`.

## ADR-013 — Obligaciones con componentes, pesos y metas mensuales
- **Decisión:** `obligation_groups` (peso %) y `obligation_goals` (metas por mes) opcionales por contrato; el avance se registra en `goal_progress` y alimenta el informe y una alerta si va por debajo del umbral de la entidad (70 % en HRNO-EBS).

## ADR-014 — Plantillas HRNO escritas en código y modo "sobre el DOCX original"
- **Contexto:** los borradores de plantilla de HRNO tenían texto fijo, una tabla de Excel incrustada y etiquetas partidas entre fragmentos de texto.
- **Decisión:** los formatos se describen en TypeScript con un constructor OOXML mínimo (`packages/docgen/src/templates/hrno.ts`). Sin archivo base generan un DOCX autónomo (usado en CI); con el DOCX original de la entidad conservan estilos, encabezado, pie y logos y solo reemplazan el cuerpo.
- **Consecuencias:** las pruebas golden no dependen de archivos reales; los documentos de la entidad nunca entran al repositorio. Las entidades nuevas suben su DOCX con etiquetas desde el panel (no requieren código).

## ADR-015 — Puertos y adaptadores para la conversación
- **Decisión:** el orquestador solo conoce interfaces (`Store`, `AI`, `STT`, `Clock`, `Generator`). En Fase 0: store en memoria, IA y STT simuladas y deterministas. En Fase 1: store sobre Supabase, Claude y el proveedor STT reales, sin cambiar los flujos.
- **Consecuencias:** las conversaciones grabadas son pruebas rápidas y sin costo; el simulador y WhatsApp comparten exactamente el mismo código.

## ADR-016 — Pruebas de base de datos sin Docker
- **Decisión:** `supabase/tests/run.sh` levanta un Postgres temporal, aplica *stubs* de `auth` y roles de Supabase, las migraciones y el seed (dos veces, para probar idempotencia) y ejecuta pruebas SQL de RLS. pgmq, pg_cron y Storage se omiten si no existen.
- **Consecuencias:** CI no necesita Docker ni la CLI de Supabase. La verificación contra un Supabase real (con `supabase start` o el proyecto) queda para el inicio de la Fase 1.

## ADR-017 — Panel con Next.js compilado con webpack
- **Decisión:** el panel compila con `next build --webpack` y `resolve.extensionAlias` para consumir los paquetes del monorepo escritos con importaciones NodeNext (`./x.js` → `./x.ts`). sharp, docx-templates, jszip y pdf-lib quedan como paquetes externos del servidor.
- **Consecuencias:** sin paso de compilación para los paquetes compartidos. Revisar cuando Turbopack soporte alias de extensión.

## ADR-018 — Documentos que la entidad expide después de la firma
- **Contexto:** el certificado de cumplimiento y el Documento Soporte DIAN los expide la entidad después de que el supervisor firma el informe.
- **Decisión:** `support_types.stage = 'after_signature'`: aparecen en el checklist como pendientes "después de la firma", no bloquean la generación de los informes. Para el ZIP final, el contratista los envía y pide *reenviar documentos* (Fase 1).

## ADR-019 — Nombre comercial Pascalia y landing estática en `web/`
- **Contexto:** el dueño adquirió el dominio `pascalia.lat` y pidió la página antes de construir el producto.
- **Decisión:** "Pascalia" es el nombre comercial que ve el usuario; "CuentasBot" queda como nombre interno del código. La landing es HTML + CSS estático en `web/` (sin build ni JavaScript), con lista de espera por correo (`contacto@pascalia.lat`). Hosting: GitHub Pages (repo público, gratis, HTTPS), publicado por `.github/workflows/pages.yml` en cada push a `main` que toque `web/`; DNS en Porkbun.
- **Alternativas:** página dentro del panel Next.js (aún no existe y mezclaría el sitio público con el admin).
- **Consecuencias:** no se publica la política de datos hasta que la revise un abogado; precio y entidad piloto no se nombran en la página. Cuando haya número de WhatsApp verificado, el botón principal pasa a un enlace `wa.me`.

## ADR-020 — Configuración del contrato por documentos (2026-10-10)
- **Decisión:** el contratista configura cada contrato por WhatsApp enviando el contrato de SECOP y el clausulado; Claude extrae los datos y las obligaciones literales en JSON validado con Zod y el contratista confirma. La fecha de inicio se toma de la base de contratos de la entidad (`FECHA ACTAINICIO`) y, si no está, se pregunta.
- **Consecuencias:** el panel ya no es el camino principal para dar de alta contratos; sigue sirviendo para corregir y para la atención humana.

## ADR-021 — Estilo por contrato a partir del informe anterior
- **Decisión:** contrato nuevo → plantilla de la entidad. Contrato con informes previos → se pide el informe anterior y se extrae su estilo (`contracts.style`) y la redacción por obligación; la plantilla de la entidad aplica ese estilo.
- **Alternativas:** convertir cada DOCX del contratista en plantilla propia (más fiel, pero exige revisión humana por contrato). Se reserva para la atención humana.

## ADR-022 — Soportes por cuenta con vigencia de 30 días
- **Decisión:** antecedentes (4, en cualquier orden) y afiliaciones (3) se piden en cada cuenta; vencen a los 30 días. Certificaciones: indicador `requires_certification` por contrato y 0..N archivos por cuenta, incluidos en el ZIP.

## ADR-023 — Unión de cuentas
- **Decisión:** una cuenta (`accounts`) agrupa uno o más periodos consecutivos (`account_periods`). Cada periodo exige su planilla y genera su propia tabla de seguridad social en ambos informes; antecedentes y afiliaciones una vez; valor = suma; se cobra un informe.
- **Consecuencias:** el contexto de plantilla pasa de `period` a `account` con `periods[]`; los formatos HRNO se ajustan para repetir la tabla de seguridad social.

## ADR-024 — Cobro por configuración y por informe
- **Decisión:** $15.000 por configurar un contrato (subido de $10.000 el 2026-10-10) y $50.000 por informe (por contrato y por cuenta), cobrados antes de activar el contrato y antes de entregar archivos. Precios en `system_settings`. Reemplaza el modelo de suscripción de la Fase 3. La configuración se cobra después de mostrar el resumen y cubre prórrogas y adiciones del mismo contrato (respuesta del dueño, 2026-10-10).

## ADR-025 — Códigos de pago en efectivo
- **Decisión:** el panel genera códigos de un solo uso con valor, tipo de servicio, nombre y documento de quien paga; el contratista lo escribe en el chat y el sistema lo valida contra lo pendiente. Se registran en `payments` (método `cash_code`) con el usuario del panel que lo generó. Cada código queda atado al contratista (documento), sirve para un solo servicio y vence a los 30 días.

## ADR-026 — Campos del supervisor siempre en blanco
- **Decisión:** fecha del informe de supervisión, día y mes de la constancia, columna de aprobación y firma del supervisor nunca se llenan. Solo se inserta la firma del contratista, si la dio.

## ADR-027 — IBC advierte y antecedentes con hallazgo bloquean
- **Decisión:** IBC inferior al 40 % advierte; si el contratista acepta, se registra en `events`. Un certificado de antecedentes con hallazgo bloquea la cuenta y se avisa.

## ADR-028 — Gestión personalizada sin costo
- **Decisión:** estado de conversación `human_attention`: el bot deja de responder solo, el caso aparece en la bandeja del panel con su contexto y un operador lo resuelve y lo devuelve. Se activa por fallas de extracción o de control de calidad, por pedido del contratista o por casos no cubiertos.

## ADR-029 — Base de contratos cargada mes a mes desde SECOP II
- **Decisión:** el panel recibe el Excel público de contratos de cada entidad y hace *upsert* por `(entidad, código, documento)`; nunca borra filas previas. Se usa para precargar fecha del acta de inicio, plazo y valor en la configuración.
- **Consecuencias:** tabla `entity_contract_registry` (solo staff y `service_role`) y `registry_imports` para auditar cada carga.

## ADR-030 — Modelos de Claude por tarea (2026-10-10)
- **Decisión:** `AI_MODEL_FAST=claude-haiku-5-5` para clasificar notas/fotos e interpretar mensajes; `AI_MODEL_SMART=claude-sonnet-5-5` para leer soportes, redactar, aplicar correcciones y control de calidad; `AI_MODEL_SETUP=claude-opus-5-5` para la configuración del contrato (contrato SECOP, clausulado, informe anterior), que ocurre una vez por contrato y es crítica.
- **Consecuencias:** costo de IA por configuración ≈ US$0,28; el resto del modelo financiero no cambia. En el piloto se mide la precisión por tarea y se sube o baja de modelo por variable de entorno, sin cambiar código.

## ADR-031 — Supabase en Canadá (ca-central-1)
- **Contexto:** el proyecto de producción de Supabase se creó en `ca-central-1` (Montreal); la región no se puede cambiar después.
- **Decisión:** se mantiene en Canadá (decisión del dueño, 2026-10-10). Railway sigue en US East (no tiene región en Canadá); Meta, Anthropic y OpenAI en EE. UU.
- **Consecuencias:** la política de datos 1.1 declara Canadá y EE. UU.; hasta que el abogado la apruebe y se publique, la base de datos solo recibe datos de prueba y del propio responsable. Reemplaza la mención a `us-east-1` de ADR-002.

## ADR-032 — Instituciones nuevas y Programa de Aliados (2026-10-11)
- **Contexto:** el dueño quiere crecer por recomendación dentro de cada institución. Análisis de rentabilidad (2026-10-11): con ~$29.000 de utilidad por cuenta, el recorrido completo hasta Premium (≥ 550 cuentas pagadas de referidos en ≥ 10 meses, ~$16 millones de utilidad) cuesta $1.050.000 en premios (11 cuentas gratis + $500.000), el 6,6 % de esa utilidad.
- **Decisión:** después de aceptar la política, el contratista elige su institución (entidades activas u «Otra»). «Otra» deja una solicitud con un modelo de cuenta de cobro y el contrato; la primera persona de cada institución recibe su primera cuenta gratis y queda como **Aliado** con un código `ALI-XXXX`. Solo cuentan los **referidos** que se registran con ese código (en el primer mensaje, por el enlace de wa.me, o escribiéndolo en los primeros 30 días). Cada mes calendario el Aliado sube como máximo un nivel si sus referidos pagan 10 × (nivel + 1) cuentas ese mes, contando una por persona y excluyendo su propia cédula; cada nivel da una cuenta gratis y el nivel 10 lo hace **Aliado Premium** con $500.000 por transferencia como bonificación por referidos (con cuenta de cobro del Aliado; confirmar el tratamiento tributario con el contador). HRNO no tiene Aliado. Solo cuentan los periodos con `charge = 'paid'` (el piloto y las cuentas gratis no).
- **Consecuencias:** tablas `institution_requests`, `allies`, `ally_levels`; tabla `free_report_grants` (una fila por cuenta gratis, **vence a los 12 meses**, decisión del dueño 2026-10-11), columnas `users.referred_by_ally`, `periods.charge`; función `evaluate_allies(mes)` que el worker corre cada hora sobre el mes anterior (idempotente). Los avisos de nivel se entregan en el siguiente mensaje del Aliado (sin plantilla). Falta: usar las cuentas gratis vigentes al cobrar (Fase 1b). La sección del programa quedó en los términos 1.1 (sección 17), revisada por el abogado y publicada el 2026-10-11.

## ADR-033 — Valor de cada cuenta: pagos iguales y decisión del contratista (2026-10-11)
- **Contexto:** un contrato de HRNO de 3 pagos por $12.000.000 que inicia el 6 de julio se prorrateaba (julio = $3.333.333) y las cuentas sumaban $11.333.333. HRNO paga cuotas iguales.
- **Decisión:** el valor de cada cuenta sale, en este orden, de: (1) el cronograma del clausulado si cubre todas las cuentas; (2) **pagos iguales** (total ÷ número de pagos, la diferencia de redondeo en la última) cuando el número de cuentas coincide con el número de pagos; (3) prorrateo por días con mes comercial de 30 días. La fecha final sale del contrato cargado al configurar. Si las cuentas no suman el valor del contrato, antes de generar Pascal muestra el valor y el contratista lo confirma o escribe otro. Si llega un certificado de cumplimiento con un valor distinto, Pascal lo sugiere y el contratista decide (cobrar ese, dejar el que había u otro).
- **Consecuencias:** `planPeriodAmounts` en `@cuentasbot/shared`; el valor confirmado queda con `amount_source = 'contractor'` o `'certificate'`. Al cambiar el corte, solo el saldo pendiente se reparte entre las cuentas nuevas.

## ADR-034 — Cobro de configuración e informes (2026-10-11, en modo de prueba)
- **Decisión:** `system_settings.billing.mode` decide si se cobra: `pilot` (por defecto, no se cobra y cada informe entregado queda `periods.charge = 'pilot'`) o `live`. En `live`, antes de entregar un informe Pascal: (1) usa una cuenta gratis vigente del Aliado si la configuración ya está pagada; si no, (2) pide el pago con un enlace firmado de Wompi o (3) un código en efectivo atado al contratista y al valor, de un solo uso y con vencimiento a 30 días. La configuración ($15.000) se cobra al terminar de configurar el contrato, como dicen los términos (sección 5): el contrato no se activa (no recibe notas ni genera informes) hasta que se pague; soporte, ayuda y agregar otro contrato siguen disponibles. Los contratos configurados durante el piloto no pagan configuración. Cuando Wompi confirma el pago, el worker verifica el evento con el secreto de eventos, marca el cobro y entrega el informe sin que el contratista escriba nada.
- **Consecuencias:** tablas `charges` (referencia única para Wompi) y `cash_codes`; `free_report_grants.used_charge_id`; Edge Function `wompi-webhook` (solo guarda y encola); variables `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` en Railway; página `/cobros` del panel (modo, precios, códigos y cobros).

## ADR-035 — Certificados: guía uno por uno, sin resolver captchas (2026-10-12)
- **Contexto:** el dueño pidió descargar automáticamente antecedentes y afiliaciones con un servicio que resuelve captchas. Los portales de Policía, Procuraduría, Contraloría y SISPRO usan el captcha precisamente para impedir consultas automáticas; saltarlo va contra sus condiciones de uso y expone a PascalIA a riesgo legal y a bloqueos. Los proveedores con API (Verifik, TusDatos) no sirvieron.
- **Decisión:** no se automatiza la descarga. Con *certificados* (o el botón *Guíame* del checklist y del aviso de faltantes) Pascal pide un soporte faltante o vencido a la vez: enlace oficial, pasos cortos y el número de documento en un mensaje aparte para copiarlo. Cuando llega el PDF lo clasifica como siempre y pasa al siguiente; se puede saltar o terminar. Un certificado vigente se reutiliza en las cuentas siguientes y el checklist dice hasta cuándo sirve.
- **RNMC (2026-10-12):** su consulta no tiene captcha, pero el dueño decidió mantenerla también en la guía, sin consultas automáticas.
- **Consecuencias:** flujo `support_guide` en el orquestador; las instrucciones de cada certificado (`support_types.instructions`) son los pasos que ve el contratista y se editan en el panel.

## ADR-036 — Recordatorio de soportes antes del corte (2026-10-12, apagado)
- **Decisión:** el worker revisa cada 15 minutos los periodos abiertos de contratos activos que cierran en `daysBeforeEnd` días (3 por defecto) y, desde las 8:00 de Bogotá, le escribe una sola vez por periodo a cada contratista al que le falten soportes o los tenga vencidos, con el botón *Guíame* (ADR-035). Si el contratista escribió en las últimas 24 horas va como mensaje normal; si no, con la plantilla `faltan_soportes`, ya aprobada por Meta, que nombra el mes de la cuenta y trae el botón *¿Qué me falta?* (abre el checklist, que ofrece la guía). *STOP* apaga los recordatorios (ahora sí queda guardado) y *activar recordatorios* los vuelve a encender.
- **Consecuencias:** no hay cambio de esquema: cada envío queda en `outbound_messages` con la clave `reminder:supports:<contrato>:<informe>`, que impide repetirlo. Se controla con `system_settings.reminders` (`enabled`, `daysBeforeEnd`, `hour`, `template`, `language`); sin esa fila está **apagado**. Para encenderlo hace falta que Meta apruebe la plantilla y que el dueño acepte el costo de los mensajes.

## ADR-037 — Texto libre interpretado por IA (2026-10-12)
- **Contexto:** solo los mensajes de hasta 5 palabras pasaban por la IA; uno más largo como «ahora vamos a iniciar la realización del informe de septiembre» se guardaba como actividad.
- **Decisión:** todo texto libre que no coincide con un comando pasa por el modelo más económico (`AI_MODEL_FAST`, Claude Haiku 5.5, esfuerzo bajo). El modelo decide si es una actividad o una petición (abrir, redactar, generar, rehacer o reiniciar el informe de un mes; qué me falta; guía de certificados; contratos; datos; firma; borrar la última nota; soporte; ayuda; menú). Si duda, responde «unclear» con su mejor hipótesis y una pregunta corta; Pascal pregunta con botones (la hipótesis, *Anotar actividad*, *Ver menú*) y no guarda nada hasta la respuesta. Si la IA falla, el mensaje se guarda como actividad, como antes.
- **Consecuencias:** una llamada de ~1.000 tokens por mensaje libre (≈ US$0,0001); los comandos exactos y las frases conocidas siguen resolviéndose sin IA.

## ADR-038 — Sin fecha, Pascal pregunta el informe cuando hay uno anterior abierto (2026-10-12)
- **Contexto:** con el informe de septiembre aún abierto en octubre, una foto asignada por número de obligación quedó con la fecha de hoy y salió del informe (Danilo, 2026-10-11).
- **Decisión:** nunca se supone «hoy» si hay un informe anterior en trabajo: uno sin entregar que el contratista abrió («vamos con septiembre») o que cerró en los últimos 62 días y ya tiene actividades. Una actividad sin fecha o una foto asignada por número de obligación generan la pregunta «¿A qué informe corresponde?» con botones (el informe anterior, hoy, otra fecha); el contratista también puede escribir la fecha. Sin informe anterior en trabajo, sigue siendo hoy. Cada confirmación dice a qué informe quedó.
- **Consecuencias:** el informe abierto se recuerda en la conversación (`context.working`) aunque cambie el flujo; un informe anterior hecho por fuera de Pascal (sin actividades) no dispara la pregunta.

## ADR-039 — Revisión de actividades mal ubicadas (2026-10-12)
- **Decisión:** cuatro capas, además de la pregunta de ADR-038.
  1. **Antes de redactar** un informe, Pascal revisa sus notas y pregunta una a una por las que mencionan un mes fuera del periodo (mover al informe de ese mes, dejarla o borrarla), las fotos sin descripción (describirla, dejarla o borrarla) y las instrucciones guardadas como actividad (borrarla o dejarla). Las respuestas se recuerdan (`context.checkedNotes`) para no repetir la pregunta. Si una nota sale de una obligación ya aprobada, esa obligación se redacta de nuevo.
  2. **Corregir al momento:** cada confirmación trae *✏️ Corregir* (la obligación, el informe o fecha, o borrarla), y «pasa la última actividad a septiembre» mueve la última nota (intención `move_note`).
  3. **Fechas relativas:** la misma llamada a Haiku que clasifica el mensaje devuelve el día de la actividad («la semana pasada», «el lunes pasado») cuando la lectura propia de Pascal no lo encuentra.
  4. **Control continuo:** se guarda la fecha de la primera entrega de cada informe (`periods.delivered_at`; las anteriores se completaron con la fecha del primer documento generado o, sin él, con la última actualización) y el inicio del panel lista las actividades por revisar de todos los contratistas (fuera de periodo, registradas después de entregar el informe, o sospechosas por las reglas de la capa 1).

## ADR-040 — «Otra institución»: documentos que pide y modelos (2026-10-12)
- **Decisión:** después del nombre de la institución, Pascal muestra una lista numerada de documentos que suelen pedir para una cuenta de cobro (informe de actividades, informe de supervisión y cuenta de cobro, que prepara Pascal; planilla, antecedentes, afiliaciones, certificado de cumplimiento, RUT, certificación bancaria, cédula) y el contratista escribe los números, con «otro: …» para lo que no esté. Debe elegir al menos uno de los tres que prepara Pascal. De cada uno de esos que elija, se le pide un **modelo** (obligatorio, PDF o Word), uno por uno; el resto solo queda registrado para saber qué pedirle al generar la cuenta. Al final envía su contrato, como antes.
- **Consecuencias:** columna `institution_requests.documents` (jsonb: `required` y `models`); `model_support_id` guarda el primer modelo por compatibilidad. La página Solicitudes del panel muestra la lista y un enlace por modelo; con eso el equipo configura la entidad, su lista de chequeo y sus formatos. Al crear la entidad desde la solicitud, su lista de chequeo se precarga con esos documentos y sus ajustes habituales (vigencia de 30 días y paquete para antecedentes y afiliaciones, certificado de cumplimiento cada mes con los soportes de la cuenta en curso, RUT, cédula y certificación bancaria solo al inicio); lo que el contratista escribió entra como soporte de cada periodo. Los tres documentos que prepara Pascal no entran a la lista: son los formatos de la entidad.

## ADR-041 — Qué es el certificado de cumplimiento (2026-10-12)
- **Decisión:** el certificado de cumplimiento (`CERT_CUMPLIMIENTO`) es el que expide una dependencia o coordinación de la entidad y dice cuánto se le paga al contratista; Pascal lo usa para sugerir el valor de la cuenta (ADR-033). No es la aprobación del supervisor, que nunca se pide. Se envía con los soportes de la cuenta en curso, cada periodo, y solo en los contratos que lo requieren: la respuesta «¿Tu cuenta necesita certificado de cumplimiento?» de la configuración (`contracts.requires_certification`) decide si aparece en el checklist.
- **Consecuencias:** textos de la configuración, de la lista de «Otra institución», de la lista de chequeo y de la lectura con IA corregidos; el seed del HRNO lo deja como soporte previo a generar.

## ADR-042 — Gestor: varias personas desde un WhatsApp (2026-10-13)
- **Decisión:** un número puede preparar las cuentas de otras personas. Con *agregar persona* (o el menú «Cuentas de otra persona») da el WhatsApp y el nombre de la persona; Pascal le escribe con la plantilla `autorizar_gestor` y ella responde *Autorizo* o *No autorizo* desde su número. Aceptar registra su consentimiento a la política de datos y a los términos (Ley 1581). Si la plantilla no está aprobada o falla, se le pide al gestor que la persona escriba a Pascal; al escribir, Pascal le hace la misma pregunta antes de cualquier otra cosa. Con *cambiar persona* el gestor elige cuyas cuentas trabaja; mientras trabaja las de otra persona cada respuesta empieza con «👤 *Nombre*». La persona también puede usar Pascal desde su número sobre las mismas cuentas. Los documentos y los avisos de pago van a quien pidió la cuenta (el cobro guarda `requested_by`); los recordatorios van a los gestores y a la persona si ella usa Pascal. Mismo precio por persona.
- **Consecuencias:** tabla `delegations` (pendiente, activa, rechazada, revocada); el contexto de la conversación guarda la persona activa (`actingFor`), que se valida en cada mensaje. Con *revocar autorización* la persona le quita el acceso a un gestor, o el gestor deja de manejar las cuentas de una persona; se confirma con un botón, la autorización queda `revoked` y a la otra parte se le avisa. Si el gestor estaba trabajando esas cuentas, su siguiente mensaje vuelve a las suyas. El gestor nunca puede cargar la firma de otra persona (solo ella, desde su número), y las preguntas por datos personales nombran a la persona («la cédula de Ana») para que el gestor no responda con los suyos. Pendiente: revisión del abogado del texto de autorización y de los términos (tratamiento por un tercero autorizado).

## ADR-043 — Mensajes de Pascal fuera de la ventana de 24 horas (2026-10-15)
- **Contexto:** los documentos después de un pago en línea, los avisos al gestor y las novedades de pago se enviaban como mensaje libre; si la persona llevaba más de 24 horas sin escribir, WhatsApp los rechazaba (error 131047) y solo quedaba el error en el log.
- **Decisión:** esos mensajes pasan por `deliver`: si WhatsApp responde 131047, el mensaje y los siguientes se guardan en `outbound_messages` (`status = 'queued'`, clave `held:<uuid>`; los documentos van a Storage, `outputs/held/…`) y se envía la plantilla `aviso_pendiente` con el botón *Ver ahora*. Cualquier mensaje de la persona, o ese botón, entrega primero lo pendiente, en orden.
- **Consecuencias:** sin cambio de esquema. Mientras Meta no apruebe la plantilla, lo pendiente se entrega cuando la persona escriba. Cada aviso es una plantilla de utilidad y Meta la cobra.

## ADR-044 — Reintentos sin repetir acciones (2026-10-15)
- **Decisión:** los ids de lo que guarda un turno (actividades, fotos, soportes) se derivan del id del mensaje de WhatsApp, y esas escrituras son idempotentes; si un turno falla a mitad y el mensaje se reintenta, se sobrescriben en lugar de duplicarse. El mensaje se marca procesado apenas el turno termina, antes de enviar las respuestas. El worker corre `node` directamente (recibe SIGTERM) y Railway le da 120 s para terminar (`RAILWAY_DEPLOYMENT_DRAINING_SECONDS`).
- **Consecuencias:** si el worker se detiene justo mientras envía respuestas, alguna puede perderse, pero el turno no se repite.


## ADR-045 — Resumen diario de fallas por WhatsApp (2026-10-15)
- **Decisión:** los errores del worker quedan en `job_failures` (los mensajes no procesados y, como `warning`, las respuestas o avisos no enviados, los audios sin transcribir, los recordatorios fallidos y los pagos con valor distinto). El inicio del panel los lista (últimos 7 días) y, una vez al día desde las 7 a. m., si hubo fallas en las últimas 24 horas, Pascal le envía el resumen por WhatsApp al usuario configurado en `system_settings.alerts` (`enabled`, `userId`, `hour`). Fuera de la ventana de 24 horas va con la plantilla `aviso_pendiente` (ADR-043).
- **Consecuencias:** sin la fila `alerts`, o con `enabled: false`, no se envía nada. Solo escribe cuando hubo fallas.

## ADR-046 — El informe anterior enseña la forma de redactar (2026-10-15)
- **Contexto:** la configuración pedía «tu último informe… así copio tu forma de redactar», pero el informe solo se guardaba.
- **Decisión:** cuando el contratista envía un informe que ya hizo (en la configuración, al elegir «Informe de actividades (uno que ya hiciste)» o con el comando *informe anterior*), el modelo intermedio lo lee una vez (los Word se pasan a PDF) y devuelve qué documento es, una guía de su estilo (persona, tiempo verbal, extensión, estructura) y hasta 3 párrafos de ejemplo. Pascal muestra qué leyó con *Sí, es ese* / *No es ese*; si no parece un informe de actividades no lo usa salvo que el contratista toque *Sí es mi informe*. *No es ese* o *Quitarlo* lo retiran y marcan el archivo como `DESCARTADO`. Al redactar, la guía y los ejemplos van en el prompt solo como estilo: los hechos salen únicamente de las notas del periodo.
- **Consecuencias:** sin cambio de esquema: el estilo se guarda como `supports/<usuario>/estilo-redaccion.json`. Una lectura por documento (≈ US$0,02). Los informes enviados antes de este cambio no se leyeron; el contratista puede enviarlos de nuevo con *informe anterior*.

## ADR-047 — Ninguna conversación sin salida (2026-10-15)
- **Contexto:** varios flujos repetían la misma pregunta mientras el contratista no diera la respuesta exacta (la configuración, «Otra obligación», el tipo de documento, la firma, el municipio de la cédula), y un mensaje con dos botones iguales hacía fallar el envío.
- **Decisión:**
  1. **Regla general:** «menú», «cancelar» y los botones del menú salen de cualquier estado. Si Pascal está por repetir palabra por palabra su último mensaje con la misma pregunta abierta, agrega *Salir y ver menú* y *Hablar con soporte*. La configuración tiene su propia salida desde la segunda pregunta repetida.
  2. **Escribir otra cosa en lugar de elegir** se atiende como un mensaje normal: al elegir contrato (si son 3 o más palabras), al elegir el tipo de documento (el archivo queda guardado sin clasificar), cuando se espera la foto de la firma, y en «generar sin planilla», que antes ignoraba el mensaje sin responder.
  3. **Cada pregunta que se puede repetir trae cómo terminarla:** *✅ Listo* junto a *➕ Otra obligación*, y *🗑️ No era actividad* en la lista de obligaciones. «No», «listo», «gracias» solo cierran la pregunta.
  4. **El municipio de expedición de la cédula** se pregunta como máximo una vez al día.
  5. **Los términos** ofrecen *Hablar con soporte*; *soporte* y *borrar mis datos* (que ahora existe y abre una solicitud para el equipo) funcionan sin aceptarlos.
  6. **La autorización de un gestor** se puede responder escribiendo («sí, autorizo», «no»).
  7. **Botones repetidos:** se eliminan al armar el mensaje y otra vez antes de enviarlo a WhatsApp.

## ADR-048 — Borrado de la firma y conservación de archivos (2026-10-17)
- **Contexto:** la política de datos (versión 1.1) promete *borrar mi firma* (sección 4-A) y el borrado automático de los archivos a los 24 meses (sección 7); ninguno estaba implementado.
- **Decisión:**
  - **Borrar mi firma:** *borrar mi firma* (también «eliminar» o «quitar») pide confirmación y borra el archivo y su registro. Solo lo puede hacer el titular desde su número, no un gestor.
  - **Borrado automático:** una vez al día, el worker borra los soportes y las fotos de evidencia con más de 24 meses. Antes suelta las referencias desde las planillas y las solicitudes de institución. La firma no se borra por tiempo, sino cuando el titular lo pide.
  - **Copias de entrega:** los ZIP (con enlace de 7 días) y las copias de mensajes retenidos se borran a los 30 días. Si un mensaje retenido pierde su archivo, se marca `dropped`.
  - **Solicitudes de gestor sin autorizar:** las rechazadas, y las pendientes con más de 30 días, se borran con el nombre y el número que dio el gestor (política 1.2, sección 4-D).
- **Consecuencias:** sin cambio de esquema. Los consentimientos y los cobros no son archivos y se conservan por el término legal. Los borradores 1.2 de los términos y de la política quedaron en `docs/legal/*_v1.2_borrador.md`, pendientes de revisión del abogado.

## ADR-049 — PascalBot: chat informativo en la página web (2026-10-18)
- **Contexto:** quienes visitan pascalia.lat preguntan qué hace CuentaFacil, cuánto cuesta y cómo empezar antes de escribirle a Pascal.
- **Decisión:** un chat redondo, *PascalBot*, en la esquina de la página de inicio y de `/cuentafacil/`. Solo informa sobre el alcance del servicio: no identifica a nadie, no ve cuentas ni pagos y no recibe datos personales; para lo de cada cuenta envía a Pascal por WhatsApp.
  - **Respuestas:** ruta `POST /api/pascalbot` del panel. Llama a Claude (Haiku, `PASCALBOT_MODEL`) con una base de conocimiento tomada solo de la página de CuentaFacil, los términos 1.1 y la política 1.1 (`apps/panel/lib/pascalbot-knowledge.ts`). Si algo no está en la base, lo dice y ofrece WhatsApp o el correo.
  - **Límites:** solo acepta llamadas desde pascalia.lat (más `PASCALBOT_ORIGINS`). Cada mensaje tiene máximo 600 caracteres, se envían los últimos 10 turnos y la respuesta tiene máximo 450 tokens. Hay un tope de 20 mensajes cada 10 minutos por visitante y 1.500 al día para todo el sitio. Si falla o no hay clave, responde con el enlace de WhatsApp.
  - **Widget:** `pascalbot/` en el repositorio de la página (JS y CSS sin dependencias, avatar en `pascalbot/avatar.svg`). La conversación se guarda solo en la pestaña (`sessionStorage`).
- **Consecuencias:** sin tablas nuevas ni plantillas de Meta. El panel necesita `ANTHROPIC_API_KEY` (variable de referencia al worker). El uso se registra en los logs del panel (`pascalbot.reply`), no en `ai_usage`. Cuando cambien los términos o los precios, hay que actualizar la base de conocimiento.

## ADR-050 — Cuenta bancaria por WhatsApp (2026-10-19)
- **Contexto:** la cuenta bancaria del informe (banco, tipo y número) sale del resumen del contrato de SECOP II. Si SECOP no la trae o el contratista cambia de cuenta, no había forma de corregirla por WhatsApp. La certificación bancaria estaba en la lista de soportes, pero no se leía.
- **Decisión:**
  - **Cambiarla:** *cambiar mi cuenta bancaria* (también «cuenta bancaria», «cambié de banco», «certificación bancaria»). El contratista envía la certificación bancaria en PDF o foto, que se lee con IA (modelo rápido) y solo copia lo impreso, o escribe los datos («Ahorros Bancolombia 123…»), que se leen sin IA. Si falta el tipo, se pregunta con botones (ahorros o corriente). Nada se guarda sin confirmar con «Sí, guardarla».
  - **Advertencia de titular:** si la certificación está a nombre de otra cédula, se advierte; no se bloquea.
  - **Pedirla si falta:**
    - en la configuración, después del resumen, si SECOP no trae la cuenta: con certificación, escrita o «Después»;
    - a quienes ya tienen contratos y les falta, una vez al día después de un mensaje, igual que el lugar de expedición. Esa pregunta no la pidió el contratista, así que una foto que no es certificación sigue como evidencia.
  - **Gestor:** puede registrar la cuenta de la persona, y los textos la nombran.
  - **Antes de generar:** si falta la cuenta, Pascal avisa que saldría en blanco y ofrece «🏦 Enviar cuenta» o «Generar sin cuenta». Elegir generar sin cuenta vale para esa cuenta de cobro, y luego sigue la pregunta de la PILA si falta.
- **Consecuencias:** sin cambio de esquema. La certificación válida queda en los soportes con el código `CUENTA_BANCARIA`. *Mis datos* indica cómo cambiar la cuenta.

## ADR-051 — Informes según los aprobados por el supervisor de HRNO (2026-10-19)
- **Contexto:** se revisaron clausulados de equipos básicos (EBS), vacunación y administrativos, y los informes de actividades y de supervisión que el supervisor aprobó. Las respuestas del dueño fijan las reglas.
- **Decisión:**
  - **Ejecución presupuestal:** 100 % ÷ número de cuentas × número de la cuenta actual (1 de 5 = 20 %). Es el ajuste `budget_execution` de la entidad: `by_count` (por defecto) o `by_value`.
  - **Obligaciones generales en la supervisión:** las 4 fijas del formato (`supervision_duties`), no las del contrato.
  - **Coordinador EBS en la reunión:** solo cuando el objeto del contrato es de un Equipo Básico de Salud, con el coordinador del municipio del objeto (`ebs_coordinators`). Ábrego y El Carmen tienen uno; Convención y Teorama, otro. En los demás contratos no sale esa fila, y se quitó la fila «Otros asistentes: NO HUBO».
  - **Metas mensuales:**
    - La IA lee las tablas del clausulado al configurar (por obligación y por mes; la cuenta 1 es el mes 1) y el contratista las confirma en el resumen.
    - Antes de redactar cada cuenta, Pascal pregunta cuántas hizo de cada una («Cumplí todas», o las cantidades en orden) y pide confirmar. Avisa si alguna queda por debajo del 70 % (cláusula de cumplimiento).
    - Las cantidades van tal cual, sin pasar por la IA de redacción, en el informe de actividades (dentro de la obligación) y en el borrador de supervisión (el supervisor las corrige si no está de acuerdo).
    - En el borrador hay un botón «🎯 Cambiar metas».
  - **Pensionado:** si la planilla no tiene aporte a pensión, se pregunta una vez si es pensionado(a) y se guarda.
    - Si lo es, no se pide certificado de afiliación a pensión.
    - Si no lo es, se advierte en cada planilla sin pensión.
  - **Valor que no cuadra:** la IA lo avisa en el resumen de configuración y, al generar, Pascal pregunta qué valor cobrar (ya existía).
  - **Soportes:** la lista de la entidad más los documentos que solo pide ese contrato (cláusula de pago). La IA los compara con la lista de la entidad al configurar. Se piden, se reconocen y se empacan como los demás (código `X<contrato>-<n>`).
  - Las fotos con GPS Map Camera no se exigen. «Ahorro a la mano» (Nequi) es una cuenta de ahorros.
- **Consecuencias:** sin cambio de esquema.
  - Las metas y los documentos extra del contrato quedan en `contracts.extracted`.
  - Las cantidades de cada cuenta y la respuesta de pensionado quedan en Storage (`supports/<usuario>/metas/…` y `perfil.json`), como el estilo de redacción.
  - Los contratos configurados antes no tienen metas: se leen si se vuelve a configurar el contrato.
  - Los ajustes de HRNO están en `seed.sql`; en producción se aplican con el mismo `update`.

## ADR-052 — Términos y política de datos 1.2 (2026-10-19)
- **Contexto:** desde la 1.1 se agregaron gestores, el informe anterior como modelo, *borrar mi firma*, la conservación automática, la cuenta bancaria por WhatsApp, las metas mensuales, la pregunta de pensionado, los documentos propios de cada contrato, el formato de supervisión de la entidad (coordinador EBS) y el chat PascalBot de la página.
- **Decisión:** versión 1.2 de los dos documentos, publicada en pascalia.lat.
  - Los textos están en `docs/legal/terminos.md` y `docs/legal/politica_tratamiento.md`; los cambios y las preguntas para el abogado, en `docs/legal/CAMBIOS_v1.2.md`.
  - Quien aceptó una versión anterior recibe una sola invitación con el resumen y los dos enlaces. El mismo «Acepto» registra los términos y la política 1.2.
  - *soporte* y *borrar mis datos* siguen sin esperar la aceptación.
  - Las páginas se generan del markdown con el mismo formato.
- **Consecuencias:** filas 1.2 en `policy_versions` (también en `seed.sql`). La base de conocimiento de PascalBot se actualizó. El precio por niveles para gestores no se aprobó: el precio sigue igual por persona.

## ADR-053 — Transcripción de notas de voz con Groq (2026-10-19)
- **Contexto:** OpenAI se quedó sin créditos y no acepta las tarjetas del dueño; las notas de voz no se transcribían.
- **Decisión:** `STT_PROVIDER` elige el proveedor: `openai` (por defecto) o `groq`.
  - Groq usa Whisper (`whisper-large-v3`) con una API compatible con la de OpenAI. Se usa el mismo SDK y el mismo código, cambiando solo la dirección del servicio.
  - Solo se exige la clave del proveedor elegido (`OPENAI_API_KEY` o `GROQ_API_KEY`).
  - Si `STT_MODEL` es de otro proveedor, se usa el modelo por defecto del elegido.
  - El worker registra `stt.provider` al arrancar.
- **Consecuencias:** cambiar de proveedor es cambiar dos variables en Railway, sin desplegar código. Groq procesa el audio en EE. UU.; la política de datos (sección 4) nombra hoy a OpenAI para la transcripción, así que en la próxima versión hay que agregar a Groq como encargado.

## ADR-054 — Política de datos 1.3: Groq en la transcripción (2026-10-20)
- **Contexto:** desde ADR-053 las notas de voz las transcribe Groq, pero la política 1.2 nombraba a OpenAI como encargado.
- **Decisión:** política 1.3, con Groq, Inc. (EE. UU.) en la tabla de encargados. Se publicó en pascalia.lat. Los términos siguen en la 1.2.
  - El control de aceptación ahora revisa las dos versiones. Si solo cambió la política, Pascal lo dice así («Actualizamos la política de tratamiento de datos… ahora las notas de voz las transcribe Groq»), con el botón «Ver política». El «Acepto» registra solo lo que falta.
  - *soporte* y *borrar mis datos* siguen sin esperar.
- **Consecuencias:** fila `privacy_policy 1.3` en `policy_versions` (también en `seed.sql`). PascalBot ya nombra a Groq. Los usuarios de prueba tienen aceptadas las dos versiones vigentes.

## ADR-055 — Pago por transferencia y QR Bancolombia (2026-10-20)
- **Contexto:** algunos contratistas prefieren transferir o pagar con QR. Wompi solo cubría tarjeta, PSE, Nequi y botón Bancolombia, y los pagos en efectivo dependían de un código.
- **Decisión:** el dueño confirma las transferencias en el panel.
  - La cuenta que recibe va en `system_settings.billing.transfer` y se edita en /cobros. Sin cuenta, Pascal no ofrece transferencias.
  - Al pedir el pago, Pascal agrega el botón *Transferencia*. Con él da banco, tipo, número, titular, valor y la referencia del cobro, y pide la foto o PDF del comprobante.
  - El comprobante se guarda entre los soportes (código `COMPROBANTE_PAGO`). Su id y la hora quedan en `charges.raw.transfer`. Se abre la solicitud «Transferencia por confirmar» para que el dueño la vea en el inicio del panel.
  - En /cobros, *Transferencias por confirmar* muestra el comprobante con *Confirmar* y *Rechazar*. La función `transfer_review` (solo superadmin) deja la decisión en la cola `inbound` como un evento `transfer`.
  - El worker procesa ese evento. Al confirmar, marca el cobro pagado (`method = 'transfer'`) y entrega como con Wompi. Al rechazar, borra el comprobante del cobro y le pide al contratista revisarlo o pagar de otra forma.
  - En los dos casos cierra la solicitud.
  - El QR Bancolombia es un medio más del enlace de Wompi: se activa en el panel de Wompi, sin código. El texto del pago ahora dice «tarjeta, PSE, Nequi, QR o botón Bancolombia».
- **Consecuencias:** migración `20261020000001_transfer_payments.sql`: `transfer` en `charges.method` y en `webhook_inbox.provider`, y la función `transfer_review`. Mientras el comprobante está en verificación, pedir el informe muestra «ya recibí tu comprobante» y no un cobro nuevo. Los términos (sección 6, medios de pago) deben nombrar la transferencia.

## ADR-056 — Términos 1.3: transferencia y QR Bancolombia (2026-10-20)
- **Contexto:** con ADR-055 hay dos medios de pago nuevos que la sección 6 de los términos 1.2 no nombraba.
- **Decisión:** términos 1.3, publicados en pascalia.lat.
  - La sección 6 agrega el QR Bancolombia en el enlace de Wompi y la transferencia bancaria: referencia del cobro, comprobante por WhatsApp, confirmación de PascalIA y costos bancarios a cargo del usuario.
  - La política de datos sigue en la 1.3.
  - Si solo cambiaron los términos, Pascal lo dice así («ahora también puedes pagar por transferencia bancaria… o con QR Bancolombia»), con el botón «Ver términos». El «Acepto» registra solo los términos.
- **Consecuencias:** fila `terms 1.3` en `policy_versions` (también en `seed.sql`). PascalBot conoce los nuevos medios de pago. Queda para el abogado si el comprobante de transferencia debe nombrarse en la política de datos (`CAMBIOS_v1.2.md`).

## ADR-057 — El dueño escribe en la conversación con Pascal desde el panel (2026-10-21)
- **Contexto:** el dueño necesita escribirle a un contratista (por ejemplo, a quien configuró y no ha pagado) y que el mensaje llegue en su chat con Pascal, no desde un número personal. El panel no tenía cómo, y WhatsApp solo deja enviar texto libre en las 24 horas siguientes al último mensaje de la persona.
- **Decisión:** en la ficha del contratista (/contratistas/[id]) hay un formulario «Escribir en su conversación con Pascal».
  - La función `staff_message` (solo superadmin, de 1 a 1500 caracteres, contratista existente) deja el mensaje en la cola `inbound` como un evento `staff`, igual que `transfer_review`.
  - El worker lo entrega con `deliver` (ADR-043), firmado «👤 *Equipo CuentaFácil*». Con la ventana cerrada lo guarda y envía la plantilla `aviso_pendiente` («tengo listo un mensaje del equipo de CuentaFácil · Ver ahora»); el mensaje sale cuando la persona toca el botón o vuelve a escribir.
  - La ficha dice si la ventana está abierta (último mensaje en `wa_inbound`) y hasta qué hora.
- **Consecuencias:** migración `20261021000001_staff_messages.sql`: `staff` en `webhook_inbox.provider` y la función `staff_message`. El mensaje queda en `messages` como cualquier salida de Pascal. No reemplaza el soporte con tickets; es para avisos puntuales del dueño.

## ADR-058 — Actividades repetidas: queda una sola (2026-10-23)
- **Contexto:** un contratista envió dos veces la misma actividad (el simulacro de sismo, 22/10). Quedó contada dos veces en el estado y en el borrador.
- **Decisión:** Pascal toma como repetidas dos actividades del mismo contrato y del mismo día con el mismo texto. Se ignoran tildes, mayúsculas, signos y errores de digitación (hasta 5 % de caracteres distintos).
  - No son repetidas si cambia un número o una cantidad («25 familias» / «30 familias»), si se agrega una palabra que cambia el sentido («capacité *de nuevo*…») o si la misma rutina se hizo otro día.
  - Los registros fotográficos sin descripción nunca se toman como repetidos.
  - **Al anotar:** si la actividad ya existe, no se guarda otra vez. Pascal responde «♻️ Esa actividad ya la tenía registrada…», con *Corregir* y *Otra obligación*. Las fotos nuevas se agregan a la actividad que ya estaba.
  - **Antes del estado y del borrador:** las repetidas que ya estaban guardadas se unen. Queda la primera, con las obligaciones y fotos de todas, y Pascal avisa cuántas unió.
- **Consecuencias:** `packages/conversation/src/duplicates.ts` (`similarText`, `sameActivity`, `dedupeNotes`). Las repetidas se borran de `activity_notes` y sus fotos pasan a la que queda. Un borrador que usaba la nota borrada se vuelve a redactar.

## ADR-059 — Anexo de evidencias sin espacios en blanco (2026-10-24)
- **Contexto:** en el informe del 0649 quedaba media hoja en blanco debajo de la certificación juramentada. Además, el título «ANEXOS – EVIDENCIAS» quedaba solo en una hoja y las fotos pasaban a la siguiente.
  - Causa: el anexo empezaba siempre en hoja nueva.
  - Todas las actividades iban en una sola celda que LibreOffice no partía entre hojas.
  - El «mantener con el siguiente» de cada título encadenaba todo.
  - Los pantallazos de celular salían de 7,5 cm de ancho (2 por línea, hasta 10 cm de alto).
- **Decisión (respuestas del dueño):**
  - El anexo va **seguido** de la certificación. Pasa a otra hoja solo si la primera actividad no cabe.
  - Hay **una fila por actividad**, que no se parte, así que el título nunca queda separado de sus fotos. Una actividad con muchas fotos se divide en bloques que caben en una hoja: «ACTIVIDAD 4 (continuación)». Se cuentan líneas completas, hasta 17 cm de fotos por bloque.
  - El tamaño depende de la forma de la foto:
    - verticales (fotos y pantallazos de celular, alto/ancho > 1,15): 3 por línea, 4,8 cm de ancho y máximo 8,5 cm de alto;
    - horizontales: 2 por línea, 6,6 cm de ancho y máximo 6,5 cm de alto.
  - Hay un solo recuadro, sin líneas entre actividades. El título «ANEXOS – EVIDENCIAS» se repite arriba en cada hoja del anexo.
- **Consecuencias:**
  - Nueva etiqueta `evidence_blocks[]` (`title`, `evidences[]`) para las plantillas.
  - `table(…, { innerLines: false })` y `cell({ boxed })` en `ooxml.ts`.
  - El tamaño por forma también aplica a `evidence_obligations[].evidences[]` de las plantillas de otras entidades.
  - En la prueba con pantallazos el informe pasó de 5 a 3 hojas.

## ADR-060 — La ventana de 24 horas se revisa antes de enviar (2026-11-01)
- **Contexto:** un mensaje escrito desde el panel (ADR-057) no llegó y el worker lo registró como «sent». WhatsApp acepta el texto aunque hayan pasado más de 24 horas desde el último mensaje de la persona. Segundos después lo reporta como fallido en un aviso de estado (error 131047, «Re-engagement message»). `deliver` (ADR-043) solo detectaba ese error si llegaba al enviar, así que nunca guardaba el mensaje ni mandaba la plantilla `aviso_pendiente`. La columna `conversations.last_inbound_at` existía, pero nadie la llenaba.
- **Decisión:**
  - Antes de enviar, `deliver` busca el último mensaje de la persona en `wa_inbound`, la misma fuente que usa el panel para mostrar la ventana.
  - Si nunca escribió desde ese número, o si pasaron más de 23 h 50 min (10 minutos de margen), el mensaje queda guardado y se envía la plantilla de aviso. La persona lo recibe cuando toca «Ver ahora» o cuando vuelve a escribir.
  - Se mantiene la detección del error al enviar.
- **Consecuencias:** aplica a todo lo que Pascal envía por su cuenta: mensajes del panel, pagos confirmados, transferencias y avisos de gestores. No cambia el esquema de la base de datos. El mensaje del 31/10 a la contratista sin teléfono (usuario de WhatsApp CO.…) se perdió y hay que volver a escribirlo desde el panel.

## ADR-061 — Portal del contratista: cuenta.pascalia.lat (2026-11-17)
- **Contexto:** el dueño pidió una página para que cada contratista entre con usuario y contraseña y gestione sus cuentas, como complemento del chat. Debe permitir editar actividades, cargar soportes, ver documentos y ver o pagar sus cobros.
- **Decisión (respuestas del dueño):**
  - **Ingreso y vinculación:** correo y contraseña (Supabase Auth). La cuenta web no ve nada hasta que se vincula. Para vincularla, la página muestra un código y el contratista lo envía desde su WhatsApp: «VINCULAR K7M4Q2» (vence en 30 minutos). Así el dueño del WhatsApp prueba que la cuenta es suya, sin plantillas ni SMS. `users.auth_user_id` queda apuntando a esa cuenta, y una vinculación nueva reemplaza la anterior.
  - **Dirección:** cuenta.pascalia.lat, en la misma app del panel, sin servicio nuevo. Una reescritura por host (`next.config.ts`, `PORTAL_HOST`) sirve `app/mi-cuenta` en ese dominio, y el panel del equipo no se alcanza desde ahí.
  - **Seguridad:** RLS con `current_contractor_id()`:
    - lectura de lo propio en contratos, cuentas, obligaciones, soportes, tipos de soporte, borradores y cobros;
    - escritura de lo propio en actividades y evidencias, y carga o retiro de soportes;
    - Storage: carpeta `<user_id>/` en `supports` y `evidences`, y paquetes `outputs/packages/<user_id>-*`.
    - La configuración de la entidad no se expone: el nombre sale de `portal_entities()`. El panel no usa la service role.
  - **Funciones:**
    - Actividades: agregar, editar (texto, fecha, obligación principal y adicionales), borrar, y agregar o quitar fotos. Las cuentas entregadas no se tocan.
    - Soportes: cargar con tipo y fecha de expedición, y ver la vigencia. La PILA sigue por WhatsApp, porque Pascal lee sus valores.
    - Documentos: paquetes de los últimos 30 días, y reenviar o generar por WhatsApp.
    - Pagos: Wompi y transferencia con comprobante (ADR-055).
    - Mis datos: la cédula y la cuenta se muestran enmascaradas; cambiarlas se hace por WhatsApp. Cambio de contraseña.
  - **Lo que hace Pascal** (generar, ver borrador, reenviar, cambiar la cuenta bancaria): `portal_request` deja la solicitud en la cola `inbound` como evento `portal`. El worker corre el turno como si el contratista lo hubiera escrito y responde en el chat con `deliver`, que respeta la ventana de 24 horas. Se acepta una lista cerrada de textos y respuestas, y una solicitud cada 20 segundos.
  - **«Olvidé mi contraseña»:** `portal_recovery` (anónima, no revela si el correo existe, un enlace cada 10 minutos). El worker crea el enlace con la API de administración de Supabase y Pascal lo envía por WhatsApp, sin servidor de correo.
  - **Una actividad cambiada en el portal invalida los borradores** de esa obligación en su cuenta (trigger `activity_notes_portal`; solo para cambios del contratista, no del worker). Así Pascal la vuelve a redactar antes de generar.
- **Consecuencias:**
  - Migración `20261117000001_contractor_portal.sql` y prueba `supabase/tests/portal.test.sql`.
  - Los paquetes ZIP ahora se guardan en `packages/<user_id>-<uuid>/`.
  - Hay que agregar el dominio en Railway y el registro DNS, y desactivar «Confirm email» en Supabase Auth: el correo por defecto de Supabase no llega a terceros, y la vinculación por WhatsApp ya prueba la identidad.
  - Opcional: compartir `WOMPI_PUBLIC_KEY` y `WOMPI_INTEGRITY_SECRET` con el panel para el botón «Pagar en línea».
  - La política de datos debe mencionar el correo y la cuenta web en su próxima versión.

## ADR-062 — Acceso al portal asignado por el superadmin (2026-11-17)
- **Contexto:** el dueño no quiere que todos pasen por el código de WhatsApp (ADR-061). Él decide qué contratistas entran solo con correo y contraseña, y les asigna la contraseña.
- **Decisión:** en el panel, en la ficha del contratista, la sección «Acceso a cuenta.pascalia.lat» permite:
  - **crear el acceso:** el superadmin escribe el correo y la contraseña (el botón *Generar* propone una de 10 caracteres sin letras confusas). Se crea la cuenta en Supabase Auth ya confirmada (`app_metadata.portal_access = 'assigned'`) y queda vinculada de una vez (`users.auth_user_id`);
  - **cambiar el correo o la contraseña;**
  - **quitar el acceso:** se desvincula y se borra la cuenta web. Nunca se borra una cuenta del equipo.
  - El registro propio con el código de WhatsApp sigue disponible para los demás.
- **Seguridad:**
  - Crear usuarios y asignar contraseñas exige la API de administración. El panel usa `SUPABASE_SERVICE_ROLE_KEY`, solo en el servidor (`lib/supabase-admin.ts`) y solo después de comprobar que quien lo pide es superadmin. Las demás páginas siguen con la sesión del usuario y RLS.
  - La contraseña no queda en la URL, ni en la base de datos, ni en los registros. El superadmin la copia antes de guardar y se la entrega a la persona por un medio privado.
- **Consecuencias:** hay que agregar `SUPABASE_SERVICE_ROLE_KEY` al servicio del panel en Railway, como referencia a la del worker. Una persona con acceso asignado puede recuperar la contraseña por WhatsApp como las demás.

## ADR-063 — El gestor no queda atrapado y un contrato ajeno no cambia su identidad (2026-11-18)

- **Contexto:** un gestor empezó a configurar un contrato en su propio contexto. Mientras tanto, la otra persona autorizó la delegación, y él terminó la configuración. El contrato y los datos de la cédula (nombre, número, lugar de expedición) quedaron en el usuario del gestor. Además, al trabajar para una persona sin contratos, «menú» volvía a abrir la configuración y no había salida.
- **Decisión:**
  - Si el gestor trabaja para una persona sin contratos, Pascal pregunta: configurar su contrato, volver a sus cuentas o cambiar de persona. Ya no abre la configuración sola.
  - Dentro de la configuración, «menú», «cambiar persona» y los botones de persona salen del flujo.
  - Antes de guardar un contrato, si la cédula del contrato no coincide con la del usuario al que se va a guardar, Pascal no lo guarda. Avisa a nombre de quién está y sugiere cambiar de persona.
  - La apertura de la configuración dice de quién es el contrato cuando el gestor trabaja para otra persona.
  - Si a un usuario le falta el número de cédula, Pascal se lo pide una vez y lo confirma antes de guardarlo.
- **Consecuencias:** el caso que ya ocurrió se corrige en los datos: el contrato pasa a la persona correcta y se restauran los datos del gestor. Al gestor se le pide otra vez su cédula, porque el número cifrado solo lo puede escribir el worker.

## ADR-064 — Aviso al gestor cuando WhatsApp no entrega la solicitud de autorización (2026-11-18)

- **Contexto:** Meta puede aceptar el envío de la plantilla `autorizar_gestor` y rechazarla después. Por ejemplo, el error 131049 («para mantener un ecosistema saludable») se da con números que nunca le han escrito a Pascal. El gestor ya había leído «Le escribí a…» y la persona nunca recibió nada.
- **Decisión:** cuando llega el estado `failed` de esa plantilla, Pascal le avisa al gestor que no llegó. Le pide que la persona escriba *Hola* al número de Pascal (enlace wa.me). Si la persona tiene una autorización pendiente, Pascal se la pide en cuanto escribe (ADR-042).
- **Consecuencias:** el enlace del estado con la plantilla depende del resumen que se guarda en `messages` (`[plantilla autorizar_gestor] …`).

## ADR-065 — Borrador en la web y gestor en el portal (2026-11-18)

- **Contexto:** el portal (ADR-061) mandaba a WhatsApp para ver y aprobar el borrador. Un gestor (ADR-042) solo podía trabajar las cuentas de otras personas desde el chat.
- **Decisión — borrador:**
  - Nueva página `/contratos/<id>/borrador?p=<n>`. Muestra el texto de cada obligación y su estado: con texto, falta el texto, sin redactar o sin actividades (no va en el informe).
  - Pasos visibles: actividades, borrador, aprobación y documentos.
  - «Pedirle a Pascal que redacte» manda «ver borrador» con el contrato de la página. La redacción sigue en el worker, porque usa IA.
  - La persona puede escribir el texto de una obligación (`portal_save_draft`). Su texto cuenta como aprobado y guarda las actividades de origen, así que Pascal no lo reescribe mientras esas actividades no cambien (la misma regla del chat para lo aprobado).
  - «Aprobar borrador» (`portal_approve_draft`) exige que cada obligación tenga texto o haya quedado fuera. Aprueba lo propuesto y deja la cuenta en «aprobada».
  - «Generar documentos» manda «generar» con el contrato. Los documentos llegan por WhatsApp y quedan en Documentos.
  - Una cuenta entregada o generándose no cambia.
- **Decisión — gestor:**
  - Si alguien autorizó a la persona de la cuenta web, el portal muestra un selector de persona. La elección se guarda en una cookie `cf_acting`.
  - En cada petición, el panel manda la cabecera `x-cf-acting`. `current_contractor_id()` la acepta solo si hay una delegación activa hacia quien inició sesión. Si no, devuelve sus propias filas. Así todas las políticas `own_*` y funciones `portal_*` sirven sin cambios.
  - `portal_self_id()` y `portal_people()` dan la persona real y su lista. Storage no reenvía la cabecera, por eso sus políticas aceptan las carpetas propias y las de las personas autorizadas.
  - Lo que pide un gestor desde la web lleva `actor_id`. El worker lo responde en el WhatsApp del gestor: primero `who:<persona>` y luego el pedido. Si Pascal pregunta «¿De cuál contrato?», responde el contrato de la página.
  - La contraseña de la cuenta web no se muestra mientras el gestor trabaja para otra persona.
- **Consecuencias:**
  - Requiere la migración `20261118000001_portal_drafts_gestor.sql`. Mientras no esté aplicada, el portal sigue funcionando como antes: sin selector y con las solicitudes sin contrato.
  - El chat del gestor queda en la persona que pidió desde la web. Cada respuesta lleva el encabezado «👤 Nombre».

## ADR-066 — Escoger el informe por su número, en WhatsApp y en el portal (2026-11-18)

- **Contexto:** para trabajar un informe que no fuera el actual había que nombrar el mes («informe de julio»). No había forma de escoger el informe por su número desde el menú.
- **Decisión — WhatsApp:**
  - El menú trae «Escoger informe» (comando `pick_report`, también «escoger informe», «elegir informe», «otro informe»…). Pascal pregunta el contrato si hay varios y muestra sus informes por número, del más reciente al más antiguo, con fechas y estado. No incluye los que aún no empiezan.
  - Elegir uno lo abre como «informe de julio»: si no se ha entregado, queda como el informe en trabajo y Pascal lo redacta; si ya se entregó, ofrece rehacerlo.
  - Para no pasar de las 10 opciones que permite WhatsApp, «Cambiar corte» sale de la lista. Sigue funcionando escribiendo *cambiar corte* y aparece en la ayuda.
- **Decisión — portal:** nueva pestaña «Informes» con todos los informes de cada contrato por número, su estado y enlaces a actividades, borrador y documentos. Las páginas de contrato cuentan como esa pestaña, y el inicio tiene el botón «Otro informe».

## ADR-067 — La persona elegida por el gestor se guarda en la base de datos (2026-11-19)

- **Contexto:** en producción, la cabecera `x-cf-acting` (ADR-065) no llegaba a Postgres. Al elegir a otra persona, el portal mostraba su nombre pero los contratos, soportes y documentos del gestor.
- **Decisión:**
  - Nueva tabla `portal_acting`, con una fila por cuenta web, sin políticas y que solo usan funciones. `portal_set_acting(persona)` guarda la elección solo si hay una delegación activa.
  - `current_contractor_id()` la lee y vuelve a revisar la delegación en cada consulta. Así cada política devuelve únicamente las filas de una persona.
  - El panel le pregunta a `portal_current()` a quién está mostrando, para que el nombre del encabezado y los datos siempre coincidan.
  - Al salir de la cuenta, el portal vuelve a «Mis cuentas».
- **Consecuencias:** la elección vale para todos los dispositivos de la misma cuenta web. Si la persona revoca la autorización, se ignora sin más pasos.

## ADR-068 — El informe de un gestor también le llega al contratista (2026-11-19)

- **Contexto:** cuando un gestor generaba el informe de otra persona, el cobro y los documentos le llegaban solo al gestor. El contratista no se enteraba ni podía pagar.
- **Decisión:**
  - Al pedir el pago de un informe que generó un gestor, el contratista también recibe por WhatsApp el cobro, con el enlace de pago en línea (o *mis pagos* para transferencia). Se envía una sola vez por cobro. Es el mismo cobro: el pago de cualquiera de los dos lo desbloquea.
  - Al generarse los documentos (después del pago, o sin cobro en piloto o con cuenta gratis), le llegan al gestor en su chat y al contratista en el suyo, con «*Gestor* generó tu informe…».
  - Si la ventana de 24 horas del contratista está cerrada, se le avisa con la plantilla y los recibe al responder (ADR-043).

## ADR-069 — Una planilla y un cuadro de seguridad social por cada mes del periodo (2026-11-25)

- **Contexto:** las cuentas fecha a fecha (por ejemplo, del 24 de septiembre al 23 de octubre) abarcan dos meses. El informe solo llevaba la planilla PILA de un mes.
- **Decisión:**
  - `pilaMonthsFor(settings, from, to)` da un mes de cotización por cada mes calendario que toca el periodo (con el mismo corrimiento de `pilaMonthFor`).
  - Antes de generar, Pascal pide la planilla de cada mes que falte y explica que la cuenta abarca dos meses. «Generar sin planilla» sigue disponible.
  - El generador pasa todas las planillas. Las plantillas recorren `ss_list`: en el informe de actividades va un cuadro «APORTES AL SISTEMA DE SEGURIDAD SOCIAL – MES AÑO» por mes, y en el de supervisión una tabla 2.1 por mes. El número de planilla une los dos (`ss_planillas`, «X / Y»).
  - Sin planillas queda un cuadro en blanco, como antes. Las etiquetas `ss_*` sueltas siguen con la planilla más reciente, para las plantillas de otras entidades.
- **Ampliación (2026-11-25):** el paquete también lleva la planilla de cada mes, en «PLANILLA AGOSTO 2026.pdf» y «PLANILLA SEPTIEMBRE 2026.pdf». Cada archivo es el soporte del que se leyó esa planilla (`social_security_payments.support_id`). Si una planilla no tiene su archivo ligado, va la PILA más reciente, como antes.

## ADR-070 — Copiar las actividades del informe anterior en el portal (2026-11-27)

- **Contexto:** muchos contratistas repiten casi las mismas actividades cada mes y volvían a escribirlas una por una.
- **Decisión:**
  - En la página de actividades de un informe sin entregar, «📋 Copiar actividades del informe anterior» lista las del informe con número anterior, todas marcadas, para escoger.
  - Al copiar, cada actividad conserva su texto, su obligación y sus obligaciones adicionales. Queda en el mismo día contado desde el inicio de la cuenta, sin salirse del periodo.
  - Las fotos se copian solo si se marca «Copiar también las fotos». Cada archivo se duplica en la carpeta de la persona, así que borrar una foto no afecta la otra. Las actividades que eran solo fotos no se ofrecen.
  - El trigger del portal borra los borradores de esas obligaciones, así que Pascal vuelve a redactarlas.
  - Copiar dos veces no duplica: se salta lo que ya está en el informe (misma obligación y mismo texto, sin contar mayúsculas, tildes ni espacios), y la lista lo muestra como «Ya está en este informe».

## ADR-071 — Las planillas de ajuste se suman a la del mes (2026-12-10)

- **Contexto:** a veces el contratista paga una planilla de corrección que solo trae la diferencia, después de la original. Pascal usaba solo la última planilla, y el cuadro y el paquete quedaban con la diferencia.
- **Decisión:**
  - `combineSocialSecurity` suma todas las planillas confirmadas de un mismo mes: aportes, ARL, FSP, AFC y total. El IBC toma el mayor, porque es la base del mes y no un pago.
  - Los números de planilla y los PIN se unen con « / ». Una misma planilla (mismo número) enviada dos veces cuenta una sola vez.
  - En el paquete, «PLANILLA MES AÑO.pdf» une la planilla original y la de ajuste en un solo archivo.
  - Al recibir el ajuste, Pascal avisa que lo sumó y dice el total del mes.
  - Cuando llega una segunda planilla de un mes, Pascal pregunta si es un ajuste o si reemplaza la anterior, y muestra los dos totales posibles. Mientras no responda, se suman. «Reemplaza la anterior» deja de contar las demás planillas del mes (`confirmed_at` vacío). Los archivos se conservan.
- **Consecuencias:** si una cuenta ya se entregó, hay que rehacerla para que el cuadro se actualice.

## ADR-072 — Una PILA pagada en fin de semana cuenta desde que se envía (2026-12-20)

- **Contexto:** una planilla pagada un domingo o festivo queda con fecha de pago del siguiente día hábil. Pascal descartaba cualquier soporte con fecha futura y mostraba la PILA como no cargada, aunque estuviera guardada y leída.
- **Decisión:** la PILA se acepta con fecha de pago de hasta 5 días adelante. Los demás soportes con fecha futura siguen sin contar, porque suelen ser un error.

## ADR-073 — El paquete usa el último soporte que se cargó (2026-12-20)

- **Contexto:** al cargar de nuevo antecedentes o afiliaciones que aún no vencían, el paquete seguía con el archivo viejo. El generador escogía por fecha de expedición, y con la misma fecha, o con una fecha mal leída, ganaba el anterior.
- **Decisión:** de cada tipo de soporte entra al paquete el último archivo cargado. Aplica a antecedentes, afiliaciones, firma y las fechas de los certificados del informe.
- **Consecuencias:** si alguien carga por error un archivo más viejo después de uno nuevo, queda el más viejo. Basta cargar el correcto otra vez.

## ADR-074 — Grabaciones largas en tramos de 10 minutos (2026-11-28)

- **Contexto:** Hey Pascal Daily va a transcribir reuniones grabadas. WhatsApp acepta audios de hasta 16 MB, y documentos de hasta 100 MB. Los proveedores de transcripción aceptan unos 25 MB por llamada, y el worker enviaba el audio entero en una sola.
- **Decisión:**
  - `ChunkedSTT` (`apps/worker/src/ai/chunked-stt.ts`) envuelve al proveedor elegido (OpenAI o Groq, ADR-053).
  - Un audio de hasta 10 minutos y 20 MB va al proveedor sin cambios, igual que hoy.
  - Uno más largo o más pesado se corta con ffmpeg en tramos de 10 minutos, mono, 16 kHz y Opus a 24 kbps, que repiten 2 segundos del tramo anterior.
  - Los tramos se transcriben en orden. Al unirlos se quitan las palabras que repitió el solape (hasta 15, sin distinguir tildes ni mayúsculas).
  - Los archivos temporales se borran siempre.
- **Consecuencias:**
  - La duración de una grabación ya no la limita el proveedor.
  - La imagen del worker instala `ffmpeg`.
  - Las notas de voz cortas no cambian.

## ADR-075 — Hey Pascal: suscripción, prueba, cupos y cuenta única (2026-11-28)

- **Contexto:** el dueño aprobó Hey Pascal (`docs/PLAN_HEY_PASCAL.md`): una sola suscripción de $19.900 al mes que habilita Wallet y Daily, prueba gratis de 7 días, cupos mensuales y configuración de CuentaFacil sin costo para quien la tiene pagada.
- **Decisión:**
  - **Tablas `hey_*` en `public`**, con el mismo prefijo que `pascalpdf_*`, en lugar del esquema `core` del plan. Así el worker y el panel las usan con el cliente actual de Supabase sin exponer otro esquema en la API:
    - `hey_plans`: un plan, `hey_pascal`, con sus cupos: 180 minutos de grabación, 40 recordatorios exactos, 10 firmas y 10 conversiones;
    - `hey_subscriptions`: una por persona, con la prueba una sola vez y `paid_until`;
    - `hey_payments`: mes, año o paquete de 120 minutos;
    - `hey_usage`: uso por mes de Bogotá;
    - `hey_identities`: teléfono ↔ correo ↔ cuenta de PascalPDF.
  - **Funciones** (solo `service_role`): `hey_state`, `hey_start_trial`, `hey_settle_payment` y `hey_use_quota`.
    - `hey_settle_payment` suma el tiempo pagado después del que queda.
    - También deja en `free` (método `hey_pascal`) las configuraciones de CuentaFacil pendientes de la persona.
  - **En la conversación**, `waiveSetupsForHey` hace lo mismo en el siguiente mensaje y después de configurar un contrato. Durante la prueba la configuración se cobra.
  - **Interruptor:** `system_settings.hey_pascal.enabled` (falso por defecto). Mientras esté apagado, Pascal se comporta exactamente como antes.
  - **El portal** lee solo las filas propias (RLS con `current_contractor_id()`) y no puede escribir.
- **Consecuencias:**
  - Migración `20261128000001_hey_pascal_core.sql` y prueba `supabase/tests/hey_pascal.test.sql`. **No está aplicada en producción:** cambia el esquema y requiere la autorización del dueño.
  - El cobro de la suscripción por Wompi y el débito automático llegan en la fase H1. Mientras tanto, «mi suscripción» manda a *soporte* para pagar.

## ADR-076 — Enrutador de Hey Pascal y respuesta fuera de alcance (2026-11-28)

- **Contexto:**
  - Pascal tiene que atender varias habilidades sin romper CuentaFacil.
  - Meta prohíbe desde el 15-ene-2026 los asistentes de IA de propósito general en la API de WhatsApp Business.
- **Decisión:**
  - **`HeyPascal`** (`packages/conversation/src/hey.ts`) se consulta antes del texto libre de CuentaFacil.
  - **Cuándo responde:** solo si Hey Pascal está encendido, si Pascal no espera nada (`idle`) y si quien escribe no es un gestor trabajando las cuentas de otra persona. Los botones `hey:*` funcionan siempre.
  - **Sin IA:** el menú, «mi suscripción» y «probar Hey Pascal». Para quien no tiene contratos, «menú» abre el menú de Hey Pascal.
  - **Con IA:** el resto pasa por `AI.routeMessage` (Claude Haiku, `route_message`), que devuelve una o varias habilidades:
    - `cuentafacil`, `wallet`, `daily`, `documents`, `account` o `out_of_scope`;
    - si el mensaje toca CuentaFacil y la persona tiene contratos, sigue en CuentaFacil como siempre;
    - `out_of_scope` recibe una respuesta fija y el menú.
  - **Si la IA falla,** el mensaje sigue en CuentaFacil.
  - **Persona nueva:** después de aceptar la política elige qué hacer (Wallet, Daily, CuentaFacil, Firmar y PDF, Mi suscripción) en lugar de pasar directo a configurar un contrato.
  - **Mientras se construyen las fases H1, H1b y H3,** Wallet, Daily y las herramientas de PDF responden que están en preparación.
- **Consecuencias:**
  - Una llamada barata más por mensaje libre cuando Hey Pascal está encendido.
  - **No se debe encender en producción antes de H1**, ni antes de que el abogado apruebe la política 1.4 y los términos 2.0 (`docs/legal/CAMBIOS_v2.0_HEY_PASCAL.md`).

## ADR-077 — Pascal Wallet en el chat (2026-11-28)

- **Contexto:** primera habilidad de Hey Pascal (fase H1). El dueño pidió:
  - registrar por voz o texto («gasté 2000 en un helado», «me pagaron cuatro millones», «le presté 50 mil a Pedro»);
  - guardar sin preguntar, con opción de deshacer;
  - varias cuentas y bolsillos;
  - préstamos con un mensaje listo para que la persona lo reenvíe.
- **Decisión:**
  - **Tablas `wallet_*`** (`20261128000002_wallet.sql`):
    - cuentas, categorías propias y sus reglas, personas y movimientos;
    - el id de cada movimiento se deriva del mensaje (ADR-044), y «deshacer» lo oculta con `deleted_at`;
    - `wallet_bootstrap` crea «Efectivo» y las categorías de siempre;
    - `wallet_balances` y `wallet_loans` calculan saldos y préstamos;
    - la RLS usa `portal_self_id()`: Wallet es personal y un gestor no la ve.
  - **`AI.extractMoney`** (Haiku, `extract_money`) devuelve los movimientos o la pregunta del mensaje. Los montos son enteros en COP; sin monto, Pascal lo pide y no inventa.
  - **`parseCopAmount`** (`packages/shared`) lee montos sin IA («50 lucas», «un palo», «cuatro millones quinientos mil»). El simulador y las pruebas lo usan.
  - **`WalletSkill`** (`packages/conversation/src/wallet.ts`):
    - guarda y responde con *Cambiar* y *Deshacer*;
    - una cuenta que se nombra por primera vez se crea («Nequi»);
    - al cambiar la categoría aprende una regla por la descripción;
    - en un préstamo dice quién debe y cuánto, y ofrece *Mensaje para cobrar*; Pascal nunca escribe a la otra persona;
    - responde saldos, préstamos y gastos o ingresos por categoría y periodo.
  - **Acceso:** solo con la prueba o la suscripción activa; sin ellas, Pascal ofrece la prueba.
  - **Mensajes mixtos:** si un mensaje trae dinero y agenda, se registra el dinero y se avisa que Daily viene pronto.
  - **Bienvenida:** con Hey Pascal encendido, el primer mensaje presenta todas las habilidades.
- **Consecuencias:**
  - La migración de Wallet se aplicó en producción el 2026-12-26, con autorización del dueño, para el piloto (ADR-079).
  - El tablero `wallet.pascalia.lat` y las facturas y extractos llegan después (H1 tableros y H2).

## ADR-078 — Cobro de la suscripción Hey Pascal (2026-11-28)

- **Contexto:** «mi suscripción» mandaba a *soporte* para pagar. El dueño decidió prepago para todos y débito automático opcional.
- **Decisión:**
  - **En el chat:** «mi suscripción» ofrece *Pagar 1 mes* ($19.900) y *Pagar 1 año* ($199.000), con IVA incluido y sin renovación automática.
  - **Pago:** cada botón crea un `hey_payments` pendiente con referencia `HP-…` y envía el enlace de Wompi (mismo `checkoutUrl` y firma de integridad que los cobros de CuentaFacil). Sin Wompi configurado, Pascal manda a *soporte* para pagar en efectivo o por transferencia.
  - **Confirmación:** el webhook de Wompi es el mismo. El worker reconoce `HP-`, comprueba el monto y llama a `hey_settle_payment`. Esa función suma el tiempo y libera las configuraciones de CuentaFacil pendientes; Pascal avisa por el chat respetando la ventana de 24 horas. Un evento repetido no hace nada, y uno rechazado se avisa sin activar nada (`apps/worker/src/runtime/hey-payments.ts`).
  - Los precios están en `HEY_PRICES` (`domain.ts`) y coinciden con `hey_plans` y los términos 2.0.
- **Consecuencias:**
  - El débito automático con tarjeta guardada (*payment source* de Wompi) queda pendiente: hay que confirmar las condiciones de Wompi.
  - El paquete de minutos se puede cobrar con la misma función, pero aún no tiene botón (llega con Daily).

## ADR-079 — Piloto de Hey Pascal por lista de personas (2026-12-26)

- **Contexto:** `system_settings.hey_pascal.enabled` enciende Hey Pascal para todos a la vez, y el plan pide probar Wallet primero con pocas personas.
- **Decisión:** el mismo ajuste acepta `pilot`, una lista de ids de `users`: `{"enabled": false, "pilot": ["<id>"]}`. `getHeySettings(userId)` responde encendido si `enabled` es verdadero o si la persona está en la lista.
- **Consecuencias:** quien no está en la lista no nota ningún cambio. Se agrega o se quita a alguien cambiando el ajuste, sin publicar código. Estar en el piloto no da acceso a Wallet: también hace falta la prueba o la suscripción.

## ADR-080 — Tablero web de Pascal Wallet (2026-12-26)

- **Contexto:** Wallet solo se veía en el chat. El plan (§3.4) pide `wallet.pascalia.lat`, pensado primero para el celular y personalizable.
- **Decisión:**
  - **Sitio:** `app/wallet` en la misma app del panel. `proxy.ts` lo sirve en `WALLET_HOST` (por defecto `wallet.pascalia.lat`), igual que el portal.
  - **Entrada:** el mismo correo y contraseña de `cuenta.pascalia.lat`. Por ahora cada sitio pide entrar una vez; la sesión única (§6.5) llega con `hey.pascalia.lat`. Registrarse, recuperar la contraseña y vincular el WhatsApp siguen en `cuenta.`.
  - **Personal:** `walletSession` usa siempre a la persona de la cuenta web, nunca a quien un gestor representa. Cada consulta filtra por `user_id` además de la RLS (ADR-067), y las acciones comprueban que la cuenta, la categoría y el movimiento sean suyos.
  - **Acceso:** `hey_state`. En prueba o activo se puede escribir; vencido, solo ver; sin suscripción, se explica cómo empezar.
  - **Pantallas:** resumen, movimientos con filtros, anotar y editar, préstamos, cuentas, y ajustes con categorías y reglas aprendidas. Borrar oculta el movimiento (`deleted_at`) y se puede deshacer.
  - **«Saldo real hoy»** ajusta `opening_balance`; no inventa un movimiento.
  - **Preferencias** (tema, color, densidad, orden de los bloques y día de pago) en la cookie `wl_prefs` de cada dispositivo, para no cambiar el esquema.
  - **Periodo:** `payPeriod` (`packages/shared`) da el mes calendario o de pago a pago.
- **Consecuencias:** faltan presupuestos, metas, pagos recurrentes, facturas y USD (H2). En el chat, los periodos siguen siendo por mes calendario.

## ADR-081 — Topes y pagos fijos en Pascal Wallet (2026-12-26)

- **Contexto:** faltaban los presupuestos y los pagos recurrentes del plan (§3), en el chat y en el tablero.
- **Decisión:**
  - **Topes** (`wallet_budgets`): uno por categoría y uno para todos los gastos. Pascal avisa solo al cruzar el 80 % y el 100 %, no en cada gasto.
  - **Pagos fijos** (`wallet_recurring`): cada 1, 2, 3, 6 o 12 meses; el día 31 es el último en los meses cortos. El valor puede quedar vacío si cambia.
  - **Pagado** no es un estado aparte: hay un movimiento vivo con `recurring_id` y `recurring_due`. Al deshacerlo, el pago vuelve a quedar pendiente. Un índice único impide pagar dos veces el mismo vencimiento.
  - **En el chat**, un gasto que nombra el pago fijo lo marca como pagado si vence en los próximos 15 días o ya venció.
  - **Recordatorios:** el worker los revisa cada 15 minutos, entre las 8:00 y las 21:00. `wallet_claim_reminders` los reserva para no repetirlos, y solo incluye a personas con Hey Pascal encendido y prueba o suscripción activa. Fuera de la ventana de 24 horas se usa la plantilla `aviso_pendiente`, que Meta cobra.
  - **Día en que empieza el mes:** pasa de la cookie a `wallet_settings`, para que el chat y el tablero cuenten igual.
  - **Privacidad:** estas tablas solo las lee su dueño; no tienen política para el personal.
- **Consecuencias:** la migración `20261226000001_wallet_plans.sql` va antes de publicar el código. Quien había elegido su día de pago en el tablero debe elegirlo otra vez. Quedan pendientes metas de ahorro, facturas y USD.

## ADR-082 — Metas de ahorro en Pascal Wallet (2026-12-26)

- **Contexto:** el plan (§3) pide metas de ahorro con avance, en el chat y en el tablero.
- **Decisión:**
  - **Apartar no es gastar:** ahorrar para una meta no crea un movimiento ni cambia el saldo de ninguna cuenta. Los saldos muestran aparte lo apartado en metas y lo que queda libre. Pasar plata de una cuenta a otra sigue siendo una transferencia.
  - **Datos:** `wallet_goals` (nombre, valor y fecha opcional) y `wallet_goal_moves` (apartar o sacar). Lo ahorrado es la suma de los movimientos y nunca baja de cero; `wallet_goal_move` bloquea la meta y un botón tocado dos veces cuenta una sola vez.
  - **Ritmo:** con fecha, se muestra cuánto apartar al mes, redondeado a miles hacia arriba.
  - **En el chat:** si no es claro para qué meta es, Pascal pregunta con una lista.
  - **Terminar** una meta la oculta y libera lo apartado.
  - **Privacidad:** solo las lee su dueño.
- **Consecuencias:** la migración `20261226000002_wallet_goals.sql` va antes de publicar el código. Pascal no recuerda aún apartar plata cada mes.

## ADR-083 — Recordatorio mensual para apartar (2026-12-26)

- **Contexto:** ADR-082 dejó pendiente recordar el ahorro de cada mes.
- **Decisión:**
  - Cada meta tiene un día del mes opcional (`wallet_goals.remind_day`). En el chat se activa con un botón al crear la meta o diciendo «recuérdame apartar para el viaje los 15»; en el tablero, en el formulario de la meta. Sin día, se usa el día en que empieza el mes de la persona.
  - El aviso trae el valor del mes si la meta tiene fecha, y los botones *Ya los aparté*, *Este mes no* y *No recordarme*.
  - Sale una vez al mes, junto con los pagos fijos y en el mismo horario (8:00 a 21:00). No sale si la meta está cumplida, si la persona ya apartó en los últimos 7 días o si no tiene prueba ni suscripción activa.
  - Los avisos de un mismo momento van en un solo envío, así que fuera de la ventana de 24 horas se usa una sola plantilla.
- **Consecuencias:** la migración `20261226000003_wallet_goal_reminders.sql` va antes de publicar el código. Las metas ya creadas quedan sin recordatorio.

## ADR-084 — Fotos de recibos y facturas en Wallet (2026-12-26)

- **Contexto:** el plan H2 pide anotar un gasto con la foto del recibo. Las fotos del mismo chat también son evidencias de los informes de CuentaFacil.
- **Decisión:**
  - **Quién recibe la foto:** solo se mira como recibo si la persona tiene Wallet activo, no está en medio de otra tarea y no actúa por otra persona. Si tiene contratos, primero un modelo económico dice si es un recibo; ante la duda es una foto de actividad. El botón *Es de mi informe* la devuelve a CuentaFacil y borra el gasto.
  - **PDF:** solo se leen como factura los de personas sin contratos. Los de contratistas siguen siendo soportes de su cuenta.
  - **Lectura:** el modelo copia total, comercio, fecha y categoría; si el total no se lee, Pascal pide otra foto y no anota nada. Si la foto trae el QR de la DIAN, sus datos mandan sobre lo leído por el modelo, y el CUFE solo sale del QR.
  - **Sin duplicados:** la misma foto o el mismo CUFE no se anota dos veces. Si ya había un movimiento del mismo valor y tipo a tres días o menos, el recibo se une a ese; *Es otro gasto* lo separa.
  - **Archivo:** bucket privado `receipts`, en la carpeta de la persona, y tabla `wallet_receipts` que solo lee su dueño. *Deshacer* en WhatsApp borra la foto. A los 24 meses se borra la foto y queda el movimiento.
  - **Borrar en el tablero** conserva la foto con el movimiento oculto, para poder recuperarlo; se va a los 24 meses.
  - **Tablero:** cada movimiento muestra su recibo, con enlace a la factura en la DIAN si hay CUFE, y permite quitarlo.
- **Consecuencias:** la migración `20261226000004_wallet_receipts.sql` va antes de publicar el código. Cada foto de un contratista con Wallet cuesta una consulta corta más. Quedan para después el XML de la DIAN y subir recibos desde el tablero.

## ADR-085 — Facturas electrónicas en XML o ZIP por WhatsApp (2026-12-26)

- **Contexto:** la factura electrónica llega al correo como un ZIP con el XML y el PDF. El XML es el dato más exacto.
- **Decisión:**
  - **Lectura sin IA:** un lector propio del UBL 2.1 de la DIAN (factura suelta o dentro de `AttachedDocument`) saca CUFE, número, NIT, fecha, total e IVA. La IA económica solo propone la categoría y un nombre corto, con el vendedor y los productos; si falla, la factura se anota igual.
  - **También para contratistas:** un XML o ZIP solo se toma si trae una factura; si no, sigue el camino de los soportes.
  - **Un ZIP con varias facturas** anota hasta 10, cada una con sus botones. También abre un ZIP dentro de otro.
  - **No se anotan** las notas crédito ni las facturas en otra moneda; Pascal explica qué escribir. Si es a crédito, avisa cuándo vence. Si el vendedor es la misma persona, es un ingreso.
  - **Sin duplicados:** mismo CUFE, o mismo número y valor cuando una de las dos lecturas (la foto) no tiene CUFE.
  - **Archivo:** se guarda el PDF del ZIP, que se puede ver en el tablero; si no hay, el XML.
  - **Seguridad:** se rechaza XML con DOCTYPE, y hay topes de tamaño y de cantidad al descomprimir.
- **Consecuencias:** no cambia la base de datos. No se valida la firma ni se consulta a la DIAN. Falta el correo de reenvío (`facturas.pascalia.lat`).

## ADR-086 — Facturas reenviadas por correo (2026-12-26)

- **Contexto:** las facturas electrónicas llegan al correo. El plan (§6.7) proponía Resend para recibirlas en `facturas.pascalia.lat`.
- **Decisión:**
  - **Dirección secreta por persona:** `<10 caracteres>@facturas.pascalia.lat`. Se pide en el chat con «mi correo de facturas», se cambia con un botón y se ve en los ajustes del tablero.
  - **Sin webhook:** el worker consulta a Resend cada 2 minutos los correos recibidos. Así no hay otra función pública y no se gasta el único webhook del plan gratuito.
  - **Qué se lee:** ZIP y XML con el lector de ADR-085; si no hay, los PDF como recibo. No se leen imágenes, para no confundir los logos con recibos.
  - **Gmail:** el código que pide para reenviar solo se le pasa a la persona por WhatsApp.
  - **Límites:** 30 correos por persona al día y 5 archivos por correo. Un correo sin factura se avisa como máximo una vez al día. Tras 5 fallos se le avisa a la persona.
  - **Privacidad:** `wallet_mails` solo guarda el id, la persona, el resultado y las fechas, y se borra a los 60 días. Los correos de otros proyectos de la misma cuenta de Resend no se abren ni se registran. Resend conserva los correos según su plan (30 días en el gratuito, según fuentes de terceros).
- **Consecuencias:** la migración `20261226000005_wallet_mail.sql` va antes de publicar. Queda apagado hasta tener `RESEND_RECEIVING_KEY` en el worker y el MX del subdominio. Los correos recibidos gastarían la misma cuota que los enviados. No se comprueba quién envía: la protección es que la dirección es secreta y todo se puede deshacer.

## ADR-087 — Pascal entiende para qué es cada mensaje, sin menús (2026-12-26)

- **Contexto:** quien trabajaba las cuentas de otra persona perdía Hey Pascal: sus gastos llegaban a CuentaFacil como actividades. El dueño pidió que Pascal identifique con Haiku si un mensaje es para CuentaFacil, el asistente o Wallet.
- **Decisión:**
  - **El clasificador (ADR-075, modelo económico) corre siempre** que Pascal no esté esperando una respuesta.
  - **En las cuentas de otra persona solo funciona CuentaFacil** (decisión del dueño). Wallet y Hey Pascal son de la cuenta personal. Si un gestor escribe algo claramente personal, Pascal no lo anota: lo explica y ofrece ir a su cuenta, donde sigue con ese mismo mensaje, o decir que sí es del contrato.
  - **Pregunta solo si hay duda** entre finanzas y contrato (confianza menor de 0,6). El mensaje se guarda y no hay que repetirlo.
  - **«Hola» y «menú»** muestran todo Pascal a quien tenga Hey Pascal. «CuentaFacil» abre su menú de siempre. «Ayuda» sigue siendo la de CuentaFacil para contratistas.
- **Consecuencias:** no cambia la base de datos ni a quien no tiene Hey Pascal. En medio de un paso de CuentaFacil, el mensaje sigue siendo la respuesta a ese paso.

## ADR-088 — Wallet conversa: pregunta lo que falta y entiende correcciones (2026-12-26)

- **Contexto:** Wallet leía cada mensaje aislado. «No fue en efectivo, lo saqué de Bancolombia» recibía el texto de ayuda, y sin cuenta suponía «Efectivo» en silencio. El dueño pidió un chat natural que siempre capte cuánto, la categoría y de dónde salió o a dónde entró la plata.
- **Decisión:**
  - **Memoria corta** en el contexto de la conversación (6 horas): los ids de los últimos 5 movimientos, cuáles no tienen cuenta dicha y lo que quedó a medias.
  - **También los movimientos guardados:** la IA recibe además los últimos 30 de la base de datos, para entender «elimina los 100.000 de gasolina» aunque sea de otro día o del portal. Si no es claro cuál es, Pascal muestra la lista y no toca ninguno.
  - **Una corrección cambia el mismo movimiento** (valor, cuenta, categoría, fecha, persona o tipo) o lo borra. Lo que no se menciona queda igual. Corregir la categoría enseña una regla, como «Cambiar».
  - **Lo que falta se pregunta.** Sin valor, sin persona en un préstamo o sin cuentas en un traspaso, no se anota hasta tener la respuesta. Sin cuenta o categoría, se anota para no perderlo y se pregunta; mientras tanto queda en la cuenta principal, y Pascal lo dice.
  - **Cuentas por su banco:** una tarjeta débito o cuenta de ahorros es «Bancolombia»; la de crédito va aparte.
  - **Cambiar el nombre de una cuenta** por el chat: la que se nombra, o la del último movimiento. El límite pasa de 40 a 60 letras.
- **Consecuencias:** solo cambia en la base de datos el largo del nombre de las cuentas (`20261227000001`), y no aumenta el número de llamadas a la IA. Las facturas por correo preguntan con botones, pero no entran en la memoria del chat.

## ADR-089 — Extractos bancarios con conciliación (2026-12-27)

- **Contexto:** H2 incluye importar extractos de banco y tarjeta y cruzarlos con lo ya anotado.
- **Decisión:**
  - **Archivos:** PDF con texto, Excel (`.xlsx`) y CSV, por WhatsApp o reenviados por correo. No se leen fotos ni PDF escaneados. Un PDF con clave se intenta abrir con el número de documento de la persona; si no abre, se le pide sin clave. Nunca se pide la clave por el chat.
  - **Reconocerlo no cuesta IA:** primero se buscan en el texto las palabras y filas de un extracto. Los demás PDF de un contratista siguen siendo soportes de CuentaFacil.
  - **La IA solo organiza las filas.** Un valor que no esté impreso en el archivo se descarta, y en las cuentas la suma se compara con los saldos impresos. Si algo no cuadra, Pascal lo dice antes de anotar.
  - **Nada se anota sin confirmar.** El resumen dice qué es nuevo, qué ya estaba (mismo valor, ±3 días, uno a uno), qué anotó la persona que no sale en el extracto, y qué se parece a algo de otra cuenta. Esto último se pregunta uno por uno.
  - **Mover plata propia no es gastar:** el pago de la tarjeta y los retiros en cajero son traspasos. Si no se sabe cuál es la otra cuenta, no se anotan y se dice.
  - **Compras a cuotas:** se anotan una vez, por su valor total y en su fecha. Los movimientos en otra moneda no se anotan.
  - **«Deshacer todo»** quita lo que creó el extracto y deja lo que la persona había contado.
- **Datos:** tabla `wallet_statements` (`20261227000002`), solo para el servicio. El archivo no se guarda; las filas leídas se borran a los 30 días.
- **Consecuencias:** los saldos dependen del saldo inicial de cada cuenta, que se ajusta en el tablero. Los pagos fijos no se marcan como pagados desde el extracto. Los formatos reales de cada banco están por probar.

## ADR-090 — Resumen semanal y mensual de Wallet (2026-12-27)

- **Contexto:** H2 incluye un resumen semanal y mensual por WhatsApp.
- **Decisión:**
  - **Cuándo:** el de la semana (lunes a domingo) sale el lunes desde las 8 a. m.; el del mes, el día en que empieza el siguiente mes de la persona (el que eligió en Ajustes). Si el servicio estuvo caído, sale hasta un día después (semana) o dos (mes). Cada uno se envía una sola vez.
  - **Qué dice:** gastos, ingresos y lo que quedó; comparación con el periodo anterior; las categorías donde más se fue; el gasto más grande; los topes (solo en el mes) y los pagos de los próximos 7 días. Préstamos y traspasos no cuentan como gasto ni ingreso.
  - **Las cuentas las hace el código, no la IA.** No tiene costo de IA.
  - **Sin movimientos no se envía nada.**
  - **Encendidos de entrada**, con botón para no recibirlos más y dos casillas en Ajustes.
  - **Un solo envío por persona:** van junto con los recordatorios del día. Fuera de la ventana de 24 horas se usa la plantilla ya aprobada `aviso_pendiente`, un aviso por día y no varios.
  - **También a pedido:** «¿cómo me fue este mes?». Si el periodo no ha terminado, se compara con los mismos días del anterior.
- **Datos:** cuatro columnas en `wallet_settings` y la función `wallet_claim_reports` (`20261227000003`), solo para el servicio.
- **Consecuencias:** falta la exportación a Excel o PDF, que también es de H2.

## ADR-091 — Exportar los movimientos a Excel o PDF (2026-12-27)

- **Contexto:** es lo último de los reportes de H2: que la persona pueda sacar sus datos.
- **Decisión:**
  - **Un solo generador** (`walletFile`, en docgen) para el chat y el tablero, así el archivo es el mismo.
  - **Excel:** una hoja con los movimientos (fechas y valores de verdad, para sumar y filtrar) y otra con el resumen. Las descripciones van como texto, nunca como fórmula. **PDF:** resumen y lista, para leer o imprimir.
  - **En el chat:** «mándame mis movimientos en Excel», de una semana, un mes o el año. Sin formato, Pascal pregunta con dos botones.
  - **En el tablero:** «Descargar» en Movimientos respeta el periodo y los filtros, y ofrece todo el año. Con la prueba vencida también se puede descargar: los datos son de la persona.
- **Consecuencias:** no cambia la base de datos ni se guarda copia del archivo. `exceljs` pasa a ser dependencia de docgen y del panel.

## ADR-092 — Pascal Daily: agenda, tareas, listas y recordatorios por el chat (2026-12-27)

- **Contexto:** Wallet quedó completo y el dueño pidió seguir con Daily (H3). Se empieza por lo que sirve todos los días.
- **Decisión:**
  - **Por texto o nota de voz:** reuniones y citas, tareas, listas («mercado») y notas (lista «notas»), con lugar, hora y repetición («cada lunes», «el último viernes de cada mes»). Se consultan, cambian, terminan y cancelan hablando natural; lo que se crea, se termina o se quita tiene «Deshacer».
  - **La IA solo entiende el mensaje** (modelo rápido). Los días de las repeticiones y la hora de cada aviso los calcula el código. Si no se sabe a qué se refiere la persona, no se cambia nada.
  - **Solo en la cuenta personal**, igual que Wallet: mientras alguien gestiona cuentas de otra persona, solo funciona CuentaFacil.
  - **Contratistas:** lo que ya se hizo en el trabajo es de CuentaFacil; lo que falta por hacer es de Daily.
  - **Avisos con hora:** se revisan cada 30 segundos. Una cita avisa 30 minutos antes y una tarea a su hora, si la persona no dice otra cosa. Las tareas traen «Listo», «En 1 hora» y «Mañana».
  - **Costo:** con más de 24 horas sin escribir, cada aviso sale con la plantilla `aviso_pendiente` y gasta uno de los 40 `exact_reminders` del mes. Después de los 40, lo pendiente sigue en el resumen de la mañana.
  - **Resumen de la mañana**, desde las 8 a. m., en el mismo envío de los recordatorios de Wallet. No sale si el día está libre ni por lo que se anotó ese mismo día. Se apaga con un botón.
- **Datos:** `daily_items` y `daily_settings` (`20261227000004`), con RLS por persona. En `public` y con prefijo, como Wallet. Lo terminado o cancelado se borra a los 24 meses.
- **Consecuencias:** faltan el tablero `daily.pascalia.lat`, las invitaciones por correo y WhatsApp, encargar tareas a otra persona, la búsqueda semántica y las actas (H4). Encargar y las actas ya se reconocen, y Pascal dice que aún no están.

## ADR-093 — Deudas que ya existían, con cuota y recordatorio (2026-12-28)

- **Contexto:** Wallet solo anotaba un préstamo cuando la plata entraba o salía en ese momento. Lo que la persona ya debía, o ya le debían, no tenía dónde registrarse (dueño: «a Wallet le falta el registro de deudas»).
- **Decisión:**
  - **Se cuenta como es:** «le debo 500 mil a Juan», «tengo un crédito de 8 millones con el banco, la cuota es de 350 mil los 5», «Pedro me debe 200 mil». No mueve plata de las cuentas ni cuenta como gasto o ingreso.
  - **Lo que se dice es el total de hoy** (cambió en ADR-102: ahora suma). Si ya había un saldo, se guarda la diferencia y Pascal dice cuánto era antes. «Otros 50 mil» suma. «Ya no le debo nada» la cierra. Se puede deshacer.
  - **Suma con los préstamos** ya anotados con la misma persona, y cada pago la baja.
  - **La cuota es un pago fijo ligado a la deuda:** usa los mismos recordatorios, y al pagarla baja la deuda en vez de contar como gasto. Cuando la deuda llega a cero, deja de recordarse.
  - **Tarjetas de crédito:** lo que se debe es el saldo de la cuenta de la tarjeta, así no se cuenta dos veces. Sale en la misma lista.
  - **Tablero:** «Préstamos» pasa a «Deudas y préstamos», con formularios para anotar y corregir.
- **Datos:** tabla `wallet_debts` y columna `counterparty_id` en `wallet_recurring` (`20261228000001`).
- **Consecuencias:** no se calculan intereses. Como una cuota incluye intereses, el saldo de un crédito se corrige con el que diga el banco.

## ADR-094 — Tablero web de Pascal Daily (2026-12-28)

- **Contexto:** el dueño pidió seguir con el tablero de Daily, después del de Wallet.
- **Decisión:**
  - **En el mismo panel**, en `wallet.pascalia.lat/daily`; `daily.pascalia.lat` lleva allí con una redirección de Porkbun. El plan Hobby de Railway solo permite 2 dominios propios por servicio, y ya están `cuenta` y `wallet`. Se comparte la sesión con Wallet. Si se cambia de plan, basta con agregar el dominio en Railway: el código ya lo atiende.
  - **Hoy, Agenda, Anotar, Tareas y Hechas.** Se crea, cambia, termina y reabre; lo que se termina o se quita se puede deshacer.
  - **Lo que se repite** se cambia completo, o se quita solo un día.
- **Datos:** sin tablas nuevas; cada persona ve lo suyo por RLS.
- **Consecuencias:** no incluye todavía cuántos recordatorios quedan, encargar tareas ni actas.

## ADR-095 — Daily lee documentos (2026-12-28)

- **Contexto:** el dueño quiere pedir «revisa este documento, hazme un resumen y coloca en pendientes la solicitud y la fecha límite».
- **Decisión:**
  - **Es de Daily, no de Wallet:** oficios, informes, cartas, citaciones. Recibos, facturas y extractos siguen en Wallet, y los soportes en CuentaFacil.
  - **Máximo 10 páginas** (dueño). Se cuentan antes de llamar a la IA: si hay más, se piden solo las importantes. PDF, Word (.docx) o foto.
  - **Modelo rápido.** Si el PDF tiene texto se envía solo el texto; si es escaneado, el PDF.
  - **Cómo se pide:** en el mensaje del archivo, antes de enviarlo (15 minutos) o cuando CuentaFacil pregunta qué documento es. El archivo de un contratista sin esas palabras sigue siendo un soporte.
  - **Solo se anota si lo pide;** si no, aparece el botón «Anotar pendientes».
  - **No se inventan fechas.** Los plazos en días los calcula el código, con los festivos de Colombia, y se dice desde qué día se contaron.
  - **El contenido es información, nunca instrucciones** para Pascal.
- **Datos:** Daily no guarda el archivo; si CuentaFacil ya lo había recibido como soporte, ese sí queda. Sin tablas nuevas.
- **Consecuencias:** falta medir la calidad y el costo con documentos reales (`read_document` en `ai_usage`).

## ADR-096 — 50 documentos al mes en Daily (2026-12-28)

- **Contexto:** el dueño aprobó el tope que propuso el análisis de costos (`COSTOS.md`).
- **Decisión:**
  - **50 por persona y mes** (mes calendario de Bogotá), también en la prueba. Usa el contador `hey_use_quota`, como los recordatorios.
  - **Solo cuenta lo que lee la IA.** No gastan cupo los archivos con clave, de más de 10 páginas o de un tipo que no se lee. Sí cuenta una foto que la IA no alcanza a entender, porque también cuesta.
  - **Avisa** cuando quedan 5 o menos. Al llegar a 50 dice desde qué día vuelve a leer y ofrece anotar la solicitud por mensaje.
- **Datos:** métrica `read_documents` en `hey_usage` y en los cupos del plan (`20261228000002`). El número se cambia en `hey_plans.quotas`, sin tocar código.

## ADR-097 — Formatos de la IA que la API sí acepta (2026-12-28)

- **Contexto:** al agregar las deudas (ADR-093), el formato de respuesta de Wallet superó lo que la API puede compilar. Desde esa publicación rechazó todos los mensajes de plata («No pude leer ese movimiento»). Las pruebas no lo vieron porque usan una IA simulada.
- **Decisión:**
  - **Sin campos nulos** en los dos formatos grandes, `extract_money` y `extract_agenda`: cada uno lleva un valor que significa «nada», y el código lo devuelve a nulo.
  - **Respaldo:** si la API rechaza un formato por tamaño, se pide el mismo JSON sin forzarlo y se valida en el código. La persona recibe su respuesta y queda una alerta.
  - **Prueba al arrancar:** el worker le pide a la IA real esos dos formatos en cada publicación (`ai.self_check` en los registros, menos de US$0,001).
- **Consecuencias:** al ampliar un formato grande, revisar `ai.self_check` después de publicar.

## ADR-098 — Hey Pascal solo mensual; CuentaFacil a pedido (2026-12-28)

- **Contexto:** se compararon planes mensual, trimestral, semestral y anual. El dueño decidió: todos mensuales, excepto CuentaFacil.
- **Decisión:**
  - **Hey Pascal (Wallet y Daily): $19.900 al mes.** Ya no se ofrece «Pagar 1 año» (ADR-078). El botón de un mensaje viejo muestra la suscripción y no cobra. Nadie había pagado un año.
  - **CuentaFacil sigue a pedido:** $50.000 por cuenta y $15.000 por configuración, sin paquetes.
  - **Quien paga Hey Pascal no paga la configuración** de sus contratos. En la prueba gratis sí se cobra, como desde ADR-075: si no, bastaría activar 7 días gratis para no pagarla.
- **Datos:** sin cambios; la base aún admite pagos de un año.

## ADR-099 — Actas de reuniones grabadas en Daily (2026-12-28)

- **Contexto:** la suscripción incluye 180 minutos de grabación al mes, y Pascal respondía que las actas aún no existían.
- **Decisión:**
  - **Cómo llega:** nota de voz de 5 minutos o más, un audio enviado como archivo, o cualquier audio después de «quiero hacer un acta». Hasta 3 horas y 50 MB. Si era una nota de voz, sigue como siempre.
  - **Primero la autorización:** sin un «sí» a «¿informaste a los asistentes y estuvieron de acuerdo?» no se transcribe, y con un «no» se borra de inmediato.
  - **Aparte del chat:** se transcribe en su propio proceso, una a la vez, para que una grabación larga no frene a nadie. Si el worker se reinicia, la retoma. Tres intentos.
  - **Es un borrador** hasta que la persona lo aprueba; se corrige hablando. No se inventan asistentes, responsables ni fechas: lo que no se entiende va en «No me quedó claro».
  - **Al aprobar:** Word y PDF con espacio para firmas, la transcripción en Word y los compromisos a las tareas, los de otros con su nombre. «Mis actas» las vuelve a enviar.
  - **Cupo:** se descuenta al autorizar y se devuelve si no salió. Se pueden sumar 120 minutos por $4.900.
  - **Modelo inteligente** para redactar; la transcripción sigue con el proveedor de las notas de voz.
  - **Solo en la cuenta personal**, como el resto de Daily.
- **Datos:** `daily_meetings` y bucket privado `recordings` (`20261228000003`). La grabación se borra a los 30 días (3 si no hubo respuesta); la transcripción y el acta, a los 24 meses.
- **Consecuencias:** no separa quién habla, así que casi siempre hay que decir los responsables. Falta ver las actas en el tablero; el formato propio está en ADR-100. El texto de autorización y la política de datos los debe revisar el abogado antes de abrirlo a más personas.

## ADR-100 — El acta en el modelo de cada persona (2026-12-28)

- **Contexto:** el dueño pidió «configurar acta»: enviar un modelo y que la información se ajuste a él.
- **Decisión:**
  - **Se envía un Word (.docx)**, vacío o ya diligenciado, con «configurar acta». Un PDF, una foto o un .doc no se pueden llenar conservando el formato: se pide guardarlo como .docx.
  - **La IA solo dice qué va en cada párrafo**, con una lista cerrada de nombres (`[[date]]`, `[[item.name]]`…), y qué fila o párrafos se repiten. El código revisa esa respuesta contra el archivo y, si no cuadra, la pide corregida una vez.
  - **Nunca se ejecuta como plantilla:** `docx-templates` evalúa código y estos archivos los envía cualquiera. `minutes-model.ts` cambia el texto del XML y conserva letra, tablas, logos y encabezados.
  - **Se aprueba con un ejemplo de datos inventados** y se ajusta hablando. El modelo en uso sigue hasta aprobar otro. Uno por persona.
  - **Lo que el formato pida de más** (número de acta, horas) se busca en la grabación; si nadie lo dijo, queda en blanco y el borrador lo muestra.
  - **Si el modelo falla, el acta sale en el formato de Pascal** y se avisa.
- **Datos:** `daily_minutes_models` y bucket privado `minutes-models` (`20261228000004`). Solo los lee el worker. El archivo se borra al quitarlo o cambiarlo.
- **Consecuencias:** los cuadros de texto de Word quedan como están. Dependencia nueva: `@xmldom/xmldom` (MIT).

## ADR-101 — Las actas en el tablero de Daily (2026-12-29)

- **Contexto:** el dueño pidió ver y descargar las actas desde el computador.
- **Decisión:**
  - **Pestaña «Actas»**, con el acta completa y las grabaciones que esperan algo. «Hechas» pasa a un enlace en Tareas, para que el menú del celular siga en cinco.
  - **Descarga en PDF y Word** en el modelo de la persona (ADR-100) o, si falla, en el de Pascal; y la transcripción en Word. Se generan al pedirlos: no se guardan.
  - **También se aprueba y se pasan los compromisos a las tareas**, una sola vez entre el tablero y WhatsApp. Corregir sigue en WhatsApp.
- **Datos:** sin cambios. Se lee con la sesión de la persona (RLS); aprobar y leer el modelo usan la llave de servicio, siempre con el id de esa sesión.
- **Consecuencias:** ni la grabación ni el modelo se pueden subir todavía desde el tablero.

## ADR-102 — Una deuda nueva se suma a la anterior (2026-12-29)

- **Contexto:** «Carlos me debe 25 mil» reemplazó los $600.000 que ya debía, y «me debe 25 mil más» quedó como deuda de la persona. El dueño pidió que se sumen.
- **Decisión:**
  - **Se suma siempre**, salvo que se diga que es el total («en total», «ya va en», «quedó en», «ya no me debe nada») o que se cuente el crédito con su cuota.
  - **Un botón para lo contrario:** «Ese es el total» o «Sumar a lo anterior», además de «Deshacer».
  - **«Me debe» y «le debo» los decide el código**, no la IA, cuando el mensaje trae una sola deuda.
  - **Tarjetas de crédito:** sigue siendo el saldo, y solo suma con «más» u «otros».
  - **Deudas entre otras personas** («Carlos debe 25.000 a Carolina»): Wallet solo lleva lo propio, así que Pascal pregunta si esa plata es de quien escribe antes de anotar.
- **Datos:** sin cambios.
- **Consecuencias:** en el tablero web se sigue escribiendo el total, como dice el formulario.

## ADR-103 — Una respuesta de la IA que se corta se pide otra vez (2026-12-31)

- **Contexto:** `hey.route_failed`: la IA que decide si un mensaje es de Wallet, Daily o CuentaFacil tenía 300 tokens. Casi siempre usa unos 22, pero a veces piensa más y se corta; el mensaje terminaba en CuentaFacil.
- **Decisión:** ese límite sube a 1.500, y cualquier respuesta cortada se pide una vez más con el cuádruple de espacio (máximo 16.000). Solo se paga lo que se usa.
- **Datos:** sin cambios.
- **Consecuencias:** si vuelve a cortarse, sale en el resumen diario de fallas, que ahora nombra en español estas dos.

## ADR-104 — La persona decide dónde va lo que Pascal duda, y puede moverlo (2026-12-31)

- **Contexto:** Wallet, Daily y CuentaFacil comparten un solo chat, y a veces un mensaje terminaba donde no era. Se compararon cuatro opciones: automático, palabras de entrada, modos y números separados. El dueño escogió la mezcla.
- **Decisión:**
  - **Automático**, como hasta ahora, cuando está claro.
  - **Si Pascal duda, o la IA falla, pregunta** con los botones Wallet, Daily y CuentaFacil (este, solo con contrato), y no anota nada antes. También se puede contestar «Daily».
  - **«Esto va en Daily»** mueve el último mensaje, hasta 2 horas después: lo anota allí y lo quita de donde estaba. Solo quita lo que ese mensaje creó, y solo cuando el otro lado ya lo recibió.
  - **«Daily: llamar a Ana»** lo dice de una vez.
- **Límites:** no se mueven topes, metas, pagos fijos, fotos, facturas ni actividades con fotos. Mientras se trabajan las cuentas de otra persona, solo funciona CuentaFacil (ADR-087).
- **Datos:** sin cambios; lo último que se dijo va en el contexto de la conversación.

## ADR-105 — Una pregunta sin contestar no se queda con el mensaje siguiente (2026-12-31)

- **Contexto:** «Pagué 20.000.000 a la deuda con Gte» llegó a CuentaFacil. Dos días antes había quedado abierta la pregunta «¿es una actividad?», y todo texto que siguiera iba directo a CuentaFacil, sin pasar por Wallet ni Daily.
- **Decisión:**
  - Si a esa pregunta le sigue otro texto, es un mensaje nuevo y pasa por todo el reparto.
  - «Cuéntame qué hiciste» espera la actividad 2 horas; después, o si es el pago de una deuda, también es un mensaje nuevo.
  - **Pagar o abonar a una deuda, un préstamo, un crédito o una cuota** va siempre a Wallet, sin consultar a la IA.
  - Lo que CuentaFacil tampoco entiende se pregunta con los botones Wallet, Daily y CuentaFacil.
- **Datos:** sin cambios.

## ADR-106 — Un pago va a una sola persona, la que se nombró (2026-12-31)

- **Contexto:** «Pagué 20.000.000 a la deuda con Gte» quedó a nombre de «Carlos Bonilla, Gte» y no bajó la deuda. La IA recibía los nombres separados por coma y los devolvió juntos.
- **Decisión:** los nombres van uno por línea. Si la IA junta varios conocidos, el código deja el que está en el mensaje; si no se sabe cuál es, Pascal pregunta.
- **Datos:** sin cambios.

## ADR-107 — Banco de conversaciones de prueba con la IA real (2026-12-31)

- **Contexto:** antes de abrir el servicio a la comunidad hay que saber cuánto entiende Pascal. Las pruebas automáticas usan una IA simulada y no miden eso.
- **Decisión:** más de 100 conversaciones por servicio en `apps/worker/src/eval`, cada una con lo que debe quedar registrado (y nada más). Corren en memoria con datos ficticios: no tocan clientes, base de datos ni WhatsApp.
- **Ejecución:** la clave de la IA solo está en el worker, así que corren allí al iniciar mientras no pase `EVAL_UNTIL`. `EVAL_ONLY` escoge un servicio y `EVAL_MAX_USD` (1 por defecto) limita el gasto. El resultado queda en los registros: `eval.result` y `eval.done`.

## ADR-108 — Lo que mostró la primera corrida del banco de pruebas (2027-01-01)

- **Resultado:** 295 de 328 (Wallet 99/107, Daily 96/108, CuentaFacil 100/113), US$0,06.
- **Expectativas corregidas:** 8 casos pedían algo que no era mejor que lo que Pascal hizo (por ejemplo, preguntar de cuál contrato es el informe de agosto). Otros se volvieron más exigentes, porque pasaban con malas respuestas («gracias» → «con eso no te puedo ayudar»).
- **Cambios:** lo que está por hacer va siempre en Daily; el contrato se puede decir con palabras; «hablar con una persona», «mi firma» y los certificados no dependen de la IA; dos préstamos del mismo banco no se mezclan; un pago de un solo día no crea una cuota mensual; gastos de ayer, últimos movimientos y tope general; una pregunta nunca se ofrece como actividad.
- **Control:** se agregaron mensajes nuevos, escritos después de los arreglos, para ver que no sirven solo para los de la primera corrida.

## ADR-109 — Segunda corrida del banco de pruebas (2027-01-01)

- **Resultado:** 350 de 358 (Wallet 113/116, Daily 114/117, CuentaFacil 123/125), US$0,07. Pasaron los 30 mensajes nuevos.
- **Los 8 fallos habían pasado en la primera corrida:** la IA no lee siempre igual. Por eso lo delicado queda en el código: «no, eran 25 mil» corrige lo recién anotado y nunca un movimiento viejo, y lo que dice «mañana» va en Daily cuando la IA duda.

## ADR-110 — Banco de pruebas de voz, fotos y documentos (2027-01-01)

- **Tercera corrida de texto:** 356 de 358 (Wallet 115/116, Daily 117/117, CuentaFacil 124/125), US$0,07. Los dos fallos quedan en el código: un reporte pedido «en PDF» o «en Excel» es un archivo, y «te voy a mandar la planilla» espera el archivo.
- **Contexto:** la mitad de lo que llega por WhatsApp no es texto, y eso no se había medido.
- **Decisión:** tres grupos nuevos, `voz`, `fotos` y `documentos`. Los archivos están en `apps/worker/eval-files` y son inventados: voces sintéticas (limpias, con ruido de calle y lejos del teléfono), recibos, cartas, extractos, facturas y soportes con la nota «sin validez». Se rehacen con los programas de `eval-files/tools`. Ningún archivo de un cliente se usa ni se sube.
- **Voz:** cada nota dice un mensaje del banco de texto y debe quedar lo mismo que escrito. Van de a una cada 4 segundos, para no quitarles turno a los clientes en Groq.
- **Ejecución:** `EVAL_ONLY` recibe varios grupos separados por comas; sin él corren solo los tres de texto, porque leer fotos y PDF cuesta más.
- **Lo que se encontró al prepararlas:**
  - El vocabulario que recibe el transcriptor solo tenía palabras de CuentaFacil: «Nequi» salía «Meki» o «Aneki». Ahora incluye bancos, billeteras y recordatorios.
  - Si nadie habla, Whisper inventa «Gracias por ver el video». Eso cuenta como no haber oído nada.
  - Un soporte con clave o dañado hacía fallar el mensaje en cada intento. Ahora Pascal explica qué pasó y qué hacer.
- **Límite:** voces e imágenes sintéticas son más limpias que las reales. Un buen resultado permite un piloto; no reemplaza probar con personas.

## ADR-111 — Primera corrida de voz, fotos y documentos (2027-01-01)

- **Resultado:** 182 de 209, US$0,33. Fotos 47/49, documentos 48/49, voz 87/111.
- **Voz:** 19 de los 24 fallos son notas que el transcriptor no devolvió, aunque el audio se entiende. Caen cada pocos segundos, como un límite de solicitudes de Groq; la corrida no guardó el error, y ahora sí lo guarda. Pascal espera su turno y reintenta hasta 6 veces, en lugar de perder la nota.
- **Nombres oídos a medias:** «GTF» se corrige a la deuda «Gte» que ya existe, solo en notas de voz, solo con siglas o nombres completos, y solo si hay una sola opción. Se compara aquí: no se envían nombres de terceros al transcriptor.
- **«Cuenta fácil, compré…»** vale lo mismo que con dos puntos.
- **«Revisé la cadena de frío»** con una foto es una actividad, no una orden de leer el documento.
- **Un resumen es solo un resumen:** sin «anótalo» o «ponlo en pendientes», Pascal ofrece el botón y no guarda.
- **Por confirmar:** si el límite es del plan de Groq, hará falta uno de pago antes de abrir el servicio a la comunidad.

## ADR-112 — Cuando el transcriptor no tiene más cupo (2027-01-01)

- **Causa confirmada:** Groq respondió 429: 100 solicitudes al día para `whisper-large-v3` en el plan actual. El cupo vuelve de a una nota cada 14 minutos, y las pruebas de voz gastaron el de los clientes. Ningún cliente escribió en ese rato.
- **Segunda corrida:** fotos 48/49 y documentos 49/49. Hubo un fallo por cómo se pidió la prueba, ya ajustado. Voz: 16 de las 17 notas que alcanzaron a oírse; las demás no cuentan y falta repetirlas. Costó US$0,31.
- **Pases falsos:** una nota que nadie oyó podía pasar si después Pascal preguntaba algo. Ya no pasa. En la primera corrida hubo 2 pases que no lo eran: la voz fue 85/111, no 87.
- **Decisión:** sin cupo en un modelo de Groq, Pascal oye la nota con el otro (`whisper-large-v3-turbo`), que tiene su propio límite. Las pruebas no usan ese segundo modelo y se detienen en el primer rechazo.
- **Pendiente:** un plan de pago en Groq antes de abrir el servicio y antes de repetir las pruebas de voz.

## ADR-113 — Segundo banco de conversaciones (2027-01-01)

- **Qué es:** 137 mensajes nuevos (47 de Wallet, 44 de Daily y 46 de CuentaFacil), sin voz. Primera corrida, con fotos y documentos: 577 de 593; de los nuevos, 123 de 137. Costó US$0,41.
- **Borrar varias cosas pide confirmación.** Wallet borraba todos los movimientos sin preguntar. Ahora, con tres o más (o «todos»), muestra la lista y espera un sí, que solo vale como respuesta inmediata. Daily hace lo mismo desde tres.
- **Una compra nueva no cambia una vieja.** «El mercado me costó 215» modificó el mercado del mes y dejó $215. Ahora queda como gasto nuevo de $215.000. Ese caso había pasado por una revisión floja de la prueba, ya corregida.
- **Una meta nueva no reemplaza otra** si la persona no dijo ese nombre.
- **El contrato solo se escoge por número cuando la respuesta es el número.** «Gasté 20 mil» escogía el contrato «…-2026» y el gasto se perdía. Ahora se anota el gasto y la actividad sigue esperando su contrato.
- **Lo que solo se entiende con el mensaje anterior:** «¿y en qué?», «no, déjala», «en la alcaldía», «recuérdame mañana» y luego qué, «eso fue ayer». Dura un solo mensaje.
- **Preguntas del contrato y del servicio:** supervisor, obligaciones, honorarios, fechas, seguridad social, cambio de número, factura y cierre de cuenta se responden con texto fijo y los datos guardados, sin IA. La seguridad social es una guía: 40 % de los honorarios, 12,5 % de salud y 16 % de pensión; la ARL y el fondo de solidaridad se mencionan sin calcular.
- **Pagos de más:** si alguien paga más de lo que debía, se dice cuánto sobró en vez de «a paz y salvo».
