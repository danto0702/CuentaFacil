# Costos y precio de los servicios (2026-12-28)

Lo **medido** sale de producción (`ai_usage`, `messages`) y de la factura de Railway. Lo **estimado** está marcado. TRM usada: COP 3.500 (la del 27 de diciembre fue 3.386,60; el margen extra cubre una subida).

## 1. Costo de atender

| Servicio | Costo | De dónde sale |
|---|--:|---|
| Configurar un contrato | US$0,24 ≈ COP 840 | Medido: 10 contratos leídos, más la escritura en caché que el registro no suma |
| Una cuenta de cobro | US$0,15 medido; uso US$0,30 ≈ COP 1.050 | IA US$0,075 y unos 88 mensajes US$0,07, en 25 cuentas entregadas. Se duplica por prudencia |
| Hey Pascal, uso medio al mes | US$0,41 ≈ COP 1.435 | Estimado (abajo) |
| Hey Pascal, uso alto al mes | US$2,20 ≈ COP 7.700 | Estimado (abajo) |
| Leer un documento de 10 páginas (Daily, Haiku) | US$0,0015 con texto; US$0,004 escaneado ≈ COP 5 a 15 | Estimado por tokens; falta medirlo |

### Hey Pascal por persona al mes (estimado)

| | Medio | Alto |
|---|--:|--:|
| Mensajes de WhatsApp (120 / 400) | US$0,10 | US$0,32 |
| Entender mensajes (90 / 300) | US$0,06 | US$0,19 |
| Notas de voz en Groq (15 / 60 min) | US$0,03 | US$0,11 |
| Recibos (15 / 40) | US$0,09 | US$0,24 |
| Extractos (2 / 4 largos) | US$0,10 | US$0,40 |
| Documentos (5 / 50) | US$0,02 | US$0,18 |
| Avisos con plantilla (20 / 40) | US$0,02 | US$0,03 |
| Grabaciones de 180 min y 4 actas (aún no existe) | — | US$0,73 |
| **Total** | **US$0,41** | **US$2,20** |

## 2. Costo fijo

| | Al mes |
|---|--:|
| Supabase Pro (precio de lista) | US$25 |
| Railway (proyección del periodo; la cuenta tiene 6 proyectos) | US$13 |
| Resend (plan gratis, hasta 3.000 correos) | US$0 |
| **Total** | **US$38 ≈ COP 133.000** |

No incluye tu tiempo, publicidad, contador, dominio ni las herramientas de desarrollo.

## 3. Lo que queda de cada venta

Precio con IVA incluido. Wompi: 2,65 % + $700 + IVA.

| Servicio | Precio | Sin IVA | Wompi | Costo | Te queda | Margen |
|---|--:|--:|--:|--:|--:|--:|
| Configuración | 15.000 | 12.605 | 1.306 | 840 | **10.459** | 83 % |
| Cuenta de cobro | 50.000 | 42.017 | 2.410 | 1.050 | **38.557** | 92 % |
| Hey Pascal, uso medio | 19.900 | 16.723 | 1.461 | 1.435 | **13.827** | 83 % |
| Hey Pascal, uso alto | 19.900 | 16.723 | 1.461 | 7.700 | **7.562** | 45 % |
| Hey Pascal anual, uso medio | 199.000 | 167.227 | 7.108 | 17.220 | **142.898** | 85 % |

El margen se calcula sobre el precio sin IVA, antes de costos fijos, tu tiempo, renta e ICA.

### Hey Pascal con otros precios

| Precio al mes | Te queda, uso medio | Te queda, uso alto |
|--:|--:|--:|
| 9.900 | 5.739 | **−526** |
| 14.900 | 9.783 | 3.518 |
| **19.900** | **13.827** | **7.562** |
| 24.900 | 17.871 | 11.606 |

## 4. Punto de equilibrio

Los costos fijos se cubren con **4 cuentas de cobro al mes**, o con **10 suscripciones** de Hey Pascal de uso medio.

El costo que más pesa es el **soporte**: con la hora a COP 20.000 (supuesto), 15 minutos de ayuda cuestan 5.000, más que toda la tecnología de un mes. Con 40 minutos al mes, una suscripción de uso medio ya casi no deja nada.

## 5. Recomendación

1. **CuentaFacil: mantener $50.000 por cuenta y $15.000 por configuración.** El costo no obliga a cambiar; el precio lo define lo que el contratista ahorra.
2. **Hey Pascal: mantener $19.900 al mes y $199.000 al año.** No bajar de $14.900: a $9.900 se pierde plata con quien más lo usa.
3. **Leer documentos: incluirlo, con 50 al mes.** Cuesta máximo unos COP 700 por persona. Los dos límites, 10 páginas y 50 al mes, están programados (ADR-095 y ADR-096).
4. **Configuración gratis para quien pague Hey Pascal:** se sostiene; cuesta COP 840.
5. **Revisar el precio con 20 a 30 personas pagando,** con el uso real y el tiempo de soporte.

## 6. Por confirmar

- Tarifas de Meta para Colombia (utilidad y servicio US$0,0008; marketing US$0,0125): vienen de terceros.
- Wompi anunció QR al 1 % + IVA. Si aplica a los cobros en línea, una cuenta de $50.000 pagaría 595 en vez de 2.410.
- El IVA depende de tu régimen tributario: confírmalo con tu contador.
- El plan de octubre calculaba ≈ 36 % de margen para Hey Pascal. Subió porque la voz va por Groq y Haiku 5.5 es más barato.

Fuentes: [Meta en Colombia (srileo)](https://srileo.com/tools/whatsapp-api-pricing-calculator/colombia/), [Wompi (Bancolombia)](https://www.bancolombia.com/negocios/productos/recaudos/datafono), [Wompi QR](https://cambiocolombia.com/peso-a-peso-paso-a-paso/articulo/2026/9/wompi-amplia-los-pagos-sin-contacto-y-baja-al-uno-por-ciento-la-tarifa-de-los-pagos-con-qr), [TRM](https://www.teleantioquia.co/noticias/dolar-hoy-en-colombia-trm-del-27-de-diciembre-636067), [Claude](https://klymentiev.com/blog/claude-api-pricing), [Groq](https://groq.com/pricing), [Supabase](https://supabase.com/pricing), [Resend](https://resend.com/pricing).
