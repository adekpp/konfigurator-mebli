import { describe, expect, it } from 'vitest';
import type { LayoutNode, Project } from '@/core/model/schema';
import { findNode } from '@/core/model/traverse';
import { formatIssues, parseProject } from '@/core/model/validate';
import { emptyProject, r1aLikeProject, TEST_MATERIALS } from '@/core/testing/fixtures';
import { applyCommand, applyCommands } from './apply';
import type { EditCommand, EditRefusal } from './commands';

/** Stosuje komendy i sprawdza, że wynik przechodzi walidację schematu. */
function run(project: Project, ...commands: EditCommand[]): Project {
  const result = applyCommands(project, commands);
  if (!result.ok) throw new Error(`odmowa: ${JSON.stringify(result.refusal)}`);
  const check = parseProject(result.project);
  expect(check.ok ? [] : formatIssues(check.issues)).toEqual([]);
  return result.project;
}

function refusalOf(project: Project, command: EditCommand): EditRefusal {
  const result = applyCommand(project, command);
  if (result.ok) throw new Error('oczekiwano odmowy');
  return result.refusal;
}

function node(project: Project, id: string): LayoutNode {
  const loc = findNode(project, id);
  if (!loc) throw new Error(`brak węzła ${id}`);
  return loc.node;
}

const ADD_WARDROBE: EditCommand = {
  type: 'addUnit',
  unitType: 'wardrobe',
  dims: { w: 1600, h: 2300, d: 650 },
  materials: TEST_MATERIALS,
  slidingFront: { systemId: 'test-gemini-18', leafCount: 'auto', softClose: false },
};

describe('addUnit / removeUnit', () => {
  it('tworzy mebel z jedną bryłą, poziomem i komórką oraz drzwiami przesuwnymi', () => {
    const p = run(emptyProject(), ADD_WARDROBE);
    expect(p.units).toEqual([
      {
        id: 'n1',
        code: 'SZ1',
        type: 'wardrobe',
        dims: { w: 1600, h: 2300, d: 650 },
        construction: {},
        materials: TEST_MATERIALS,
        bodies: [
          {
            id: 'n2',
            width: { flex: 1 },
            tiers: [{ id: 'n3', height: { flex: 1 }, interior: { kind: 'cell', id: 'n4' } }],
          },
        ],
        fronts: [
          {
            kind: 'sliding',
            id: 'n5',
            systemId: 'test-gemini-18',
            mount: 'inCarcass',
            tierId: 'n3',
            leafCount: 'auto',
            softClose: false,
            leaves: [],
          },
        ],
      },
    ]);
    expect(p.nextId).toBe(6);
  });

  it('nadaje kolejne kody wg typu i nie używa ich ponownie, dopóki istnieją wyższe', () => {
    const shelving: EditCommand = { ...ADD_WARDROBE, unitType: 'shelving' };
    const p = run(emptyProject(), ADD_WARDROBE, ADD_WARDROBE, shelving);
    expect(p.units.map((u) => u.code)).toEqual(['SZ1', 'SZ2', 'RG1']);
    const q = run(p, { type: 'removeUnit', unitId: 'n1' }, ADD_WARDROBE);
    expect(q.units.map((u) => u.code)).toEqual(['SZ2', 'RG1', 'SZ3']);
  });

  it('odmawia dla nieistniejącego mebla', () => {
    expect(refusalOf(emptyProject(), { type: 'removeUnit', unitId: 'n9' })).toEqual({
      code: 'unitNotFound',
      params: { unitId: 'n9' },
    });
  });
});

