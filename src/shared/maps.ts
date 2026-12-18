import type {
  CityDef,
  GameMode,
  MapDefinition,
  PlayerColorId,
  RouteColor,
  RouteDef,
  TicketDef,
  TrainColor,
} from './types';

export const ROUTE_POINTS: Record<number, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 10,
  6: 15,
};

export interface ColorStyleMeta {
  id: TrainColor | 'gray';
  label: string;
  fill: string;
  stroke: string;
  text: string;
  symbolName: string;
  /** Compact monochrome symbol drawn inside cards & free tracks */
  symbolChar: string;
}

export const TRAIN_COLORS: Exclude<TrainColor, 'wild'>[] = [
  'red',
  'blue',
  'green',
  'yellow',
  'orange',
  'pink',
  'black',
  'white',
];

export const COLOR_STYLES: Record<TrainColor | 'gray', ColorStyleMeta> = {
  red: {
    id: 'red',
    label: 'Red',
    fill: '#C0392B',
    stroke: '#7E1E15',
    text: '#FFF9F2',
    symbolName: 'Flame',
    symbolChar: '▲',
  },
  blue: {
    id: 'blue',
    label: 'Blue',
    fill: '#1F5D99',
    stroke: '#113A63',
    text: '#F5FAFF',
    symbolName: 'Wave',
    symbolChar: '●',
  },
  green: {
    id: 'green',
    label: 'Green',
    fill: '#287D52',
    stroke: '#164E32',
    text: '#F3FFF8',
    symbolName: 'Clover',
    symbolChar: '♣',
  },
  yellow: {
    id: 'yellow',
    label: 'Yellow',
    fill: '#E5B22C',
    stroke: '#8D6709',
    text: '#2B1F06',
    symbolName: 'Sun',
    symbolChar: '★',
  },
  orange: {
    id: 'orange',
    label: 'Orange',
    fill: '#D96B1F',
    stroke: '#883D0B',
    text: '#FFF9F2',
    symbolName: 'Diamond',
    symbolChar: '◆',
  },
  pink: {
    id: 'pink',
    label: 'Magenta',
    fill: '#AD3B7E',
    stroke: '#6C1C4B',
    text: '#FFF5FB',
    symbolName: 'Spade',
    symbolChar: '♠',
  },
  black: {
    id: 'black',
    label: 'Black',
    fill: '#2E3136',
    stroke: '#111316',
    text: '#F7F4EC',
    symbolName: 'Cross',
    symbolChar: '✚',
  },
  white: {
    id: 'white',
    label: 'Ivory',
    fill: '#F7F3E7',
    stroke: '#7B705D',
    text: '#2A241C',
    symbolName: 'Ring',
    symbolChar: '◎',
  },
  wild: {
    id: 'wild',
    label: 'Wild',
    fill: '#6E4499',
    stroke: '#3C1D5E',
    text: '#FFFDF7',
    symbolName: 'Locomotive',
    symbolChar: '✦',
  },
  gray: {
    id: 'gray',
    label: 'Any Color',
    fill: '#9C9485',
    stroke: '#5E574B',
    text: '#1F1B15',
    symbolName: 'Any',
    symbolChar: '═',
  },
};

export interface PlayerColorMeta {
  id: PlayerColorId;
  label: string;
  hex: string;
  dark: string;
  light: string;
  text: string;
  emblem: string;
}

export const PLAYER_COLORS: Record<PlayerColorId, PlayerColorMeta> = {
  crimson: {
    id: 'crimson',
    label: 'Bavarian Red',
    hex: '#B33226',
    dark: '#6D1811',
    light: '#FCECE9',
    text: '#FFFFFF',
    emblem: 'I',
  },
  prussian: {
    id: 'prussian',
    label: 'Prussian Blue',
    hex: '#1E5485',
    dark: '#0E3152',
    light: '#E7F1FA',
    text: '#FFFFFF',
    emblem: 'II',
  },
  forest: {
    id: 'forest',
    label: 'Black Forest',
    hex: '#226B48',
    dark: '#103D27',
    light: '#E7F6EE',
    text: '#FFFFFF',
    emblem: 'III',
  },
  ochre: {
    id: 'ochre',
    label: 'Imperial Gold',
    hex: '#C48B17',
    dark: '#7A5205',
    light: '#FDF6E2',
    text: '#1F1604',
    emblem: 'IV',
  },
  plum: {
    id: 'plum',
    label: 'Rhineland Plum',
    hex: '#7A356B',
    dark: '#4A1940',
    light: '#F6EBF4',
    text: '#FFFFFF',
    emblem: 'V',
  },
};

