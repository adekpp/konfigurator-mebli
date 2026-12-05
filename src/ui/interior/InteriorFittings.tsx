import type { Catalog } from '@/core/catalog/types';
import { accessoryFrontRect, accessoryShape } from '@/core/engine/layout/accessoryShape';
import type { BuildResult, InteriorLayout } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { frontRect as frame } from './interiorModules';

export function InteriorFittings({
  design,
  layout,
  catalog,
  highlightedParts,
}: {
  design: BuildResult;
  layout: InteriorLayout;
  catalog: Catalog;
  highlightedParts?: ReadonlySet<string> | undefined;
}) {
  const drawerFronts = new Set(layout.drawers.map((d) => d.front));
  return (
    <g pointerEvents="none">
      {design.panels
        .filter((panel) => drawerFronts.has(panel.key))
        .map((panel) => (
          <rect
            key={panel.key}
            aria-label={`Czoło szuflady ${design.partLabels[panel.key]}`}
            {...frame(panelWorldBox(panel.placement, panel))}
            className="interior-drawer"
            data-highlighted={highlightedParts?.has(panel.key)}
          />
        ))}
      {(layout.accessories ?? []).map((a) => (
        <g key={a.key} aria-label={catalog.item(a.itemId)?.name} pointerEvents="none">
          {accessoryShape(a).map((shape) => {
            const { min, max } = accessoryFrontRect(shape);
            return (
              <rect
                key={`${shape.centre.x}/${shape.centre.y}/${shape.centre.z}`}
                x={min.x}
                y={-max.y}
                width={max.x - min.x}
                height={max.y - min.y}
                className="interior-rail"
              />
            );
          })}
        </g>
      ))}
      {layout.drawers.flatMap(
        (d) =>
          d.metal?.profiles
            .filter((p) => p.role === 'front' || p.role === 'frontBracket')
            .map((p) => (
              <rect
                key={p.key}
                aria-label={p.role === 'front' ? `Czoło szuflady ${design.partLabels[p.key]}` : undefined}
                {...frame(p.bounds)}
                className="interior-drawer"
                data-highlighted={highlightedParts?.has(p.parent)}
              />
            )) ?? [],
      )}
      {layout.rails.map(({ key, from, to, height, row, level }) => (
        <rect
          key={key}
          aria-label={[
            'Drążek',
            level === 'upper' ? 'górny' : level === 'lower' ? 'dolny' : '',
            row === 'front' ? 'z przodu' : row === 'rear' ? 'z tyłu' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          x={from.x}
          y={-from.y - height / 2}
          width={to.x - from.x}
          height={height}
          className="interior-rail"
          data-rail-row={row}
          data-highlighted={highlightedParts?.has(key)}
        />
      ))}
      {layout.hinged?.map((leaf) => {
        const { x, y, width, height } = frame(leaf.bounds);
        const edge = leaf.side === 'L' ? x : x + width;
        const opposite = leaf.side === 'L' ? x + width : x;
        return (
          <g
            key={leaf.key}
            aria-label={`Front uchylny ${design.partLabels[leaf.key]}`}
            pointerEvents="none"
            fill="none"
            stroke="currentColor"
            opacity={0.65}
          >
            <rect x={x} y={y} width={width} height={height} strokeWidth={2} />
            <path
              d={`M${opposite} ${y} L${edge} ${y + height / 2} L${opposite} ${y + height}`}
              strokeDasharray="12 10"
              strokeWidth={2}
            />
            {leaf.hinges.map((level) => (
              <circle key={level} cx={edge} cy={-level} r={5} fill="currentColor" />
            ))}
          </g>
        );
      })}
    </g>
  );
}
