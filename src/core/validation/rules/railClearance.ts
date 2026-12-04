import { diagnostic, type Rule } from '../rule';

/** Minimalna wolna wysokość pod drążkiem na krótkie ubrania (research 03, M1). */
export const railClearance: Rule = ({ result }) =>
  result.interiors.flatMap(({ rails }) =>
    rails.flatMap(({ hangingHeight, cellId }) =>
      hangingHeight < 1000
        ? [diagnostic('rail.clearance', 'warning', { height: hangingHeight, minimum: 1000 }, { nodes: [cellId] })]
        : [],
    ),
  );