export const PLAYER_COLOR_ORDER: PlayerColorId[] = [
  'crimson',
  'prussian',
  'forest',
  'ochre',
  'plum',
];

export const AI_CONDUCTORS = [
  { name: 'Otto', profile: 'builder' as const },
  { name: 'Greta', profile: 'express' as const },
  { name: 'Lukas', profile: 'builder' as const },
  { name: 'Klara', profile: 'express' as const },
];

/**
 * Stylized, geographically faithful silhouette of Germany inside 900x1060 SVG atlas.
 * Spans roughly x: 105..795, y: 65..995.
 */
export const GERMANY_OUTLINE_PATH = [
  'M 365 72',
  'L 428 76 L 452 112 L 502 128 L 560 118 L 622 108 L 680 124 L 725 148',
  'L 732 205 L 758 265 L 786 332 L 775 398 L 796 462 L 772 522',
  'L 718 552 L 664 590 L 656 645 L 696 704 L 748 765 L 732 822',
  'L 702 885 L 716 938 L 654 962 L 592 978 L 520 968 L 456 984',
  'L 392 958 L 324 948 L 252 964 L 204 946 L 198 874 L 222 802',
  'L 234 734 L 182 706 L 136 664 L 122 598 L 132 525 L 114 452',
  'L 142 385 L 178 326 L 188 262 L 226 218 L 284 202 L 322 154 L 348 102 Z',
].join(' ');

export const GERMANY_RIVERS = [
  {
    name: 'Rhein',
    path: 'M 152 388 Q 186 468 205 545 T 258 672 T 236 815 T 212 942',
  },
  {
    name: 'Elbe',
    path: 'M 332 182 Q 418 228 492 308 T 598 424 T 736 518',
  },
  {
    name: 'Donau',
    path: 'M 255 868 Q 378 825 495 776 T 646 742 T 736 778',
  },
];

