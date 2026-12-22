import type { ValbrumeMapData } from '../types/valbrumeMap';
import savedValbrumeMapJson from './savedValbrumeMap.json';

export const VALBRUME_PALETTE = {
  creamGround: '#F6F1E5',
  creamBorder: '#D5C6AA',
  parcelFill: '#EFE8D7',
  parcelStroke: '#DFD4BE',
  courtyardFill: '#E9DFCC',
  courtyardStroke: '#D5C7AE',
  sageForest: '#BCCCA9',
  sageForestEdge: '#9EB38D',
  sageLight: '#D5E0CA',
  sageGarden: '#C8D6BA',
  sagePark: '#B8CAA6',
  sageTreeLight: '#97B08A',
  sageTreeDark: '#78926C',
  pineDark: '#637D5A',
  pineMid: '#77936D',
  squareStone: '#EAE0CC',
  squareStroke: '#C8B89A',
  waterFill: '#BFD2D3',
  waterStroke: '#7B9BA0',
  roadCasing: '#C9BCA4',
  roadMain: '#FFFDF8',
  roadSecondary: '#FBF7EE',
  roadAlley: '#F3ECDF',
  terracotta: '#C8785A',
  terracottaLight: '#D3896C',
  terracottaWarm: '#BE6E52',
  terracottaDeep: '#B6664B',
  terracottaStroke: '#8B4A33',
  burgundy: '#7A2334',
  burgundyDeep: '#681C2B',
  burgundyStroke: '#4A121D',
  reservedFill: '#C8785A',
  reservedStroke: '#8B4A33',
  inkPrimary: '#2E2620',
  inkSecondary: '#5F5347',
  inkMuted: '#847668',
} as const;

/**
 * Validated, permanent municipal map dataset for Valbrume.
 * Sourced directly from the saved map snapshot (savedValbrumeMap.json) so the village
 * is never procedurally regenerated and always matches the published layout immediately
 * on deployment as well as across editions of the Club.
 * ViewBox 1200 x 848 matches ISO A5 landscape (210mm x 148.5mm).
 */
export const DEFAULT_VALBRUME_MAP: ValbrumeMapData =
  savedValbrumeMapJson as unknown as ValbrumeMapData;
