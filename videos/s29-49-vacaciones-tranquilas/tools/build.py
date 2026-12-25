# Idea 49 · Vacaciones tranquilas. Message invented; WhatsApp Business away message is a real feature.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Vacaciones<br>tranquilas con IA'
S = [hook('b1', T, '¡Que el trabajo<br><em>no te persiga</em>!', 'julian-comedor'), hook('b2', T, 'Antes de salir<br>de <em>vacaciones</em>…', 'julian-reloj'),
 typing('b3', 'Copia y cambia los datos', 'Escribe una respuesta automática. Estoy de vacaciones hasta el 11 de enero. Para urgencias, que le escriban a mi compañera.', '¡Hola! ¿En qué te ayudo?', size=50),
 rows('b4', 'Dónde ponerla', [('correo', 'En tu correo', 'Respuesta automática', .1), ('chat', 'En WhatsApp Business', 'Mensaje de ausencia', .4)], True),
 sheet('b5', 'Tu lista de entrega', '<h3>Antes de irme</h3>' + table([('<b>Pendiente</b>', '<b>Responde</b>'), ('Pedido de enero', 'Compañera · 4 ene'), ('Pago a proveedor', 'Contabilidad · 5 ene'), ('Clientes nuevos', 'Compañera · diario')]) + '<p style="font-size:30px;color:#6B6B6B;margin-top:24px">Lista de ejemplo</p>', tail=.5, who='calendario', ft=1045, fh=340),
 hook('b6', '¡Felices vacaciones!', 'Ahora sí…<br><em>a descansar</em>', 'valentina-relajada', tail=.4)]
if __name__ == '__main__': run(P, S, 'Trabaja mejor con IA')