export const ALL_GERMAN_CITIES: Record<string, CityDef> = {
  kiel: { id: 'kiel', name: 'Kiel', x: 404, y: 122, labelDx: 0, labelDy: -18, labelAnchor: 'middle', region: 'north' },
  rostock: { id: 'rostock', name: 'Rostock', x: 562, y: 146, labelDx: 0, labelDy: -18, labelAnchor: 'middle', region: 'north' },
  hamburg: { id: 'hamburg', name: 'Hamburg', x: 416, y: 214, labelDx: -14, labelDy: -16, labelAnchor: 'end', region: 'north' },
  bremen: { id: 'bremen', name: 'Bremen', x: 304, y: 252, labelDx: -14, labelDy: -14, labelAnchor: 'end', region: 'north' },
  hannover: { id: 'hannover', name: 'Hannover', x: 400, y: 342, labelDx: 14, labelDy: -14, labelAnchor: 'start', region: 'central' },
  magdeburg: { id: 'magdeburg', name: 'Magdeburg', x: 534, y: 356, labelDx: 0, labelDy: -18, labelAnchor: 'middle', region: 'central' },
  berlin: { id: 'berlin', name: 'Berlin', x: 668, y: 306, labelDx: 16, labelDy: -12, labelAnchor: 'start', region: 'east' },
  muenster: { id: 'muenster', name: 'Münster', x: 222, y: 374, labelDx: -14, labelDy: -12, labelAnchor: 'end', region: 'west' },
  dortmund: { id: 'dortmund', name: 'Dortmund', x: 226, y: 460, labelDx: -16, labelDy: -12, labelAnchor: 'end', region: 'west' },
  koeln: { id: 'koeln', name: 'Köln', x: 184, y: 544, labelDx: -16, labelDy: 4, labelAnchor: 'end', region: 'west' },
  kassel: { id: 'kassel', name: 'Kassel', x: 382, y: 472, labelDx: 0, labelDy: -18, labelAnchor: 'middle', region: 'central' },
  erfurt: { id: 'erfurt', name: 'Erfurt', x: 514, y: 492, labelDx: 0, labelDy: -18, labelAnchor: 'middle', region: 'central' },
  leipzig: { id: 'leipzig', name: 'Leipzig', x: 604, y: 452, labelDx: 14, labelDy: -14, labelAnchor: 'start', region: 'east' },
  dresden: { id: 'dresden', name: 'Dresden', x: 726, y: 494, labelDx: 14, labelDy: 4, labelAnchor: 'start', region: 'east' },
  frankfurt: { id: 'frankfurt', name: 'Frankfurt', x: 318, y: 604, labelDx: -16, labelDy: -12, labelAnchor: 'end', region: 'west' },
  saarbruecken: { id: 'saarbruecken', name: 'Saarbrücken', x: 182, y: 678, labelDx: -14, labelDy: 16, labelAnchor: 'end', region: 'west' },
  mannheim: { id: 'mannheim', name: 'Mannheim', x: 294, y: 702, labelDx: -16, labelDy: 12, labelAnchor: 'end', region: 'west' },
  wuerzburg: { id: 'wuerzburg', name: 'Würzburg', x: 432, y: 632, labelDx: 0, labelDy: -17, labelAnchor: 'middle', region: 'central' },
  nuernberg: { id: 'nuernberg', name: 'Nürnberg', x: 536, y: 676, labelDx: 14, labelDy: -12, labelAnchor: 'start', region: 'south' },
  regensburg: { id: 'regensburg', name: 'Regensburg', x: 644, y: 744, labelDx: 14, labelDy: 2, labelAnchor: 'start', region: 'south' },
  stuttgart: { id: 'stuttgart', name: 'Stuttgart', x: 356, y: 786, labelDx: -14, labelDy: -12, labelAnchor: 'end', region: 'south' },
  freiburg: { id: 'freiburg', name: 'Freiburg', x: 244, y: 896, labelDx: 0, labelDy: 24, labelAnchor: 'middle', region: 'south' },
  ulm: { id: 'ulm', name: 'Ulm', x: 446, y: 842, labelDx: 0, labelDy: 22, labelAnchor: 'middle', region: 'south' },
  muenchen: { id: 'muenchen', name: 'München', x: 586, y: 882, labelDx: 16, labelDy: 14, labelAnchor: 'start', region: 'south' },
};

function makePair(
  baseId: string,
  from: string,
  to: string,
  length: number,
  colorA: RouteColor,
  colorB: RouteColor,
  curve = 0
): RouteDef[] {
  const idA = `${baseId}_a`;
  const idB = `${baseId}_b`;
  return [
    { id: idA, from, to, length, color: colorA, doubleId: idB, parallelSide: -1, curve },
    { id: idB, from, to, length, color: colorB, doubleId: idA, parallelSide: 1, curve },
  ];
}

// ---------------------------------------------------------------------------
// QUICK DISPATCH MAP (15 Iconic Hubs, 29 Corridors, Lengths 1–4, 20 Trains)
// Designed so every city has >= 2 distinct corridors and cross-Germany detours
// exist even after 2–3p double-track locks.
// ---------------------------------------------------------------------------
const QUICK_CITY_IDS = [
  'hamburg',
  'bremen',
  'hannover',
  'berlin',
  'dortmund',
  'koeln',
  'kassel',
  'leipzig',
  'dresden',
  'frankfurt',
  'wuerzburg',
  'nuernberg',
  'stuttgart',
  'freiburg',
  'muenchen',
];

