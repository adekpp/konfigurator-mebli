import type { NicheLayout } from '@/core/engine/layout/niche';
import type { Niche } from '@/core/model/schema';
import { Button } from '@/ui/components/ui/button';
import { fieldClass, NumberField } from './NumberField';

type Obstacle = NonNullable<Niche['obstacles']>[number];

export default function NicheForm({
  value,
  layout,
  onChange,
}: {
  value: Niche;
  layout?: NicheLayout | undefined;
  onChange(n: Niche): void;
}) {
  const patch = (p: Partial<Niche>) => onChange({ ...value, ...p });
  const clearance = value.clearance ?? { side: 40, top: 90 };
  const obstacles = value.obstacles ?? [];
  function editObstacle(index: number, change: Partial<Obstacle>) {
    patch({ obstacles: obstacles.map((o, i) => (i === index ? { ...o, ...change } : o)) });
  }
  function fixing(key: 'floorFixing' | 'ceilingFixing', text: string) {
    const n = { ...value };
    if (text.trim()) n[key] = text.trim();
    else delete n[key];
    onChange(n);
  }
  return (
    <section className="grid gap-5">
      <p className="text-sm">
        Zmierz wnękę w płaszczyźnie torów od gotowej posadzki. Wszystkie pozycje odnieś do lewego dolnego narożnika przy
        tylnej ścianie.
      </p>
      {(['w', 'h'] as const).map((axis) => (
        <fieldset className="grid gap-2" key={axis}>
          <legend className="mb-1 font-semibold text-sm">{axis === 'w' ? 'Szerokości' : 'Wysokości'}</legend>
          {(axis === 'w'
            ? ['Szerokość u góry', 'Szerokość pośrodku', 'Szerokość przy podłodze']
            : ['Wysokość z lewej', 'Wysokość pośrodku', 'Wysokość z prawej']
          ).map((label, i) => (
            <NumberField
              key={label}
              label={label}
              min={100}
              max={axis === 'w' ? 12000 : 3500}
              value={value[axis][i] ?? null}
              onCommit={(v) => {
                const measurements: [number, number, number] = [...value[axis]];
                measurements[i] = v;
                patch({ [axis]: measurements });
              }}
            />
          ))}
        </fieldset>
      ))}
      <NumberField
        label="Głębokość wnęki do przodu torów"
        value={value.d}
        min={100}
        max={1500}
        onCommit={(d) => patch({ d })}
      />
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-semibold text-sm">Pion ścian i dopasowanie</legend>
        <p className="text-muted-foreground text-xs">
          Odchyłka dodatnia oznacza, że górna krawędź ściany odchyla się na zewnątrz wnęki.
        </p>
        {(['l', 'r'] as const).map((key) => (
          <NumberField
            key={key}
            label={key === 'l' ? 'Odchyłka lewej ściany' : 'Odchyłka prawej ściany'}
            value={value.plumb?.[key] ?? null}
            min={-500}
            max={500}
            onCommit={(v) => patch({ plumb: { ...value.plumb, [key]: v } })}
            onClear={() => {
              const plumb = { ...value.plumb };
              delete plumb[key];
              patch({ plumb });
            }}
          />
        ))}
        <NumberField
          label="Luz przy każdej ścianie bocznej"
          value={clearance.side}
          min={0}
          max={100}
          onCommit={(side) => patch({ clearance: { ...clearance, side } })}
        />
        <NumberField
          label="Luz nad korpusami"
          value={clearance.top}
          min={0}
          max={100}
          onCommit={(top) => patch({ clearance: { ...clearance, top } })}
        />
        <NumberField
          label="Naddatek maskownic do trasowania"
          value={value.scribeAllowance ?? 15}
          min={0}
          max={100}
          onCommit={(scribeAllowance) => patch({ scribeAllowance })}
        />
      </fieldset>
      {layout && (
        <p className="text-sm">
          Korpusy łącznie {layout.dims.w} × {layout.dims.h} × {layout.dims.d} mm. Światło wspólnych drzwi{' '}
          {layout.opening.x1 - layout.opening.x0} × {layout.opening.y1} mm.
        </p>
      )}
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-semibold text-sm">Mocowanie torów</legend>
        <label className="grid gap-1 text-sm">
          Oparcie górnego toru
          <select
            className={fieldClass}
            value={value.topTrack ?? 'header'}
            onChange={(e) => patch({ topTrack: e.currentTarget.value === 'ceiling' ? 'ceiling' : 'header' })}
          >
            <option value="header">Pozioma płyta nośna z blendą</option>
            <option value="ceiling">Nośny, poziomy sufit</option>
          </select>
        </label>
        {(['floorFixing', ...(value.topTrack === 'ceiling' ? ['ceilingFixing' as const] : [])] as const).map((key) => (
          <label key={key} className="grid gap-1 text-sm">
            {key === 'floorFixing' ? 'Wybrane mocowanie do posadzki' : 'Wybrane mocowanie do stropu'}
            <input
              key={value[key] ?? ''}
              className={fieldClass}
              maxLength={160}
              defaultValue={value[key] ?? ''}
              onBlur={(e) => fixing(key, e.currentTarget.value)}
            />
          </label>
        ))}
      </fieldset>
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-semibold text-sm">Przeszkody</legend>
        <p className="text-muted-foreground text-xs">
          Uwzględnij potrzebne dojście serwisowe w wymiarach przeszkody. X biegnie w prawo, Y do góry, Z od tyłu ku
          drzwiom.
        </p>
        {obstacles.map((o, i) => (
          <fieldset key={o.id} className="grid gap-2 border-t pt-2">
            <legend className="text-sm">Przeszkoda {i + 1}</legend>
            <label className="grid gap-1 text-sm">
              Nazwa przeszkody
              <input
                className={fieldClass}
                key={o.name}
                defaultValue={o.name}
                maxLength={80}
                onBlur={(e) => {
                  if (e.currentTarget.value.trim()) editObstacle(i, { name: e.currentTarget.value.trim() });
                }}
              />
            </label>
            {(
              [
                ['x', 'Pozycja X'],
                ['y', 'Pozycja Y'],
                ['z', 'Pozycja Z'],
                ['w', 'Szerokość przeszkody'],
                ['h', 'Wysokość przeszkody'],
                ['d', 'Głębokość przeszkody'],
              ] as const
            ).map(([field, label]) => (
              <NumberField
                key={field}
                label={label}
                min={field === 'x' ? -1000 : field === 'y' || field === 'z' ? 0 : 1}
                max={field === 'h' || field === 'y' ? 6000 : field === 'z' || field === 'd' ? 3000 : 12000}
                value={o[field]}
                onCommit={(v) => editObstacle(i, { [field]: v })}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => patch({ obstacles: obstacles.filter((_, idx) => idx !== i) })}
            >
              Usuń przeszkodę {i + 1}
            </Button>
          </fieldset>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={obstacles.length >= 50}
          onClick={() =>
            patch({
              obstacles: [
                ...obstacles,
                {
                  id: Math.max(0, ...obstacles.map((o) => o.id)) + 1,
                  name: 'Przeszkoda',
                  x: 0,
                  y: 0,
                  z: 0,
                  w: 18,
                  h: 70,
                  d: 100,
                },
              ],
            })
          }
        >
          Dodaj przeszkodę
        </Button>
      </fieldset>
    </section>
  );
}
