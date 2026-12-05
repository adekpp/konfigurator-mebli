import { useEffect, useRef, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import type { BuildResult } from '@/core/engine/types';
import type { HingedFront, Project } from '@/core/model/schema';
import { findNode } from '@/core/model/traverse';
import { formatBuildDiagnostic, formatMm } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from '@/ui/forms/NumberField';

type Settings = NonNullable<Extract<EditCommand, { type: 'setHingedFront' }>['front']>;

export default function HingedFrontForm({
  project,
  nodeId,
  design,
  catalog,
  dispatch,
  focusOnMount = false,
}: {
  project: Project;
  nodeId: string;
  design: BuildResult;
  catalog: Catalog;
  dispatch: (command: EditCommand) => void;
  focusOnMount?: boolean;
}) {
  const [picked, setPicked] = useState('');
  const fieldset = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (!focusOnMount) return;
    fieldset.current?.scrollIntoView({ block: 'nearest' });
    fieldset.current?.focus({ preventScroll: true });
  }, [focusOnMount]);
  const location = findNode(project, nodeId);
  if (!location) return null;
  const unit = project.units[location.unitIndex];
  const tier = unit?.bodies[location.bodyIndex]?.tiers[location.tierIndex];
  if (!unit || !tier) return null;
  if (unit.type === 'builtIn' && !unit.fronts.some((f) => f.kind === 'hinged')) return null;
  const nodes = [tier.interior];
  let node = tier.interior;
  for (const index of location.path) {
    const child = node.kind === 'split' ? node.children[index] : undefined;
    if (!child) break;
    nodes.push(child);
    node = child;
  }
  const choices = nodes.reverse();
  const fronts = unit.fronts.filter((front): front is HingedFront => front.kind === 'hinged');
  const cover = picked || choices.find((n) => fronts.some((f) => f.covers === n.id))?.id || nodeId;
  const front = fronts.find((f) => f.covers === cover);
  const change = (value: Settings | null) => dispatch({ type: 'setHingedFront', nodeId: cover, front: value });
  const system = catalog.data.hingeSystems[0];
  const {
    kind: _kind,
    id: _id,
    covers: _covers,
    ...settings
  }: HingedFront = front ?? {
    kind: 'hinged',
    id: '',
    covers: cover,
    leaves: 2,
    hingeSide: 'L',
    style: 'overlay',
    hingeSystemId: system?.id ?? '',
  };
  const leaves =
    design.interiors.find((i) => i.tierId === tier.id)?.hinged?.filter((l) => l.frontId === front?.id) ?? [];
  return (
    <fieldset ref={fieldset} tabIndex={focusOnMount ? -1 : undefined} className="grid gap-2 border-t pt-3">
      <legend className="font-medium text-sm">Drzwi uchylne</legend>
      <label className="grid gap-1 text-sm">
        Obszar frontu
        <select className={fieldClass} value={cover} onChange={(e) => setPicked(e.currentTarget.value)}>
          {choices.map((n) => (
            <option key={n.id} value={n.id}>
              {n.id === tier.interior.id
                ? 'Cały korpus'
                : n.kind === 'cell'
                  ? 'Wybrana komora'
                  : `Grupa komór (${n.id})`}
            </option>
          ))}
        </select>
      </label>
      {front ? (
        <>
          <label className="grid gap-1 text-sm">
            Skrzydła uchylne
            <select
              className={fieldClass}
              value={settings.leaves === 2 ? 'pair' : (settings.hingeSide ?? 'L')}
              onChange={(e) =>
                change({
                  ...settings,
                  leaves: e.target.value === 'pair' ? 2 : 1,
                  hingeSide: e.target.value === 'R' ? 'R' : 'L',
                })
              }
            >
              <option value="pair">Para lewa i prawa</option>
              <option value="L">Pojedyncze lewe</option>
              <option value="R">Pojedyncze prawe</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Osadzenie frontu
            <select
              className={fieldClass}
              value={settings.style}
              onChange={(e) => change({ ...settings, style: e.target.value === 'inset' ? 'inset' : 'overlay' })}
            >
              <option value="overlay">Nakładany</option>
              <option value="inset">Wpuszczany</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            System zawiasów
            <select
              className={fieldClass}
              value={settings.hingeSystemId}
              onChange={(e) => change({ ...settings, hingeSystemId: e.target.value })}
            >
              {catalog.data.hingeSystems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Uchwyt frontu
            <select
              className={fieldClass}
              value={settings.handleId ?? ''}
              onChange={(e) => {
                const { handleId: _, ...others } = settings;
                change(e.target.value ? { ...others, handleId: e.target.value } : others);
              }}
            >
              <option value="">Bez uchwytu</option>
              {catalog.data.hardware
                .filter((item) => item.kind === 'frontPull')
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
          {leaves.map((l) => (
            <p key={l.key} className="text-xs">
              {design.partLabels[l.key]} · {formatMm(l.bounds.max.x - l.bounds.min.x)} ×{' '}
              {formatMm(l.bounds.max.y - l.bounds.min.y)} · {l.hinges.length} ×{' '}
              {catalog.item(l.hingeItemId)?.manufacturerCode} · B {formatMm(l.cupB)}
              {l.adjustment !== 0 && ` · korekta nałożenia ${formatMm(l.adjustment)}`}
            </p>
          ))}
          {[
            ...new Set(
              design.diagnostics
                .filter((d) => d.ruleId.startsWith('hinge.') && d.targets.nodes?.includes(front.id))
                .map((d) => formatBuildDiagnostic(d.key, d.params)),
            ),
          ].map((message) => (
            <p key={message} className="text-destructive text-xs">
              {message}
            </p>
          ))}
          <Button type="button" size="sm" variant="outline" onClick={() => change(null)}>
            Usuń front uchylny
          </Button>
        </>
      ) : (
        <Button type="button" size="sm" variant="outline" disabled={!system} onClick={() => change(settings)}>
          Dodaj drzwi uchylne
        </Button>
      )}
    </fieldset>
  );
}
