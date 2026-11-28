import { describe, expect, it } from 'vitest';
import { parseCopAmount } from '../src/amounts.js';

describe('parseCopAmount (Colombian amounts, ADR-074)', () => {
  it.each([
    ['gasté 2000 pesos en un helado', 2_000],
    ['Hey Pascal, gasté 2.000 en un helado', 2_000],
    ['pagué $15.000 de taxi', 15_000],
    ['pagué $ 15.000 de taxi', 15_000],
    ['me pagaron de mi trabajo cuatro millones de pesos', 4_000_000],
    ['le presté cincuenta mil pesos a Pedro', 50_000],
    ['dos mil', 2_000],
    ['mil pesos de pan', 1_000],
    ['50 mil en mercado', 50_000],
    ['50k de gasolina', 50_000],
    ['50 lucas', 50_000],
    ['una luca de tinto', 1_000],
    ['me prestaron un palo', 1_000_000],
    ['2 palos', 2_000_000],
    ['1,5 millones', 1_500_000],
    ['1.500.000', 1_500_000],
    ['cuatro millones quinientos mil', 4_500_000],
    ['dos millones trescientos cuarenta y cinco mil seiscientos', 2_345_600],
    ['treinta y cinco mil', 35_000],
    ['ciento veinte mil', 120_000],
    ['2 mil 500', 2_500],
    ['gasté 15 mil en almuerzo', 15_000],
    ['veintiún mil', 21_000],
  ])('%s → %d', (text, expected) => {
    expect(parseCopAmount(text)).toBe(expected);
  });

  it.each(['me comí un helado', 'hola Pascal', 'agenda una reunión', ''])('%s → null', (text) => {
    expect(parseCopAmount(text)).toBeNull();
  });
});
