import { axisOf, negate, type SignedAxis } from '@/core/geometry/axis6';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { AXES, type Axis, type Box3, type Vec3 } from '@/core/geometry/vec';
import { CONTACT_TOL, OVERLAP_TOL } from '@/core/numeric/tolerance';
import type { Panel } from '../types';

export interface PlacedPanel {
  readonly panel: Panel;
  readonly box: Box3;
}

export function placed(panel: Panel): PlacedPanel {
  return { panel, box: panelWorldBox(panel.placement, panel) };
}

export interface Contact {
  readonly host: PlacedPanel;
  readonly guest: PlacedPanel;
  readonly outward: SignedAxis;
  readonly run: Axis;
  readonly start: number;
  readonly end: number;
  readonly at: Vec3;
}

/** Styk czoła gościa z licem gospodarza. Tolerancja uwzględnia luz po zaokrągleniu formatki. */
export function buttContact(host: PlacedPanel, guest: PlacedPanel): Contact | undefined {
  const normal = axisOf(host.panel.placement.axes.n);
  const guestThickness = axisOf(guest.panel.placement.axes.n);
  if (normal === guestThickness) return undefined;
  const run = AXES.find((axis) => axis !== normal && axis !== guestThickness);
  if (!run) return undefined;

  const crossStart = Math.max(host.box.min[guestThickness], guest.box.min[guestThickness]);
  const crossEnd = Math.min(host.box.max[guestThickness], guest.box.max[guestThickness]);
  const start = Math.max(host.box.min[run], guest.box.min[run]);
  const end = Math.min(host.box.max[run], guest.box.max[run]);
  if (end - start <= OVERLAP_TOL || crossEnd - crossStart <= OVERLAP_TOL) return undefined;

  const distancePositive = guest.box.min[normal] - host.box.max[normal];
  const distanceNegative = host.box.min[normal] - guest.box.max[normal];
  const sign = touching(distancePositive) ? '+' : touching(distanceNegative) ? '-' : undefined;
  if (!sign) return undefined;
  const inward = `${sign}${normal}` as SignedAxis;
  const at = { x: 0, y: 0, z: 0 };
  at[normal] = sign === '+' ? host.box.min[normal] : host.box.max[normal];
  at[guestThickness] = (guest.box.min[guestThickness] + guest.box.max[guestThickness]) / 2;
  return { host, guest, outward: negate(inward), run, start, end, at };
}

function touching(distance: number): boolean {
  return distance >= -OVERLAP_TOL && distance <= CONTACT_TOL;
}

/** Współrzędna lica albo krawędzi w kierunku normalnej w świecie. */
export function plane(box: Box3, normal: SignedAxis): number {
  return (normal[0] === '+' ? box.max : box.min)[axisOf(normal)];
}
