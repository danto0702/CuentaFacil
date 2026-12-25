# Idea 3 · Truco 6: presupuesto de enero. Amounts invented and add up to 1.500.000.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'IA para tu<br>presupuesto de enero'
S = [hook('a1', T, 'Enero llega con la<br><em>billetera flaca</em>', 'rosa-cuenta'), hook('a2', T, 'Antes de<br>gastarte la <em>prima</em>…', 'camila-compras'),
 hook('a3', 'Escríbele a la IA', 'Pídele que<br><em>reparta tu plata</em>', 'alcancia', ft=740, fh=580),
 typing('a4', 'Copia y cambia los valores', 'Tengo $1.500.000 para enero. Arriendo, mercado, útiles y transporte. Repártelo en una tabla y deja algo para imprevistos.', '¡Hola! ¿En qué te ayudo?'),
 sheet('a5', 'Tu enero, claro', '<h3>Presupuesto de enero</h3>' + table([('Arriendo', '$600.000'), ('Mercado', '$450.000'), ('Útiles', '$200.000'), ('Transporte', '$130.000'), ('<b>Imprevistos</b>', '<b>$120.000</b>')], ('Total', '$1.500.000')) + '<p style="font-size:30px;color:#6B6B6B;margin-top:24px">Valores de ejemplo</p>', tail=.8),
 hook('a6', 'Es una guía', 'Ajústalo con<br><em>tus recibos</em>', 'rosa-pulgar'), truco('a7', 6, 'Mañana: el #7')]
if __name__ == '__main__': run(P, S, 'Organiza tus cuentas')