const QUICK_ROUTES: RouteDef[] = [
  { id: 'q_ham_bre', from: 'hamburg', to: 'bremen', length: 2, color: 'blue' },
  { id: 'q_ham_han', from: 'hamburg', to: 'hannover', length: 2, color: 'orange' },
  ...makePair('q_ham_ber', 'hamburg', 'berlin', 4, 'red', 'yellow'),
  { id: 'q_bre_han', from: 'bremen', to: 'hannover', length: 2, color: 'white' },
  { id: 'q_bre_dor', from: 'bremen', to: 'dortmund', length: 3, color: 'green' },
  { id: 'q_han_ber', from: 'hannover', to: 'berlin', length: 4, color: 'black' },
  { id: 'q_han_dor', from: 'hannover', to: 'dortmund', length: 3, color: 'pink' },
  ...makePair('q_han_kas', 'hannover', 'kassel', 2, 'gray', 'blue'),
  { id: 'q_han_lei', from: 'hannover', to: 'leipzig', length: 3, color: 'yellow' },
  ...makePair('q_ber_lei', 'berlin', 'leipzig', 2, 'orange', 'white'),
  { id: 'q_ber_dre', from: 'berlin', to: 'dresden', length: 3, color: 'green' },
  { id: 'q_dor_koe', from: 'dortmund', to: 'koeln', length: 1, color: 'gray' },
  { id: 'q_dor_kas', from: 'dortmund', to: 'kassel', length: 2, color: 'red' },
  ...makePair('q_koe_fra', 'koeln', 'frankfurt', 2, 'black', 'pink'),
  { id: 'q_koe_fre', from: 'koeln', to: 'freiburg', length: 4, color: 'yellow', curve: -26 },
  { id: 'q_kas_fra', from: 'kassel', to: 'frankfurt', length: 2, color: 'white' },
  { id: 'q_kas_lei', from: 'kassel', to: 'leipzig', length: 3, color: 'blue' },
  { id: 'q_kas_wue', from: 'kassel', to: 'wuerzburg', length: 3, color: 'green' },
  { id: 'q_lei_dre', from: 'leipzig', to: 'dresden', length: 2, color: 'red' },
  { id: 'q_lei_nue', from: 'leipzig', to: 'nuernberg', length: 4, color: 'pink' },
  { id: 'q_dre_nue', from: 'dresden', to: 'nuernberg', length: 4, color: 'orange' },
  { id: 'q_fra_wue', from: 'frankfurt', to: 'wuerzburg', length: 2, color: 'gray' },
  { id: 'q_fra_stu', from: 'frankfurt', to: 'stuttgart', length: 3, color: 'red' },
  { id: 'q_wue_nue', from: 'wuerzburg', to: 'nuernberg', length: 2, color: 'yellow' },
  { id: 'q_wue_stu', from: 'wuerzburg', to: 'stuttgart', length: 2, color: 'blue' },
  ...makePair('q_nue_mue', 'nuernberg', 'muenchen', 3, 'black', 'green'),
  { id: 'q_stu_fre', from: 'stuttgart', to: 'freiburg', length: 2, color: 'orange' },
  { id: 'q_stu_mue', from: 'stuttgart', to: 'muenchen', length: 3, color: 'white' },
  { id: 'q_fre_mue', from: 'freiburg', to: 'muenchen', length: 4, color: 'pink', curve: 18 },
];

const QUICK_SHORT_TICKETS: TicketDef[] = [
  { id: 'qs_1', from: 'hamburg', to: 'kassel', points: 4, tier: 'short' },
  { id: 'qs_2', from: 'bremen', to: 'koeln', points: 4, tier: 'short' },
  { id: 'qs_3', from: 'hannover', to: 'leipzig', points: 3, tier: 'short' },
  { id: 'qs_4', from: 'berlin', to: 'dresden', points: 3, tier: 'short' },
  { id: 'qs_5', from: 'dortmund', to: 'frankfurt', points: 3, tier: 'short' },
  { id: 'qs_6', from: 'koeln', to: 'stuttgart', points: 5, tier: 'short' },
  { id: 'qs_7', from: 'kassel', to: 'nuernberg', points: 5, tier: 'short' },
  { id: 'qs_8', from: 'frankfurt', to: 'muenchen', points: 6, tier: 'short' },
  { id: 'qs_9', from: 'wuerzburg', to: 'freiburg', points: 4, tier: 'short' },
  { id: 'qs_10', from: 'leipzig', to: 'nuernberg', points: 4, tier: 'short' },
  { id: 'qs_11', from: 'stuttgart', to: 'muenchen', points: 3, tier: 'short' },
  { id: 'qs_12', from: 'hamburg', to: 'berlin', points: 4, tier: 'short' },
  { id: 'qs_13', from: 'bremen', to: 'kassel', points: 4, tier: 'short' },
  { id: 'qs_14', from: 'dortmund', to: 'wuerzburg', points: 5, tier: 'short' },
  { id: 'qs_15', from: 'dresden', to: 'kassel', points: 5, tier: 'short' },
  { id: 'qs_16', from: 'hannover', to: 'frankfurt', points: 4, tier: 'short' },
];

