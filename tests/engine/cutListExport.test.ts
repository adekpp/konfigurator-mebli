import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CUTTING_SERVICE_ID, defaultCatalog } from '@/catalog';
import type { CutListExportInput } from '@/core/outputs/exporters/cutListTables';
import { universalCsv } from '@/core/outputs/exporters/universalCsv';
import type { CutListRow } from '@/core/outputs/types';
import { cutListWorkbookSheets, makeCutListWorkbook } from '@/export/cutListXlsx';

const profile = defaultCatalog.cuttingService(DEFAULT_CUTTING_SERVICE_ID)?.profile;
if (!profile) throw new Error('Brak domyślnego profilu hurtowni');

// Jedna formatka z tabeli R1a (docs/fixtures/R1a.md, pkt 6). Pełny wynik złoty powstaje w #28.
const PARTITION: CutListRow = {
  lp: 1,
  partKeys: ['n1/n2.n3/div:n20'],
  labels: ['SZ1-PZ1'],
  name: 'Przegroda',
  unit: 'SZ1',
  boardId: 'plyta-wiorowa-18-biala',
  t: 18,
  tNom: 18,
  l: 2164,
  w: 552,
  qty: 1,
  grain: false,
  D1: 'abs-22x0.8-bialy',
  D2: null,
  S1: null,
  S2: null,
  cutL: 2164,
  cutW: 551.2,
  serviceOps: [],
  notes: '',
};

const INPUT: CutListExportInput = {
  catalog: defaultCatalog,
  profile,
  projectName: 'Wzorzec R1a',
  exportedAt: '2026-12-04T00:00:00.000Z',
  rows: [PARTITION],
};

describe('CSV do hurtowni', () => {
  it('porównuje bajty BOM, CRLF, polskie wartości, kolumny oraz podsumowanie przykładowej formatki R1a', () => {
    const expected = [
      'Lista formatek;Wzorzec R1a',
      'Data eksportu;2026-12-04T00:00:00.000Z',
      'Profil hurtowni;Hurtownia — profil ogólny',
      'Jednostka;mm',
      'Wymiar gotowy zawiera obrzeża. Długość jest wzdłuż słojów. D1 to krawędź przednia.',
      'Wymiar do cięcia = wymiar gotowy pomniejszony o grubość obrzeży po przeciwnych stronach.',
      'Tolerancja wymiaru (± mm);1',
      '',
      'Materiał;Płyta wiórowa laminowana 18 mm, biała (uni) – 18 mm',
      'Lp;Etykieta;Nazwa;Moduł;Materiał;Gr;Dł. gotowa;Szer. gotowa;Ilość;Słoje (1/0);D1;D2;S1;S2;Legenda obrzeży;Dł. cięcia;Szer. cięcia;Obróbki;Uwagi',
      '1;SZ1-PZ1;Przegroda;SZ1;Płyta wiórowa laminowana 18 mm, biała (uni);18;2164;552;1;0;abs-22x0.8-bialy;;;;abs-22x0.8-bialy = Obrzeże ABS 22×0,8 mm, białe;2164;551,2;;',
      '',
      'Powierzchnia gotowa (m²);1,194528',
      'Obrzeże (mb, z naddatkiem);abs-22x0.8-bialy;2,194',
      'Szacunek liczby arkuszy z powierzchni (bez rozkroju);1',
    ];
    expect(Buffer.from(universalCsv(INPUT), 'utf8')).toEqual(Buffer.from(`\ufeff${expected.join('\r\n')}\r\n`, 'utf8'));
  });

  it('cytuje separatory i nowe linie oraz zapisuje tekst przypominający formułę jako literał', () => {
    const csv = universalCsv({
      ...INPUT,
      projectName: '\t=1+1',
      rows: [{ ...PARTITION, labels: ['+1'], name: '@tekst', notes: '  ="A;B"\nŻółty' }],
    });
    expect(csv).toContain("Lista formatek;'\t=1+1\r\n");
    expect(csv).toContain("1;'+1;'@tekst;SZ1;");
    expect(csv).toContain(`;;"'  =""A;B""\r\nŻółty"\r\n`);
  });
});

describe('XLSX do hurtowni', () => {
  it('otwiera skoroszyt jako ZIP i sprawdza typy liczb oraz literałów na arkuszach materiałowych', async () => {
    const book = await makeCutListWorkbook({
      ...INPUT,
      rows: [
        { ...PARTITION, notes: '=1+1' },
        { ...PARTITION, boardId: 'hdf-3-bialy', tNom: 3, t: 3, name: 'Plecy' },
      ],
    });
    const files = unzipSync(new Uint8Array(await book.arrayBuffer()));
    const read = (path: string) => {
      const file = files[path];
      if (!file) throw new Error(`Brak ${path} w XLSX`);
      return strFromU8(file);
    };
    expect(read('xl/workbook.xml')).toContain('Płyta wiórowa');
    expect(read('xl/workbook.xml')).toContain('Płyta HDF');
    const dimensions = read('xl/worksheets/sheet1.xml');
    expect(dimensions).toMatch(/<c\b[^>]*\br="Q11"[^>]*>\s*<v>551\.2<\/v>/);
    expect(dimensions).not.toContain('<f>');
    expect(read('xl/worksheets/sheet2.xml')).toContain('<v>3</v>');
    expect(read('xl/sharedStrings.xml')).toContain('=1+1');
    expect(read('xl/sharedStrings.xml')).toContain('Dł. cięcia');
  });

  it('tworzy unikalne nazwy arkuszy po usunięciu niedozwolonych znaków i skróceniu', () => {
    const catalog = { ...defaultCatalog, board: () => undefined };
    const stem = 'Materiał wyjątkowo długi z ozdobami /';
    const sheets = cutListWorkbookSheets({
      ...INPUT,
      catalog,
      rows: [
        { ...PARTITION, boardId: `${stem}?` },
        { ...PARTITION, boardId: `${stem}:` },
      ],
    });
    const names = sheets.map(({ sheet }) => sheet);
    expect(new Set(names).size).toBe(2);
    expect(names.every((name) => name && name.length <= 31 && !/[:/?]/.test(name))).toBe(true);
  });
});
