import { type PanelSize, placementFromBoxMin } from '@/core/geometry/panelFrame';
import type { Vec3 } from '@/core/geometry/vec';
import type { Panel, PartKey } from '../types';
import { PANEL_ROLES, type PanelRole } from './roles';

interface PanelInput extends PanelSize {
  readonly key: PartKey;
  readonly role: PanelRole;
  readonly boardId: string;
  readonly min: Vec3;
}

export function createPanel({ key, role, boardId, min, l, w, t }: PanelInput): Panel {
  return {
    key,
    role,
    boardId,
    l,
    w,
    t,
    placement: placementFromBoxMin(PANEL_ROLES[role], { l, w, t }, min),
    edges: {},
    machining: [],
  };
}
