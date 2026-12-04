import { type Axis6, axis6 } from '@/core/geometry/axis6';

/**
 * Oś u prowadzi wzdłuż słojów. D1 jest od strony przeciwnej do v, a lico A jest w kierunku n.
 * Na bokach i wieńcach D1 wskazuje front, a A wnętrze. W listwach D1 wskazuje w górę, a A do środka cokołu.
 * W plecach L biegnie pionowo, D1 wskazuje lewą stronę, a A stronę wnętrza.
 */
export const PANEL_ROLES = {
  sideLeft: axis6('-y', '-z', '+x'),
  sideRight: axis6('+y', '-z', '-x'),
  top: axis6('-x', '-z', '-y'),
  bottom: axis6('+x', '-z', '+y'),
  plinthFront: axis6('+x', '-y', '-z'),
  plinthRear: axis6('-x', '-y', '+z'),
  back: axis6('-y', '+x', '+z'),
  slidingFilling: axis6('-y', '-x', '-z'),
  nicheFiller: axis6('-y', '+x', '+z'),
  nicheReturn: axis6('+y', '-z', '-x'),
  nicheHeader: axis6('+x', '-z', '+y'),
  nicheFascia: axis6('+x', '+y', '+z'),
  hingedLeft: axis6('+y', '+x', '-z'),
  hingedRight: axis6('-y', '-x', '-z'),
  // W skrzynce D1 jest górną krawędzią ściany, lico A jest skierowane do wnętrza.
  drawerLeft: axis6('+z', '-y', '+x'),
  drawerRight: axis6('-z', '-y', '-x'),
  drawerFront: axis6('+x', '-y', '-z'),
  drawerFacade: axis6('+x', '-y', '-z'),
  drawerBack: axis6('-x', '-y', '+z'),
  drawerBottom: axis6('+z', '+x', '+y'),
  drawerSpacer: axis6('-z', '-y', '-x'),
  partition: axis6('+y', '-z', '-x'),
  fixedShelf: axis6('-x', '-z', '-y'),
  adjShelf: axis6('-x', '-z', '-y'),
} satisfies Record<string, Axis6>;

export type PanelRole = keyof typeof PANEL_ROLES;
