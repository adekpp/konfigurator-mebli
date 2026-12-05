/**
 * Walidacja danych katalogu i indeks wyszukiwania. Sprawdza też spójność odwołań między pozycjami
 * (np. system konfirmatów wskazuje istniejący wkręt-konfirmat i zaślepkę).
 */
import { type ParseResult, parseWith } from '@/core/model/validate';
import {
  CATALOG_SECTIONS,
  type Catalog,
  type CatalogData,
  CatalogDataBaseSchema,
  type CatalogMeta,
  type CatalogSection,
  type DeriveDrawerSystem,
  type HardwareItem,
  type HardwareKind,
  type SlidingDoorSystem,
} from './types';

type Path = (string | number)[];

/** Odwołanie do pozycji okuć wymaganego rodzaju. */
interface ItemRef {
  readonly path: Path;
  readonly id: string;
  readonly kind: HardwareKind;
  readonly fastener?: 'screw' | 'confirmat' | 'nail';
  readonly position?: string;
  readonly profileRole?: 'handle' | 'bottomRail' | 'horizontalRail' | 'divider' | 'drawerInnerFront';
}

function itemRefs(data: CatalogData): ItemRef[] {
  const refs: ItemRef[] = [];
  for (const [i, system] of data.hingeSystems.entries()) {
    for (const [style, v] of Object.entries(system.variants))
      refs.push({ path: ['hingeSystems', i, 'variants', style, 'itemId'], id: v.itemId, kind: 'hinge' });
    if (system.plateId) refs.push({ path: ['hingeSystems', i, 'plateId'], id: system.plateId, kind: 'hingePlate' });
    for (const k of ['cupScrewId', 'plateScrewId'] as const)
      if (system[k]) refs.push({ path: ['hingeSystems', i, k], id: system[k], kind: 'fastener', fastener: 'screw' });
  }
  data.hardware.forEach((item, i) => {
    if (item.kind === 'cap') refs.push({ path: ['hardware', i, 'forItemId'], id: item.forItemId, kind: 'fastener' });
  });
  data.connectors.forEach((c, i) => {
    if (c.kind === 'cam') {
      for (const [j, id] of c.housingItemIds.entries())
        refs.push({ path: ['connectors', i, 'housingItemIds', j], id, kind: 'camHousing' });
      refs.push(
        { path: ['connectors', i, 'boltItemId'], id: c.boltItemId, kind: 'camBolt' },
        { path: ['connectors', i, 'dowelItemId'], id: c.dowelItemId, kind: 'woodDowel' },
      );
      return;
    }
    refs.push({ path: ['connectors', i, 'screwItemId'], id: c.screwItemId, kind: 'fastener', fastener: 'confirmat' });
    refs.push({ path: ['connectors', i, 'capItemId'], id: c.capItemId, kind: 'cap' });
  });
  data.shelfPins.forEach((s, i) => {
    refs.push({ path: ['shelfPins', i, 'pinItemId'], id: s.pinItemId, kind: 'shelfPin' });
  });
  data.rails.forEach((r, i) => {
    refs.push({ path: ['rails', i, 'profileItemId'], id: r.profileItemId, kind: 'railProfile' });
    refs.push({ path: ['rails', i, 'endSupportItemId'], id: r.endSupportItemId, kind: 'railSupport', position: 'end' });
    refs.push({
      path: ['rails', i, 'centreSupportItemId'],
      id: r.centreSupportItemId,
      kind: 'railSupport',
      position: 'centre',
    });
  });
  data.slidingSystems.forEach((s, i) => {
    if (s.kitItemId) refs.push({ path: ['slidingSystems', i, 'kitItemId'], id: s.kitItemId, kind: 'slidingKit' });
    for (const [j, id] of (s.leafItemIds ?? []).entries())
      refs.push({ path: ['slidingSystems', i, 'leafItemIds', j], id, kind: 'slidingKit' });
    refs.push({ path: ['slidingSystems', i, 'topTrackItemId'], id: s.topTrackItemId, kind: 'track', position: 'top' });
    refs.push({
      path: ['slidingSystems', i, 'bottomTrackItemId'],
      id: s.bottomTrackItemId,
      kind: 'track',
      position: 'bottom',
    });
    refs.push({
      path: ['slidingSystems', i, 'handleItemId'],
      id: s.handleItemId,
      kind: 'profile',
      profileRole: 'handle',
    });
    if (s.bottomRail)
      refs.push({
        path: ['slidingSystems', i, 'bottomRail', 'itemId'],
        id: s.bottomRail.itemId,
        kind: 'profile',
        profileRole: 'bottomRail',
      });
    if (s.frame) {
      for (const field of ['boardWedgeItemId', 'glassWedgeItemId'] as const) {
        refs.push({ path: ['slidingSystems', i, 'frame', field], id: s.frame[field], kind: 'slidingKit' });
      }
      refs.push({
        path: ['slidingSystems', i, 'frame', 'horizontalItemId'],
        id: s.frame.horizontalItemId,
        kind: 'profile',
        profileRole: 'horizontalRail',
      });
      refs.push({
        path: ['slidingSystems', i, 'frame', 'dividerItemId'],
        id: s.frame.dividerItemId,
        kind: 'profile',
        profileRole: 'divider',
      });
    }
    if (s.trackScrews)
      refs.push({
        path: ['slidingSystems', i, 'trackScrews', 'itemId'],
        id: s.trackScrews.itemId,
        kind: 'fastener',
        fastener: 'screw',
      });
  });
  data.drawerSystems.forEach((system, i) => {
    if (system.undermount) {
      refs.push(
        {
          path: ['drawerSystems', i, 'undermount', 'railScrew'],
          id: system.undermount.railScrew,
          kind: 'fastener',
          fastener: 'screw',
        },
        { path: ['drawerSystems', i, 'undermount', 'locks'], id: system.undermount.locks, kind: 'drawerComponent' },
        {
          path: ['drawerSystems', i, 'undermount', 'lockFixings'],
          id: system.undermount.lockFixings,
          kind: 'drawerMountingFixings',
        },
      );
    }
    if (system.metal) {
      for (const field of ['backBracket', 'frontBrackets', 'handle'] as const)
        refs.push({ path: ['drawerSystems', i, 'metal', field], id: system.metal[field], kind: 'drawerComponent' });
      refs.push({
        path: ['drawerSystems', i, 'metal', 'frontProfile'],
        id: system.metal.frontProfile,
        kind: 'profile',
        profileRole: 'drawerInnerFront',
      });
      refs.push({
        path: ['drawerSystems', i, 'metal', 'runnerScrew'],
        id: system.metal.runnerScrew,
        kind: 'fastener',
        fastener: 'screw',
      });
      refs.push({
        path: ['drawerSystems', i, 'metal', 'assemblyFixings'],
        id: system.metal.assemblyFixings,
        kind: 'drawerMountingFixings',
      });
      for (const [j, variant] of system.variants.entries()) {
        refs.push({ path: ['drawerSystems', i, 'variants', j, 'sides'], id: variant.sides, kind: 'drawerComponent' });
      }
    }
    system.variants.forEach(({ itemId }, j) => {
      refs.push({ path: ['drawerSystems', i, 'variants', j, 'itemId'], id: itemId, kind: 'drawerRunnerPair' });
    });
  });
  data.wallFixings.forEach((w, i) => {
    refs.push({ path: ['wallFixings', i, 'bracketItemId'], id: w.bracketItemId, kind: 'bracket' });
  });
  return refs;
}

