import { describe, expect, it } from 'vitest';
import type { DrawerDeriveInput } from '@/core/catalog/types';
import { hettichQuadroHardware, hettichQuadroSystem } from './hettichQuadro';
import { deriveUndermountDrawer } from './undermount';

const input: DrawerDeriveInput = {
  openingWidth: 520,
  usableDepth: 513,
  height: 160,
  sideThickness: 16,
  bottomThickness: 16,
  nl: 'auto',
  precision: 0.1,
};
const derive = (changes: Partial<DrawerDeriveInput> = {}) =>
  deriveUndermountDrawer({ ...input, ...changes }, hettichQuadroSystem);

describe('Hettich Quadro V6 EB 23', () => {
  // Instrukcja Hettich MTA 9 296 802 00, s. 1. SKW = LB − 46, NL 500, KT ≥ 513, b1 = 288, b2 = 224.
  it('wyznacza światło, zewnętrzną szerokość i nawiercenia dla światła korpusu 520 mm', () => {
    expect(derive()).toMatchObject({
      ok: true,
      runnerItemId: 'hettich-quadro-v6-500',
      nl: 500,
      sideClearance: 7,
      boxWidth: 506,
      endWidth: 474,
      endLimits: { min: 474, max: 474 },
      bottomWidth: 474,
      bottomDepth: 468,
      undermount: { boxDepth: 500, screwOffsets: [37, 69, 261, 325] },
    });
  });

  // https://shop.hettich.com/pl_PL/p/9269755 oraz tabela nawierceń Hettich MTA 9 296 802 00, s. 1.
  it('dobiera krótszą parę i jej trzy osie po zadaniu głębokości mniejszej niż 513 mm', () => {
    expect(derive({ usableDepth: 512.9 })).toMatchObject({
      ok: true,
      runnerItemId: 'hettich-quadro-v6-400',
      nl: 400,
      bottomDepth: 368,
      undermount: { boxDepth: 400, screwOffsets: [37, 69, 261] },
    });
    expect(derive({ usableDepth: 413 })).toMatchObject({ ok: true, nl: 400 });
    expect(derive({ usableDepth: 412.9 })).toEqual({ ok: false, reason: 'depth' });
    expect(derive({ usableDepth: 512.9, nl: 500 })).toEqual({ ok: false, reason: 'depth' });
  });

  it('odrzuca zbyt grube boki oraz formatkę wykraczającą poza dokumentowany wymiar', () => {
    expect(derive({ sideThickness: 19 })).toMatchObject({ ok: true, sideClearance: 4, endWidth: 474 });
    expect(derive({ sideThickness: 19.1 })).toEqual({ ok: false, reason: 'undermountMaterials' });
    expect(derive({ openingWidth: 520.5, precision: 1 })).toEqual({ ok: false, reason: 'precision' });
  });

  it('zachowuje konkretne kody par prowadnic i zatrzasków do rodziny V6', () => {
    expect(hettichQuadroHardware.map(({ manufacturerCode }) => manufacturerCode)).toEqual([
      '9269755',
      '9269757',
      '9144597',
      undefined,
    ]);
    expect(hettichQuadroSystem.undermount).toMatchObject({
      locks: 'hettich-quadro-catches',
      lockFixings: 'hettich-quadro-screw-3-5x20',
      rearPin: { diameter: 6, depth: 10, inset: 7, aboveBottom: 11 },
    });
    expect(hettichQuadroHardware.find(({ id }) => id === hettichQuadroSystem.undermount?.lockFixings)).toMatchObject({
      kind: 'drawerMountingFixings',
      unit: 'kpl',
      name: expect.stringContaining('4 × Ø3,5 × 20 mm'),
    });
  });
});
