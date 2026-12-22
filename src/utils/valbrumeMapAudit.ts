import type {
  ValbrumeBuilding,
  ValbrumeMapData,
  ValbrumePoint,
  ValbrumeStreet,
  ValbrumeZone,
} from '../types/valbrumeMap';
import { getPolygonCentroid, stripHiddenValbrumeEntities } from './valbrumeMapGeometry';

export type ValbrumeAuditIssueKind =
  | 'building_road_overlap'
  | 'building_square_overlap'
  | 'building_building_overlap'
  | 'text_text_overlap'
  | 'text_road_overlap'
  | 'text_out_of_bounds';

export interface ValbrumeAuditIssue {
  id: string;
  kind: ValbrumeAuditIssueKind;
  severity: 'error' | 'warning';
  message: string;
  entityType: 'building' | 'street' | 'zone' | 'label';
  entityId: string;
  secondaryEntityId?: string;
}

interface BBox {
  id: string;
  entityType: 'building' | 'street' | 'zone' | 'label';
  label: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Sample smooth Catmull-Rom curve points matching buildStreetPath */
export function sampleStreetCurve(street: ValbrumeStreet, stepsPerSeg = 14): ValbrumePoint[] {
  const pts = street.points;
  if (pts.length < 2) return pts;
  if (street.smooth === false || pts.length === 2) {
    const out: ValbrumePoint[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      for (let s = 0; s <= stepsPerSeg; s++) {
        const t = s / stepsPerSeg;
        out.push({
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
        });
      }
    }
    return out;
  }

  const tension = 0.22;
  const out: ValbrumePoint[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    for (let s = 0; s <= stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const mt = 1 - t;
      const x =
        mt * mt * mt * p1.x +
        3 * mt * mt * t * cp1x +
        3 * mt * t * t * cp2x +
        t * t * t * p2.x;
      const y =
        mt * mt * mt * p1.y +
        3 * mt * mt * t * cp1y +
        3 * mt * t * t * cp2y +
        t * t * t * p2.y;
      out.push({ x, y });
    }
  }
  return out;
}

function getBuildingWorldCorners(b: ValbrumeBuilding, inset = 0): ValbrumePoint[] {
  const hw = Math.max(2, b.width / 2 - inset);
  const hh = Math.max(2, b.height / 2 - inset);
  const rad = ((b.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const local: ValbrumePoint[] = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  return local.map((p) => ({
    x: b.x + p.x * cos - p.y * sin,
    y: b.y + p.x * sin + p.y * cos,
  }));
}

function pointToSegmentDist(p: ValbrumePoint, a: ValbrumePoint, b: ValbrumePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function pointInPolygon(pt: ValbrumePoint, poly: ValbrumePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function segmentsIntersect(a: ValbrumePoint, b: ValbrumePoint, c: ValbrumePoint, d: ValbrumePoint): boolean {
  const ccw = (p1: ValbrumePoint, p2: ValbrumePoint, p3: ValbrumePoint) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function polygonsOverlap(polyA: ValbrumePoint[], polyB: ValbrumePoint[]): boolean {
  for (const p of polyA) {
    if (pointInPolygon(p, polyB)) return true;
  }
  for (const p of polyB) {
    if (pointInPolygon(p, polyA)) return true;
  }
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (segmentsIntersect(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

function distancePointToPolygon(pt: ValbrumePoint, poly: ValbrumePoint[]): number {
  if (pointInPolygon(pt, poly)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = pointToSegmentDist(pt, poly[i], poly[(i + 1) % poly.length]);
    if (d < best) best = d;
  }
  return best;
}

function boxesOverlap(a: BBox, b: BBox, pad = 2): boolean {
  return !(
    a.maxX + pad < b.minX ||
    b.maxX + pad < a.minX ||
    a.maxY + pad < b.minY ||
    b.maxY + pad < a.minY
  );
}

function estimateTextBBox(
  id: string,
  entityType: BBox['entityType'],
  text: string,
  centerX: number,
  baselineY: number,
  fontSize: number
): BBox {
  const lines = text.split('\n').filter(Boolean);
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
  const width = longest * fontSize * 0.6 + 6;
  const lineH = fontSize * 1.18;
  const height = Math.max(1, lines.length) * lineH;
  return {
    id,
    entityType,
    label: text.replace(/\n/g, ' '),
    minX: centerX - width / 2,
    maxX: centerX + width / 2,
    minY: baselineY - fontSize * 0.88,
    maxY: baselineY - fontSize * 0.88 + height,
  };
}

/**
 * Audits a Valbrume map for geometric collisions:
 * 1. Buildings overlapping streets/paths/railways (strictly zero overlap)
 * 2. Buildings overlapping public squares / water (strictly zero overlap)
 * 3. Buildings deeply overlapping each other (flush terraced/mitoyenne walls permitted)
 * 4. Text labels overlapping each other, crossing roads, or overflowing the map frame
 */
export function auditValbrumeMap(rawMap: ValbrumeMapData, includeHidden = false): ValbrumeAuditIssue[] {
  const map = includeHidden ? rawMap : stripHiddenValbrumeEntities(rawMap);
  const issues: ValbrumeAuditIssue[] = [];

  const streetCurves = map.streets.map((st) => ({
    street: st,
    samples: sampleStreetCurve(st, 16),
    halfWidth: st.width / 2 + 1.8,
  }));

  const squares = map.zones.filter((z) => z.kind === 'square' || z.kind === 'water');
  const buildingPolys = map.buildings.map((b) => ({
    building: b,
    poly: getBuildingWorldCorners(b, 0),
    innerPoly: getBuildingWorldCorners(b, 2.2),
  }));

  // 1. Building vs Street / Path / Railway (strict)
  for (const { building, poly } of buildingPolys) {
    for (const { street, samples, halfWidth } of streetCurves) {
      let minDist = Infinity;
      for (let i = 0; i < samples.length; i++) {
        const d = distancePointToPolygon(samples[i], poly);
        if (d < minDist) minDist = d;
        if (minDist < halfWidth) break;
      }
      if (minDist < halfWidth) {
        issues.push({
          id: `br-${building.id}-${street.id}`,
          kind: 'building_road_overlap',
          severity: 'error',
          message: `« ${building.name} » chevauche « ${street.name} ».`,
          entityType: 'building',
          entityId: building.id,
          secondaryEntityId: street.id,
        });
      }
    }

    // 2. Building vs Public Square / Water (strict)
    for (const sq of squares) {
      if (polygonsOverlap(poly, sq.points)) {
        issues.push({
          id: `bsq-${building.id}-${sq.id}`,
          kind: 'building_square_overlap',
          severity: 'error',
          message: `« ${building.name} » empiète sur « ${sq.name} ».`,
          entityType: 'building',
          entityId: building.id,
          secondaryEntityId: sq.id,
        });
      }
    }
  }

  // 3. Building vs Building (allow flush mitoyenne party walls; flag actual interior overlaps)
  for (let i = 0; i < buildingPolys.length; i++) {
    for (let j = i + 1; j < buildingPolys.length; j++) {
      if (polygonsOverlap(buildingPolys[i].innerPoly, buildingPolys[j].innerPoly)) {
        issues.push({
          id: `bb-${buildingPolys[i].building.id}-${buildingPolys[j].building.id}`,
          kind: 'building_building_overlap',
          severity: 'warning',
          message: `« ${buildingPolys[i].building.name} » et « ${buildingPolys[j].building.name} » se superposent.`,
          entityType: 'building',
          entityId: buildingPolys[i].building.id,
          secondaryEntityId: buildingPolys[j].building.id,
        });
      }
    }
  }

  // 4. Collect visible text bounding boxes (buildings, zones, custom labels)
  const textBoxes: BBox[] = [];
  for (const b of map.buildings) {
    if (!b.showLabelOnMap) continue;
    const labelText = (b.mapLabel || b.name || '').trim();
    if (!labelText) continue;
    textBoxes.push(
      estimateTextBBox(
        b.id,
        'building',
        labelText,
        b.x + (b.labelOffsetX || 0),
        b.y + (b.labelOffsetY ?? -34),
        b.isLandmark ? 10.5 : 9
      )
    );
  }

  for (const z of map.zones) {
    if (!z.showLabel || !z.name) continue;
    const c = getPolygonCentroid(z.points);
    textBoxes.push(
      estimateTextBBox(
        z.id,
        'zone',
        z.name.toUpperCase(),
        z.labelX ?? c.x,
        z.labelY ?? c.y,
        z.kind === 'square' ? 10.5 : 9.5
      )
    );
  }

  for (const l of map.labels) {
    if (!l.text) continue;
    const fs = l.size === 'lg' ? 13 : l.size === 'md' ? 11 : 9;
    textBoxes.push(estimateTextBBox(l.id, 'label', l.text, l.x, l.y, fs));
  }

  // Also estimate street label centers to check against building/zone labels
  for (const { street, samples } of streetCurves) {
    if (street.showLabel === false || !street.name || samples.length < 2) continue;
    const pct = Math.max(10, Math.min(90, street.labelOffsetPercent ?? 50)) / 100;
    const idx = Math.min(samples.length - 1, Math.max(0, Math.round((samples.length - 1) * pct)));
    const pt = samples[idx];
    const prev = samples[Math.max(0, idx - 1)];
    const next = samples[Math.min(samples.length - 1, idx + 1)];
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const span = street.name.length * 5.2;
    const dx = Math.abs(Math.cos(angle)) * (span / 2) + 8;
    const dy = Math.abs(Math.sin(angle)) * (span / 2) + 7;
    textBoxes.push({
      id: street.id,
      entityType: 'street',
      label: street.name,
      minX: pt.x - dx,
      maxX: pt.x + dx,
      minY: pt.y - dy,
      maxY: pt.y + dy,
    });
  }

  // Check text vs text overlap
  for (let i = 0; i < textBoxes.length; i++) {
    for (let j = i + 1; j < textBoxes.length; j++) {
      if (boxesOverlap(textBoxes[i], textBoxes[j], 2)) {
        issues.push({
          id: `tt-${textBoxes[i].id}-${textBoxes[j].id}`,
          kind: 'text_text_overlap',
          severity: 'warning',
          message: `Textes proches ou superposés : « ${textBoxes[i].label} » et « ${textBoxes[j].label} ».`,
          entityType: textBoxes[i].entityType,
          entityId: textBoxes[i].id,
          secondaryEntityId: textBoxes[j].id,
        });
      }
    }
  }

  // Check non-street text boxes against roads & frame bounds
  const vw = map.meta.viewBoxWidth || 1200;
  const vh = map.meta.viewBoxHeight || 848;
  for (const tb of textBoxes) {
    if (tb.minX < 36 || tb.maxX > vw - 36 || tb.minY < 36 || tb.maxY > vh - 36) {
      issues.push({
        id: `oob-${tb.id}`,
        kind: 'text_out_of_bounds',
        severity: 'error',
        message: `Le texte « ${tb.label} » approche ou dépasse le cadre du plan.`,
        entityType: tb.entityType,
        entityId: tb.id,
      });
    }

    if (tb.entityType === 'street') continue;
    const tbPoly: ValbrumePoint[] = [
      { x: tb.minX, y: tb.minY },
      { x: tb.maxX, y: tb.minY },
      { x: tb.maxX, y: tb.maxY },
      { x: tb.minX, y: tb.maxY },
    ];
    for (const { street, samples, halfWidth } of streetCurves) {
      let crossed = false;
      for (const s of samples) {
        if (distancePointToPolygon(s, tbPoly) < halfWidth - 1) {
          crossed = true;
          break;
        }
      }
      if (crossed) {
        issues.push({
          id: `tr-${tb.id}-${street.id}`,
          kind: 'text_road_overlap',
          severity: 'warning',
          message: `Le texte « ${tb.label} » est traversé par « ${street.name} ».`,
          entityType: tb.entityType,
          entityId: tb.id,
          secondaryEntityId: street.id,
        });
      }
    }
  }

  return issues;
}
