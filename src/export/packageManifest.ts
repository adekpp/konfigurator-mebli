/** Stałe ścieżki paczki produkcyjnej, niezależne od nazw projektu i materiałów. */
export const PACKAGE_ASSETS = {
  cutListXlsx: '01_hurtownia_plyt/formatki.xlsx',
  nestingPdf: '01_hurtownia_plyt/rozkroj_podglad.pdf',
  labelsPdf: '01_hurtownia_plyt/etykiety.pdf',
  doorOrderPdf: '02_drzwi_przesuwne/a_zamowienie_na_wymiar.pdf',
  doorCutsXlsx: '02_drzwi_przesuwne/b_profile_tory_wypelnienia.xlsx',
  hardwareXlsx: '04_okucia/lista_okuc.xlsx',
  drillingCardsPdf: '05_wiercenie/karty_wiercen.pdf',
  drillingTemplatesPdf: '05_wiercenie/szablony_1do1.pdf',
  assemblyManualPdf: '06_montaz/instrukcja_montazu.pdf',
  previewPng: '07_projekt/podglad.png',
} as const;

export type PackageAsset = keyof typeof PACKAGE_ASSETS;

export interface PackagePlan {
  textFiles: Record<string, string>;
  binaries: PackageAsset[];
}
