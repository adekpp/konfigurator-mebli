/**
 * Komendy edycji projektu (ADR 0002). Te same komendy wysyła UI, a walidacja podaje je jako poprawki
 * („Napraw” = jedna komenda, cofanie działa). Komendy są danymi (serializowalne), nie zawierają ID nowych
 * elementów — nadaje je reduktor z licznika `project.nextId`.
 */
import { z } from 'zod';
import { CuttingServiceProfileSchema } from '@/core/model/cuttingService';
import { IdSchema } from '@/core/model/ids';
import {
  AccessoryInsertSchema,
  AnchorSchema,
  CatalogIdSchema,
  ConstructionSchema,
  DiagnosticFingerprintSchema,
  DimsSchema,
  DividerKindSchema,
  DividerSchema,
  DrawerItemSchema,
  DrawersInsertSchema,
  FillingSchema,
  HingedFrontSchema,
  MaterialsSchema,
  NicheSchema,
  PartKeySchema,
  PartOverrideSchema,
  type Project,
  RailInsertSchema,
  SizeSchema,
  SlidingFrontSchema,
  UnitTypeSchema,
} from '@/core/model/schema';

/** Wkład komórki bez identyfikatorów (nadaje je reduktor). */
export const InsertInputSchema = z.discriminatedUnion('kind', [
  RailInsertSchema.omit({ id: true }),
  DrawersInsertSchema.omit({ id: true }).extend({
    items: z
      .array(DrawerItemSchema.omit({ id: true }))
      .min(1)
      .max(12),
  }),
  AccessoryInsertSchema.omit({ id: true }),
]);
export type InsertInput = z.infer<typeof InsertInputSchema>;

export const FillingInputSchema = FillingSchema.omit({ id: true });
export type FillingInput = z.infer<typeof FillingInputSchema>;

/** Nowe drzwi przesuwne w korpusie (skrzydła z domyślnym wypełnieniem). */
export const SlidingFrontInputSchema = SlidingFrontSchema.pick({ systemId: true, leafCount: true, softClose: true });
export type SlidingFrontInput = z.infer<typeof SlidingFrontInputSchema>;

/** Zmiana dzielnika; `null` usuwa pole opcjonalne. */
export const DividerPatchSchema = z.strictObject({
  kind: DividerKindSchema.exactOptional(),
  boardId: CatalogIdSchema.nullable().exactOptional(),
  setback: DividerSchema.shape.setback.unwrap().nullable().exactOptional(),
  anchor: AnchorSchema.nullable().exactOptional(),
});

export const SlidingFrontPatchSchema = SlidingFrontInputSchema.partial();