describe('wymiary, konstrukcja, materiały, nadpisania, pomieszczenie', () => {
  it('setUnitDims zmienia tylko podane wymiary', () => {
    const p = run(r1aLikeProject(), { type: 'setUnitDims', unitId: 'n1', dims: { w: 1800 } });
    expect(p.units[0]?.dims).toEqual({ w: 1800, h: 2300, d: 650 });
  });

  it('niepoprawne dane komendy dają odmowę ze ścieżką', () => {
    const refusal = refusalOf(r1aLikeProject(), { type: 'setUnitDims', unitId: 'n1', dims: { w: 50 } });
    expect(refusal).toEqual({ code: 'invalidCommand', params: { details: 'dims.w: Wartość musi być ≥ 100' } });
  });

  it('setConstruction i setMaterials zastępują całe ustawienia', () => {
    const p = run(
      r1aLikeProject(),
      { type: 'setConstruction', unitId: 'n1', construction: { back: { kind: 'groove' } } },
      { type: 'setMaterials', unitId: 'n1', materials: { ...TEST_MATERIALS, shelves: 'test-plyta-25' } },
    );
    expect(p.units[0]?.construction).toEqual({ back: { kind: 'groove' } });
    expect(p.units[0]?.materials.shelves).toBe('test-plyta-25');
  });

  it('setPartOverride dodaje i usuwa nadpisanie (puste nadpisania znikają)', () => {
    const override = { boardId: 'test-plyta-25', edges: { D1: null, S1: 'test-abs-22x2' } };
    const p = run(r1aLikeProject(), { type: 'setPartOverride', unitId: 'n1', partKey: 'n1/n2.n3/div:n9', override });
    expect(p.units[0]?.overrides).toEqual({ 'n1/n2.n3/div:n9': override });
    const q = run(p, { type: 'setPartOverride', unitId: 'n1', partKey: 'n1/n2.n3/div:n9', override: null });
    expect(q.units[0] && 'overrides' in q.units[0]).toBe(false);
  });

  it('setRoom ustawia i usuwa wysokość pomieszczenia', () => {
    const p = run(r1aLikeProject(), { type: 'setRoom', ceilingH: null });
    expect('room' in p).toBe(false);
    expect(run(p, { type: 'setRoom', ceilingH: 2600 }).room).toEqual({ ceilingH: 2600 });
  });

  it('renameProject', () => {
    expect(run(emptyProject(), { type: 'renameProject', name: 'Szafa w sypialni' }).name).toBe('Szafa w sypialni');
  });
});

describe('splitCell', () => {
  it('komórka staje się podziałem o tym samym ID; nowe ID z licznika', () => {
    const p = run(r1aLikeProject(), { type: 'splitCell', nodeId: 'n8', axis: 'y', count: 2, dividerKind: 'adjShelf' });
    expect(node(p, 'n8')).toEqual({
      kind: 'split',
      id: 'n8',
      axis: 'y',
      children: [
        { kind: 'cell', id: 'n22' },
        { kind: 'cell', id: 'n23' },
      ],
      sizes: [{ flex: 1 }, { flex: 1 }],
      dividers: [{ id: 'n24', kind: 'adjShelf' }],
    });
    expect(p.nextId).toBe(25);
  });

  it('drążek trafia do górnej części przy podziale półkami, do pierwszej przy podziale przegrodą', () => {
    const rail = { kind: 'rail', id: 'n7', systemId: 'test-drazek-owalny' };
    const byShelves = run(r1aLikeProject(), {
      type: 'splitCell',
      nodeId: 'n6',
      axis: 'y',
      count: 3,
      dividerKind: 'fixedShelf',
    });
    const insertsOf = (n: LayoutNode) =>
      n.kind === 'split' ? n.children.map((c) => (c.kind === 'cell' ? (c.insert ?? null) : 'podział')) : [];
    expect(insertsOf(node(byShelves, 'n6'))).toEqual([null, null, rail]);
    const byPartition = run(r1aLikeProject(), {
      type: 'splitCell',
      nodeId: 'n6',
      axis: 'x',
      count: 2,
      dividerKind: 'partition',
    });
    expect(insertsOf(node(byPartition, 'n6'))).toEqual([rail, null]);
  });

  it('odmawia podziału podziału i niepasującego dzielnika', () => {
    const p = r1aLikeProject();
    expect(refusalOf(p, { type: 'splitCell', nodeId: 'n5', axis: 'y', count: 2, dividerKind: 'adjShelf' }).code).toBe(
      'notCell',
    );
    expect(refusalOf(p, { type: 'splitCell', nodeId: 'n8', axis: 'x', count: 2, dividerKind: 'adjShelf' })).toEqual({
      code: 'dividerKindMismatch',
      params: { kind: 'adjShelf', axis: 'x' },
    });
  });
});

