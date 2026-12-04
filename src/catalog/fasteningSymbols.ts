/** Własne schematy rozpoznawcze katalogu okuć. Wymiary wykonawcze są podane na kartach. */
export type FasteningSymbol = 'confirmat' | 'camHousing' | 'camBolt' | 'woodDowel';

const SHELL: Record<FasteningSymbol, string> = {
  confirmat:
    '<path d="M5 10h8l6 5h10l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 7 3-7 3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3H19l-6 5H5z"/><path d="M8 12v12m5-13v14m6-10v6" fill="none"/>',
  camHousing:
    '<path d="M26 14v7c0 6 6 10 14 10s14-4 14-10v-7z"/><ellipse cx="40" cy="14" rx="14" ry="9"/><path d="M37 12h6l2 3-4 3h-5l-2-3z" fill="#ffffff"/><path d="m45 10 4 2-4 2" fill="none"/>',
  camBolt:
    '<path d="M6 17 10 12l4 4 4-4 4 4 4-4 4 4 4-4h5v-2h6v4h19l4-4h7v16h-7l-4-4H45v4h-6v-2h-5l-4-4-4 4-4-4-4 4-4-4-4 4-4-5z"/><path d="M42 11v14m28-13v12" fill="none"/>',
  woodDowel: '<rect x="14" y="9" width="52" height="18" rx="8"/><path d="M20 14h41m-43 4h44m-42 4h41" fill="none"/>',
};

/** Prostokąt 80 × 36, zgodny z podglądem w instrukcji i wykazie okuć. */
export function fasteningGlyph(symbol: FasteningSymbol, stroke: string, fill: string): string {
  return `<g stroke="${stroke}" fill="${fill}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${SHELL[symbol]}</g>`;
}

export function fasteningSymbol(purpose: string): FasteningSymbol | undefined {
  switch (purpose) {
    case 'confirmat':
    case 'camHousing':
    case 'camBolt':
    case 'woodDowel':
      return purpose;
    default:
      return undefined;
  }
}
