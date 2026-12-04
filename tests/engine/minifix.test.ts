import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { buttContact, placed } from '@/core/engine/joints/contact';
import { placeMinifix } from '@/core/engine/joints/minifix';
import { createPanel } from '@/core/engine/parts/panel';
import type { Hole } from '@/core/engine/types';
import { axisOf } from '@/core/geometry/axis6';
import { toWorld } from '@/core/geometry/panelFrame';
import { decodeProjectJson } from '@/core/model/file';

function sample(
  file: string,
  groove = false,
  change?: (project: Extract<ReturnType<typeof decodeProjectJson>, { ok: true }>['project']) => void,
) {
  const decoded = decodeProjectJson(
    readFileSync(new URL(`../../fixtures/projects/${file}.json`, import.meta.url), 'utf8'),
  );
  if (!decoded.ok) throw Error('Błąd wzorca.');
  for (const u of decoded.project.units) {
    u.construction.connector = { systemId: 'minifix-15-m200', autoSwitch: false };
    if (groove) u.construction.back = { kind: 'groove' };
  }
  change?.(decoded.project);
  return build(decoded.project, defaultCatalog);
}

it('montuje Minifix w pionie na zmierzonym stanowisku i zgłasza brak drogi przy ścianach', () => {
  const atSite = (space: number) =>
    sample('M5-montaz-pionowy', true, (p) => {
      const assembly = p.units[0]?.construction.assembly;
      if (!assembly) throw Error('Brak stanowiska.');
      Object.assign(assembly, { leftSpace: space, rightSpace: space, frontSpace: space, toolSpace: 55 });
    });
  const free = atSite(1800);
  expect(free.assemblyPlan.blockers).toEqual([]);
  expect(free.assemblyPlan.steps.filter((s) => s.phase === 'P4').every((s) => s.camera.pose === 'standing')).toBe(true);
  expect(free.assemblyPlan.steps.some((s) => s.id.includes('moveUpright'))).toBe(true);
  const cramped = atSite(0);
  expect(cramped.assemblyPlan.blockers.flatMap((b) => b.diagnosticKeys)).toContain('assembly.upright.camAccess');
});

it.each([
  [15, 7.5, 12, '262.26.032'],
  [16, 8, 12.5, '262.26.033'],
  [18, 9, 13.5, '262.26.034'],
  [19, 9.5, 14, '262.26.035'],
  [25, 9.5, 14, '262.26.035'],
] as const)('płyta %i mm, dwie pary na styku o długości 600 mm', (t, axis, boreDepth, code) => {
  const left = placed(
    createPanel({ key: 'bok', role: 'sideLeft', boardId: 'test', l: 2000, w: 600, t: 18, min: { x: 0, y: 0, z: 0 } }),
  );
  const top = placed(
    createPanel({ key: 'góra', role: 'top', boardId: 'test', l: 500, w: 600, t, min: { x: 18, y: 2000 - t, z: 0 } }),
  );
  const contact = buttContact(left, top);
  const system = defaultCatalog.connector('minifix-15-m200');
  if (!contact || system?.kind !== 'cam') throw Error('Niepoprawny styk.');
  const face: Hole[] = [],
    end: Hole[] = [];
  const facts = placeMinifix(contact, system, defaultCatalog, face, end);
  expect(facts).toHaveLength(6);
  expect(face.map((h) => [h.face, h.dia, h.depth])).toEqual([
    ['A', 5, 12],
    ['A', 8, 12.5],
    ['A', 5, 12],
    ['A', 8, 12.5],
  ]);
  const cup = end.find((h) => h.purpose === 'camHousing');
  const channel = end.find((h) => h.purpose === 'camChannel');
  const pilot = face[0];
  if (!cup || !channel || !pilot) throw Error('Brak pasujących gniazd.');
  expect([cup.face, cup.dia, cup.depth]).toEqual(['A', 15, boreDepth]);
  const c = toWorld(top.panel.placement, cup),
    e = toWorld(top.panel.placement, channel),
    p = toWorld(left.panel.placement, pilot);
  expect(Math.abs(c.x - e.x)).toBe(34);
  expect(Math.abs(e.y - c.y)).toBe(axis);
  expect(p).toEqual(e);
  expect(c.z).toBe(75);
  expect(facts?.map((f) => defaultCatalog.item(f.itemId)?.manufacturerCode).sort()).toEqual(
    [code, code, '262.28.624', '262.28.624', 'Q6324', 'Q6324'].sort(),
  );
  expect(axisOf(contact.outward)).toBe('x');
});
it.each(['R1a-szafa-przesuwna-2s', 'R1b-szafa-przesuwna-3s', 'R2-bryly-z-szufladami'])(
  'projekt %s ma komplet wierceń i możliwą kolejność dla pleców przybitych albo wpuszczanych',
  (file) => {
    for (const groove of [false, true]) {
      const result = sample(file, groove);
      expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      expect(result.assemblyPlan.blockers).toEqual([]);
      const cams = result.hardware.filter((f) => f.assembly.action === 'join' && f.assembly.access);
      const pilots = result.panels.flatMap((p) => p.machining.filter((h) => h.purpose === 'camBolt'));
      const channels = result.panels.flatMap((p) => p.machining.filter((h) => h.purpose === 'camChannel'));
      const cups = result.panels.flatMap((p) => p.machining.filter((h) => h.purpose === 'camHousing'));
      expect(cams.length).toBeGreaterThan(10);
      expect([cups.length, channels.length, pilots.length]).toEqual([cams.length, cams.length, cams.length]);
      const used = result.assemblyPlan.steps
        .flatMap((s) => s.hardware)
        .filter((h) => h.itemId.startsWith('hafele-minifix15-'))
        .reduce((n, h) => n + h.qty, 0);
      expect(used).toBe(cams.length);
    }
  },
);