function describeItem(ref: ItemRef): string {
  return [ref.kind, ref.fastener, ref.position, ref.profileRole].filter(Boolean).join('/');
}

function matches(item: HardwareItem, ref: ItemRef): boolean {
  if (item.kind !== ref.kind) return false;
  if (ref.fastener && (item.kind !== 'fastener' || item.fastener !== ref.fastener)) return false;
  if (ref.position && !('position' in item && item.position === ref.position)) return false;
  if (ref.profileRole && (item.kind !== 'profile' || item.role !== ref.profileRole)) return false;
  return true;
}

export const CatalogDataSchema = CatalogDataBaseSchema.superRefine((data, ctx) => {
  const seen = new Map<string, string>();
  for (const section of CATALOG_SECTIONS) {
    const entries: readonly CatalogMeta[] = data[section];
    entries.forEach((entry, i) => {
      const first = seen.get(entry.id);
      if (first !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: [section, i, 'id'],
          message: `Identyfikator „${entry.id}” powtarza się (pierwsze użycie: ${first})`,
          input: entry.id,
        });
      } else {
        seen.set(entry.id, `${section}[${i}]`);
      }
    });
  }
  data.cuttingServices.forEach((preset, i) => {
    const presetId = preset.profile.presetId;
    if (presetId !== undefined && presetId !== preset.id) {
      ctx.addIssue({
        code: 'custom',
        path: ['cuttingServices', i, 'profile', 'presetId'],
        message: `presetId „${presetId}” różni się od id presetu „${preset.id}”`,
        input: presetId,
      });
    }
  });
  data.hardware.forEach((item, i) => {
    if ((item.kind !== 'track' && item.kind !== 'profile') || !item.stockCodes) return;
    for (const length of Object.keys(item.stockCodes)) {
      if (!item.stockLengths?.includes(Number(length))) {
        ctx.addIssue({
          code: 'custom',
          path: ['hardware', i, 'stockCodes', length],
          message: 'Kod musi odpowiadać dostępnej długości handlowej',
        });
      }
    }
  });
  const items = new Map(data.hardware.map((item) => [item.id, item]));
  data.drawerSystems.forEach((system, i) => {
    if (
      system.undermount &&
      !data.boards.some(
        (board) => board.id === system.undermount.boardId && board.kind === 'chipboard' && board.tAct === 16,
      )
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['drawerSystems', i, 'undermount', 'boardId'],
        message: 'Drewniana skrzynka na prowadnicach ukrytych wymaga płyty 16 mm.',
      });
    }
    if (
      system.metal &&
      !data.boards.some(
        (b) => b.id === system.metal.boardId && b.kind === 'chipboard' && b.tNom === 16 && b.tAct === 16,
      )
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['drawerSystems', i, 'metal', 'boardId'],
        message: 'Dno i tył TANDEMBOX wymagają płyty wiórowej 16 mm.',
      });
    }
    const lengths = new Set<number>();
    const itemIds = new Set<string>();
    system.variants.forEach(({ nl, itemId }, j) => {
      if (lengths.has(nl) || itemIds.has(itemId))
        ctx.addIssue({
          code: 'custom',
          path: ['drawerSystems', i, 'variants', j],
          message: 'Powtórzony wariant prowadnic',
        });
      lengths.add(nl);
      itemIds.add(itemId);
    });
  });
  for (const ref of itemRefs(data)) {
    const item = items.get(ref.id);
    if (!item) {
      ctx.addIssue({ code: 'custom', path: ref.path, message: `Brak pozycji okuć „${ref.id}”`, input: ref.id });
    } else if (!matches(item, ref)) {
      ctx.addIssue({
        code: 'custom',
        path: ref.path,
        message: `Pozycja „${ref.id}” ma rodzaj ${item.kind}, oczekiwano ${describeItem(ref)}`,
        input: ref.id,
      });
    }
  }
});

