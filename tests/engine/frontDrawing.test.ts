import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { solveInterior } from '@/core/engine/layout/solve';
import { buildBackPanels } from '@/core/engine/parts/back';
import { buildCarcass } from '@/core/engine/parts/carcass';
import { decodeProjectJson } from '@/core/model/file';
import { buildFrontView } from '@/drawings/frontView';
import { toSvgString } from '@/drawings/svg';
import { expectGolden } from '../golden/harness';

function r1a() {
  const file = new URL('../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok) throw new Error('Nie można odczytać wzorca R1a');
  const project = decoded.project;
  const unit = project.units[0];
  const body = unit?.bodies[0];
  const tier = body?.tiers[0];
  if (!unit || !body || !tier) throw new Error('Wzorzec R1a nie zawiera wnętrza');
  const prefix = `${unit.id}/${body.id}.${tier.id}`;
  const board = defaultCatalog.board(unit.materials.carcass);
  const backBoard = defaultCatalog.board(unit.materials.back);
  if (!board || !backBoard) throw new Error('Brak materiałów R1a');
  const carcass = buildCarcass({
    prefix,
    dims: unit.dims,
    board,
    backThickness: backBoard.tAct,
    baseHeight: 100,
    baseSetback: 0,
    precision: project.cuttingService.precision,
  });
  if (!carcass) throw new Error('Brak korpusu R1a');
  const interior = solveInterior({
    prefix,
    unit,
    root: tier.interior,
    opening: carcass.opening,
    catalog: defaultCatalog,
    precision: project.cuttingService.precision,
    overlapCentres: [800],
    frontClearance: 95,
  });
  const back = buildBackPanels({
    prefix,
    board: backBoard,
    width: unit.dims.w,
    height: unit.dims.h,
    baseHeight: 100,
    service: project.cuttingService,
    partitionCentres: interior.partitionCentres,
  });
  if (!back.ok) throw new Error('Brak pleców R1a');
  return {
    panels: [...carcass.panels, ...back.panels, ...interior.panels],
    nodes: interior.nodes,
    rails: interior.rails,
    doors: [
      { x0: 19.5, x1: 808.5, y0: 139, y1: 2261, channel: 0 },
      { x0: 791.5, x1: 1580.5, y0: 139, y1: 2261, channel: 1 },
    ],
  };
}

describe('rzut frontu', () => {
  it('pokazuje obrys, szerokości sekcji i światło między półkami zgodnie z R1a', () => {
    const drawing = buildFrontView(r1a(), false);
    if (!drawing) throw new Error('Brak rysunku R1a');
    const dimensions = drawing.layers.find(({ name }) => name === 'DIMENSIONS')?.entities;
    expect(dimensions?.map((e) => (e.kind === 'dimension' ? e.label : null))).toEqual([
      '1600',
      '2300',
      '773',
      '773',
      '1786',
      '360',
      '419',
      '419',
      '418',
      '418',
      '418',
    ]);
    expectGolden('R1a', 'front.svg', toSvgString(drawing));
  });

  it('po pokazaniu drzwi nie rysuje elementów i wymiarów zasłoniętego wnętrza', () => {
    const input = r1a();
    const drawing = buildFrontView(input, true);
    if (!drawing) throw new Error('Brak rysunku zamkniętego frontu');
    const svg = toSvgString(drawing);
    expect(svg).toContain('Rzut z przodu z drzwiami');
    expect(svg).toContain('<rect x="19.5" y="-2261" width="789" height="2122"/>');
    expect(svg).toContain('<rect x="791.5" y="-2261" width="789" height="2122"/>');
    expect(svg.indexOf('DOORS_REAR')).toBeLessThan(svg.indexOf('DOORS_FRONT'));
    expect(svg).not.toContain('data-layer="INTERIOR"');
    expect(svg).not.toContain('data-layer="FITTINGS"');
    expect(svg).not.toContain('>419<');
    expect(svg).toContain('>773<');
    expect(drawing.bounds).toEqual(buildFrontView(input, false)?.bounds);
  });

  it('nie tworzy rysunku bez obliczonego obrysu korpusu', () => {
    expect(buildFrontView({ panels: [], nodes: [], rails: [] }, false)).toBeUndefined();
  });
});

describe('renderer SVG', () => {
  it('koduje tekst użytkownika w tytule, nazwie warstwy i opisach', () => {
    const untrusted = `"'><script>alert(1)</script>&`;
    const svg = toSvgString({
      title: untrusted,
      bounds: { min: { x: 0, y: 0 }, max: { x: 100, y: 100 } },
      textSize: 10,
      layers: [
        {
          name: untrusted,
          style: 'structure',
          entities: [{ kind: 'text', value: untrusted, position: { x: 10, y: 10 } }],
        },
      ],
    });
    expect(svg).not.toContain('<script>');
    expect(svg.split('&quot;&apos;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&amp;')).toHaveLength(4);
  });
});
