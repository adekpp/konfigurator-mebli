import { describe, expect, it } from 'vitest';
import { defaultCatalog, loadCatalog } from '@/catalog';
import type { BillOfMaterials } from '../types';
import { hardwareListTable } from './hardwareList';

describe('wiersze zakupowe okuć', () => {
  it.each([
    ['gemini-18-tor-gorny', [null, null, null]],
    // Katalog Sevroll, s. 146–147: indeksy srebrnego toru Gemini-Decor.
    ['gemini-focus-ii-tor-gorny', ['01023', '01025', null]],
  ] as const)('rozdziela długości handlowe i kody, zachowuje odcinki bez dobranej sztangi: %s', (itemId, codes) => {
    const bom: BillOfMaterials = {
      hardware: [],
      edgeBands: [],
      linear: [
        {
          itemId,
          name: 'Tor',
          unit: 'szt',
          verified: true,
          totalLengthMm: 11400,
          cuts: [
            { label: 'A', partKey: 'a', length: 1300, stockLength: 1700 },
            { label: 'B', partKey: 'b', length: 1300, stockLength: 1700 },
            { label: 'C', partKey: 'c', length: 2300, stockLength: 2350 },
            { label: 'D', partKey: 'd', length: 6500 },
          ],
          stock: [
            { length: 1700, qty: 2, purchaseQty: 4, packSize: 4, packages: 1 },
            { length: 2350, qty: 1, purchaseQty: 1 },
          ],
        },
      ],
    };
    const { header, rows } = hardwareListTable(bom, defaultCatalog);
    const fields = [
      'Ilość potrzebna',
      'Do zakupu',
      'Jednostka',
      'Wielkość opakowania',
      'Liczba opakowań',
      'Długość handlowa (mm)',
      'Odcinki do cięcia (mm)',
    ];
    expect(rows.map((row) => fields.map((field) => row[header.indexOf(field)]))).toEqual([
      [2, 4, 'szt', 4, 1, 1700, '2 × 1300'],
      [1, 1, 'szt', null, null, 2350, '1 × 2300'],
      [1, null, 'szt', null, null, null, '1 × 6500'],
    ]);
    expect(rows.map((row) => row[header.indexOf('Kod producenta')])).toEqual(codes);
  });

  it('odczytuje oznaczenia handlowe i zamienniki tylko z przeznaczonych do tego pól katalogu', () => {
    const itemId = 'gemini-18-zestaw';
    const data = structuredClone(defaultCatalog.data);
    const item = data.hardware.find((entry) => entry.id === itemId);
    if (!item) throw Error('Brak pozycji testowej');
    item.manufacturerCode = 'TEST-001';
    item.alternatives = ['TEST-A', 'TEST-B'];
    const bom: BillOfMaterials = {
      hardware: [{ itemId, name: item.name, verified: false, unit: 'kpl', qty: 3, purchaseQty: 3 }],
      linear: [],
      edgeBands: [],
    };
    const codes = (catalog: typeof defaultCatalog) => {
      const { header, rows } = hardwareListTable(bom, catalog);
      return ['ID katalogowe', 'Kod producenta', 'Zamienniki', 'Zweryfikowano'].map(
        (field) => rows[0]?.[header.indexOf(field)],
      );
    };
    expect(codes(loadCatalog(data))).toEqual([itemId, 'TEST-001', 'TEST-A | TEST-B', 'Nie']);
    delete item.manufacturerCode;
    delete item.alternatives;
    expect(codes(loadCatalog(data))).toEqual([itemId, null, null, 'Nie']);
  });
});