const QUICK_LONG_TICKETS: TicketDef[] = [
  { id: 'ql_1', from: 'hamburg', to: 'muenchen', points: 11, tier: 'long' },
  { id: 'ql_2', from: 'berlin', to: 'freiburg', points: 12, tier: 'long' },
  { id: 'ql_3', from: 'bremen', to: 'dresden', points: 9, tier: 'long' },
  { id: 'ql_4', from: 'koeln', to: 'berlin', points: 9, tier: 'long' },
  { id: 'ql_5', from: 'dortmund', to: 'muenchen', points: 9, tier: 'long' },
  { id: 'ql_6', from: 'hamburg', to: 'stuttgart', points: 9, tier: 'long' },
  { id: 'ql_7', from: 'berlin', to: 'muenchen', points: 9, tier: 'long' },
  { id: 'ql_8', from: 'dresden', to: 'freiburg', points: 11, tier: 'long' },
  { id: 'ql_9', from: 'bremen', to: 'muenchen', points: 10, tier: 'long' },
  { id: 'ql_10', from: 'koeln', to: 'dresden', points: 8, tier: 'long' },
  { id: 'ql_11', from: 'hamburg', to: 'freiburg', points: 11, tier: 'long' },
  { id: 'ql_12', from: 'hannover', to: 'muenchen', points: 8, tier: 'long' },
];

