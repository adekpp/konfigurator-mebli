/** Współrzędne rysunku w mm, z osią Y skierowaną w górę. */
export interface Point2 {
  readonly x: number;
  readonly y: number;
}

export interface Bounds2 {
  readonly min: Point2;
  readonly max: Point2;
}

export type DrawingEntity =
  | { readonly kind: 'line'; readonly from: Point2; readonly to: Point2 }
  | {
      readonly kind: 'rectangle';
      readonly bounds: Bounds2;
      readonly part?: { readonly key: string; readonly label: string };
      readonly surface?: 'board' | 'mirror' | 'glass' | 'profile';
    }
  | { readonly kind: 'circle'; readonly centre: Point2; readonly radius: number }
  | { readonly kind: 'text'; readonly position: Point2; readonly value: string; readonly fontSize?: number }
  | {
      readonly kind: 'dimension';
      readonly axis: 'x' | 'y';
      readonly from: Point2;
      readonly to: Point2;
      /** Współrzędna linii wymiarowej na osi prostopadłej do pomiaru. */
      readonly at: number;
      readonly label: string;
      /** Liczba wymiarowa wewnątrz rzutu może przecinać krawędź półki lub drzwi. */
      readonly halo?: boolean;
    };

export interface DrawingLayer {
  readonly name: string;
  readonly style: 'back' | 'structure' | 'interior' | 'fitting' | 'door' | 'rearDoor' | 'highlight' | 'dimension';
  readonly entities: readonly DrawingEntity[];
}

export interface Drawing {
  readonly title: string;
  readonly bounds: Bounds2;
  /** Wysokość pisma w przestrzeni rysunku. */
  readonly textSize: number;
  readonly layers: readonly DrawingLayer[];
}