describe('removeDivider', () => {
  it('scala sąsiednie komórki i sumuje wagi flex', () => {
    const p = run(r1aLikeProject(), { type: 'removeDivider', nodeId: 'n10', index: 1 });
    const split = node(p, 'n10');
    expect(split.kind === 'split' && split.children.map((c) => c.id)).toEqual(['n11', 'n12', 'n14', 'n15']);
    expect(split.kind === 'split' && split.sizes).toEqual([{ flex: 1 }, { flex: 2 }, { flex: 1 }, { flex: 1 }]);
    expect(split.kind === 'split' && split.dividers.map((d) => d.id)).toEqual(['n16', 'n18', 'n19']);
  });

  it('rozmiar scalonej komórki: flex pochłania stały, dwa stałe się sumują', () => {
    const p = run(
      r1aLikeProject(),
      {
        type: 'setSplitSizes',
        nodeId: 'n10',
        sizes: [{ mm: 300 }, { mm: 320 }, { flex: 1 }, { flex: 1 }, { flex: 1 }],
      },
      { type: 'removeDivider', nodeId: 'n10', index: 0 },
      { type: 'removeDivider', nodeId: 'n10', index: 0 },
    );
    const split = node(p, 'n10');
    expect(split.kind === 'split' && split.sizes).toEqual([{ flex: 1 }, { flex: 1 }, { flex: 1 }]);
    const q = run(
      r1aLikeProject(),
      {
        type: 'setSplitSizes',
        nodeId: 'n10',
        sizes: [{ mm: 300 }, { mm: 320 }, { flex: 1 }, { flex: 1 }, { flex: 1 }],
      },
      { type: 'removeDivider', nodeId: 'n10', index: 0 },
    );
    const merged = node(q, 'n10');
    expect(merged.kind === 'split' && merged.sizes[0]).toEqual({ mm: 620 });
  });

  it('przy dwóch dzieciach podział znika, a komórka przejmuje ID podziału i wyposażenie', () => {
    const p = run(r1aLikeProject(), { type: 'removeDivider', nodeId: 'n5', index: 0 });
    expect(node(p, 'n5')).toEqual({
      kind: 'cell',
      id: 'n5',
      insert: { kind: 'rail', id: 'n7', systemId: 'test-drazek-owalny' },
    });
  });

  it('odmawia, gdy sąsiad jest podziałem, gdy obie komórki mają wyposażenie i gdy komórkę zakrywa front', () => {
    const p = r1aLikeProject();
    expect(refusalOf(p, { type: 'removeDivider', nodeId: 'n4', index: 0 }).code).toBe('mergeNeedsCells');
    const withShoes = run(p, {
      type: 'setCellInsert',
      nodeId: 'n8',
      insert: { kind: 'shoeRack', systemId: 'test-polka-buty' },
    });
    expect(refusalOf(withShoes, { type: 'removeDivider', nodeId: 'n5', index: 0 }).code).toBe('mergeBothHaveInserts');
    const unit = p.units[0];
    if (!unit) throw new Error('brak mebla');
    const hinged: Project = {
      ...p,
      units: [
        {
          ...unit,
          fronts: [
            { kind: 'hinged', id: 'n0', covers: 'n12', leaves: 1, style: 'overlay', hingeSystemId: 'test-zawias' },
          ],
        },
      ],
    };
    expect(refusalOf(hinged, { type: 'removeDivider', nodeId: 'n10', index: 0 })).toEqual({
      code: 'nodeHasFront',
      params: { frontId: 'n0' },
    });
    expect(refusalOf(p, { type: 'removeDivider', nodeId: 'n10', index: 4 }).code).toBe('dividerIndexOutOfRange');
  });
});

