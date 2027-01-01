# Propuestas de logo PascalIA (25 dic 2026)

Pedido del dueño: rehacer el logo de la marca. Son propuestas: el kit de marca y la web siguen con el logo actual hasta que elija una.

- `comparacion.png`: el logo de hoy junto a las propuestas A, B y C.
- `comparacion-2.png`: tres alternativas más, D, E y F (pedidas por el dueño el mismo día).
- `A/` La flor-red, afinada · `B/` La flor Pascalina · `C/` La P que florece · `D/` El triángulo de Pascal · `E/` La flor que conversa · `F/` La IA que florece: SVG horizontal, blanco, una tinta y símbolo.
- `comparacion-3.png`: el logo actual mejor estilizado, en tres versiones (`actual-1/` fiel, `actual-2/` más ligera, `actual-3/` con volumen). El dueño prefirió conservar el logo actual. Cada carpeta trae `simbolo-pequeno.svg`, simplificado para 32 px o menos. Se generan con `fuente/actual.py`.
- `comparacion-4.png`: tres versiones más del logo actual (`actual-4/` en línea, `actual-5/` con transparencias, `actual-6/` con la red en grafito). `las-seis.png` las reúne todas.
- `comparacion-5.png`: versiones simples, fáciles de replicar, como pidió el dueño (`simple-7/` seis pétalos, `simple-8/` flor y punto, `simple-9/` siete círculos). Solo círculos y arcos, sin máscaras. Se generan con `fuente/simple.py`.
- `comparacion-6.png`: tres versiones simples más (`simple-10/` tres pétalos, `simple-11/` sello, `simple-12/` un pétalo distinto). `simples.png` reúne las seis simples.
- `comparacion-7.png`: tres versiones más parecidas al original y con acabado más profesional, pedidas el 26 dic (`pro-13/` calada, `pro-14/` que brota, `pro-15/` en dos capas). Se generan con `fuente/pro.py`.
- `comparacion-8.png`: tres más del 26 dic (`pro-16/` con luz, `pro-17/` de trazo grueso, `pro-18/` emblema). Se generan con `fuente/pro2.py`.
- `comparacion-9.png`: otras tres del 26 dic (`pro-19/` flor sobre flor, `pro-20/` conectada, `pro-21/` en grafito). Se generan con `fuente/pro3.py`. `las-nueve.png` reúne de la 13 a la 21.
- `comparacion-10.png`: cinco acabados sobre la silueta original (`pro-22/` cruces, `pro-23/` degradado, `pro-24/` corazón en grafito, `pro-25/` contorno, `pro-26/` con servicios). Se generan con `fuente/pro4.py`.
- `comparacion-11.png`: el logo actual sin cambios por fuera y con tres interiores nuevos (`pro-27/` ordenado, `pro-28/` hojitas llenas, `pro-29/` estambres). Se generan con `fuente/pro5.py`.
- `comparacion-12.png`: otros tres interiores para el logo actual (`pro-30/` una sola línea, `pro-31/` gotas, `pro-32/` brotes). Se generan con `fuente/pro6.py`.
- `grosor.png`: el logo actual con solo el grosor de las líneas interiores cambiado (hoy 3,5; A 4,5; B 5,5; C 6,5). Se genera con `fuente/grosor.py`.
- `grosor-2.png`: línea interior aún más ancha (7,5): D solo la línea, E con los nodos en proporción (10,5 y centro 11). Se genera con `fuente/grosor2.py`.
- `i-minuscula.png`: el nombre como «PascaliA» (i minúscula, A mayúscula), pedido el 27 dic para que la I no se lea como ele. SVG en `i-minuscula/`; se genera con `fuente/minuscula.py`. Elegida por el dueño el 27 dic: ya está en el kit de marca y en el manual.
- `A-pascalia.png`: la flor de la propuesta A con las letras actuales («PascaliA»), pedida el 31 dic. SVG y PNG transparentes en `A-pascalia/`; se genera con `fuente/a_pascalia.py` y `fuente/a_pascalia.cjs`. Es propuesta: el kit sigue igual.
- `A-pascalia-i.png`: la misma, con el palito de la «i» 6 unidades más bajo y el mismo ancho, pedida el 31 dic. Archivos en `A-pascalia-i/`; se genera con `fuente/i_baja.py 6 A-pascalia-i` y `fuente/a_pascalia.cjs A-pascalia-i`.
- `A-pascalia-i-punto.png`: además, el punto de la «i» 4,3 unidades más bajo, a ras de la «l». Archivos en `A-pascalia-i-punto/`; se genera con `fuente/i_baja.py 6 A-pascalia-i-punto 4.3` y `fuente/a_pascalia.cjs A-pascalia-i-punto`. **Elegida por el dueño: desde enero de 2027 es el logo oficial del kit y del manual**, donde se dibuja como un solo trazo con `../fuente-kit/logos.py`. Los guiones `grosor*.py` y `minuscula.py` leen el kit anterior (commit 773444b).
- `fuente/build.py` genera los SVG y las láminas; `fuente/png.cjs` las pasa a PNG.

Letra: Montserrat 800 convertida a curvas (licencia OFL). No se hizo búsqueda de antecedentes marcarios.
