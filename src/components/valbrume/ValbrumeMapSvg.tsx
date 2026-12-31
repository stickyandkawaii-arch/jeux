import React, { useMemo, useRef, useState } from 'react';
import {
  ValbrumeBuilding,
  ValbrumeDecoration,
  ValbrumeMapData,
  ValbrumeMapLabel,
  ValbrumePoint,
  ValbrumeSelectedEntity,
  ValbrumeStreet,
  ValbrumeZone,
} from '../../types/valbrumeMap';
import { VALBRUME_PALETTE } from '../../data/defaultValbrumeMap';
import {
  buildBuildingLocalPath,
  buildBuildingPlanDetailPath,
  buildReadableStreetTextPath,
  buildStreetPath,
  buildZonePath,
  getPolygonCentroid,
  isSafeImageUrl,
  isValbrumeHabitationUsed,
  maskProvisionalBuildingAsHabitation,
} from '../../utils/valbrumeMapGeometry';
import { buildSvgRoutePath, type ValbrumeRouteResult } from '../../utils/valbrumeRouting';

export type ValbrumeHabitationOverlayMode = 'off' | 'used' | 'free' | 'both';

export type ValbrumeCanvasTool =
  | 'select'
  | 'add_landmark'
  | 'add_habitation'
  | 'add_provisional'
  | 'add_street'
  | 'add_garden'
  | 'add_forest'
  | 'add_square'
  | 'add_tree'
  | 'add_pine'
  | 'add_fountain'
  | 'add_playground'
  | 'add_cemetery'
  | 'add_label';

export interface ValbrumeMapSvgProps {
  svgRef?: React.RefObject<SVGSVGElement | null>;
  mapData: ValbrumeMapData;
  /** True when admin is editing directly on canvas */
  editMode?: boolean;
  /** Active tool in admin editor */
  activeTool?: ValbrumeCanvasTool;
  /** Currently selected entity (for public detail highlight or admin editor handles) */
  selectedEntity?: ValbrumeSelectedEntity;
  /** Highlighted entity IDs from search */
  highlightedIds?: Set<string>;
  /** Entity IDs flagged by collision/overlap quality audit (admin edit mode only) */
  auditIssueEntityIds?: Set<string>;
  /** Admin-only overlay highlighting used vs free habitations on the map */
  adminHabitationOverlay?: ValbrumeHabitationOverlayMode;
  /** Admin-only set of building IDs linked to a Mail Club subscriber */
  assignedBuildingIds?: Set<string>;
  /** Admin-only: allow clicking any habitation (empty or occupied) to assign a subscriber */
  isAdminHabitationInteractive?: boolean;
  /** Subscriber-only: highlight the logged-in user's assigned fictional home */
  myHomeBuildingId?: string | null;
  /** Optional walking itinerary overlay (excluded from print/PDF exports) */
  activeRoute?: ValbrumeRouteResult | null;
  /** Optional single endpoint pins displayed before both A and B are chosen */
  routeOriginPoint?: ValbrumePoint | null;
  routeDestinationPoint?: ValbrumePoint | null;
  /** Active map-picking mode for selecting departure (A) or arrival (B) directly on the map */
  routePickMode?: 'origin' | 'destination' | null;
  /** Draft points while drawing a new street or zone */
  drawingPoints?: ValbrumePoint[];
  onSelectBuilding?: (building: ValbrumeBuilding) => void;
  onSelectZone?: (zone: ValbrumeZone) => void;
  onPickRoutePoint?: (pt: ValbrumePoint) => void;
  onSelectEntity?: (entity: ValbrumeSelectedEntity) => void;
  onCanvasClick?: (pt: ValbrumePoint) => void;
  onUpdateBuilding?: (id: string, patch: Partial<ValbrumeBuilding>) => void;
  onUpdateDecoration?: (id: string, patch: Partial<ValbrumeDecoration>) => void;
  onUpdateLabel?: (id: string, patch: Partial<ValbrumeMapLabel>) => void;
  onUpdateStreetPoint?: (streetId: string, pointIndex: number, pt: ValbrumePoint) => void;
  onInsertStreetPoint?: (streetId: string, afterIndex: number, pt: ValbrumePoint) => void;
  onUpdateZonePoint?: (zoneId: string, pointIndex: number, pt: ValbrumePoint) => void;
  onInsertZonePoint?: (zoneId: string, afterIndex: number, pt: ValbrumePoint) => void;
}

type DragAction =
  | { kind: 'move_building'; id: string; startSvg: ValbrumePoint; origX: number; origY: number }
  | {
      kind: 'resize_building';
      id: string;
      corner: 'nw' | 'ne' | 'se' | 'sw';
      origX: number;
      origY: number;
      origW: number;
      origH: number;
      rotation: number;
    }
  | { kind: 'rotate_building'; id: string; centerX: number; centerY: number }
  | { kind: 'move_decoration'; id: string; startSvg: ValbrumePoint; origX: number; origY: number }
  | { kind: 'move_label'; id: string; startSvg: ValbrumePoint; origX: number; origY: number }
  | { kind: 'move_street_pt'; streetId: string; index: number }
  | { kind: 'move_zone_pt'; zoneId: string; index: number };

const GRID_COLS = ['A', 'B', 'C', 'D', 'E', 'F'];
const GRID_ROWS = ['1', '2', '3', '4'];

/** Discreet 2D topographic mountain contour curves framing the village slopes (strictly vector, zero invented text) */
const MOUNTAIN_CONTOUR_PATHS = [
  // North-west foothills (behind north-west forest)
  'M 36 296 Q 112 270 184 228 T 308 158 Q 376 120 456 96',
  'M 36 254 Q 104 226 172 192 T 292 126 Q 352 94 424 68',
  'M 36 212 Q 92 188 154 156 T 264 96 Q 318 68 386 40',
  // North-east mountain slopes (behind north-east forest)
  'M 648 40 Q 748 92 856 124 T 1044 166 Q 1106 180 1164 196',
  'M 716 40 Q 812 80 912 106 T 1084 140 Q 1126 150 1164 162',
  'M 804 40 Q 888 68 972 86 T 1164 122',
  'M 918 40 Q 1002 60 1076 74 T 1164 88',
  // Eastern woodland rise
  'M 1164 268 Q 1112 316 1094 378 T 1112 482 Q 1128 518 1164 548',
  'M 1164 316 Q 1128 352 1118 402 T 1134 476 Q 1146 498 1164 516',
];