describe('setCellInsert z kilkoma drążkami', () => {
  it('zachowuje ID przy zmianie układu, wymiarów ubrań i powrocie do pojedynczego drążka', () => {
    const project = r1aLikeProject();
    const systemId = 'test-drazek-owalny';
    const multi = run(project, {
      type: 'setCellInsert',
      nodeId: 'n6',
      insert: { kind: 'rail', systemId, arrangement: 'both', garmentDepth: 515, garmentHeight: 950 },
    });
    const insert = node(multi, 'n6');
    expect(insert.kind === 'cell' && insert.insert).toEqual({
      kind: 'rail',
      id: 'n7',
      systemId,
      arrangement: 'both',
      garmentDepth: 515,
      garmentHeight: 950,
    });
    expect(multi.nextId).toBe(project.nextId);
    const single = run(multi, { type: 'setCellInsert', nodeId: 'n6', insert: { kind: 'rail', systemId } });
    expect(node(single, 'n6')).toEqual(node(project, 'n6'));
  });
});

describe('setSplitSizes i setDivider', () => {
  it('setSplitSizes wymaga rozmiaru dla każdego dziecka', () => {
    expect(
      refusalOf(r1aLikeProject(), { type: 'setSplitSizes', nodeId: 'n10', sizes: [{ flex: 1 }, { flex: 2 }] }),
    ).toEqual({
      code: 'sizesCountMismatch',
      params: { expected: 5, actual: 2 },
    });
  });

  it('ustawia i czyści pola dzielnika', () => {
    const p = run(r1aLikeProject(), {
      type: 'setDivider',
      nodeId: 'n10',
      index: 0,
      patch: { kind: 'fixedShelf', boardId: 'test-plyta-25', setback: 20 },
    });
    const split = node(p, 'n10');
    expect(split.kind === 'split' && split.dividers[0]).toEqual({
      id: 'n16',
      kind: 'fixedShelf',
      boardId: 'test-plyta-25',
      setback: 20,
    });
    const q = run(p, { type: 'setDivider', nodeId: 'n10', index: 0, patch: { boardId: null, setback: null } });
    const cleared = node(q, 'n10');
    expect(cleared.kind === 'split' && cleared.dividers[0]).toEqual({ id: 'n16', kind: 'fixedShelf' });
  });

  it('kotwica: tylko przegroda w głównym podziale kolumn, każda zakładka raz', () => {
    const p = r1aLikeProject();
    expect(refusalOf(p, { type: 'setDivider', nodeId: 'n4', index: 0, patch: { kind: 'virtual' } }).code).toBe(
      'anchorNotAllowed',
    );
    expect(
      refusalOf(p, {
        type: 'setDivider',
        nodeId: 'n10',
        index: 0,
        patch: { anchor: { to: 'slidingOverlap', index: 1 } },
      }).code,
    ).toBe('anchorNotAllowed');

    const three = run(emptyProject(), ADD_WARDROBE, {
      type: 'splitCell',
      nodeId: 'n4',
      axis: 'x',
      count: 3,
      dividerKind: 'partition',
    });
    const anchored = run(three, {
      type: 'setDivider',
      nodeId: 'n4',
      index: 0,
      patch: { anchor: { to: 'slidingOverlap', index: 0 } },
    });
    expect(
      refusalOf(anchored, {
        type: 'setDivider',
        nodeId: 'n4',
        index: 1,
        patch: { anchor: { to: 'slidingOverlap', index: 0 } },
      }),
    ).toEqual({ code: 'anchorTaken', params: { index: 0 } });
    const unanchored = run(anchored, { type: 'setDivider', nodeId: 'n4', index: 0, patch: { anchor: null } });
    const root = node(unanchored, 'n4');
    expect(root.kind === 'split' && root.dividers.every((d) => !('anchor' in d))).toBe(true);
  });
});