// ---------------------------------------------------------------------------
// STANDARD GRAND TOUR MAP (24 Iconic German Cities, 48 Corridors, 40 Trains)
// ---------------------------------------------------------------------------
const STANDARD_ROUTES: RouteDef[] = [
  // North Coast
  { id: 's_kie_ham', from: 'kiel', to: 'hamburg', length: 2, color: 'black' },
  { id: 's_kie_ros', from: 'kiel', to: 'rostock', length: 3, color: 'orange' },
  { id: 's_ros_ham', from: 'rostock', to: 'hamburg', length: 3, color: 'blue' },
  { id: 's_ros_ber', from: 'rostock', to: 'berlin', length: 4, color: 'pink' },
  { id: 's_ham_bre', from: 'hamburg', to: 'bremen', length: 2, color: 'white' },
  ...makePair('s_ham_han', 'hamburg', 'hannover', 3, 'red', 'green'),
  ...makePair('s_ham_ber', 'hamburg', 'berlin', 5, 'yellow', 'blue'),
  // North-West & Ruhr
  { id: 's_bre_han', from: 'bremen', to: 'hannover', length: 2, color: 'orange' },
  { id: 's_bre_mue', from: 'bremen', to: 'muenster', length: 3, color: 'black' },
  { id: 's_mue_han', from: 'muenster', to: 'hannover', length: 3, color: 'pink' },
  { id: 's_mue_dor', from: 'muenster', to: 'dortmund', length: 2, color: 'gray' },
  { id: 's_dor_koe', from: 'dortmund', to: 'koeln', length: 2, color: 'blue' },
  { id: 's_dor_kas', from: 'dortmund', to: 'kassel', length: 3, color: 'green' },
  { id: 's_dor_han', from: 'dortmund', to: 'hannover', length: 4, color: 'white' },
  // Central & East
  { id: 's_han_mag', from: 'hannover', to: 'magdeburg', length: 3, color: 'blue' },
  ...makePair('s_han_kas', 'hannover', 'kassel', 3, 'gray', 'yellow'),
  { id: 's_mag_ber', from: 'magdeburg', to: 'berlin', length: 3, color: 'red' },
  { id: 's_mag_lei', from: 'magdeburg', to: 'leipzig', length: 2, color: 'orange' },
  { id: 's_mag_erf', from: 'magdeburg', to: 'erfurt', length: 3, color: 'black' },
  ...makePair('s_ber_lei', 'berlin', 'leipzig', 3, 'white', 'green'),
  { id: 's_ber_dre', from: 'berlin', to: 'dresden', length: 4, color: 'black' },
  { id: 's_lei_dre', from: 'leipzig', to: 'dresden', length: 2, color: 'yellow' },
  { id: 's_lei_erf', from: 'leipzig', to: 'erfurt', length: 2, color: 'pink' },
  { id: 's_dre_nue', from: 'dresden', to: 'nuernberg', length: 6, color: 'orange', curve: 14 },
  { id: 's_dre_reg', from: 'dresden', to: 'regensburg', length: 6, color: 'blue', curve: -18 },
  // Rhineland & Heart of Germany
  ...makePair('s_koe_fra', 'koeln', 'frankfurt', 3, 'red', 'black'),
  { id: 's_koe_saa', from: 'koeln', to: 'saarbruecken', length: 3, color: 'yellow' },
  { id: 's_kas_fra', from: 'kassel', to: 'frankfurt', length: 3, color: 'white' },
  { id: 's_kas_erf', from: 'kassel', to: 'erfurt', length: 3, color: 'orange' },
  { id: 's_kas_wue', from: 'kassel', to: 'wuerzburg', length: 4, color: 'blue' },
  { id: 's_erf_wue', from: 'erfurt', to: 'wuerzburg', length: 3, color: 'green' },
  { id: 's_erf_nue', from: 'erfurt', to: 'nuernberg', length: 4, color: 'red' },
  { id: 's_saa_man', from: 'saarbruecken', to: 'mannheim', length: 2, color: 'green' },
  { id: 's_saa_fre', from: 'saarbruecken', to: 'freiburg', length: 4, color: 'pink' },
  ...makePair('s_fra_man', 'frankfurt', 'mannheim', 2, 'gray', 'orange'),
  { id: 's_fra_wue', from: 'frankfurt', to: 'wuerzburg', length: 2, color: 'pink' },
  // South, Black Forest & Bavaria
  { id: 's_man_stu', from: 'mannheim', to: 'stuttgart', length: 2, color: 'blue' },
  { id: 's_man_fre', from: 'mannheim', to: 'freiburg', length: 4, color: 'white' },
  { id: 's_wue_nue', from: 'wuerzburg', to: 'nuernberg', length: 2, color: 'black' },
  { id: 's_wue_stu', from: 'wuerzburg', to: 'stuttgart', length: 3, color: 'yellow' },
  { id: 's_nue_reg', from: 'nuernberg', to: 'regensburg', length: 2, color: 'green' },
  { id: 's_nue_ulm', from: 'nuernberg', to: 'ulm', length: 4, color: 'pink' },
  ...makePair('s_nue_mue', 'nuernberg', 'muenchen', 4, 'red', 'white'),
  { id: 's_reg_mue', from: 'regensburg', to: 'muenchen', length: 3, color: 'yellow' },
  { id: 's_stu_fre', from: 'stuttgart', to: 'freiburg', length: 3, color: 'red' },
  { id: 's_stu_ulm', from: 'stuttgart', to: 'ulm', length: 2, color: 'gray' },
  { id: 's_fre_ulm', from: 'freiburg', to: 'ulm', length: 4, color: 'black' },
  { id: 's_ulm_mue', from: 'ulm', to: 'muenchen', length: 3, color: 'orange' },
];

const STANDARD_SHORT_TICKETS: TicketDef[] = [
  { id: 'ss_1', from: 'kiel', to: 'berlin', points: 7, tier: 'short' },
  { id: 'ss_2', from: 'rostock', to: 'leipzig', points: 7, tier: 'short' },
  { id: 'ss_3', from: 'hamburg', to: 'kassel', points: 6, tier: 'short' },
  { id: 'ss_4', from: 'bremen', to: 'koeln', points: 7, tier: 'short' },
  { id: 'ss_5', from: 'muenster', to: 'frankfurt', points: 7, tier: 'short' },
  { id: 'ss_6', from: 'dortmund', to: 'mannheim', points: 6, tier: 'short' },
  { id: 'ss_7', from: 'koeln', to: 'stuttgart', points: 7, tier: 'short' },
  { id: 'ss_8', from: 'hannover', to: 'erfurt', points: 6, tier: 'short' },
  { id: 'ss_9', from: 'magdeburg', to: 'dresden', points: 4, tier: 'short' },
  { id: 'ss_10', from: 'berlin', to: 'erfurt', points: 5, tier: 'short' },
  { id: 'ss_11', from: 'kassel', to: 'nuernberg', points: 6, tier: 'short' },
  { id: 'ss_12', from: 'frankfurt', to: 'nuernberg', points: 4, tier: 'short' },
  { id: 'ss_13', from: 'saarbruecken', to: 'stuttgart', points: 4, tier: 'short' },
  { id: 'ss_14', from: 'mannheim', to: 'muenchen', points: 7, tier: 'short' },
  { id: 'ss_15', from: 'wuerzburg', to: 'regensburg', points: 4, tier: 'short' },
  { id: 'ss_16', from: 'stuttgart', to: 'muenchen', points: 5, tier: 'short' },
  { id: 'ss_17', from: 'freiburg', to: 'muenchen', points: 7, tier: 'short' },
  { id: 'ss_18', from: 'leipzig', to: 'nuernberg', points: 6, tier: 'short' },
  { id: 'ss_19', from: 'dresden', to: 'wuerzburg', points: 7, tier: 'short' },
  { id: 'ss_20', from: 'hamburg', to: 'magdeburg', points: 6, tier: 'short' },
  { id: 'ss_21', from: 'ulm', to: 'frankfurt', points: 6, tier: 'short' },
  { id: 'ss_22', from: 'erfurt', to: 'regensburg', points: 6, tier: 'short' },
];