export function parseCatalogData(input: unknown): ParseResult<CatalogData> {
  return parseWith(CatalogDataSchema, input);
}

/** Buduje indeks katalogu (dane muszą przejść `parseCatalogData`). */
export function createCatalog(
  data: CatalogData,
  slidingRegistry?: ReadonlyMap<string, SlidingDoorSystem['derive']>,
  drawerRegistry?: ReadonlyMap<string, DeriveDrawerSystem>,
): Catalog {
  const index = new Map<string, { section: CatalogSection; entry: CatalogMeta }>();
  for (const section of CATALOG_SECTIONS) {
    for (const entry of data[section]) index.set(entry.id, { section, entry });
  }
  const byId = <T extends CatalogMeta>(entries: readonly T[]) => {
    const map = new Map(entries.map((e) => [e.id, e]));
    return (id: string): T | undefined => map.get(id);
  };
  const unverified = CATALOG_SECTIONS.flatMap((section) =>
    (data[section] as readonly CatalogMeta[]).filter((e) => !e.verified).map((e) => e.id),
  ).sort();
  const slidingSystem = byId(data.slidingSystems);
  const slidingDeriveById = new Map(slidingRegistry);
  const drawerSystem = byId(data.drawerSystems);
  const drawerDeriveById = new Map(drawerRegistry);
  const item = byId(data.hardware);
  const stockLengths = (id: string) => {
    const track = item(id);
    return track?.kind === 'track' ? track.stockLengths : [];
  };

  return {
    version: data.version,
    data,
    find: (id) => index.get(id),
    board: byId(data.boards),
    glass: byId(data.glass),
    edgeBand: byId(data.edgeBands),
    item,
    connector: byId(data.connectors),
    shelfPinSystem: byId(data.shelfPins),
    hingeSystem: byId(data.hingeSystems),
    rail: byId(data.rails),
    drawerSystem,
    deriveDrawerSystem(id, input) {
      const system = drawerSystem(id);
      const derive = drawerDeriveById.get(id);
      return system && derive ? derive(input, system) : { ok: false, reason: 'unknownSystem' };
    },
    slidingSystem,
    deriveSlidingSystem(id, input) {
      const system = slidingSystem(id);
      if (!system) return undefined;
      return slidingDeriveById.get(id)?.(input, {
        system,
        trackStock: { top: stockLengths(system.topTrackItemId), bottom: stockLengths(system.bottomTrackItemId) },
      });
    },
    wallFixing: byId(data.wallFixings),
    cuttingService: byId(data.cuttingServices),
    unverified: () => [...unverified],
  };
}