describe('setCellInsert', () => {
  const drawers = (count: number): EditCommand => ({
    type: 'setCellInsert',
    nodeId: 'n11',
    insert: {
      kind: 'drawers',
      placement: 'internal',
      systemId: 'test-h45',
      nl: 'auto',
      items: Array.from({ length: count }, () => ({ height: { flex: 1 } })),
      spacer: 'auto',
    },
  });

  it('nadaje ID wkładowi i szufladom; ten sam rodzaj zachowuje ID', () => {
    const p = run(r1aLikeProject(), drawers(2));
    const cell = node(p, 'n11');
    expect(
      cell.kind === 'cell' &&
        cell.insert?.kind === 'drawers' && [cell.insert.id, ...cell.insert.items.map((i) => i.id)],
    ).toEqual(['n22', 'n23', 'n24']);
    const q = run(p, drawers(3));
    const again = node(q, 'n11');
    expect(
      again.kind === 'cell' &&
        again.insert?.kind === 'drawers' && [again.insert.id, ...again.insert.items.map((i) => i.id)],
    ).toEqual(['n22', 'n23', 'n24', 'n25']);
    const r = run(q, {
      type: 'setCellInsert',
      nodeId: 'n11',
      insert: { kind: 'rail', systemId: 'test-drazek-owalny' },
    });
    const rail = node(r, 'n11');
    expect(rail.kind === 'cell' && rail.insert?.id).toBe('n26');
  });

  it('null usuwa wkład; podział nie przyjmuje wkładu', () => {
    const p = run(r1aLikeProject(), { type: 'setCellInsert', nodeId: 'n6', insert: null });
    expect(node(p, 'n6')).toEqual({ kind: 'cell', id: 'n6' });
    expect(refusalOf(p, { type: 'setCellInsert', nodeId: 'n5', insert: null }).code).toBe('notCell');
  });
});

describe('drzwi przesuwne', () => {
  it('setSlidingFront zmienia tylko podane pola', () => {
    const p = run(r1aLikeProject(), {
      type: 'setSlidingFront',
      frontId: 'n21',
      patch: { leafCount: 3, softClose: true },
    });
    expect(p.units[0]?.fronts[0]).toMatchObject({ systemId: 'test-gemini-18', leafCount: 3, softClose: true });
  });

  it('setLeafFillings uzupełnia listę skrzydeł i usuwa puste na końcu', () => {
    const fillings = [
      { kind: 'board' as const, height: { flex: 1 } },
      { kind: 'mirror' as const, height: { flex: 2 }, materialId: 'test-lustro-srebrne' },
    ];
    const p = run(r1aLikeProject(), { type: 'setLeafFillings', frontId: 'n21', leafIndex: 1, fillings });
    const front = p.units[0]?.fronts[0];
    expect(front?.kind === 'sliding' && front.leaves).toEqual([
      { fillings: [] },
      {
        fillings: [
          { kind: 'board', height: { flex: 1 }, id: 'n22' },
          { kind: 'mirror', height: { flex: 2 }, materialId: 'test-lustro-srebrne', id: 'n23' },
        ],
      },
    ]);
    const q = run(p, { type: 'setLeafFillings', frontId: 'n21', leafIndex: 1, fillings: [] });
    const cleared = q.units[0]?.fronts[0];
    expect(cleared?.kind === 'sliding' && cleared.leaves).toEqual([]);
  });

  it('zachowuje dekor i obróbkę płyty przy podziale i scaleniu oraz pozwala jawnie zmienić dekor', () => {
    const key = 'n1/n2.n3/sliding:n21/SK1-WP';
    const decorated = run(r1aLikeProject(), {
      type: 'setPartOverride',
      unitId: 'n1',
      partKey: key,
      override: { boardId: 'test-dekor', grain: false },
    });
    const board = { kind: 'board', height: { flex: 1 } } as const;
    const split = {
      type: 'setLeafFillings',
      frontId: 'n21',
      leafIndex: 0,
      fillings: [board, { kind: 'mirror', height: { flex: 1 } }],
    } as const;
    const divided = run(decorated, { ...split, fillings: [...split.fillings] });
    expect(divided.units[0]?.overrides?.[key]).toBeUndefined();
    expect(divided.units[0]?.overrides?.[`${key}:n22`]).toEqual({ boardId: 'test-dekor', grain: false });
    const joined = run(divided, { ...split, fillings: [board] });
    expect(joined.units[0]?.overrides?.[key]).toEqual({ boardId: 'test-dekor', grain: false });
    expect(run(joined, { ...split, fillings: [board], materialIndex: 0 }).units[0]?.overrides?.[key]).toEqual({
      grain: false,
    });
  });

  it('addSlidingFront: jeden przedni komplet na poziom; removeFront', () => {
    const p = r1aLikeProject();
    const add: EditCommand = {
      type: 'addSlidingFront',
      unitId: 'n1',
      tierId: 'n3',
      front: { systemId: 'test-gemini-18', leafCount: 2, softClose: false },
    };
    expect(refusalOf(p, add)).toEqual({ code: 'tierHasSlidingFront', params: { tierId: 'n3' } });
    const q = run(p, { type: 'removeFront', frontId: 'n21' }, add);
    expect(q.units[0]?.fronts.map((f) => f.id)).toEqual(['n22']);
    expect(refusalOf(q, { ...add, tierId: 'n99' }).code).toBe('tierNotFound');
  });

  it('zachowuje osobne drzwi na obu stronach i chroni konfigurację przed dodaniem pleców', () => {
    const p = r1aLikeProject();
    const construction = { ...p.units[0]?.construction, back: { kind: 'none' } } as const;
    const rear: EditCommand = {
      type: 'addSlidingFront',
      unitId: 'n1',
      tierId: 'n3',
      side: 'rear',
      front: { systemId: 'test-gemini-18', leafCount: 3, softClose: false },
    };
    const closeBack: EditCommand = {
      type: 'setConstruction',
      unitId: 'n1',
      construction: { ...construction, back: { kind: 'nailed' } },
    };
    expect(refusalOf(p, rear).code).toBe('rearSlidingNeedsOpenBack');
    const q = run(p, { type: 'setConstruction', unitId: 'n1', construction }, rear);
    expect(q.units[0]?.fronts).toMatchObject([{ id: 'n21' }, { id: 'n22', side: 'rear', leafCount: 3 }]);
    expect(refusalOf(q, rear).code).toBe('tierHasSlidingFront');
    expect(refusalOf(q, closeBack).code).toBe('rearSlidingPresent');
    expect(refusalOf(q, { type: 'setUnitType', unitId: 'n1', unitType: 'builtIn' }).code).toBe('rearSlidingPresent');
    expect(run(q, { type: 'removeFront', frontId: 'n22' }, closeBack).units[0]?.fronts).toEqual(p.units[0]?.fronts);
  });
});