export const ValbrumeMapSvg: React.FC<ValbrumeMapSvgProps> = ({
  svgRef,
  mapData,
  editMode = false,
  activeTool = 'select',
  selectedEntity = null,
  highlightedIds,
  auditIssueEntityIds,
  adminHabitationOverlay = 'off',
  assignedBuildingIds,
  isAdminHabitationInteractive = false,
  myHomeBuildingId = null,
  activeRoute = null,
  routeOriginPoint = null,
  routeDestinationPoint = null,
  routePickMode = null,
  drawingPoints = [],
  onSelectBuilding,
  onSelectZone,
  onPickRoutePoint,
  onSelectEntity,
  onCanvasClick,
  onUpdateBuilding,
  onUpdateDecoration,
  onUpdateLabel,
  onUpdateStreetPoint,
  onInsertStreetPoint,
  onUpdateZonePoint,
  onInsertZonePoint,
}) => {
  const internalSvgRef = useRef<SVGSVGElement | null>(null);
  const resolvedRef = svgRef || internalSvgRef;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragAction | null>(null);
  const [legendFilter, setLegendFilter] = useState<
    'public' | 'commerce' | 'habitation' | 'playground' | 'cemetery' | null
  >(null);

  const activeLegendFilter = !editMode || activeTool === 'select' ? legendFilter : null;

  const toggleLegendFilter = (
    kind: 'public' | 'commerce' | 'habitation' | 'playground' | 'cemetery',
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    setLegendFilter((prev) => (prev === kind ? null : kind));
  };

  const matchesLegendBuilding = (b: ValbrumeBuilding) => {
    if (!activeLegendFilter) return true;
    if (activeLegendFilter === 'public') {
      return b.category === 'landmark' || b.category === 'public_facility';
    }
    if (activeLegendFilter === 'commerce') return b.category === 'commerce';
    if (activeLegendFilter === 'habitation') {
      return b.category === 'habitation' || b.category === 'reserved';
    }
    return false;
  };

  const matchesLegendDecoration = (d: ValbrumeDecoration) => {
    if (!activeLegendFilter) return true;
    if (activeLegendFilter === 'playground') return d.kind === 'playground';
    if (activeLegendFilter === 'cemetery') return d.kind === 'cemetery';
    return false;
  };

  const matchesLegendZone = (z: ValbrumeZone) => {
    if (!activeLegendFilter) return true;
    if (activeLegendFilter === 'playground') return z.kind === 'playground';
    if (activeLegendFilter === 'cemetery') return z.kind === 'cemetery';
    return false;
  };

  const vw = mapData.meta.viewBoxWidth || 1200;
  const vh = mapData.meta.viewBoxHeight || 848;
  const margin = 34;

  const clientToSvgPoint = (clientX: number, clientY: number): ValbrumePoint | null => {
    const svg = resolvedRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.round(local.x * 10) / 10,
      y: Math.round(local.y * 10) / 10,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!editMode || !drag) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (drag.kind === 'move_building' && onUpdateBuilding) {
      const dx = pt.x - drag.startSvg.x;
      const dy = pt.y - drag.startSvg.y;
      onUpdateBuilding(drag.id, {
        x: Math.round(Math.max(40, Math.min(vw - 40, drag.origX + dx))),
        y: Math.round(Math.max(40, Math.min(vh - 40, drag.origY + dy))),
      });
    } else if (drag.kind === 'resize_building' && onUpdateBuilding) {
      const rad = (-drag.rotation * Math.PI) / 180;
      const dx = pt.x - drag.origX;
      const dy = pt.y - drag.origY;
      const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
      const localY = dx * Math.sin(rad) + dy * Math.cos(rad);
      const nextW = Math.round(Math.max(18, Math.min(320, Math.abs(localX) * 2)));
      const nextH = Math.round(Math.max(16, Math.min(260, Math.abs(localY) * 2)));
      onUpdateBuilding(drag.id, { width: nextW, height: nextH });
    } else if (drag.kind === 'rotate_building' && onUpdateBuilding) {
      const angleRad = Math.atan2(pt.y - drag.centerY, pt.x - drag.centerX);
      const deg = Math.round((angleRad * 180) / Math.PI + 90);
      const normalized = ((deg + 180) % 360 + 360) % 360 - 180;
      const snapped = e.shiftKey ? Math.round(normalized / 15) * 15 : normalized;
      onUpdateBuilding(drag.id, { rotation: snapped });
    } else if (drag.kind === 'move_decoration' && onUpdateDecoration) {
      const dx = pt.x - drag.startSvg.x;
      const dy = pt.y - drag.startSvg.y;
      onUpdateDecoration(drag.id, {
        x: Math.round(Math.max(40, Math.min(vw - 40, drag.origX + dx))),
        y: Math.round(Math.max(40, Math.min(vh - 40, drag.origY + dy))),
      });
    } else if (drag.kind === 'move_label' && onUpdateLabel) {
      const dx = pt.x - drag.startSvg.x;
      const dy = pt.y - drag.startSvg.y;
      onUpdateLabel(drag.id, {
        x: Math.round(Math.max(40, Math.min(vw - 40, drag.origX + dx))),
        y: Math.round(Math.max(40, Math.min(vh - 40, drag.origY + dy))),
      });
    } else if (drag.kind === 'move_street_pt' && onUpdateStreetPoint) {
      onUpdateStreetPoint(drag.streetId, drag.index, {
        x: Math.round(Math.max(36, Math.min(vw - 36, pt.x))),
        y: Math.round(Math.max(36, Math.min(vh - 36, pt.y))),
      });
    } else if (drag.kind === 'move_zone_pt' && onUpdateZonePoint) {
      onUpdateZonePoint(drag.zoneId, drag.index, {
        x: Math.round(Math.max(36, Math.min(vw - 36, pt.x))),
        y: Math.round(Math.max(36, Math.min(vh - 36, pt.y))),
      });
    }
  };

  const handleSvgPointerUp = () => {
    if (drag) setDrag(null);
  };

  const handleBackgroundClick = (e: React.MouseEvent<SVGRectElement>) => {
    if (!editMode) {
      if (legendFilter) setLegendFilter(null);
      onSelectEntity?.(null);
      return;
    }
    if (activeTool !== 'select' && onCanvasClick) {
      const pt = clientToSvgPoint(e.clientX, e.clientY);
      if (pt) onCanvasClick(pt);
    } else {
      onSelectEntity?.(null);
    }
  };

  // Split non-square zones (rendered beneath roads) vs public squares (rendered cleanly over road ends so streets open seamlessly into squares)
  const orderedBaseZones = useMemo(() => {
    const order: Record<string, number> = {
      forest: 1,
      parcel: 2,
      park: 3,
      garden: 4,
      courtyard: 5,
      reserved_zone: 6,
      water: 7,
    };
    return [...mapData.zones]
      .filter((z) => z.kind !== 'square' && (editMode || (!z.isHidden && !z.isProvisional)))
      .sort((a, b) => (order[a.kind] || 2) - (order[b.kind] || 2));
  }, [mapData.zones, editMode]);

  const visibleSquares = useMemo(
    () =>
      mapData.zones.filter(
        (z) => z.kind === 'square' && (editMode || (!z.isHidden && !z.isProvisional))
      ),
    [mapData.zones, editMode]
  );

  const visibleStreets = useMemo(
    () => mapData.streets.filter((s) => editMode || (!s.isHidden && !s.isProvisional)),
    [mapData.streets, editMode]
  );

  const visibleBuildings = useMemo(() => {
    const list: ValbrumeBuilding[] = [];
    for (const b of mapData.buildings) {
      if (editMode) {
        list.push(b);
      } else if (b.isProvisional) {
        list.push(maskProvisionalBuildingAsHabitation(b));
      } else if (!b.isHidden) {
        list.push(b);
      }
    }
    return list.sort((a, b) => Number(a.isLandmark) - Number(b.isLandmark));
  }, [mapData.buildings, editMode]);

  const visibleDecorations = useMemo(
    () => mapData.decorations.filter((d) => editMode || (!d.isHidden && !d.isProvisional)),
    [mapData.decorations, editMode]
  );

  const visibleLabels = useMemo(
    () => mapData.labels.filter((l) => editMode || (!l.isHidden && !l.isProvisional)),
    [mapData.labels, editMode]
  );

  // Numbered landmark index for the municipal legend (excludes hidden/provisional places, zero truncation)
  const legendLandmarks = useMemo(() => {
    return mapData.buildings
      .filter(
        (b) =>
          !b.isHidden &&
          !b.isProvisional &&
          (b.isLandmark || b.category === 'landmark' || b.category === 'commerce')
      )
      .sort((a, b) => (Number(a.mapNumber) || 999) - (Number(b.mapNumber) || 999))
      .slice(0, 20);
  }, [mapData.buildings]);

  const selectedBuilding =
    editMode && selectedEntity?.type === 'building'
      ? mapData.buildings.find((b) => b.id === selectedEntity.id) || null
      : null;
  const selectedStreet =
    editMode && selectedEntity?.type === 'street'
      ? mapData.streets.find((s) => s.id === selectedEntity.id) || null
      : null;
  const selectedZone =
    editMode && selectedEntity?.type === 'zone'
      ? mapData.zones.find((z) => z.id === selectedEntity.id) || null
      : null;

  const hasCustomCoat = isSafeImageUrl(mapData.meta.coatOfArmsUrl);

  const renderDecoration = (d: ValbrumeDecoration) => {
    const isSelected = selectedEntity?.type === 'decoration' && selectedEntity.id === d.id;

    const handlePointerDown = (e: React.PointerEvent) => {
      if (!editMode || activeTool !== 'select') return;
      e.stopPropagation();
      const pt = clientToSvgPoint(e.clientX, e.clientY);
      if (!pt) return;
      onSelectEntity?.({ type: 'decoration', id: d.id });
      setDrag({ kind: 'move_decoration', id: d.id, startSvg: pt, origX: d.x, origY: d.y });
    };

    const baseDecoOpacity = d.isHidden || d.isProvisional ? 0.42 : 1;
    const isSpecialPlaceDeco = d.kind === 'playground' || d.kind === 'cemetery';
    const decoOpacity = activeLegendFilter
      ? matchesLegendDecoration(d)
        ? baseDecoOpacity
        : isSpecialPlaceDeco
          ? 0.16
          : 0.38
      : baseDecoOpacity;

    return (
      <g
        key={d.id}
        data-print-exclude={d.isHidden || d.isProvisional ? 'true' : undefined}
        transform={`translate(${d.x}, ${d.y}) rotate(${d.rotation || 0}) scale(${d.scale || 1})`}
        opacity={decoOpacity}
        style={{ transition: 'opacity 180ms ease' }}
        pointerEvents={editMode && activeTool !== 'select' ? 'none' : undefined}
        onPointerDown={handlePointerDown}
        className={editMode && activeTool === 'select' ? 'cursor-move' : undefined}
      >
        {d.kind === 'tree' && (
          <g>
            <circle cx="1.5" cy="2" r="10.5" fill="#5D6B55" opacity="0.16" />
            <circle
              cx="0"
              cy="0"
              r="10"
              fill={d.color || VALBRUME_PALETTE.sageTreeLight}
              stroke="#68805E"
              strokeWidth="0.9"
            />
            <circle cx="-2.2" cy="-2" r="5.5" fill="#ACC39E" opacity="0.55" />
            <circle cx="0" cy="0" r="1.4" fill="#5F7556" opacity="0.7" />
          </g>
        )}

        {d.kind === 'tree_cluster' && (
          <g>
            <circle cx="-7.5" cy="-3.5" r="9.5" fill="#5D6B55" opacity="0.14" />
            <circle cx="8" cy="-2" r="10.5" fill="#5D6B55" opacity="0.14" />
            <circle cx="1" cy="8" r="9" fill="#5D6B55" opacity="0.14" />
            <circle cx="-8.5" cy="-4.5" r="9" fill={d.color || VALBRUME_PALETTE.sageTreeLight} stroke="#68805E" strokeWidth="0.85" />
            <circle cx="7" cy="-3.5" r="10" fill={VALBRUME_PALETTE.sageTreeDark} stroke="#5F7556" strokeWidth="0.85" />
            <circle cx="0" cy="6.5" r="8.5" fill="#A6BC98" stroke="#68805E" strokeWidth="0.85" />
            <circle cx="-10" cy="-6" r="4" fill="#C1D4B4" opacity="0.45" />
            <circle cx="5.5" cy="-5.5" r="4.5" fill="#9BB38E" opacity="0.45" />
            <circle cx="-1" cy="5.5" r="3.5" fill="#C5D8B8" opacity="0.45" />
          </g>
        )}

        {d.kind === 'fountain' && (
          <g>
            {/* Outer octagonal stone terrace */}
            <circle cx="0" cy="0" r="24" fill="#E3D7BF" stroke="#B7A587" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="19" fill="#F2E9D8" stroke="#A69476" strokeWidth="1.1" />
            {/* Water basin */}
            <circle cx="0" cy="0" r="15.2" fill={VALBRUME_PALETTE.waterFill} stroke={VALBRUME_PALETTE.waterStroke} strokeWidth="1" />
            {/* Concentric ripples */}
            <circle cx="0" cy="0" r="11" fill="none" stroke="#E4F0F0" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.85" />
            <circle cx="0" cy="0" r="6.8" fill="none" stroke="#89AAB0" strokeWidth="0.8" />
            {/* Central stone finial */}
            <circle cx="0" cy="0" r="3.6" fill="#E9DEC8" stroke="#8C7B63" strokeWidth="0.9" />
            <circle cx="0" cy="0" r="1.2" fill="#7A2334" opacity="0.7" />
          </g>
        )}

        {d.kind === 'plaza_circle' && (
          <g>
            <circle cx="0" cy="0" r="18" fill="#E5DAC3" stroke="#BCA98B" strokeWidth="1" strokeDasharray="2 2" />
            <circle cx="0" cy="0" r="6" fill="#D5C6AA" />
          </g>
        )}

        {d.kind === 'bench' && (
          <g>
            <rect x="-8" y="-2.5" width="16" height="5" rx="1.2" fill="#A68265" stroke="#6E523D" strokeWidth="0.7" />
            <line x1="-6" y1="0" x2="6" y2="0" stroke="#DFCBB8" strokeWidth="0.55" opacity="0.7" />
          </g>
        )}

        {d.kind === 'pine' && (
          <g>
            <circle cx="1.2" cy="1.8" r="9" fill="#465941" opacity="0.16" />
            <polygon
              points="0,-10.5 2.8,-4.2 9.2,-5.5 4.8,-0.5 10,3.2 3.8,4 4.8,9.8 0,5.5 -4.8,9.8 -3.8,4 -10,3.2 -4.8,-0.5 -9.2,-5.5 -2.8,-4.2"
              fill={d.color || VALBRUME_PALETTE.pineMid}
              stroke={VALBRUME_PALETTE.pineDark}
              strokeWidth="0.75"
              strokeLinejoin="round"
            />
            <polygon
              points="0,-5.4 1.6,-2 5,-2.5 2.5,0.2 5,2.2 1.8,2.2 0,5.2 -1.8,2.2 -5,2.2 -2.5,0.2 -5,-2.5 -1.6,-2"
              fill="#97B28B"
              opacity="0.55"
            />
            <circle cx="0" cy="0" r="1.2" fill="#4B6244" />
          </g>
        )}

        {d.kind === 'pine_cluster' && (
          <g>
            {[
              { tx: -9, ty: -4, sc: 0.92, col: VALBRUME_PALETTE.pineDark },
              { tx: 8, ty: -3, sc: 1.0, col: VALBRUME_PALETTE.pineMid },
              { tx: 0, ty: 7, sc: 0.88, col: '#6E8965' },
            ].map((p, idx) => (
              <g key={idx} transform={`translate(${p.tx}, ${p.ty}) scale(${p.sc})`}>
                <circle cx="1.1" cy="1.6" r="8.6" fill="#465941" opacity="0.14" />
                <polygon
                  points="0,-10 2.6,-4 8.8,-5.2 4.5,-0.5 9.4,3 3.5,3.8 4.5,9.2 0,5.2 -4.5,9.2 -3.5,3.8 -9.4,3 -4.5,-0.5 -8.8,-5.2 -2.6,-4"
                  fill={p.col}
                  stroke="#536B4C"
                  strokeWidth="0.75"
                  strokeLinejoin="round"
                />
                <circle cx="0" cy="0" r="1.1" fill="#445A3E" />
              </g>
            ))}
          </g>
        )}

        {d.kind === 'hedge' && (
          <g>
            <rect x="-18" y="-4.5" width="36" height="9" rx="4.5" fill={d.color || VALBRUME_PALETTE.sageTreeDark} stroke="#5F7556" strokeWidth="0.8" />
          </g>
        )}

        {d.kind === 'playground' && (
          <g>
            {/* Soft contact shadow */}
            <rect x="-34.5" y="-23.5" width="72" height="50" rx="9" fill="#5D6B55" opacity="0.14" />
            {/* Fenced warm sand clearing */}
            <rect
              x="-36"
              y="-25"
              width="72"
              height="50"
              rx="8.5"
              fill={d.color || '#F1E2C1'}
              stroke="#AE8657"
              strokeWidth="1.25"
              strokeDasharray="3.8 2.2"
            />
            {/* Inner sandy stipple */}
            <rect
              x="-33.5"
              y="-22.5"
              width="67"
              height="45"
              rx="6.5"
              fill="url(#valbrume-playground-pattern)"
              pointerEvents="none"
            />
            {/* Corner wooden fence posts */}
            {[
              [-32, -21],
              [32, -21],
              [-32, 21],
              [32, 21],
            ].map(([px, py], idx) => (
              <circle key={idx} cx={px} cy={py} r="1.6" fill="#8C643C" stroke="#F8EEDB" strokeWidth="0.4" />
            ))}

            {/* Mini bench along top edge */}
            <g transform="translate(0, -20.2)">
              <rect x="-6.5" y="-1.7" width="13" height="3.4" rx="1" fill="#A68265" stroke="#6E523D" strokeWidth="0.55" />
              <line x1="-4.8" y1="0" x2="4.8" y2="0" stroke="#DFCBB8" strokeWidth="0.45" opacity="0.8" />
            </g>

            {/* 1. Wooden sandbox (top-left) */}
            <g transform="translate(-17, -8)">
              <rect x="-11" y="-8.5" width="22" height="17" rx="1.6" fill="#B88D63" stroke="#7A5738" strokeWidth="0.85" />
              <rect x="-8.4" y="-6" width="16.8" height="12" rx="0.8" fill="#FAF2E0" stroke="#D9C398" strokeWidth="0.55" />
              {/* Tiny bucket & shovel */}
              <circle cx="-3.5" cy="-1.2" r="2.3" fill="#C45C4F" stroke="#7A3229" strokeWidth="0.5" />
              <circle cx="-3.5" cy="-1.2" r="1" fill="#E8A298" opacity="0.8" />
              <line x1="1.5" y1="2.2" x2="5.4" y2="-2.2" stroke="#5D838A" strokeWidth="1.2" strokeLinecap="round" />
              <ellipse cx="1.2" cy="2.6" rx="1.8" ry="1.2" transform="rotate(-38 1.2 2.6)" fill="#6C959C" stroke="#3F6066" strokeWidth="0.45" />
            </g>

            {/* 2. Slide / Toboggan (top-right) */}
            <g transform="translate(17, -8)">
              {/* Landing pad */}
              <ellipse cx="4.5" cy="6.8" rx="7.5" ry="3.6" fill="#E5D0A8" stroke="#C7AE80" strokeWidth="0.55" />
              {/* Ladder */}
              <line x1="-11.5" y1="-4.8" x2="-6.5" y2="-4.8" stroke="#7A5738" strokeWidth="0.95" />
              <line x1="-11.5" y1="1" x2="-6.5" y2="1" stroke="#7A5738" strokeWidth="0.95" />
              <line x1="-10.2" y1="-4.8" x2="-10.2" y2="1" stroke="#8C643C" strokeWidth="0.8" />
              <line x1="-8.2" y1="-4.8" x2="-8.2" y2="1" stroke="#8C643C" strokeWidth="0.8" />
              {/* Platform tower */}
              <rect x="-6.5" y="-6.5" width="9.5" height="9.5" rx="1" fill="#B88D63" stroke="#6E4F34" strokeWidth="0.85" />
              <rect x="-4.5" y="-4.5" width="5.5" height="5.5" rx="0.5" fill="#D9BA93" opacity="0.65" />
              {/* Terracotta chute */}
              <path
                d="M 2.5 -4.2 L 10.5 5.2 L 6.2 8.2 L -1.8 -1.2 Z"
                fill="#BA544B"
                stroke="#7A2F29"
                strokeWidth="0.8"
                strokeLinejoin="round"
              />
              <line x1="1.2" y1="-2.2" x2="8" y2="6.2" stroke="#E0948B" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
            </g>

            {/* 3. Swing set / Balançoire (bottom-left) */}
            <g transform="translate(-16.5, 11.5)">
              {/* Ground shadow */}
              <line x1="-12" y1="2.8" x2="12" y2="2.8" stroke="#B69C72" strokeWidth="2.8" strokeLinecap="round" opacity="0.42" />
              {/* Top horizontal beam */}
              <line x1="-11.5" y1="0" x2="11.5" y2="0" stroke="#7A5738" strokeWidth="2.3" strokeLinecap="round" />
              {/* A-frame end supports */}
              <line x1="-11" y1="-5.2" x2="-11" y2="5.2" stroke="#8C643C" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="11" y1="-5.2" x2="11" y2="5.2" stroke="#8C643C" strokeWidth="1.5" strokeLinecap="round" />
              {/* Two hanging wooden swing seats */}
              <rect x="-6.4" y="-3.4" width="4.4" height="6.8" rx="0.9" fill="#D9BA93" stroke="#6E4F34" strokeWidth="0.65" />
              <line x1="-4.2" y1="-3.4" x2="-4.2" y2="3.4" stroke="#8C643C" strokeWidth="0.55" opacity="0.6" />
              <rect x="2" y="-3.4" width="4.4" height="6.8" rx="0.9" fill="#D9BA93" stroke="#6E4F34" strokeWidth="0.65" />
              <line x1="4.2" y1="-3.4" x2="4.2" y2="3.4" stroke="#8C643C" strokeWidth="0.55" opacity="0.6" />
            </g>

            {/* 4. Vintage merry-go-round / Tourniquet (bottom-right) */}
            <g transform="translate(17, 11)">
              <circle cx="0.8" cy="1.2" r="9.4" fill="#9E8762" opacity="0.22" />
              {/* 4 pastel heritage quadrants */}
              <path d="M 0 0 L 0 -9 A 9 9 0 0 1 9 0 Z" fill="#7C9A70" />
              <path d="M 0 0 L 9 0 A 9 9 0 0 1 0 9 Z" fill="#C8785A" />
              <path d="M 0 0 L 0 9 A 9 9 0 0 1 -9 0 Z" fill="#DAB668" />
              <path d="M 0 0 L -9 0 A 9 9 0 0 1 0 -9 Z" fill="#6D9399" />
              <circle cx="0" cy="0" r="9" fill="none" stroke="#6E523D" strokeWidth="0.95" />
              <line x1="-8.8" y1="0" x2="8.8" y2="0" stroke="#F6ECE0" strokeWidth="0.9" opacity="0.85" />
              <line x1="0" y1="-8.8" x2="0" y2="8.8" stroke="#F6ECE0" strokeWidth="0.9" opacity="0.85" />
              <circle cx="0" cy="0" r="2.2" fill="#F2E1B4" stroke="#6E523D" strokeWidth="0.7" />
            </g>

            {/* Optional label underneath */}
            {d.label && (
              <text
                x="0"
                y="34.5"
                textAnchor="middle"
                fontSize="8.2"
                fontWeight="700"
                letterSpacing="0.09em"
                fill="#6B4F32"
                paintOrder="stroke"
                stroke={VALBRUME_PALETTE.creamGround}
                strokeWidth="3"
                strokeOpacity="0.92"
                pointerEvents="none"
              >
                {d.label.toUpperCase()}
              </text>
            )}
          </g>
        )}

        {d.kind === 'cemetery' && (
          <g>
            {/* Soft contact shadow */}
            <rect x="-34.5" y="-23.5" width="72" height="50" rx="4" fill="#4A4A42" opacity="0.14" />
            {/* Stone-walled muted sage cemetery ground */}
            <rect
              x="-36"
              y="-25"
              width="72"
              height="50"
              rx="3.5"
              fill={d.color || '#DFE6D7'}
              stroke="#7A7368"
              strokeWidth="1.6"
            />
            {/* Inner low masonry rim */}
            <rect
              x="-33.2"
              y="-22.2"
              width="66.4"
              height="44.4"
              rx="2"
              fill="url(#valbrume-cemetery-pattern)"
              stroke="#A39B8F"
              strokeWidth="0.65"
              strokeDasharray="3.5 2"
              pointerEvents="none"
            />
            {/* Central gravel cross pathways */}
            <rect x="-33" y="-3.2" width="66" height="6.4" fill="#ECE5D6" stroke="#C9BFA9" strokeWidth="0.45" />
            <rect x="-3.4" y="-22" width="6.8" height="44" fill="#ECE5D6" stroke="#C9BFA9" strokeWidth="0.45" />
            {/* Central circular gravel rond-point */}
            <circle cx="0" cy="0" r="6.8" fill="#ECE5D6" stroke="#C2B8A3" strokeWidth="0.55" />

            {/* Wrought-iron gate gap at bottom center */}
            <rect x="-6.5" y="23.2" width="13" height="3.6" fill={VALBRUME_PALETTE.creamGround} />
            <line x1="-5" y1="25" x2="5" y2="25" stroke="#4D4842" strokeWidth="0.9" strokeDasharray="2 1.2" />
            <rect x="-7.4" y="23.3" width="2.4" height="3.4" rx="0.4" fill="#635D54" />
            <rect x="5" y="23.3" width="2.4" height="3.4" rx="0.4" fill="#635D54" />

            {/* Corner stone piers */}
            {[
              [-36, -25],
              [36, -25],
              [-36, 25],
              [36, 25],
            ].map(([px, py], idx) => (
              <rect
                key={idx}
                x={px - 2.1}
                y={py - 2.1}
                width="4.2"
                height="4.2"
                rx="0.6"
                fill="#70695F"
                stroke="#F5F0E6"
                strokeWidth="0.4"
              />
            ))}

            {/* 4 quadrants of neat French stone graves / dalles funéraires */}
            {[
              // Top-left quadrant
              { x: -24.5, y: -15.5, w: 6.2, h: 4.2, flower: '#BA6E72' },
              { x: -16, y: -15.5, w: 6.2, h: 4.2 },
              { x: -24.5, y: -9.5, w: 6.2, h: 4.2 },
              { x: -16, y: -9.5, w: 6.2, h: 4.2, flower: '#D6B46C' },
              // Top-right quadrant
              { x: 9.8, y: -15.5, w: 6.2, h: 4.2 },
              { x: 18.3, y: -15.5, w: 6.2, h: 4.2, flower: '#D6B46C' },
              { x: 9.8, y: -9.5, w: 6.2, h: 4.2 },
              { x: 18.3, y: -9.5, w: 6.2, h: 4.2 },
              // Bottom-left quadrant
              { x: -24.5, y: 6.2, w: 6.2, h: 4.2 },
              { x: -16, y: 6.2, w: 6.2, h: 4.2 },
              { x: -24.5, y: 12.2, w: 6.2, h: 4.2, flower: '#BA6E72' },
              { x: -16, y: 12.2, w: 6.2, h: 4.2 },
              // Bottom-right quadrant
              { x: 9.8, y: 6.2, w: 6.2, h: 4.2, flower: '#BA6E72' },
              { x: 18.3, y: 6.2, w: 6.2, h: 4.2 },
              { x: 9.8, y: 12.2, w: 6.2, h: 4.2 },
              { x: 18.3, y: 12.2, w: 6.2, h: 4.2 },
            ].map((g, idx) => (
              <g key={idx}>
                <rect
                  x={g.x + 0.5}
                  y={g.y + 0.6}
                  width={g.w}
                  height={g.h}
                  rx="0.8"
                  fill="#6E6B61"
                  opacity="0.18"
                />
                <rect
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  rx="0.7"
                  fill={idx % 3 === 0 ? '#CCC5B9' : '#BEB7AA'}
                  stroke="#726B61"
                  strokeWidth="0.55"
                />
                {/* Fine cross engraving on slab */}
                <line
                  x1={g.x + 1.6}
                  y1={g.y + g.h / 2}
                  x2={g.x + g.w - 1.6}
                  y2={g.y + g.h / 2}
                  stroke="#787166"
                  strokeWidth="0.45"
                  opacity="0.75"
                />
                <line
                  x1={g.x + 2.8}
                  y1={g.y + 0.9}
                  x2={g.x + 2.8}
                  y2={g.y + g.h - 0.9}
                  stroke="#787166"
                  strokeWidth="0.45"
                  opacity="0.75"
                />
                {g.flower && (
                  <circle cx={g.x + g.w - 1.4} cy={g.y + g.h / 2} r="0.85" fill={g.flower} />
                )}
              </g>
            ))}

            {/* Slender French cypress trees flanking corners */}
            {[
              [-29.5, -18.5, 3.2],
              [29.5, -18.5, 3.1],
              [-29.5, 18.2, 3.1],
              [29.5, 18.2, 3.2],
              [-10.2, -18.8, 2.3],
              [10.2, -18.8, 2.3],
            ].map(([cx, cy, r], idx) => (
              <g key={`cyp-${idx}`}>
                <circle cx={cx + 0.8} cy={cy + 0.9} r={r} fill="#3E4D3B" opacity="0.2" />
                <circle cx={cx} cy={cy} r={r} fill="#5C7357" stroke="#3F523B" strokeWidth="0.6" />
                <circle cx={cx - r * 0.25} cy={cy - r * 0.25} r={r * 0.42} fill="#7B9474" opacity="0.65" />
              </g>
            ))}

            {/* Central stone memorial cross */}
            <g>
              <circle cx="0.6" cy="0.7" r="3.6" fill="#635D54" opacity="0.2" />
              <circle cx="0" cy="0" r="3.4" fill="#CFC7B8" stroke="#6E675D" strokeWidth="0.65" />
              <path
                d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                stroke="#4F4942"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </g>

            {/* Optional label underneath */}
            {d.label && (
              <text
                x="0"
                y="34.5"
                textAnchor="middle"
                fontSize="8.2"
                fontWeight="700"
                letterSpacing="0.11em"
                fill="#544E46"
                paintOrder="stroke"
                stroke={VALBRUME_PALETTE.creamGround}
                strokeWidth="3"
                strokeOpacity="0.92"
                pointerEvents="none"
              >
                {d.label.toUpperCase()}
              </text>
            )}
          </g>
        )}

        {editMode && isSelected && (
          d.kind === 'playground' || d.kind === 'cemetery' ? (
            <rect
              data-print-exclude="true"
              x="-40"
              y="-29"
              width="80"
              height="58"
              rx={d.kind === 'cemetery' ? '6' : '10'}
              fill="none"
              stroke="#2563EB"
              strokeWidth="1.6"
              strokeDasharray="4 2.5"
            />
          ) : (
            <circle
              data-print-exclude="true"
              cx="0"
              cy="0"
              r="22"
              fill="none"
              stroke="#2563EB"
              strokeWidth="1.6"
              strokeDasharray="3 2"
            />
          )
        )}
      </g>
    );
  };

  return (
    <svg
      ref={resolvedRef}
      viewBox={`0 0 ${vw} ${vh}`}
      className="w-full h-full select-none block"
      role="img"
      aria-label={`Plan touristique municipal de ${mapData.meta.title}`}
      onPointerMove={handleSvgPointerMove}
      onPointerUp={handleSvgPointerUp}
      onPointerLeave={handleSvgPointerUp}
      onClick={(e) => {
        if (!editMode && routePickMode && onPickRoutePoint) {
          const pt = clientToSvgPoint(e.clientX, e.clientY);
          if (pt) onPickRoutePoint(pt);
        }
      }}
    >
      <defs>
        {/* Subtle stone paving pattern for public squares */}
        <pattern id="valbrume-plaza-pattern" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#D8CBB2" strokeWidth="0.55" opacity="0.65" />
        </pattern>
        {/* Subtle botanical stipple for parks and gardens */}
        <pattern id="valbrume-garden-pattern" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="5" r="0.8" fill="#89A17D" opacity="0.35" />
          <circle cx="13" cy="12" r="0.7" fill="#89A17D" opacity="0.28" />
        </pattern>
        {/* Subtle woodland stipple for peripheral forest zones */}
        <pattern id="valbrume-forest-pattern" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="6" r="1.1" fill="#6F8A64" opacity="0.34" />
          <circle cx="16" cy="15" r="0.95" fill="#6F8A64" opacity="0.28" />
          <path d="M 15 4 L 17 7 L 13 7 Z" fill="#5F7955" opacity="0.25" />
        </pattern>
        {/* Warm fine-sand stipple for children's playground squares */}
        <pattern id="valbrume-playground-pattern" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="4" r="0.7" fill="#C29A63" opacity="0.38" />
          <circle cx="10" cy="9" r="0.65" fill="#B68B55" opacity="0.3" />
          <circle cx="7" cy="2" r="0.5" fill="#FFF9EE" opacity="0.5" />
        </pattern>
        {/* Subtle stone & cross texture for village cemetery zones */}
        <pattern id="valbrume-cemetery-pattern" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 9 5.5 L 9 11.5 M 6.5 8 L 11.5 8" fill="none" stroke="#858176" strokeWidth="0.65" opacity="0.34" />
          <circle cx="3" cy="14" r="0.6" fill="#7D8C75" opacity="0.32" />
          <circle cx="15" cy="4" r="0.55" fill="#7D8C75" opacity="0.28" />
        </pattern>
        {/* Clip path for custom coat of arms */}
        <clipPath id="valbrume-coat-clip">
          <rect x="0" y="0" width="54" height="62" rx="6" />
        </clipPath>
        {/* Strict inner-frame clip path so NO road, railway, or forest ever overflows the map border */}
        <clipPath id="valbrume-map-inner-clip">
          <rect x={margin} y={margin} width={vw - margin * 2} height={vh - margin * 2} />
        </clipPath>
        {/* Curved text paths for street names */}
        {visibleStreets.map((st) =>
          st.showLabel && st.name ? (
            <path
              key={`tp-${st.id}`}
              id={`valbrume-st-path-${st.id}`}
              d={buildReadableStreetTextPath(st.points, st.smooth !== false)}
              fill="none"
            />
          ) : null
        )}
      </defs>

      {/* 1. PAPER GROUND */}
      <rect
        x="0"
        y="0"
        width={vw}
        height={vh}
        fill={mapData.meta.backgroundColor || VALBRUME_PALETTE.creamGround}
        onClick={handleBackgroundClick}
        className={
          (editMode && activeTool !== 'select') || (!editMode && routePickMode)
            ? 'cursor-crosshair'
            : undefined
        }
      />

      {/* CLIPPED MAP INTERIOR (Everything inside the municipal frame border — zero overflow!) */}
      <g clipPath="url(#valbrume-map-inner-clip)">
      {/* 1B. DISCREET MOUNTAIN RELIEF CONTOUR LINES (Strict top-down topographic cartography) */}
      <g pointerEvents="none" fill="none">
        {MOUNTAIN_CONTOUR_PATHS.map((dPath, idx) => (
          <path
            key={`contour-${idx}`}
            d={dPath}
            stroke="#D6C9B0"
            strokeWidth={idx % 2 === 0 ? 1.05 : 0.75}
            strokeDasharray={idx % 2 === 1 ? '6 4' : undefined}
            opacity="0.72"
          />
        ))}
      </g>

      {/* 2. CARTOGRAPHIC GRID LINES (Interior only — margin letters rendered outside clip below) */}
      {mapData.meta.showGrid && (
        <g pointerEvents="none">
          {GRID_COLS.map((col, idx) => {
            const innerW = vw - margin * 2;
            const colW = innerW / GRID_COLS.length;
            const xLine = margin + colW * idx;
            return idx > 0 ? (
              <line
                key={`grid-col-line-${col}`}
                x1={xLine}
                y1={margin}
                x2={xLine}
                y2={vh - margin}
                stroke="#DFD4BE"
                strokeWidth="0.65"
                strokeDasharray="3 5"
              />
            ) : null;
          })}
          {GRID_ROWS.map((row, idx) => {
            const innerH = vh - margin * 2;
            const rowH = innerH / GRID_ROWS.length;
            const yLine = margin + rowH * idx;
            return idx > 0 ? (
              <line
                key={`grid-row-line-${row}`}
                x1={margin}
                y1={yLine}
                x2={vw - margin}
                y2={yLine}
                stroke="#DFD4BE"
                strokeWidth="0.65"
                strokeDasharray="3 5"
              />
            ) : null;
          })}
        </g>
      )}

      {/* 3. BASE ZONES (Continuous Forests, Parcels, Parks, Gardens, Courtyards, Water) */}
      <g>
        {orderedBaseZones.map((z) => {
          const isOrganic =
            z.kind === 'forest' || z.kind === 'park' || z.kind === 'garden' || z.kind === 'water';
          const pathD = buildZonePath(z.points, isOrganic);
          const isSelected = selectedEntity?.type === 'zone' && selectedEntity.id === z.id;
          const isHighlighted = highlightedIds?.has(z.id);
          const hasAuditIssue = editMode && auditIssueEntityIds?.has(z.id);
          const centroid = getPolygonCentroid(z.points);
          const lx = z.labelX ?? centroid.x;
          const ly = z.labelY ?? centroid.y;
          const clickable = editMode
            ? activeTool === 'select'
            : Boolean(z.isClickable || (routePickMode && z.kind === 'square'));

          const baseZoneOpacity = z.isHidden || z.isProvisional ? 0.45 : 1;
          const isSpecialZone = z.kind === 'playground' || z.kind === 'cemetery';
          const zoneOpacity = activeLegendFilter
            ? matchesLegendZone(z)
              ? baseZoneOpacity
              : isSpecialZone
                ? 0.16
                : 0.55
            : baseZoneOpacity;

          return (
            <g
              key={z.id}
              data-print-exclude={z.isHidden || z.isProvisional ? 'true' : undefined}
              opacity={zoneOpacity}
              style={{ transition: 'opacity 180ms ease' }}
              className={!editMode && routePickMode ? 'cursor-crosshair' : clickable ? 'cursor-pointer' : undefined}
              onClick={(e) => {
                if (editMode && activeTool !== 'select') {
                  const pt = clientToSvgPoint(e.clientX, e.clientY);
                  if (pt) onCanvasClick?.(pt);
                  return;
                }
                if (editMode) {
                  e.stopPropagation();
                  onSelectEntity?.({ type: 'zone', id: z.id });
                } else if (routePickMode && z.kind === 'square') {
                  e.stopPropagation();
                  onSelectZone?.(z);
                } else if (!routePickMode && z.isClickable) {
                  e.stopPropagation();
                  onSelectZone?.(z);
                }
              }}
              onMouseEnter={() => clickable && setHoveredId(z.id)}
              onMouseLeave={() => hoveredId === z.id && setHoveredId(null)}
            >
              <path
                d={pathD}
                fill={
                  z.fillColor ||
                  (z.kind === 'forest'
                    ? VALBRUME_PALETTE.sageForest
                    : z.kind === 'courtyard'
                      ? VALBRUME_PALETTE.courtyardFill
                      : VALBRUME_PALETTE.sageGarden)
                }
                stroke={
                  hasAuditIssue
                    ? '#DC2626'
                    : isSelected
                      ? '#2563EB'
                      : isHighlighted || hoveredId === z.id
                        ? VALBRUME_PALETTE.burgundy
                        : z.strokeColor || VALBRUME_PALETTE.parcelStroke
                }
                  strokeWidth={
                    hasAuditIssue
                      ? 2.2
                      : isSelected
                        ? 2
                        : z.kind === 'square' || z.kind === 'playground' || z.kind === 'cemetery'
                          ? 1.5
                          : z.kind === 'courtyard'
                            ? 0.85
                            : 0.9
                  }
                strokeDasharray={
                  z.isHidden || z.isProvisional
                    ? '5 3'
                    : z.kind === 'playground'
                      ? '4 2.5'
                      : undefined
                }
              />
              {z.kind === 'square' && <path d={pathD} fill="url(#valbrume-plaza-pattern)" pointerEvents="none" />}
              {z.kind === 'playground' && (
                <>
                  <path d={pathD} fill="url(#valbrume-playground-pattern)" pointerEvents="none" />
                  {/* Recognizable miniature top-down playground emblem at the zone center */}
                  <g transform={`translate(${lx}, ${ly + (z.showLabel && z.name ? -11 : 0)}) scale(0.72)`} pointerEvents="none">
                    {/* Mini roundabout */}
                    <g transform="translate(-14, 0)">
                      <path d="M 0 0 L 0 -8 A 8 8 0 0 1 8 0 Z" fill="#7C9A70" />
                      <path d="M 0 0 L 8 0 A 8 8 0 0 1 0 8 Z" fill="#C8785A" />
                      <path d="M 0 0 L 0 8 A 8 8 0 0 1 -8 0 Z" fill="#DAB668" />
                      <path d="M 0 0 L -8 0 A 8 8 0 0 1 0 -8 Z" fill="#6D9399" />
                      <circle cx="0" cy="0" r="8" fill="none" stroke="#6E523D" strokeWidth="0.9" />
                      <circle cx="0" cy="0" r="1.9" fill="#F2E1B4" stroke="#6E523D" strokeWidth="0.65" />
                    </g>
                    {/* Mini slide */}
                    <g transform="translate(8, 0)">
                      <rect x="-7" y="-6.5" width="7.5" height="7.5" rx="0.9" fill="#B88D63" stroke="#6E4F34" strokeWidth="0.8" />
                      <path d="M 0.2 -4.2 L 8.5 4.8 L 4.8 7.5 L -3.5 -1.4 Z" fill="#BA544B" stroke="#7A2F29" strokeWidth="0.75" />
                    </g>
                  </g>
                </>
              )}
              {z.kind === 'cemetery' && (
                <>
                  <path d={pathD} fill="url(#valbrume-cemetery-pattern)" pointerEvents="none" />
                  {/* Recognizable miniature top-down cemetery emblem at the zone center */}
                  <g transform={`translate(${lx}, ${ly + (z.showLabel && z.name ? -11 : 0)}) scale(0.85)`} pointerEvents="none">
                    <rect x="-15" y="-4" width="6.2" height="4.4" rx="0.7" fill="#C8C1B4" stroke="#6F685E" strokeWidth="0.6" />
                    <rect x="8.8" y="-4" width="6.2" height="4.4" rx="0.7" fill="#C8C1B4" stroke="#6F685E" strokeWidth="0.6" />
                    <rect x="-15" y="2" width="6.2" height="4.4" rx="0.7" fill="#BEB7AA" stroke="#6F685E" strokeWidth="0.6" />
                    <rect x="8.8" y="2" width="6.2" height="4.4" rx="0.7" fill="#BEB7AA" stroke="#6F685E" strokeWidth="0.6" />
                    <circle cx="0" cy="1" r="4.5" fill="#ECE5D6" stroke="#7A7368" strokeWidth="0.7" />
                    <path d="M -3 1 L 3 1 M 0 -2 L 0 4" stroke="#4F4942" strokeWidth="1.2" strokeLinecap="round" />
                  </g>
                </>
              )}
              {z.kind === 'forest' && <path d={pathD} fill="url(#valbrume-forest-pattern)" pointerEvents="none" />}
              {(z.kind === 'park' || z.kind === 'garden') && (
                <path d={pathD} fill="url(#valbrume-garden-pattern)" pointerEvents="none" />
              )}
              {z.showLabel && z.name && (
                <text
                  x={lx}
                  y={z.kind === 'playground' || z.kind === 'cemetery' ? ly + 10 : ly}
                  textAnchor="middle"
                  fontSize={z.kind === 'square' ? '10.8' : '9'}
                  fontWeight="700"
                  letterSpacing="0.11em"
                  fill={
                    z.kind === 'square'
                      ? '#584838'
                      : z.kind === 'playground'
                        ? '#6B4F32'
                        : z.kind === 'cemetery'
                          ? '#4F4942'
                          : '#4E6346'
                  }
                  paintOrder="stroke"
                  stroke={VALBRUME_PALETTE.creamGround}
                  strokeWidth="3.2"
                  strokeOpacity="0.88"
                  pointerEvents="none"
                >
                  {z.name.toUpperCase()}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* 4. STREET NETWORK — LAYER A (Road casings merged seamlessly) */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {visibleStreets.map((st) => {
          const d = buildStreetPath(st.points, st.smooth !== false);
          if (!d) return null;
          if (st.roadType === 'footpath' || st.roadType === 'railway') return null;
          return (
            <path
              key={`casing-${st.id}`}
              d={d}
              stroke={VALBRUME_PALETTE.roadCasing}
              strokeWidth={st.width + 2.6}
              opacity={st.isHidden || st.isProvisional ? 0.45 : 1}
              pointerEvents="none"
            />
          );
        })}
      </g>

      {/* 4. STREET NETWORK — LAYER B (Road beds, railway tracks & interaction hit target) */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {visibleStreets.map((st) => {
          const d = buildStreetPath(st.points, st.smooth !== false);
          if (!d) return null;
          const isSelected = selectedEntity?.type === 'street' && selectedEntity.id === st.id;
          const isHighlighted = highlightedIds?.has(st.id);
          const hasAuditIssue = editMode && auditIssueEntityIds?.has(st.id);
          const isRailway = st.roadType === 'railway';
          const strokeFill =
            st.roadType === 'main'
              ? VALBRUME_PALETTE.roadMain
              : st.roadType === 'secondary'
                ? VALBRUME_PALETTE.roadSecondary
                : st.roadType === 'alley'
                  ? VALBRUME_PALETTE.roadAlley
                  : '#E6DEC9';

          return (
            <g
              key={`road-${st.id}`}
              data-print-exclude={st.isHidden || st.isProvisional ? 'true' : undefined}
              opacity={st.isHidden || st.isProvisional ? 0.45 : 1}
              className={editMode && activeTool === 'select' ? 'cursor-pointer' : undefined}
              onClick={(e) => {
                if (!editMode) return;
                if (activeTool !== 'select') {
                  const pt = clientToSvgPoint(e.clientX, e.clientY);
                  if (pt) onCanvasClick?.(pt);
                  return;
                }
                e.stopPropagation();
                onSelectEntity?.({ type: 'street', id: st.id });
              }}
            >
              {isRailway ? (
                <>
                  <path d={d} stroke="#7A7268" strokeWidth="1.9" />
                  <path
                    d={d}
                    stroke="#7A7268"
                    strokeWidth="6.4"
                    strokeLinecap="butt"
                    strokeDasharray="1.4 6.6"
                  />
                </>
              ) : (
                <path
                  d={d}
                  stroke={strokeFill}
                  strokeWidth={st.width}
                  strokeDasharray={st.roadType === 'footpath' ? '5 4' : undefined}
                />
              )}
              {(isSelected || isHighlighted || hasAuditIssue) && (
                <path
                  data-print-exclude="true"
                  d={d}
                  stroke={hasAuditIssue ? '#DC2626' : isSelected ? '#2563EB' : VALBRUME_PALETTE.burgundy}
                  strokeWidth={Math.max(2.5, st.width * 0.25)}
                  strokeDasharray="6 4"
                  opacity="0.88"
                />
              )}
            </g>
          );
        })}
      </g>

      {/* 4B2. PUBLIC SQUARES (Rendered cleanly over street ends so roads open seamlessly into squares) */}
      <g>
        {visibleSquares.map((z) => {
          const pathD = buildZonePath(z.points, false);
          const isSelected = selectedEntity?.type === 'zone' && selectedEntity.id === z.id;
          const isHighlighted = highlightedIds?.has(z.id);
          const hasAuditIssue = editMode && auditIssueEntityIds?.has(z.id);
          const centroid = getPolygonCentroid(z.points);
          const lx = z.labelX ?? centroid.x;
          const ly = z.labelY ?? centroid.y;
          const clickable = editMode
            ? activeTool === 'select'
            : Boolean(z.isClickable || routePickMode);

          return (
            <g
              key={z.id}
              data-print-exclude={z.isHidden || z.isProvisional ? 'true' : undefined}
              opacity={z.isHidden || z.isProvisional ? 0.45 : 1}
              className={!editMode && routePickMode ? 'cursor-crosshair' : clickable ? 'cursor-pointer' : undefined}
              onClick={(e) => {
                if (editMode && activeTool !== 'select') {
                  const pt = clientToSvgPoint(e.clientX, e.clientY);
                  if (pt) onCanvasClick?.(pt);
                  return;
                }
                if (editMode) {
                  e.stopPropagation();
                  onSelectEntity?.({ type: 'zone', id: z.id });
                } else if (z.isClickable || routePickMode) {
                  e.stopPropagation();
                  onSelectZone?.(z);
                }
              }}
              onMouseEnter={() => clickable && setHoveredId(z.id)}
              onMouseLeave={() => hoveredId === z.id && setHoveredId(null)}
            >
              <path
                d={pathD}
                fill={z.fillColor || VALBRUME_PALETTE.squareStone}
                stroke={
                  hasAuditIssue
                    ? '#DC2626'
                    : isSelected
                      ? '#2563EB'
                      : isHighlighted || hoveredId === z.id
                        ? VALBRUME_PALETTE.burgundy
                        : z.strokeColor || VALBRUME_PALETTE.squareStroke
                }
                strokeWidth={hasAuditIssue ? 2.2 : isSelected ? 2 : 1.4}
                strokeDasharray={z.isHidden || z.isProvisional ? '5 3' : undefined}
              />
              <path d={pathD} fill="url(#valbrume-plaza-pattern)" pointerEvents="none" />
              {z.showLabel && z.name && (
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  letterSpacing="0.11em"
                  fill="#544535"
                  paintOrder="stroke"
                  stroke={VALBRUME_PALETTE.creamGround}
                  strokeWidth="3.4"
                  strokeOpacity="0.9"
                  pointerEvents="none"
                >
                  {z.name.toUpperCase()}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* 4. STREET NETWORK — LAYER C (Curved street names — crisp for A5 print) */}
      <g pointerEvents="none">
        {visibleStreets.map((st) => {
          if (!st.showLabel || !st.name) return null;
          return (
            <text
              key={`st-lbl-${st.id}`}
              data-street-id={st.id}
              data-print-exclude={st.isHidden || st.isProvisional ? 'true' : undefined}
              fontSize={st.roadType === 'main' ? '10.2' : '9.2'}
              fontWeight="600"
              letterSpacing="0.11em"
              fill="#55493C"
              paintOrder="stroke"
              stroke="#FFFDF8"
              strokeWidth="3"
              strokeLinejoin="round"
              dy="3.2"
              opacity={st.isHidden || st.isProvisional ? 0.5 : 1}
            >
              <textPath
                href={`#valbrume-st-path-${st.id}`}
                startOffset={`${st.labelOffsetPercent ?? 50}%`}
                textAnchor="middle"
              >
                {st.name.toUpperCase()}
              </textPath>
            </text>
          );
        })}
      </g>

      {/* 4C. ACTIVE WALKING ROUTE PATH (Excluded from blank A5 print, included in itinerary print) */}
      {!editMode && activeRoute && activeRoute.points.length >= 2 && (
        <g data-print-exclude="true" data-route-overlay="true" data-route-path-group="true" pointerEvents="none">
          <path
            d={buildSvgRoutePath(activeRoute.points)}
            fill="none"
            stroke="#FFFDF8"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.92"
          />
          <path
            d={buildSvgRoutePath(activeRoute.points)}
            fill="none"
            stroke="#21463A"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="9 6"
          />
        </g>
      )}

      {/* 5. DECORATIONS (Fountain, Trees, Groves, Benches, Hedges) */}
      <g>{visibleDecorations.map((d) => renderDecoration(d))}</g>

      {/* 6. BUILDINGS (Strict 2D top-down architectural footprints) */}
      <g>
        {visibleBuildings.map((b) => {
          const localPath = buildBuildingLocalPath(b);
          const ridgePath = buildBuildingPlanDetailPath(b);
          const isSelected = selectedEntity?.type === 'building' && selectedEntity.id === b.id;
          const isHighlighted = highlightedIds?.has(b.id);
          const hasAuditIssue = editMode && auditIssueEntityIds?.has(b.id);
          const isHovered = hoveredId === b.id;
          const isHab = b.category === 'habitation';
          const isAssignedToSub = Boolean(isHab && assignedBuildingIds?.has(b.id));
          const isHabUsed = isHab ? isValbrumeHabitationUsed(b) || isAssignedToSub : false;
          const isMyHome = Boolean(myHomeBuildingId && b.id === myHomeBuildingId);
          const hasHabOverlay = adminHabitationOverlay !== 'off';
          const habOverlayMatch =
            !hasHabOverlay
              ? true
              : adminHabitationOverlay === 'used'
                ? isHab && isHabUsed
                : adminHabitationOverlay === 'free'
                  ? isHab && !isHabUsed
                  : isHab;
          const habOverlayFill =
            hasHabOverlay && isHab
              ? isHabUsed
                ? '#2E7D5B'
                : adminHabitationOverlay === 'free'
                  ? '#C98A3A'
                  : '#E7C897'
              : b.color;
          const habOverlayStroke =
            hasHabOverlay && isHab
              ? isHabUsed
                ? '#174B35'
                : adminHabitationOverlay === 'free'
                  ? '#7C4D12'
                  : '#9A6B2F'
              : b.strokeColor || (b.isLandmark ? VALBRUME_PALETTE.burgundyStroke : VALBRUME_PALETTE.terracottaStroke);

          const adminCanClickHab = isAdminHabitationInteractive && isHab;
          const isNonPublic = Boolean(b.isHidden || b.isProvisional);
          const isRoutePickable = Boolean(!editMode && routePickMode && !isNonPublic);
          const isAnonymousOccupied = Boolean(
            isHab && (b.isOccupied || (typeof b.residentNumber === 'number' && b.residentNumber >= 1))
          );
          const clickable = editMode
            ? activeTool === 'select'
            : b.isClickable ||
              isMyHome ||
              isAnonymousOccupied ||
              adminCanClickHab ||
              isRoutePickable ||
              (hasHabOverlay && isHab && habOverlayMatch);
          const labelLines = (b.mapLabel || b.name || '').split('\n').filter(Boolean);

          const handlePointerDown = (e: React.PointerEvent) => {
            if (!editMode || activeTool !== 'select') return;
            e.stopPropagation();
            const pt = clientToSvgPoint(e.clientX, e.clientY);
            if (!pt) return;
            onSelectEntity?.({ type: 'building', id: b.id });
            setDrag({ kind: 'move_building', id: b.id, startSvg: pt, origX: b.x, origY: b.y });
          };

          const handleClick = (e: React.MouseEvent) => {
            if (editMode && activeTool !== 'select') {
              const pt = clientToSvgPoint(e.clientX, e.clientY);
              if (pt) onCanvasClick?.(pt);
              return;
            }
            if (editMode) {
              e.stopPropagation();
              onSelectEntity?.({ type: 'building', id: b.id });
            } else if (
              b.isClickable ||
              isMyHome ||
              isAnonymousOccupied ||
              adminCanClickHab ||
              isRoutePickable ||
              (hasHabOverlay && isHab && habOverlayMatch)
            ) {
              e.stopPropagation();
              onSelectBuilding?.(b);
            }
          };

          const baseBldgOpacity = isNonPublic ? 0.45 : 1;
          const bldgMatches = matchesLegendBuilding(b);
          const bldgOpacity = hasHabOverlay
            ? habOverlayMatch || isMyHome
              ? isNonPublic
                ? 0.65
                : 1
              : 0.18
            : activeLegendFilter
              ? bldgMatches || isMyHome
                ? baseBldgOpacity
                : 0.15
              : baseBldgOpacity;

          return (
            <g
              key={b.id}
              data-print-exclude={isNonPublic ? 'true' : undefined}
              opacity={bldgOpacity}
              style={{ transition: 'opacity 180ms ease' }}
              className={
                editMode && activeTool === 'select'
                  ? 'cursor-move'
                  : !editMode && routePickMode
                    ? 'cursor-crosshair'
                    : clickable
                      ? 'cursor-pointer'
                      : undefined
              }
              onPointerDown={handlePointerDown}
              onClick={handleClick}
              onMouseEnter={() => clickable && setHoveredId(b.id)}
              onMouseLeave={() => hoveredId === b.id && setHoveredId(null)}
            >
              <g transform={`translate(${b.x}, ${b.y}) rotate(${b.rotation || 0})`}>
                {/* Very subtle 2D figure-ground contact drop (strictly flat plan view, not 3D) */}
                <path d={localPath} transform="translate(1.4, 1.6)" fill="#4A3B2F" opacity="0.15" />

                {/* Footprint fill */}
                <path
                  d={localPath}
                  fill={
                    isMyHome && !hasHabOverlay
                      ? '#B82E3D'
                      : hasHabOverlay && isHab && habOverlayMatch
                        ? habOverlayFill
                        : b.color
                  }
                  stroke={
                    hasAuditIssue
                      ? '#DC2626'
                      : isSelected
                        ? '#2563EB'
                        : isHovered && isRoutePickable
                          ? routePickMode === 'destination'
                            ? '#B82E3D'
                            : '#21463A'
                          : isMyHome
                            ? '#C99A3B'
                            : isHighlighted
                              ? '#D97706'
                              : isHovered && clickable
                                ? '#2E2620'
                                : hasHabOverlay && isHab && habOverlayMatch
                                  ? habOverlayStroke
                                  : b.strokeColor || (b.isLandmark ? VALBRUME_PALETTE.burgundyStroke : VALBRUME_PALETTE.terracottaStroke)
                  }
                  strokeWidth={
                    hasAuditIssue
                      ? 2.4
                      : isSelected
                        ? 2.2
                        : isMyHome
                          ? 2.4
                          : isHovered && clickable
                            ? 1.9
                            : hasHabOverlay && isHab && habOverlayMatch
                              ? 1.5
                              : b.isLandmark
                                ? 1.4
                                : 0.9
                  }
                  strokeDasharray={isNonPublic ? '4 2.5' : undefined}
                  strokeLinejoin="miter"
                />

                {/* Delicate 2D plan ridge / architectural line */}
                {ridgePath && (
                  <path
                    d={ridgePath}
                    fill="none"
                    stroke={b.isLandmark ? '#E7C8CE' : '#E8B8A2'}
                    strokeWidth={b.isLandmark ? 0.9 : 0.65}
                    opacity={b.isLandmark ? 0.52 : 0.55}
                    pointerEvents="none"
                  />
                )}

                {/* Highlight pulse ring for search matches / hover */}
                {(isHighlighted || (isHovered && clickable && !editMode)) && (
                  <path
                    data-print-exclude="true"
                    d={localPath}
                    fill="none"
                    stroke={isHighlighted ? '#D97706' : '#F6F1E5'}
                    strokeWidth="2.4"
                    opacity="0.9"
                    pointerEvents="none"
                  />
                )}

                {/* Admin-only Collision Audit Ring */}
                {hasAuditIssue && (
                  <path
                    data-print-exclude="true"
                    d={localPath}
                    fill="none"
                    stroke="#DC2626"
                    strokeWidth="2.8"
                    strokeDasharray="3 2"
                    pointerEvents="none"
                  />
                )}

                {/* Subscriber-only Home Halo */}
                {isMyHome && (
                  <path
                    data-print-exclude="true"
                    d={localPath}
                    fill="none"
                    stroke="#F6D782"
                    strokeWidth="4"
                    opacity="0.85"
                    pointerEvents="none"
                  />
                )}
              </g>

              {/* Subscriber-only "Ma maison" floating pin */}
              {isMyHome && (
                <g
                  data-print-exclude="true"
                  transform={`translate(${b.x}, ${b.y - Math.max(14, b.height / 2 + 8)})`}
                  pointerEvents="none"
                >
                  <circle cx="0" cy="0" r="14" fill="#B82E3D" opacity="0.22" />
                  <path
                    d="M0,11 C-7,3 -10,-2 -10,-6 A10,10 0 1,1 10,-6 C10,-2 7,3 0,11 Z"
                    fill="#B82E3D"
                    stroke="#FFFDF8"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M-4.5,-5.5 L0,-9.5 L4.5,-5.5 L4.5,-1.5 L-4.5,-1.5 Z"
                    fill="#FBE192"
                  />
                </g>
              )}

              {/* Landmark Number Cartouche Pin */}
              {b.mapNumber && (
                <g transform={`translate(${b.x}, ${b.y})`} pointerEvents="none">
                  <circle
                    cx="0"
                    cy="0"
                    r="8.8"
                    fill="#FFFDF8"
                    stroke={VALBRUME_PALETTE.burgundy}
                    strokeWidth="1.5"
                  />
                  <text
                    x="0"
                    y="3.1"
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill={VALBRUME_PALETTE.burgundy}
                  >
                    {b.mapNumber}
                  </text>
                </g>
              )}

              {/* Building Name Label on Map (Multi-line supported, crisp for A5 print) */}
              {b.showLabelOnMap && labelLines.length > 0 && (
                <g
                  transform={`translate(${b.x + (b.labelOffsetX || 0)}, ${b.y + (b.labelOffsetY ?? -30)})`}
                  pointerEvents="none"
                >
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    fontSize={b.isLandmark ? '11.2' : '9.5'}
                    fontWeight="700"
                    className={b.isLandmark ? 'valbrume-serif' : undefined}
                    fill={b.isLandmark ? VALBRUME_PALETTE.burgundyDeep : '#7A5444'}
                    paintOrder="stroke"
                    stroke={VALBRUME_PALETTE.creamGround}
                    strokeWidth="3.8"
                    strokeLinejoin="round"
                  >
                    {labelLines.map((line, lineIdx) => (
                      <tspan key={lineIdx} x="0" dy={lineIdx === 0 ? 0 : 12.6}>
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              )}

              {/* Admin-only Hidden / Provisional badge (never printed, never shown publicly) */}
              {editMode && isNonPublic && (
                <g
                  data-print-exclude="true"
                  transform={`translate(${b.x + b.width / 2 + 4}, ${b.y - b.height / 2 - 4})`}
                  pointerEvents="none"
                >
                  <rect
                    x="-30"
                    y="-8"
                    width="60"
                    height="15"
                    rx="4"
                    fill={b.isProvisional ? '#475569' : '#92400E'}
                  />
                  <text x="0" y="2.8" textAnchor="middle" fontSize="7.4" fontWeight="700" fill="#FFFBEB">
                    {b.isProvisional ? 'PROVISOIRE' : 'MASQUÉ'}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </g>

      {/* 6B. ACTIVE WALKING ROUTE START (A) & END (B) MARKERS (Excluded from blank A5 print, included in itinerary print) */}
      {!editMode && (activeRoute || routeOriginPoint || routeDestinationPoint) && (
        <g data-print-exclude="true" data-route-overlay="true" data-route-markers-group="true" pointerEvents="none">
          {(() => {
            const start =
              activeRoute && activeRoute.points.length >= 2
                ? activeRoute.points[0]
                : routeOriginPoint;
            const end =
              activeRoute && activeRoute.points.length >= 2
                ? activeRoute.points[activeRoute.points.length - 1]
                : routeDestinationPoint;
            return (
              <>
                {start && (
                  <g transform={`translate(${start.x}, ${start.y})`}>
                    <circle cx="0" cy="0" r="12" fill="#21463A" fillOpacity="0.2" />
                    <circle
                      cx="0"
                      cy="0"
                      r="8.5"
                      fill="#21463A"
                      stroke="#FFFDF8"
                      strokeWidth="2.4"
                    />
                    <text
                      x="0"
                      y="3.4"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="800"
                      fill="#FFFFFF"
                    >
                      A
                    </text>
                  </g>
                )}
                {end && (
                  <g transform={`translate(${end.x}, ${end.y})`}>
                    <circle cx="0" cy="0" r="13" fill="#B82E3D" fillOpacity="0.22" />
                    <circle
                      cx="0"
                      cy="0"
                      r="9"
                      fill="#B82E3D"
                      stroke="#FFFDF8"
                      strokeWidth="2.4"
                    />
                    <text
                      x="0"
                      y="3.4"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="800"
                      fill="#FFFFFF"
                    >
                      B
                    </text>
                  </g>
                )}
              </>
            );
          })()}
        </g>
      )}

      {/* 7. DISTRICT & EDITORIAL LABELS */}
      <g>
        {visibleLabels.map((lbl) => {
          const isSelected = selectedEntity?.type === 'label' && selectedEntity.id === lbl.id;
          const fontSize = lbl.size === 'lg' ? 14 : lbl.size === 'md' ? 11.5 : 9.5;
          return (
            <g
              key={lbl.id}
              data-print-exclude={lbl.isHidden || lbl.isProvisional ? 'true' : undefined}
              transform={`translate(${lbl.x}, ${lbl.y}) rotate(${lbl.rotation || 0})`}
              opacity={lbl.isHidden || lbl.isProvisional ? 0.45 : 1}
              pointerEvents={editMode && activeTool !== 'select' ? 'none' : undefined}
              className={editMode && activeTool === 'select' ? 'cursor-move' : undefined}
              onPointerDown={(e) => {
                if (!editMode || activeTool !== 'select') return;
                e.stopPropagation();
                const pt = clientToSvgPoint(e.clientX, e.clientY);
                if (!pt) return;
                onSelectEntity?.({ type: 'label', id: lbl.id });
                setDrag({ kind: 'move_label', id: lbl.id, startSvg: pt, origX: lbl.x, origY: lbl.y });
              }}
            >
              <text
                x="0"
                y="0"
                textAnchor="middle"
                fontSize={fontSize}
                fontWeight="600"
                letterSpacing="0.18em"
                fill={isSelected ? '#2563EB' : '#857564'}
                paintOrder="stroke"
                stroke={VALBRUME_PALETTE.creamGround}
                strokeWidth="3"
                strokeOpacity="0.85"
              >
                {lbl.text}
              </text>
              {lbl.subtext && (
                <text
                  x="0"
                  y={fontSize + 2}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontStyle="italic"
                  fill="#8B7C6B"
                >
                  {lbl.subtext}
                </text>
              )}
            </g>
          );
        })}
      </g>

      </g>
      {/* END CLIPPED MAP INTERIOR */}

      {/* 8. DOUBLE CARTOGRAPHIC FRAME + MARGIN INDEX LETTERS (A–F, 1–4) */}
      <g pointerEvents="none" data-itinerary-hide="true">
        <rect
          x={margin}
          y={margin}
          width={vw - margin * 2}
          height={vh - margin * 2}
          fill="none"
          stroke="#B5A387"
          strokeWidth="1.5"
        />
        <rect
          x={margin - 5}
          y={margin - 5}
          width={vw - (margin - 5) * 2}
          height={vh - (margin - 5) * 2}
          fill="none"
          stroke="#D3C4AA"
          strokeWidth="0.9"
        />
        {mapData.meta.showGrid && (
          <>
            {GRID_COLS.map((col, idx) => {
              const innerW = vw - margin * 2;
              const colW = innerW / GRID_COLS.length;
              const xCenter = margin + colW * idx + colW / 2;
              return (
                <g key={`grid-col-lbl-${col}`}>
                  <text
                    x={xCenter}
                    y={margin - 10}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    letterSpacing="0.14em"
                    fill={VALBRUME_PALETTE.inkMuted}
                  >
                    {col}
                  </text>
                  <text
                    x={xCenter}
                    y={vh - margin + 17}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    letterSpacing="0.14em"
                    fill={VALBRUME_PALETTE.inkMuted}
                  >
                    {col}
                  </text>
                </g>
              );
            })}
            {GRID_ROWS.map((row, idx) => {
              const innerH = vh - margin * 2;
              const rowH = innerH / GRID_ROWS.length;
              const yCenter = margin + rowH * idx + rowH / 2 + 3.5;
              return (
                <g key={`grid-row-lbl-${row}`}>
                  <text
                    x={margin - 14}
                    y={yCenter}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill={VALBRUME_PALETTE.inkMuted}
                  >
                    {row}
                  </text>
                  <text
                    x={vw - margin + 14}
                    y={yCenter}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill={VALBRUME_PALETTE.inkMuted}
                  >
                    {row}
                  </text>
                </g>
              );
            })}
          </>
        )}
      </g>

      {/* 9. TOP-LEFT MUNICIPAL CARTOUCHE + IMPORTED ARMOIRIES (No provisional crest) */}
      <g transform="translate(48, 46)" pointerEvents="none" data-itinerary-hide="true">
        <rect
          x="0"
          y="0"
          width="234"
          height="114"
          rx="4"
          fill="#FAF6EC"
          fillOpacity="0.96"
          stroke="#B8A689"
          strokeWidth="1.2"
        />
        <rect
          x="4"
          y="4"
          width="226"
          height="106"
          rx="2"
          fill="none"
          stroke="#D9CCB4"
          strokeWidth="0.75"
        />

        {mapData.meta.showCoatOfArms && hasCustomCoat && (
          <g transform="translate(14, 16)">
            <image
              href={mapData.meta.coatOfArmsUrl}
              x="0"
              y="0"
              width="54"
              height="62"
              preserveAspectRatio="xMidYMid meet"
              clipPath="url(#valbrume-coat-clip)"
            />
          </g>
        )}

        <g transform={`translate(${mapData.meta.showCoatOfArms && hasCustomCoat ? 78 : 18}, 27)`}>
          <text
            x="0"
            y="0"
            fontSize="8.2"
            fontWeight="700"
            letterSpacing="0.15em"
            fill={VALBRUME_PALETTE.burgundy}
          >
            PLAN MUNICIPAL
          </text>
          <text
            x="0"
            y="22"
            fontSize="21.5"
            fontWeight="800"
            letterSpacing="0.06em"
            className="valbrume-serif"
            fill={VALBRUME_PALETTE.inkPrimary}
          >
            {mapData.meta.title}
          </text>
          <line
            x1="0"
            y1="30"
            x2={mapData.meta.showCoatOfArms && hasCustomCoat ? 136 : 196}
            y2="30"
            stroke="#CBBBA0"
            strokeWidth="0.9"
          />
          <text x="0" y="45" fontSize="10.2" fontWeight="500" fill={VALBRUME_PALETTE.inkSecondary}>
            {mapData.meta.subtitle}
          </text>
          <text x="0" y="60" fontSize="8.8" fill={VALBRUME_PALETTE.inkMuted}>
            {mapData.meta.municipalityLabel}
          </text>
        </g>

        <text
          x="117"
          y="103"
          textAnchor="middle"
          fontSize="8"
          letterSpacing="0.1em"
          fill="#8A7A68"
        >
          {mapData.meta.editionLabel.toUpperCase()}
        </text>
      </g>

      {/* 10. BOTTOM-LEFT MUNICIPAL LEGEND (LÉGENDE — High A5 print legibility, zero truncation) */}
      {mapData.meta.showLegend &&
        (() => {
          const hasPlaygroundOnMap =
            visibleDecorations.some((d) => d.kind === 'playground') ||
            orderedBaseZones.some((z) => z.kind === 'playground');
          const hasCemeteryOnMap =
            visibleDecorations.some((d) => d.kind === 'cemetery') ||
            orderedBaseZones.some((z) => z.kind === 'cemetery');
          const hasExtraRow = hasPlaygroundOnMap && hasCemeteryOnMap;
          const legWidth = 276;
          const rowStep = legendLandmarks.length > 13 ? 14.5 : 16.5;
          const headerAndSwatchesHeight = hasExtraRow ? 95 : 80;
          const legHeight = Math.max(
            hasExtraRow ? 137 : 122,
            headerAndSwatchesHeight + legendLandmarks.length * rowStep + 14
          );
          const legY = Math.max(166, vh - 44 - legHeight);

          const renderLegendItem = (
            kind: 'public' | 'commerce' | 'habitation' | 'playground' | 'cemetery',
            x: number,
            y: number,
            hitWidth: number,
            children: React.ReactNode
          ) => {
            const isActive = activeLegendFilter === kind;
            const isDimmed = Boolean(activeLegendFilter && !isActive);
            return (
              <g
                transform={`translate(${x}, ${y})`}
                opacity={isDimmed ? 0.42 : 1}
                style={{ cursor: 'pointer', transition: 'opacity 160ms ease' }}
                onClick={(e) => toggleLegendFilter(kind, e)}
                role="button"
                aria-pressed={isActive}
                aria-label={`Filtrer la carte : ${kind}`}
              >
                <rect
                  x="-4"
                  y="-3.5"
                  width={hitWidth}
                  height="15.5"
                  rx="3"
                  fill={isActive ? '#EFE4CE' : 'transparent'}
                  stroke={isActive ? VALBRUME_PALETTE.burgundy : 'transparent'}
                  strokeWidth="0.9"
                />
                {children}
              </g>
            );
          };

          return (
            <g transform={`translate(46, ${legY})`} data-itinerary-hide="true">
              <rect
                x="0"
                y="0"
                width={legWidth}
                height={legHeight}
                rx="4"
                fill="#FAF6EC"
                fillOpacity="0.96"
                stroke="#B8A689"
                strokeWidth="1.2"
              />
              <rect
                x="4"
                y="4"
                width={legWidth - 8}
                height={legHeight - 8}
                rx="2"
                fill="none"
                stroke="#D9CCB4"
                strokeWidth="0.7"
                pointerEvents="none"
              />
              <text
                x="14"
                y="21"
                fontSize="9.8"
                fontWeight="700"
                letterSpacing="0.15em"
                fill={VALBRUME_PALETTE.inkPrimary}
                pointerEvents="none"
              >
                LÉGENDE
              </text>
              {activeLegendFilter && (
                <g
                  data-print-exclude="true"
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setLegendFilter(null);
                  }}
                >
                  <rect
                    x={legWidth - 68}
                    y="10.5"
                    width="54"
                    height="13"
                    rx="3"
                    fill="#EFE4CE"
                    stroke={VALBRUME_PALETTE.burgundy}
                    strokeWidth="0.75"
                  />
                  <text
                    x={legWidth - 41}
                    y="19.5"
                    textAnchor="middle"
                    fontSize="7.4"
                    fontWeight="700"
                    fill={VALBRUME_PALETTE.burgundy}
                  >
                    Tout voir
                  </text>
                </g>
              )}
              <line x1="14" y1="26" x2={legWidth - 14} y2="26" stroke="#D5C6AA" strokeWidth="0.8" />

              {/* Compact Interactive Cartographic Symbol Swatches */}
              <g transform="translate(14, 34)" fontSize="8.8" fill={VALBRUME_PALETTE.inkSecondary}>
                {renderLegendItem(
                  'public',
                  0,
                  0,
                  118,
                  <>
                    <rect
                      x="0"
                      y="0"
                      width="13"
                      height="8.5"
                      fill={VALBRUME_PALETTE.burgundy}
                      stroke={VALBRUME_PALETTE.burgundyStroke}
                      strokeWidth="0.8"
                    />
                    <text x="17" y="7.5" fontWeight="600">Lieux publics</text>
                  </>
                )}

                {renderLegendItem(
                  'commerce',
                  130,
                  0,
                  118,
                  <>
                    <rect
                      x="0"
                      y="0"
                      width="13"
                      height="8.5"
                      fill={VALBRUME_PALETTE.burgundy}
                      stroke={VALBRUME_PALETTE.burgundyStroke}
                      strokeWidth="0.8"
                    />
                    <text x="17" y="7.5" fontWeight="600">Commerces</text>
                  </>
                )}

                {renderLegendItem(
                  'habitation',
                  0,
                  15,
                  118,
                  <>
                    <rect
                      x="0"
                      y="0"
                      width="13"
                      height="8.5"
                      fill={VALBRUME_PALETTE.terracotta}
                      stroke={VALBRUME_PALETTE.terracottaStroke}
                      strokeWidth="0.8"
                    />
                    <text x="17" y="7.5">Habitations</text>
                  </>
                )}

                {hasPlaygroundOnMap &&
                  renderLegendItem(
                    'playground',
                    130,
                    15,
                    118,
                    <>
                      <rect
                        x="0"
                        y="0"
                        width="13"
                        height="8.5"
                        rx="1.5"
                        fill="#F1E2C1"
                        stroke="#AE8657"
                        strokeWidth="0.9"
                        strokeDasharray="2 1.2"
                      />
                      <circle cx="4" cy="4.25" r="1.8" fill="#7C9A70" />
                      <circle cx="8.8" cy="4.25" r="1.8" fill="#BA544B" />
                      <text x="17" y="7.5">Square de jeux</text>
                    </>
                  )}

                {hasCemeteryOnMap &&
                  renderLegendItem(
                    'cemetery',
                    hasPlaygroundOnMap ? 0 : 130,
                    hasPlaygroundOnMap ? 30 : 15,
                    118,
                    <>
                      <rect
                        x="0"
                        y="0"
                        width="13"
                        height="8.5"
                        rx="1"
                        fill="#DFE6D7"
                        stroke="#7A7368"
                        strokeWidth="0.9"
                      />
                      <path
                        d="M 4.4 4.25 L 8.6 4.25 M 6.5 1.8 L 6.5 6.7"
                        stroke="#4F4942"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                      <text x="17" y="7.5">Cimetière</text>
                    </>
                  )}
              </g>

              {/* Full Numbered Landmarks Index — Single column, crisp A5 typography, ZERO truncation */}
              {legendLandmarks.length > 0 && (
                <g transform={`translate(14, ${hasExtraRow ? 86 : 71})`} pointerEvents="none">
                  <line x1="0" y1="0" x2={legWidth - 28} y2="0" stroke="#DDD0B8" strokeWidth="0.7" />
                  {legendLandmarks.map((lm, i) => {
                    const yOff = 14.5 + i * rowStep;
                    const rowMatches = matchesLegendBuilding(lm);
                    return (
                      <g
                        key={`leg-${lm.id}`}
                        transform={`translate(0, ${yOff})`}
                        opacity={activeLegendFilter && !rowMatches ? 0.28 : 1}
                        style={{ transition: 'opacity 160ms ease' }}
                      >
                        <circle
                          cx="6"
                          cy="-2.8"
                          r="6"
                          fill="#FFFDF8"
                          stroke={VALBRUME_PALETTE.burgundy}
                          strokeWidth="1.05"
                        />
                        <text
                          x="6"
                          y="0.5"
                          textAnchor="middle"
                          fontSize="7.8"
                          fontWeight="700"
                          fill={VALBRUME_PALETTE.burgundy}
                        >
                          {lm.mapNumber || i + 1}
                        </text>
                        <text
                          x="16.5"
                          y="0.5"
                          fontSize="9.1"
                          fontWeight="600"
                          fill={VALBRUME_PALETTE.inkPrimary}
                        >
                          {lm.name}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </g>
          );
        })()}

      {/* 11. BOTTOM-RIGHT COMPASS ROSE (ROSE DES VENTS) & SCALE BAR */}
      {mapData.meta.showCompass && (
        <g transform={`translate(${vw - 148}, ${vh - 156})`} pointerEvents="none" data-itinerary-hide="true">
          <rect
            x="0"
            y="0"
            width="96"
            height="104"
            rx="4"
            fill="#FAF6EC"
            fillOpacity="0.93"
            stroke="#B8A689"
            strokeWidth="1.1"
          />
          {/* 8-point French municipal compass rose */}
          <g transform="translate(48, 44)">
            <circle cx="0" cy="0" r="24" fill="none" stroke="#CBBBA0" strokeWidth="0.9" />
            <circle cx="0" cy="0" r="21" fill="none" stroke="#DFD4BE" strokeWidth="0.6" strokeDasharray="2 2" />
            {/* Intercardinal points */}
            <polygon points="0,0 13,-13 4,0" fill="#B5A48B" />
            <polygon points="0,0 13,13 0,4" fill="#B5A48B" />
            <polygon points="0,0 -13,13 -4,0" fill="#B5A48B" />
            <polygon points="0,0 -13,-13 0,-4" fill="#B5A48B" />
            {/* Cardinal facets */}
            <polygon points="0,-24 4.5,-4.5 0,0" fill={VALBRUME_PALETTE.burgundy} />
            <polygon points="0,-24 -4.5,-4.5 0,0" fill="#D4B896" stroke={VALBRUME_PALETTE.burgundy} strokeWidth="0.5" />
            <polygon points="0,24 4.5,4.5 0,0" fill="#D4B896" stroke="#5A4D41" strokeWidth="0.5" />
            <polygon points="0,24 -4.5,4.5 0,0" fill="#5A4D41" />
            <polygon points="24,0 4.5,4.5 0,0" fill="#5A4D41" />
            <polygon points="24,0 4.5,-4.5 0,0" fill="#D4B896" stroke="#5A4D41" strokeWidth="0.5" />
            <polygon points="-24,0 -4.5,-4.5 0,0" fill="#5A4D41" />
            <polygon points="-24,0 -4.5,4.5 0,0" fill="#D4B896" stroke="#5A4D41" strokeWidth="0.5" />
            <circle cx="0" cy="0" r="2.6" fill="#FAF6EC" stroke={VALBRUME_PALETTE.burgundy} strokeWidth="1" />
            <text x="0" y="-27.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={VALBRUME_PALETTE.burgundy}>
              N
            </text>
            <text x="0" y="34.5" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#7D6F61">
              S
            </text>
            <text x="31" y="2.8" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#7D6F61">
              E
            </text>
            <text x="-31" y="2.8" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#7D6F61">
              O
            </text>
          </g>

          {/* Graphic Scale Bar */}
          <g transform="translate(14, 88)">
            <rect x="0" y="0" width="34" height="3.5" fill={VALBRUME_PALETTE.inkPrimary} />
            <rect x="34" y="0" width="34" height="3.5" fill="#FAF6EC" stroke={VALBRUME_PALETTE.inkPrimary} strokeWidth="0.8" />
            <text x="0" y="12" fontSize="7" fill={VALBRUME_PALETTE.inkMuted}>0</text>
            <text x="68" y="12" textAnchor="end" fontSize="7" fontWeight="600" fill={VALBRUME_PALETTE.inkSecondary}>
              {mapData.meta.scaleLabel || '100 m'}
            </text>
          </g>
        </g>
      )}

      {/* 12. ADMIN DIRECT-MANIPULATION OVERLAYS (Strictly excluded from print/SVG export) */}
      {editMode && (
        <g data-print-exclude="true">
          {/* Active Drawing Preview (New Street or Zone) */}
          {drawingPoints.length > 0 && (
            <g pointerEvents="none">
              <path
                d={
                  activeTool === 'add_street'
                    ? buildStreetPath(drawingPoints, true)
                    : drawingPoints.length >= 3
                      ? buildZonePath(drawingPoints, false)
                      : buildStreetPath(drawingPoints, false)
                }
                fill={activeTool === 'add_street' ? 'none' : '#2563EB'}
                fillOpacity={activeTool === 'add_street' ? 0 : 0.14}
                stroke="#2563EB"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
              {drawingPoints.map((pt, i) => (
                <circle
                  key={`draw-pt-${i}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="5"
                  fill="#FFF"
                  stroke="#2563EB"
                  strokeWidth="2"
                />
              ))}
            </g>
          )}

          {/* Selected Building Resize & Rotation Handles */}
          {selectedBuilding && (
            <g
              transform={`translate(${selectedBuilding.x}, ${selectedBuilding.y}) rotate(${selectedBuilding.rotation || 0})`}
            >
              <rect
                x={-selectedBuilding.width / 2 - 4}
                y={-selectedBuilding.height / 2 - 4}
                width={selectedBuilding.width + 8}
                height={selectedBuilding.height + 8}
                fill="none"
                stroke="#2563EB"
                strokeWidth="1.4"
                strokeDasharray="4 3"
                pointerEvents="none"
              />
              {/* Rotation stem + knob */}
              <line
                x1="0"
                y1={-selectedBuilding.height / 2 - 4}
                x2="0"
                y2={-selectedBuilding.height / 2 - 22}
                stroke="#2563EB"
                strokeWidth="1.4"
              />
              <circle
                cx="0"
                cy={-selectedBuilding.height / 2 - 24}
                r="6"
                fill="#FFFFFF"
                stroke="#2563EB"
                strokeWidth="2"
                className="cursor-grab"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDrag({
                    kind: 'rotate_building',
                    id: selectedBuilding.id,
                    centerX: selectedBuilding.x,
                    centerY: selectedBuilding.y,
                  });
                }}
              />
              {/* Corner resize handles */}
              {(
                [
                  { key: 'nw', cx: -selectedBuilding.width / 2 - 4, cy: -selectedBuilding.height / 2 - 4 },
                  { key: 'ne', cx: selectedBuilding.width / 2 + 4, cy: -selectedBuilding.height / 2 - 4 },
                  { key: 'se', cx: selectedBuilding.width / 2 + 4, cy: selectedBuilding.height / 2 + 4 },
                  { key: 'sw', cx: -selectedBuilding.width / 2 - 4, cy: selectedBuilding.height / 2 + 4 },
                ] as const
              ).map((h) => (
                <rect
                  key={h.key}
                  x={h.cx - 4.5}
                  y={h.cy - 4.5}
                  width="9"
                  height="9"
                  rx="2"
                  fill="#FFFFFF"
                  stroke="#2563EB"
                  strokeWidth="1.8"
                  className="cursor-nwse-resize"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDrag({
                      kind: 'resize_building',
                      id: selectedBuilding.id,
                      corner: h.key,
                      origX: selectedBuilding.x,
                      origY: selectedBuilding.y,
                      origW: selectedBuilding.width,
                      origH: selectedBuilding.height,
                      rotation: selectedBuilding.rotation || 0,
                    });
                  }}
                />
              ))}
            </g>
          )}

          {/* Selected Street Waypoint Handles */}
          {selectedStreet && (
            <g>
              {selectedStreet.points.map((pt, idx) => {
                const next = selectedStreet.points[idx + 1];
                return (
                  <g key={`st-hdl-${idx}`}>
                    {next && onInsertStreetPoint && (
                      <g
                        transform={`translate(${(pt.x + next.x) / 2}, ${(pt.y + next.y) / 2})`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInsertStreetPoint(selectedStreet.id, idx, {
                            x: Math.round((pt.x + next.x) / 2),
                            y: Math.round((pt.y + next.y) / 2),
                          });
                        }}
                      >
                        <circle r="5.5" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.2" />
                        <text y="3" textAnchor="middle" fontSize="9" fontWeight="700" fill="#2563EB">
                          +
                        </text>
                      </g>
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="6.5"
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth="2.2"
                      className="cursor-move"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDrag({ kind: 'move_street_pt', streetId: selectedStreet.id, index: idx });
                      }}
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Selected Zone Polygon Vertex Handles */}
          {selectedZone && (
            <g>
              {selectedZone.points.map((pt, idx) => {
                const next = selectedZone.points[(idx + 1) % selectedZone.points.length];
                return (
                  <g key={`zn-hdl-${idx}`}>
                    {onInsertZonePoint && (
                      <g
                        transform={`translate(${(pt.x + next.x) / 2}, ${(pt.y + next.y) / 2})`}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInsertZonePoint(selectedZone.id, idx, {
                            x: Math.round((pt.x + next.x) / 2),
                            y: Math.round((pt.y + next.y) / 2),
                          });
                        }}
                      >
                        <circle r="5" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.2" />
                        <text y="2.8" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#2563EB">
                          +
                        </text>
                      </g>
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="6"
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth="2"
                      className="cursor-move"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDrag({ kind: 'move_zone_pt', zoneId: selectedZone.id, index: idx });
                      }}
                    />
                  </g>
                );
              })}
            </g>
          )}
        </g>
      )}
    </svg>
  );
};
