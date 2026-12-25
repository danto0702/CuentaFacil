# Idea 50 · Los 3 videos mas vistos de diciembre (YouTube, cut of 24 Dec): preguntas antes de responder, tareas de los hijos, estafas.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = '3 trucos de IA<br>del mes'
S = [hook('e1', T, 'Los 3 que<br><em>más vieron</em>', 'pascal-seguro'), hook('e2', T, 'Guárdalos antes de<br>que acabe <em>el año</em>', 'calendario', ft=740, fh=580),
 sheet('e3', 'Truco 1', '<h3>Al final de tu pregunta, escribe:</h3><b style="font:800 58px/1.2 Montserrat">“Antes de responder, <span class="hl">hazme 3 preguntas</span>.”</b>', who='marcela-idea', ft=880, fh=510),
 sheet('e4', 'Truco 2 · Tareas de los hijos', '<s style="color:#8A8A8A;font-size:50px">Hazme la tarea</s><br><b style="font:800 58px/1.5 Montserrat"><span class="hl">Explícame el tema</span></b>', who='julian-familia', ft=790, fh=600),
 sheet('e5', 'Truco 3 · ¿Es estafa?', '<h3>Pega el mensaje y pregunta:</h3>“¿Qué <span class="hl">señales de estafa</span> tiene este mensaje?”<p style="font-size:34px;color:#6B6B6B;margin-top:20px">Sin claves ni datos personales</p>', who='hernando-celular', ft=860, fh=530),
 hook('e6', '¡Gracias por este año!', '¿Cuál vas a<br>usar <em>primero</em>?', 'camila-feliz', tail=.4)]
if __name__ == '__main__': run(P, S, 'Nos vemos en 2027')