describe('niezmienność wejścia', () => {
  function deepFreeze<T>(value: T): T {
    if (value && typeof value === 'object') {
      for (const v of Object.values(value)) deepFreeze(v);
      Object.freeze(value);
    }
    return value;
  }

  it('żadna komenda nie modyfikuje projektu wejściowego', () => {
    const frozen = deepFreeze(r1aLikeProject());
    const commands: EditCommand[] = [
      { type: 'renameProject', name: 'X' },
      { type: 'setRoom', ceilingH: null },
      { type: 'setUnitDims', unitId: 'n1', dims: { h: 2400 } },
      { type: 'setPartOverride', unitId: 'n1', partKey: 'n1/x', override: { boardId: 'b' } },
      { type: 'splitCell', nodeId: 'n8', axis: 'y', count: 2, dividerKind: 'adjShelf' },
      { type: 'removeDivider', nodeId: 'n10', index: 0 },
      { type: 'removeDivider', nodeId: 'n5', index: 0 },
      { type: 'setSplitSizes', nodeId: 'n4', sizes: [{ mm: 700 }, { flex: 1 }] },
      { type: 'setDivider', nodeId: 'n4', index: 0, patch: { anchor: null } },
      { type: 'setCellInsert', nodeId: 'n6', insert: null },
      { type: 'setSlidingFront', frontId: 'n21', patch: { leafCount: 3 } },
      { type: 'setLeafFillings', frontId: 'n21', leafIndex: 0, fillings: [{ kind: 'board', height: { flex: 1 } }] },
      { type: 'removeFront', frontId: 'n21' },
      { type: 'removeUnit', unitId: 'n1' },
    ];
    for (const command of commands) {
      expect(applyCommand(frozen, command).ok).toBe(true);
    }
    expect(frozen).toStrictEqual(r1aLikeProject());
  });
});