export const EditCommandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('renameProject'), name: z.string().min(1).max(200) }),
  /** Wysokość pomieszczenia (do sprawdzenia stawiania szafy); `null` = nieznana. */
  z.strictObject({ type: z.literal('setRoom'), ceilingH: z.int().min(1500).max(6000).nullable() }),
  z.strictObject({ type: z.literal('setNiche'), unitId: IdSchema, niche: NicheSchema }),
  z.strictObject({ type: z.literal('setCuttingService'), profile: CuttingServiceProfileSchema }),
  z.strictObject({
    type: z.literal('setDiagnosticAccepted'),
    fingerprint: DiagnosticFingerprintSchema,
    accepted: z.boolean(),
  }),
  /** Nowy mebel: jedna bryła, jeden poziom, jedna komórka; opcjonalnie drzwi przesuwne. */
  z.strictObject({
    type: z.literal('addUnit'),
    unitType: UnitTypeSchema,
    dims: DimsSchema,
    materials: MaterialsSchema,
    construction: ConstructionSchema.exactOptional(),
    slidingFront: SlidingFrontInputSchema.exactOptional(),
  }),
  z.strictObject({ type: z.literal('removeUnit'), unitId: IdSchema }),
  z.strictObject({ type: z.literal('setUnitType'), unitId: IdSchema, unitType: UnitTypeSchema }),
  z.strictObject({ type: z.literal('setUnitDims'), unitId: IdSchema, dims: DimsSchema.partial() }),
  z.strictObject({ type: z.literal('addBody'), unitId: IdSchema }),
  z.strictObject({ type: z.literal('addTier'), unitId: IdSchema, bodyId: IdSchema }),
  z.strictObject({
    type: z.literal('addTopTier'),
    unitId: IdSchema,
    bodyId: IdSchema,
    height: z.number(),
    mode: z.enum(['keep', 'grow']),
  }),
  z.strictObject({ type: z.literal('removeTier'), unitId: IdSchema, bodyId: IdSchema, tierId: IdSchema }),
  z.strictObject({ type: z.literal('setBodyWidth'), unitId: IdSchema, bodyId: IdSchema, width: SizeSchema }),
  z.strictObject({
    type: z.literal('setTierHeight'),
    unitId: IdSchema,
    bodyId: IdSchema,
    tierId: IdSchema,
    height: SizeSchema,
  }),
  z.strictObject({ type: z.literal('setConstruction'), unitId: IdSchema, construction: ConstructionSchema }),
  z.strictObject({ type: z.literal('setMaterials'), unitId: IdSchema, materials: MaterialsSchema }),
  z.strictObject({
    type: z.literal('setPartOverride'),
    unitId: IdSchema,
    partKey: PartKeySchema,
    override: PartOverrideSchema.nullable(),
  }),
  /** Podział komórki na `count` równych części (węzeł zachowuje ID i staje się podziałem). */
  z.strictObject({
    type: z.literal('splitCell'),
    nodeId: IdSchema,
    axis: z.enum(['x', 'y']),
    count: z.int().min(2).max(10),
    dividerKind: DividerKindSchema,
  }),
  /** Usunięcie dzielnika `index` = scalenie sąsiednich komórek. */
  z.strictObject({ type: z.literal('removeDivider'), nodeId: IdSchema, index: z.int().min(0) }),
  z.strictObject({ type: z.literal('setSplitSizes'), nodeId: IdSchema, sizes: z.array(SizeSchema).min(2).max(20) }),
  z.strictObject({
    type: z.literal('setDivider'),
    nodeId: IdSchema,
    index: z.int().min(0),
    patch: DividerPatchSchema,
  }),
  z.strictObject({ type: z.literal('syncPartitionsToLeaves'), nodeId: IdSchema, leafCount: z.int().min(2).max(12) }),
  z.strictObject({ type: z.literal('setCellInsert'), nodeId: IdSchema, insert: InsertInputSchema.nullable() }),
  z.strictObject({
    type: z.literal('setHingedFront'),
    nodeId: IdSchema,
    front: HingedFrontSchema.omit({ id: true, covers: true, kind: true }).nullable(),
  }),
  z.strictObject({
    type: z.literal('addSlidingFront'),
    unitId: IdSchema,
    tierId: IdSchema,
    side: SlidingFrontSchema.shape.side,
    front: SlidingFrontInputSchema,
  }),
  z.strictObject({ type: z.literal('setSlidingFront'), frontId: IdSchema, patch: SlidingFrontPatchSchema }),
  /** Wypełnienia skrzydła `leafIndex` (od lewej); pusta lista = domyślne wypełnienie z płyty frontów. */
  z.strictObject({
    type: z.literal('setLeafFillings'),
    frontId: IdSchema,
    leafIndex: z.int().min(0).max(7),
    fillings: z.array(FillingInputSchema).max(10),
    /** Jawny wybór materiału obejmuje też powrót do domyślnej płyty przy odziedziczonym nadpisaniu. */
    materialIndex: z.int().min(0).max(9).exactOptional(),
  }),
  z.strictObject({ type: z.literal('removeFront'), frontId: IdSchema }),
]);
export type EditCommand = z.infer<typeof EditCommandSchema>;
export type EditCommandType = EditCommand['type'];

/** Powody odmowy wykonania komendy (komunikaty po polsku: `i18n/pl.ts`, `pl.editRefusals`). */
export type EditRefusalCode =
  | 'invalidCommand'
  | 'unitNotFound'
  | 'bodyNotFound'
  | 'nodeNotFound'
  | 'tierNotFound'
  | 'tierBase'
  | 'tierHeight'
  | 'tierSpace'
  | 'tierUnitHeight'
  | 'tierStackFit'
  | 'tierNicheHeight'
  | 'frontNotFound'
  | 'notCell'
  | 'notSplit'
  | 'notSlidingFront'
  | 'dividerKindMismatch'
  | 'dividerIndexOutOfRange'
  | 'sizesCountMismatch'
  | 'mergeNeedsCells'
  | 'mergeBothHaveInserts'
  | 'nodeHasFront'
  | 'anchorNotAllowed'
  | 'anchorTaken'
  | 'tierHasSlidingFront'
  | 'rearSlidingNeedsOpenBack'
  | 'rearSlidingPresent'
  | 'nicheFronts'
  | 'tooDeep'
  | 'limitReached';

export interface EditRefusal {
  readonly code: EditRefusalCode;
  readonly params: Readonly<Record<string, string | number>>;
}

export type ApplyResult =
  | { readonly ok: true; readonly project: Project }
  | { readonly ok: false; readonly refusal: EditRefusal };
