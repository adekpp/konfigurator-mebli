/**
 * Profil usługi rozkroju i oklejania (hurtowni) — edytowalna kopia presetu zapisana w projekcie (ADR 0004).
 * Zmiana profilu przelicza walidację i rozkrój; zmiana dokładności także zaokrąglenia wymiarów.
 */
import { z } from 'zod';

export const PrecisionSchema = z.union([z.literal(1), z.literal(0.5), z.literal(0.1)]);

export const CuttingServiceProfileSchema = z.strictObject({
  /** Preset, z którego skopiowano profil (np. `generic-pl`). */
  presetId: z.string().min(1).exactOptional(),
  name: z.string().min(1),
  /** Arkusz płyty (L wzdłuż słojów × W) w mm. */
  sheet: z.strictObject({ l: z.number().positive(), w: z.number().positive() }),
  /** Szerokość rzazu piły w mm. */
  kerf: z.number().min(0).max(10),
  /** Okrawanie (formatyzacja) każdej krawędzi arkusza w mm. */
  trim: z.number().min(0).max(50),
  /** Minimalna formatka: dłuższy i krótszy bok w mm. */
  minPart: z.strictObject({ long: z.number().positive(), short: z.number().positive() }),
  /** Siatka wymiarów gotowych (mm). */
  precision: PrecisionSchema,
  /** Tolerancja wymiaru ± mm (drukowana w nagłówku listy formatek). */
  tolerance: z.number().min(0).max(5),
  /** Naddatek obrzeża na każdą oklejaną krawędź w mm (do liczenia mb w BOM). */
  bandAllowance: z.number().min(0).max(200),
  /** Usługi zlecane hurtowni; domyślnie wszystkie otwory wierci użytkownik. */
  services: z.strictObject({
    cups: z.boolean(),
    groove: z.boolean(),
    /** Odległość krawędzi puszki od krawędzi drzwi (B) stosowana przez hurtownię. */
    cupB: z.number().min(0).max(10).exactOptional(),
  }),
});

export type CuttingServiceProfile = z.infer<typeof CuttingServiceProfileSchema>;
export type Precision = z.infer<typeof PrecisionSchema>;
