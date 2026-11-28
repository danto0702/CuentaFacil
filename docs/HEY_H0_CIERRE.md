# Hey Pascal · Cierre de la fase H0 (base)

28 de noviembre de 2026 · Rama `claude/confident-heisenberg-5y4i14`, sobre `claude/fase-1a` · Plan: `docs/PLAN_HEY_PASCAL.md`

**Nada de esto cambia producción.**
- La migración no está aplicada.
- Todo depende de `system_settings.hey_pascal.enabled`, que queda en `false`.
- La rama que despliega Railway sigue siendo `claude/fase-1a`.

## Qué quedó hecho

| Pieza | Dónde | Pruebas |
|---|---|---|
| **Audios largos:** tramos de 10 minutos con ffmpeg y unión sin palabras repetidas (ADR-071) | `apps/worker/src/ai/chunked-stt.ts`; `ffmpeg` agregado a `apps/worker/Dockerfile` | `apps/worker/test/chunked-stt.test.ts` (7) |
| **Esquema Hey Pascal:** plan $19.900 con cupos, suscripción por persona, prueba de 7 días una sola vez, pagos (mes, año, paquete de 120 min), cupos mensuales, cuenta única (ADR-072) | `supabase/migrations/20261128000001_hey_pascal_core.sql` | `supabase/tests/hey_pascal.test.sql` |
| **Configuración de CuentaFacil en $0 con Hey Pascal pagado;** durante la prueba se cobra; si paga después, el cobro pendiente se libera | `packages/conversation/src/hey.ts` (`waiveSetupsForHey`), `orchestrator.ts`, función SQL `hey_settle_payment` | `packages/conversation/test/hey.test.ts` (4) y la prueba SQL |
| **Enrutador de servicios:** menú de Hey Pascal, «mi suscripción», prueba de 7 días, respuesta fija fuera de alcance (política de Meta), elección después del consentimiento; CuentaFacil intacto para contratistas, gestores y flujos en curso (ADR-073) | `packages/conversation/src/hey.ts` (`HeyPascal`), `AI.routeMessage` (`claude-ai.ts` con Haiku, `fakes.ts` por palabras clave) | `packages/conversation/test/hey.test.ts` (8) |
| **Puertos y stores:** `getHeySettings`, `getHeyState` y `startHeyTrial` en el store de memoria y en el de Supabase | `ports.ts`, `memory-store.ts`, `supabase-store.ts` | Las conversaciones grabadas |
| **Impeccable** instalado para diseñar los tableros | `.claude/skills/impeccable`, `.claude/agents/impeccable-*.md` | — |
| **Borradores legales:** términos 2.0 y política 1.4, con preguntas para el abogado | `docs/legal/CAMBIOS_v2.0_HEY_PASCAL.md` | — |
| **Sesión única** entre `pascalia.lat` y los subdominios, probada en local | `docs/PLAN_HEY_PASCAL.md` §6.5 | Prueba con Chromium |

**Estado de las pruebas al cierre:** lint sin errores, tipos sin errores, 278 pruebas unitarias y de conversación en verde (62 + 124 + 31 + 61) y todas las pruebas de base de datos en verde.

## Lo que necesito de ti

1. **Subir la rama.** El filtro de permisos bloqueó el push a `danto0702/CuentaFacil`. Autorízalo y la subo.
2. **Aplicar la migración** `20261128000001_hey_pascal_core.sql` en el Supabase de producción. Cambia el esquema, así que espero tu autorización. Es segura: solo agrega tablas, funciones y un método de cobro, y deja Hey Pascal apagado.
3. **Abogado:** revisar `docs/legal/CAMBIOS_v2.0_HEY_PASCAL.md`.
4. **Meta:** pedir el nombre visible «Hey Pascal de PascalIA» en el administrador de WhatsApp. Solo tú puedes hacerlo.
5. **Prueba de audio:** enviarle a Pascal notas de voz de 10, 30 y 60 minutos para medir su tamaño real.

## Lo que pasa a la fase H1

- Cobro de la suscripción: enlace de Wompi, transferencia, código en efectivo y débito automático opcional. Hoy «mi suscripción» manda a *soporte* para pagar.
- Wallet núcleo, con los tableros `hey.pascalia.lat` y `wallet.pascalia.lat` diseñados con Impeccable.
- Vinculación de la cuenta única con Pascal Sign y PascalPDF (en `pascalia-web`), y prueba de la sesión única en producción.
- **No encender `hey_pascal.enabled` en producción antes de H1:** Wallet y Daily solo dirían «en preparación».