const STANDARD_LONG_TICKETS: TicketDef[] = [
  { id: 'sl_1', from: 'kiel', to: 'muenchen', points: 17, tier: 'long' },
  { id: 'sl_2', from: 'rostock', to: 'freiburg', points: 19, tier: 'long' },
  { id: 'sl_3', from: 'hamburg', to: 'muenchen', points: 15, tier: 'long' },
  { id: 'sl_4', from: 'hamburg', to: 'freiburg', points: 16, tier: 'long' },
  { id: 'sl_5', from: 'bremen', to: 'dresden', points: 11, tier: 'long' },
  { id: 'sl_6', from: 'bremen', to: 'regensburg', points: 14, tier: 'long' },
  { id: 'sl_7', from: 'berlin', to: 'freiburg', points: 16, tier: 'long' },
  { id: 'sl_8', from: 'berlin', to: 'saarbruecken', points: 14, tier: 'long' },
  { id: 'sl_9', from: 'berlin', to: 'muenchen', points: 13, tier: 'long' },
  { id: 'sl_10', from: 'koeln', to: 'dresden', points: 12, tier: 'long' },
  { id: 'sl_11', from: 'koeln', to: 'berlin', points: 12, tier: 'long' },
  { id: 'sl_12', from: 'dortmund', to: 'muenchen', points: 13, tier: 'long' },
  { id: 'sl_13', from: 'dresden', to: 'saarbruecken', points: 13, tier: 'long' },
  { id: 'sl_14', from: 'dresden', to: 'freiburg', points: 15, tier: 'long' },
  { id: 'sl_15', from: 'kiel', to: 'stuttgart', points: 15, tier: 'long' },
  { id: 'sl_16', from: 'rostock', to: 'muenchen', points: 16, tier: 'long' },
];

export const MAPS: Record<GameMode, MapDefinition> = {
  quick: {
    mode: 'quick',
    title: 'Quick Dispatch',
    subtitle: '15 German Hubs · 20 Trains · ~8–10 min',
    startingTrains: 20,
    maxPlayers: 4,
    bonusLongest: 6,
    bonusGlobetrotter: 6,
    cities: QUICK_CITY_IDS.map((id) => ALL_GERMAN_CITIES[id]),
    routes: QUICK_ROUTES,
    shortTickets: QUICK_SHORT_TICKETS,
    longTickets: QUICK_LONG_TICKETS,
  },
  standard: {
    mode: 'standard',
    title: 'Standard Grand Tour',
    subtitle: '24 German Cities · 40 Trains · ~15–20 min',
    startingTrains: 40,
    maxPlayers: 5,
    bonusLongest: 10,
    bonusGlobetrotter: 10,
    cities: Object.values(ALL_GERMAN_CITIES),
    routes: STANDARD_ROUTES,
    shortTickets: STANDARD_SHORT_TICKETS,
    longTickets: STANDARD_LONG_TICKETS,
  },
};

export function getMap(mode: GameMode): MapDefinition {
  return MAPS[mode];
}

export function getCityName(cityId: string): string {
  return ALL_GERMAN_CITIES[cityId]?.name ?? cityId;
}
