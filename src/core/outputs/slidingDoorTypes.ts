/** Wymiary w mm, szerokość i wysokość przy zamontowanym skrzydle. */
export interface DoorFilling {
  label: string;
  materialId: string;
  materialName: string;
  width: number;
  height: number;
  thickness: number;
  grain: boolean;
  verified: boolean;
  notes: string;
}

export interface DoorLeaf {
  number: number;
  channel: number;
  width: number;
  height: number;
  filling: DoorFilling | null;
}

export interface DoorOrder {
  unitCode: string;
  frontId: string;
  systemId: string;
  systemName: string;
  openingWidth: number;
  openingHeight: number;
  softClose: boolean;
  softCloseName?: string;
  leaves: DoorLeaf[];
}

export interface DoorLinearCut {
  id: string;
  label: string;
  itemId: string;
  itemName: string;
  unitCode: string;
  kind: 'profile' | 'track';
  length: number;
  verified: boolean;
}

export interface DoorStockBar {
  itemId: string;
  itemName: string;
  length: number;
  /** Odcinek pozostający po ostatnim cięciu i jego rzazie. */
  remainder: number;
  /** Liczba przejść piły; zakup sztangi o docelowej długości daje zero. */
  sawCuts: number;
  cuts: { id: string; label: string; start: number; length: number }[];
}

export interface SlidingDoorDocuments {
  projectName: string;
  /** Każdy front z projektu ma wynik silnika, w tym wypełnienie każdego skrzydła. */
  complete: boolean;
  kerf: number;
  fronts: DoorOrder[];
  cuts: DoorLinearCut[];
  bars: DoorStockBar[];
  unplaced: DoorLinearCut[];
  /** Uwagi o konfiguracji dla odbiorcy zamówienia drzwi na wymiar. */
  orderWarnings: string[];
  /** Wszystkie uwagi, również o sztangach i warunkach cięcia. */
  warnings: string[];
}
