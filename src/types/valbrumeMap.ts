export type ValbrumeBuildingCategory =
  | 'landmark'
  | 'commerce'
  | 'habitation'
  | 'reserved'
  | 'public_facility';

export type ValbrumeBuildingShape =
  | 'rect'
  | 'l_shape'
  | 'u_shape'
  | 'chamfered'
  | 'cross'
  | 'polygon';

export type ValbrumeZoneKind =
  | 'parcel'
  | 'courtyard'
  | 'garden'
  | 'park'
  | 'forest'
  | 'square'
  | 'playground'
  | 'cemetery'
  | 'water'
  | 'reserved_zone';

export type ValbrumeRoadType = 'main' | 'secondary' | 'alley' | 'footpath' | 'railway';

export type ValbrumeDecorationKind =
  | 'tree'
  | 'tree_cluster'
  | 'pine'
  | 'pine_cluster'
  | 'fountain'
  | 'playground'
  | 'cemetery'
  | 'plaza_circle'
  | 'hedge'
  | 'bench'
  | 'contour_ridge';

export interface ValbrumePoint {
  x: number;
  y: number;
}

export interface ValbrumePlaceDetails {
  address?: string;
  summary: string;
  description: string;
  illustrationUrl?: string;
  illustrationCaption?: string;
  characterName?: string;
  characterRole?: string;
  businessName?: string;
  businessType?: string;
  openingHours?: string;
  linkUrl?: string;
  linkLabel?: string;
  editionNote?: string;
}

export interface ValbrumeBuilding {
  id: string;
  name: string;
  /** Optional compact display label on map (supports \n for clean 2-line wrapping) */
  mapLabel?: string;
  category: ValbrumeBuildingCategory;
  shape: ValbrumeBuildingShape;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  /** Optional local polygon vertices relative to (x, y) center when shape === 'polygon' */
  points?: ValbrumePoint[];
  /** Wing ratio for L-shape or U-shape (0.3 to 0.7) */
  wingRatio?: number;
  color: string;
  strokeColor?: string;
  isClickable: boolean;
  isLandmark: boolean;
  /** Short reference number or symbol shown on map & legend (e.g. "1", "2") */
  mapNumber?: string;
  showLabelOnMap?: boolean;
  labelOffsetX?: number;
  labelOffsetY?: number;
  /** One or more residential addresses attributed to this building */
  residentialAddresses?: string[];
  /** Flag allowing a house to be marked occupied without ever naming a resident publicly */
  isOccupied?: boolean;
  /** Optional anonymous resident number shown publicly instead of a subscriber's name (e.g. 1 -> "n° 001") */
  residentNumber?: number;
  /** When true, completely hidden from public visitors, public search & A5 print until revealed */
  isHidden?: boolean;
  /** When true, marks a work-in-progress/provisional element strictly hidden on public & A5 print */
  isProvisional?: boolean;
  revealEditionLabel?: string;
  details: ValbrumePlaceDetails;
}

export interface ValbrumeStreet {
  id: string;
  name: string;
  roadType: ValbrumeRoadType;
  width: number;
  points: ValbrumePoint[];
  smooth?: boolean;
  showLabel?: boolean;
  labelOffsetPercent?: number;
  isHidden?: boolean;
  isProvisional?: boolean;
}

export interface ValbrumeZone {
  id: string;
  name: string;
  kind: ValbrumeZoneKind;
  points: ValbrumePoint[];
  fillColor?: string;
  strokeColor?: string;
  showLabel?: boolean;
  labelX?: number;
  labelY?: number;
  isClickable?: boolean;
  isHidden?: boolean;
  isProvisional?: boolean;
  details?: ValbrumePlaceDetails;
}

export interface ValbrumeDecoration {
  id: string;
  kind: ValbrumeDecorationKind;
  x: number;
  y: number;
  scale: number;
  rotation?: number;
  color?: string;
  label?: string;
  isHidden?: boolean;
  isProvisional?: boolean;
}

export interface ValbrumeMapLabel {
  id: string;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  rotation?: number;
  size?: 'sm' | 'md' | 'lg';
  style?: 'district' | 'landmark' | 'note' | 'relief';
  isHidden?: boolean;
  isProvisional?: boolean;
}

export interface ValbrumeAnnouncement {
  enabled: boolean;
  badgeLabel?: string;
  title: string;
  dateLabel?: string;
  mapNumber?: string;
  address?: string;
  message?: string;
  buildingId?: string;
}

export interface ValbrumeIntroBanner {
  enabled?: boolean;
  kicker: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
}

export interface ValbrumeMapMeta {
  title: string;
  subtitle: string;
  municipalityLabel: string;
  editionLabel: string;
  scaleLabel: string;
  coatOfArmsUrl: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
  backgroundColor: string;
  showGrid: boolean;
  showCompass: boolean;
  showLegend: boolean;
  showCoatOfArms: boolean;
  announcement?: ValbrumeAnnouncement;
  introBanner?: ValbrumeIntroBanner;
}

export interface ValbrumeMapData {
  schemaVersion: number;
  updatedAt: number;
  publishedAt?: number;
  meta: ValbrumeMapMeta;
  zones: ValbrumeZone[];
  streets: ValbrumeStreet[];
  buildings: ValbrumeBuilding[];
  decorations: ValbrumeDecoration[];
  labels: ValbrumeMapLabel[];
}

export interface ValbrumeMapAdminPayload {
  live: ValbrumeMapData;
  draft: ValbrumeMapData;
  hasUnpublishedChanges: boolean;
}

export type ValbrumeSelectedEntity =
  | { type: 'building'; id: string }
  | { type: 'street'; id: string }
  | { type: 'zone'; id: string }
  | { type: 'decoration'; id: string }
  | { type: 'label'; id: string }
  | null;
