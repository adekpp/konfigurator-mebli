import { applyCommand } from '@/core/edit/apply';
import type { EditCommand } from '@/core/edit/commands';
import { approxEq, CONTACT_TOL } from '@/core/numeric/tolerance';
import { diagnostic, type Rule } from '../rule';

export const partitionUnderOverlap: Rule = ({ project, result }) =>
  result.sliding.flatMap(({ tierId, overlapCentres, frontId }) => {
    const interior = result.interiors.find((layout) => layout.tierId === tierId);
    const root = interior?.nodes[0];
    if (!interior || !root) return [];
    const central = interior.dividers.flatMap((divider) =>
      divider.nodeId === root.id && divider.partKey && divider.kind === 'partition'
        ? [(divider.bounds.min.x + divider.bounds.max.x) / 2]
        : [],
    );
    const missing = overlapCentres.filter((centre) => !central.some((x) => approxEq(x, centre, CONTACT_TOL)));
    if (missing.length === 0) return [];
    const message = diagnostic(
      'partition.underOverlap',
      'warning',
      { count: missing.length },
      { nodes: [root.id, frontId] },
    );
    const command: EditCommand = {
      type: 'syncPartitionsToLeaves',
      nodeId: root.id,
      leafCount: overlapCentres.length + 1,
    };
    return [
      applyCommand(project, command).ok
        ? { ...message, fixes: [{ key: 'partition.sync', commands: [command] }] }
        : message,
    ];
  });
