import type {
  ValbrumeBuilding,
  ValbrumeMapData,
  ValbrumePoint,
  ValbrumeStreet,
  ValbrumeZone,
} from '../types/valbrumeMap';
import {
  findNearestStreetForPoint,
  getPolygonCentroid,
  getValbrumeHabitationAddresses,
} from './valbrumeMapGeometry';

export interface ValbrumeRouteOption {
  /** Prefixed id: 'bldg:<id>', 'zone:<id>' or 'pt:<x>_<y>' */
  key: string;
  entityType: 'building' | 'zone' | 'point';
  id: string;
  label: string;
  sublabel?: string;
  mapNumber?: string;
  x: number;
  y: number;
  group: 'home' | 'public' | 'commerce' | 'square' | 'address' | 'other';
}

export interface ValbrumeRouteStep {
  streetName: string;
  roadType: string;
  distanceMeters: number;
  isConnector?: boolean;
}

export interface ValbrumeRouteResult {
  origin: ValbrumeRouteOption;
  destination: ValbrumeRouteOption;
  points: ValbrumePoint[];
  distanceSvgUnits: number;
  distanceMeters: number;
  walkingMinutes: number;
  steps: ValbrumeRouteStep[];
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
}

interface GraphEdge {
  to: number;
  weight: number;
  streetName: string;
  roadType: string;
  isConnector?: boolean;
}

interface GraphNode {
  id: number;
  x: number;
  y: number;
  streetIds: Set<string>;
}

const SCALE_BAR_SVG_WIDTH = 68;
const WALKING_SPEED_METERS_PER_MIN = 80; // ~4.8 km/h
const NODE_MERGE_EPS = 2.5;
const JUNCTION_SNAP_DIST = 34;

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function parseScaleMeters(scaleLabel?: string): number {
  const m = (scaleLabel || '100 m').match(/(\d+(?:[.,]\d+)?)/);
  if (!m) return 100;
  const val = parseFloat(m[1].replace(',', '.'));
  if (!Number.isFinite(val) || val <= 0) return 100;
  if (/km/i.test(scaleLabel || '')) return val * 1000;
  return val;
}

function projectPointOnSegment(
  p: ValbrumePoint,
  a: ValbrumePoint,
  b: ValbrumePoint
): { x: number; y: number; t: number; d: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return { x: a.x, y: a.y, t: 0, d: dist(p.x, p.y, a.x, a.y) };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const x = a.x + t * dx;
  const y = a.y + t * dy;
  return { x, y, t, d: dist(p.x, p.y, x, y) };
}

function segmentIntersection(
  a: ValbrumePoint,
  b: ValbrumePoint,
  c: ValbrumePoint,
  d: ValbrumePoint
): { x: number; y: number; t: number; u: number } | null {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const acX = c.x - a.x;
  const acY = c.y - a.y;
  const t = (acX * sY - acY * sX) / denom;
  const u = (acX * rY - acY * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: a.x + t * rX, y: a.y + t * rY, t, u };
  }
  return null;
}

function isPointInPolygon(pt: ValbrumePoint, polygon: ValbrumePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToPolygon(pt: ValbrumePoint, polygon: ValbrumePoint[]): number {
  if (isPointInPolygon(pt, polygon)) return 0;
  let best = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const proj = projectPointOnSegment(pt, a, b);
    if (proj.d < best) best = proj.d;
  }
  return best;
}

export interface ValbrumeAdminResidentRef {
  name?: string;
  email?: string;
  address?: string;
  residentNumber?: number;
}

export function makeRouteOptionFromBuilding(
  b: ValbrumeBuilding,
  isMyHome = false,
  myHomeAddress?: string,
  extra?: { overrideAddress?: string; adminResidentName?: string }
): ValbrumeRouteOption {
  const isHab = b.category === 'habitation';
  const addr =
    (isMyHome && myHomeAddress) ||
    extra?.overrideAddress ||
    b.details?.address ||
    (b.residentialAddresses && b.residentialAddresses[0]) ||
    undefined;
  const sublabel = isMyHome
    ? b.name
    : isHab
      ? extra?.adminResidentName
        ? `${extra.adminResidentName}${addr ? ' · Adresse à Valbrume' : ''}`
        : addr
          ? 'Adresse à Valbrume'
          : undefined
      : addr;
  return {
    key: `bldg:${b.id}`,
    entityType: 'building',
    id: b.id,
    label: isMyHome
      ? `Ma maison${addr ? ` (${addr})` : ''}`
      : isHab
        ? addr || 'Habitation'
        : b.name,
    sublabel,
    mapNumber: b.mapNumber,
    x: b.x,
    y: b.y,
    group: isMyHome
      ? 'home'
      : b.category === 'commerce'
        ? 'commerce'
        : b.category === 'landmark' || b.category === 'public_facility'
          ? 'public'
          : isHab
            ? 'address'
            : 'other',
  };
}

export function normalizeAddressSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[,'’".;:!?()\-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function makeRouteOptionFromPoint(
  pt: ValbrumePoint,
  label: string,
  sublabel = 'Point sur le plan'
): ValbrumeRouteOption {
  const rx = Math.round(pt.x * 2) / 2;
  const ry = Math.round(pt.y * 2) / 2;
  const id = `${rx}_${ry}`;
  return {
    key: `pt:${id}`,
    entityType: 'point',
    id,
    label,
    sublabel,
    x: rx,
    y: ry,
    group: 'address',
  };
}

export function describeMapPointAsRouteOption(
  mapData: ValbrumeMapData,
  pt: ValbrumePoint
): ValbrumeRouteOption {
  const walkable = mapData.streets.filter(
    (s) => !s.isHidden && !s.isProvisional && s.roadType !== 'railway' && s.name?.trim()
  );
  const nearest = findNearestStreetForPoint(pt, walkable);
  if (nearest && nearest.distance <= 95) {
    return makeRouteOptionFromPoint(
      pt,
      nearest.street.name.trim(),
      'Point sélectionné sur le plan'
    );
  }
  return makeRouteOptionFromPoint(pt, 'Point sélectionné', 'Position libre sur le plan');
}

export function buildValbrumeAddressSuggestions(
  mapData: ValbrumeMapData,
  query: string,
  options?: {
    myHomeBuildingId?: string | null;
    myHomeAddress?: string;
    includeAdminPrivateNames?: boolean;
    adminSubscribersByBuildingId?: Map<string, ValbrumeAdminResidentRef>;
    limit?: number;
  }
): ValbrumeRouteOption[] {
  const normQ = normalizeAddressSearch(query);
  const tokens = normQ ? normQ.split(' ').filter(Boolean) : [];
  const limit = options?.limit ?? 8;
  const allowAdmin = Boolean(options?.includeAdminPrivateNames);

  interface ScoredOption {
    opt: ValbrumeRouteOption;
    score: number;
  }
  const scored: ScoredOption[] = [];
  const seenKeys = new Set<string>();

  for (const b of mapData.buildings) {
    if (b.isHidden) continue;
    const isMyHome = Boolean(options?.myHomeBuildingId && b.id === options.myHomeBuildingId);
    const isHab = b.category === 'habitation';
    const adminRef = allowAdmin ? options?.adminSubscribersByBuildingId?.get(b.id) : undefined;
    const addrs = [...getValbrumeHabitationAddresses(b)];
    if (adminRef?.address?.trim()) {
      const cleanAdminAddr = adminRef.address.trim();
      if (!addrs.some((a) => a.toLowerCase() === cleanAdminAddr.toLowerCase())) {
        addrs.unshift(cleanAdminAddr);
      }
    }
    const primaryAddr = (isMyHome && options?.myHomeAddress) || addrs[0] || '';
    const adminName = allowAdmin
      ? (adminRef?.name || b.details?.characterName || '').trim()
      : '';
    const adminNum = allowAdmin
      ? adminRef?.residentNumber ?? b.residentNumber
      : undefined;
    const adminNumToken =
      typeof adminNum === 'number' && Number.isFinite(adminNum) && adminNum >= 1
        ? `n ${String(Math.floor(adminNum)).padStart(3, '0')} ${Math.floor(adminNum)}`
        : '';

    if (!primaryAddr && !b.isClickable && !isMyHome && !adminRef && !adminName) continue;

    // Never include private characterName / subscriber names publicly (only for verified admin)
    const searchParts = isHab
      ? [
          ...addrs,
          ...(isMyHome ? ['ma maison', options?.myHomeAddress || ''] : []),
          ...(allowAdmin
            ? [
                adminName,
                adminRef?.email || '',
                b.details?.characterRole || '',
                adminNumToken,
              ]
            : []),
        ]
      : [b.name, ...addrs, b.details?.businessName || ''];
    const haystack = normalizeAddressSearch(searchParts.filter(Boolean).join(' '));
    const normAddr = normalizeAddressSearch(primaryAddr);
    const normAdminName = normalizeAddressSearch(adminName);

    if (tokens.length > 0 && !tokens.every((t) => haystack.includes(t))) {
      continue;
    }

    let score = 0;
    if (tokens.length === 0) {
      score = isMyHome ? 0 : b.isClickable ? 1 : 2;
    } else if (normAddr === normQ) {
      score = 0;
    } else if (normAdminName && (normAdminName === normQ || normAdminName.startsWith(normQ))) {
      score = 1;
    } else if (normAddr.startsWith(normQ)) {
      score = 1;
    } else if (adminName && tokens.every((t) => normAdminName.includes(t))) {
      score = 2;
    } else if (haystack.startsWith(normQ)) {
      score = 2;
    } else {
      // Favor matching house number at the start
      const firstTokenIsNum = /^\d+$/.test(tokens[0]);
      const addrStartsNum = firstTokenIsNum && normAddr.startsWith(`${tokens[0]} `);
      score = addrStartsNum ? 3 : b.isClickable ? 4 : 5;
    }

    const opt = makeRouteOptionFromBuilding(b, isMyHome, options?.myHomeAddress, {
      overrideAddress: adminRef?.address?.trim() || undefined,
      adminResidentName: allowAdmin ? adminName || undefined : undefined,
    });
    if (seenKeys.has(opt.key)) continue;
    seenKeys.add(opt.key);
    scored.push({ opt, score });
  }

  for (const z of mapData.zones) {
    if (z.isHidden || z.isProvisional || z.kind !== 'square' || z.points.length < 3) continue;
    const haystack = normalizeAddressSearch([z.name, z.details?.address || ''].join(' '));
    if (tokens.length > 0 && !tokens.every((t) => haystack.includes(t))) continue;
    const opt = makeRouteOptionFromZone(z);
    if (seenKeys.has(opt.key)) continue;
    seenKeys.add(opt.key);
    const normName = normalizeAddressSearch(z.name);
    const score = tokens.length === 0 ? 1 : normName.startsWith(normQ) ? 2 : 4;
    scored.push({ opt, score });
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return a.opt.label.localeCompare(b.opt.label, 'fr', { numeric: true });
  });

  return scored.slice(0, limit).map((s) => s.opt);
}

export function makeRouteOptionFromZone(z: ValbrumeZone): ValbrumeRouteOption {
  const c = getPolygonCentroid(z.points);
  return {
    key: `zone:${z.id}`,
    entityType: 'zone',
    id: z.id,
    label: z.name,
    sublabel: z.details?.address || (z.kind === 'square' ? 'Place publique' : 'Espace public'),
    x: c.x,
    y: c.y,
    group: 'square',
  };
}

export function buildValbrumeRouteOptions(
  mapData: ValbrumeMapData,
  options?: {
    myHomeBuildingId?: string | null;
    myHomeAddress?: string;
    extraBuildings?: Array<ValbrumeBuilding | null | undefined>;
    extraOptions?: Array<ValbrumeRouteOption | null | undefined>;
    extraAddressByBuildingId?: Map<string, string>;
  }
): ValbrumeRouteOption[] {
  const result: ValbrumeRouteOption[] = [];
  const seen = new Set<string>();

  const push = (opt: ValbrumeRouteOption) => {
    if (seen.has(opt.key)) return;
    seen.add(opt.key);
    result.push(opt);
  };

  // 1. Logged-in subscriber home first
  if (options?.myHomeBuildingId) {
    const homeBldg = mapData.buildings.find((b) => b.id === options.myHomeBuildingId);
    if (homeBldg) {
      push(makeRouteOptionFromBuilding(homeBldg, true, options.myHomeAddress));
    }
  }

  // 2. Public landmarks & commerces sorted by mapNumber
  const notable = mapData.buildings
    .filter((b) => !b.isHidden && !b.isProvisional && b.isClickable)
    .sort((a, b) => (Number(a.mapNumber) || 999) - (Number(b.mapNumber) || 999));
  for (const b of notable) {
    push(makeRouteOptionFromBuilding(b));
  }

  // 3. Public squares
  const squares = mapData.zones.filter(
    (z) => !z.isHidden && !z.isProvisional && z.kind === 'square' && z.points.length >= 3
  );
  for (const z of squares) {
    push(makeRouteOptionFromZone(z));
  }

  // 4. Optional extra selected buildings (e.g. a house/address chosen from the map or typed)
  if (options?.extraBuildings) {
    for (const b of options.extraBuildings) {
      if (!b) continue;
      const isMyHome = Boolean(options.myHomeBuildingId && b.id === options.myHomeBuildingId);
      const overrideAddress = options.extraAddressByBuildingId?.get(b.id);
      push(
        makeRouteOptionFromBuilding(b, isMyHome, options.myHomeAddress, {
          overrideAddress,
        })
      );
    }
  }

  // 5. Optional free-clicked map points
  if (options?.extraOptions) {
    for (const opt of options.extraOptions) {
      if (!opt) continue;
      push(opt);
    }
  }

  return result;
}

interface RawSegment {
  streetId: string;
  streetName: string;
  roadType: string;
  a: ValbrumePoint;
  b: ValbrumePoint;
  splits: number[]; // parametric t values in (0, 1)
}

function buildWalkableGraph(mapData: ValbrumeMapData): {
  nodes: GraphNode[];
  adj: GraphEdge[][];
  addVirtualPoint: (pt: ValbrumePoint, streetName?: string) => number;
} {
  const walkableStreets: ValbrumeStreet[] = mapData.streets.filter(
    (s) =>
      !s.isHidden &&
      !s.isProvisional &&
      s.roadType !== 'railway' &&
      Array.isArray(s.points) &&
      s.points.length >= 2
  );

  // Build segments from street polylines
  const segments: RawSegment[] = [];
  for (const st of walkableStreets) {
    const label = st.name?.trim() || 'Voie du village';
    for (let i = 0; i < st.points.length - 1; i++) {
      const a = st.points[i];
      const b = st.points[i + 1];
      if (dist(a.x, a.y, b.x, b.y) < 0.5) continue;
      segments.push({
        streetId: st.id,
        streetName: label,
        roadType: st.roadType || 'secondary',
        a,
        b,
        splits: [],
      });
    }
  }

  // 1. Register exact crossings between different streets
  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const s1 = segments[i];
      const s2 = segments[j];
      if (s1.streetId === s2.streetId) continue;
      const hit = segmentIntersection(s1.a, s1.b, s2.a, s2.b);
      if (hit) {
        if (hit.t > 0.01 && hit.t < 0.99) s1.splits.push(hit.t);
        if (hit.u > 0.01 && hit.u < 0.99) s2.splits.push(hit.u);
      }
    }
  }

  const nodes: GraphNode[] = [];
  const adj: GraphEdge[][] = [];

  const getOrCreateNode = (x: number, y: number, streetId?: string): number => {
    for (const n of nodes) {
      if (dist(n.x, n.y, x, y) <= NODE_MERGE_EPS) {
        if (streetId) n.streetIds.add(streetId);
        return n.id;
      }
    }
    const id = nodes.length;
    const streetIds = new Set<string>();
    if (streetId) streetIds.add(streetId);
    nodes.push({ id, x, y, streetIds });
    adj.push([]);
    return id;
  };

  const addUndirectedEdge = (
    u: number,
    v: number,
    streetName: string,
    roadType: string,
    isConnector = false
  ) => {
    if (u === v) return;
    const w = dist(nodes[u].x, nodes[u].y, nodes[v].x, nodes[v].y);
    if (w < 0.1) return;
    adj[u].push({ to: v, weight: w, streetName, roadType, isConnector });
    adj[v].push({ to: u, weight: w, streetName, roadType, isConnector });
  };

  // Emit all split segments into the graph
  const segNodeRefs: Array<{ seg: RawSegment; nodeIds: number[] }> = [];
  for (const seg of segments) {
    const ts = [0, ...seg.splits, 1].sort((a, b) => a - b);
    const uniqueTs: number[] = [];
    for (const t of ts) {
      if (uniqueTs.length === 0 || Math.abs(t - uniqueTs[uniqueTs.length - 1]) > 0.01) {
        uniqueTs.push(t);
      }
    }
    const nodeIds: number[] = [];
    for (const t of uniqueTs) {
      const x = seg.a.x + t * (seg.b.x - seg.a.x);
      const y = seg.a.y + t * (seg.b.y - seg.a.y);
      nodeIds.push(getOrCreateNode(x, y, seg.streetId));
    }
    for (let k = 0; k < nodeIds.length - 1; k++) {
      addUndirectedEdge(nodeIds[k], nodeIds[k + 1], seg.streetName, seg.roadType, false);
    }
    segNodeRefs.push({ seg, nodeIds });
  }

  // 2. Snap street endpoints that nearly touch another street segment (T-junctions & slightly open ends)
  const streetEndpoints = new Map<string, ValbrumePoint[]>();
  for (const st of walkableStreets) {
    streetEndpoints.set(st.id, [st.points[0], st.points[st.points.length - 1]]);
  }

  for (const [stId, eps] of streetEndpoints.entries()) {
    for (const ep of eps) {
      const epNode = getOrCreateNode(ep.x, ep.y, stId);
      let bestDist = JUNCTION_SNAP_DIST;
      let bestRef: { seg: RawSegment; x: number; y: number; t: number } | null = null;
      let bestExistingNode: number | null = null;

      // Prefer snapping to an existing node on another street if close
      for (const n of nodes) {
        if (n.id === epNode || n.streetIds.has(stId)) continue;
        const d = dist(ep.x, ep.y, n.x, n.y);
        if (d < bestDist) {
          bestDist = d;
          bestExistingNode = n.id;
          bestRef = null;
        }
      }

      for (const ref of segNodeRefs) {
        if (ref.seg.streetId === stId) continue;
        const proj = projectPointOnSegment(ep, ref.seg.a, ref.seg.b);
        if (proj.d < bestDist) {
          bestDist = proj.d;
          bestExistingNode = null;
          bestRef = { seg: ref.seg, x: proj.x, y: proj.y, t: proj.t };
        }
      }

      if (bestExistingNode !== null) {
        addUndirectedEdge(epNode, bestExistingNode, 'Liaison piétonne', 'footpath', true);
      } else if (bestRef) {
        const snapNode = getOrCreateNode(bestRef.x, bestRef.y, bestRef.seg.streetId);
        // Connect snapNode to the nearest nodes along that segment
        let leftId = -1;
        let rightId = -1;
        let leftD = Infinity;
        let rightD = Infinity;
        const segLen = dist(bestRef.seg.a.x, bestRef.seg.a.y, bestRef.seg.b.x, bestRef.seg.b.y) || 1;
        const targetRef = segNodeRefs.find((r) => r.seg === bestRef!.seg);
        if (targetRef) {
          for (const nid of targetRef.nodeIds) {
            const proj = projectPointOnSegment(nodes[nid], bestRef.seg.a, bestRef.seg.b);
            if (proj.t <= bestRef.t) {
              const d = (bestRef.t - proj.t) * segLen;
              if (d < leftD) {
                leftD = d;
                leftId = nid;
              }
            }
            if (proj.t >= bestRef.t) {
              const d = (proj.t - bestRef.t) * segLen;
              if (d < rightD) {
                rightD = d;
                rightId = nid;
              }
            }
          }
          if (leftId !== -1) {
            addUndirectedEdge(snapNode, leftId, bestRef.seg.streetName, bestRef.seg.roadType, false);
          }
          if (rightId !== -1) {
            addUndirectedEdge(snapNode, rightId, bestRef.seg.streetName, bestRef.seg.roadType, false);
          }
        }
        addUndirectedEdge(epNode, snapNode, 'Liaison piétonne', 'footpath', true);
      }
    }
  }

  // 3. Connect public squares seamlessly so streets entering a square join across the square
  const squares = mapData.zones.filter(
    (z) => !z.isHidden && !z.isProvisional && z.kind === 'square' && z.points.length >= 3
  );
  for (const sq of squares) {
    const center = getPolygonCentroid(sq.points);
    const touchingNodes: number[] = [];
    for (const n of nodes) {
      if (distToPolygon(n, sq.points) <= 18) {
        touchingNodes.push(n.id);
      }
    }
    if (touchingNodes.length > 0) {
      const centerNode = getOrCreateNode(center.x, center.y, `sq:${sq.id}`);
      for (const nid of touchingNodes) {
        addUndirectedEdge(nid, centerNode, sq.name || 'Place publique', 'square', false);
      }
    }
  }

  // Allow adding origin/destination points projected onto the nearest walkable segment or node
  const addVirtualPoint = (pt: ValbrumePoint, connectorLabel = 'Accès'): number => {
    const virtualNode = nodes.length;
    nodes.push({ id: virtualNode, x: pt.x, y: pt.y, streetIds: new Set() });
    adj.push([]);

    let bestDist = Infinity;
    let bestSeg: RawSegment | null = null;
    let bestProj: { x: number; y: number; t: number; d: number } | null = null;

    for (const seg of segments) {
      const proj = projectPointOnSegment(pt, seg.a, seg.b);
      if (proj.d < bestDist) {
        bestDist = proj.d;
        bestSeg = seg;
        bestProj = proj;
      }
    }

    // Also compare with existing square centers / nodes
    let bestNodeId: number | null = null;
    for (const n of nodes) {
      if (n.id === virtualNode) continue;
      const d = dist(pt.x, pt.y, n.x, n.y);
      if (d < bestDist) {
        bestDist = d;
        bestNodeId = n.id;
        bestSeg = null;
        bestProj = null;
      }
    }

    if (bestNodeId !== null) {
      if (bestDist <= NODE_MERGE_EPS) {
        return bestNodeId;
      }
      addUndirectedEdge(virtualNode, bestNodeId, connectorLabel, 'footpath', true);
      return virtualNode;
    }

    if (bestSeg && bestProj) {
      const snapId = getOrCreateNode(bestProj.x, bestProj.y, bestSeg.streetId);
      const targetRef = segNodeRefs.find((r) => r.seg === bestSeg);
      if (targetRef) {
        const segLen = dist(bestSeg.a.x, bestSeg.a.y, bestSeg.b.x, bestSeg.b.y) || 1;
        let leftId = -1;
        let rightId = -1;
        let leftD = Infinity;
        let rightD = Infinity;
        for (const nid of targetRef.nodeIds) {
          const proj = projectPointOnSegment(nodes[nid], bestSeg.a, bestSeg.b);
          if (proj.t <= bestProj.t) {
            const d = (bestProj.t - proj.t) * segLen;
            if (d < leftD) {
              leftD = d;
              leftId = nid;
            }
          }
          if (proj.t >= bestProj.t) {
            const d = (proj.t - bestProj.t) * segLen;
            if (d < rightD) {
              rightD = d;
              rightId = nid;
            }
          }
        }
        if (leftId !== -1) {
          addUndirectedEdge(snapId, leftId, bestSeg.streetName, bestSeg.roadType, false);
        }
        if (rightId !== -1) {
          addUndirectedEdge(snapId, rightId, bestSeg.streetName, bestSeg.roadType, false);
        }
      }
      addUndirectedEdge(virtualNode, snapId, connectorLabel, 'footpath', true);
    }

    return virtualNode;
  };

  return { nodes, adj, addVirtualPoint };
}

export function computeValbrumeRoute(
  mapData: ValbrumeMapData,
  origin: ValbrumeRouteOption,
  destination: ValbrumeRouteOption
): ValbrumeRouteResult | null {
  if (!origin || !destination || origin.key === destination.key) return null;

  const { nodes, adj, addVirtualPoint } = buildWalkableGraph(mapData);
  const startId = addVirtualPoint({ x: origin.x, y: origin.y }, origin.label);
  const endId = addVirtualPoint({ x: destination.x, y: destination.y }, destination.label);

  // Dijkstra shortest path
  const n = nodes.length;
  const distArr = new Float64Array(n);
  distArr.fill(Infinity);
  const prevNode = new Int32Array(n);
  prevNode.fill(-1);
  const prevEdge: Array<GraphEdge | null> = new Array(n).fill(null);
  const visited = new Uint8Array(n);

  distArr[startId] = 0;

  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && distArr[i] < best) {
        best = distArr[i];
        u = i;
      }
    }
    if (u === -1 || u === endId) break;
    visited[u] = 1;

    for (const edge of adj[u]) {
      if (visited[edge.to]) continue;
      const nd = distArr[u] + edge.weight;
      if (nd < distArr[edge.to]) {
        distArr[edge.to] = nd;
        prevNode[edge.to] = u;
        prevEdge[edge.to] = edge;
      }
    }
  }

  if (!Number.isFinite(distArr[endId])) {
    return null;
  }

  // Reconstruct node path and edges
  const nodeIds: number[] = [];
  const rawEdges: GraphEdge[] = [];
  let cur = endId;
  while (cur !== -1) {
    nodeIds.push(cur);
    const e = prevEdge[cur];
    if (e) rawEdges.push(e);
    cur = prevNode[cur];
  }
  nodeIds.reverse();
  rawEdges.reverse();

  const points: ValbrumePoint[] = nodeIds.map((nid) => ({
    x: Math.round(nodes[nid].x * 10) / 10,
    y: Math.round(nodes[nid].y * 10) / 10,
  }));

  const scaleMeters = parseScaleMeters(mapData.meta.scaleLabel);
  const metersPerUnit = scaleMeters / SCALE_BAR_SVG_WIDTH;
  const distanceSvgUnits = distArr[endId];
  const distanceMeters = Math.max(10, Math.round((distanceSvgUnits * metersPerUnit) / 5) * 5);
  const walkingMinutes = Math.max(1, Math.round(distanceMeters / WALKING_SPEED_METERS_PER_MIN));

  // Merge consecutive edges along the same street name into clean steps
  const steps: ValbrumeRouteStep[] = [];
  for (const e of rawEdges) {
    if (
      e.isConnector &&
      (e.streetName === origin.label ||
        e.streetName === destination.label ||
        e.weight * metersPerUnit < 45)
    ) {
      continue;
    }
    const prev = steps[steps.length - 1];
    const segMeters = e.weight * metersPerUnit;
    if (prev && prev.streetName.toLowerCase() === e.streetName.toLowerCase()) {
      prev.distanceMeters += segMeters;
    } else {
      steps.push({
        streetName: e.streetName,
        roadType: e.roadType,
        distanceMeters: segMeters,
        ...(e.isConnector ? { isConnector: true } : {}),
      });
    }
  }

  const cleanSteps = steps
    .map((s) => ({
      ...s,
      distanceMeters: Math.max(5, Math.round(s.distanceMeters / 5) * 5),
    }))
    .filter((s) => s.distanceMeters >= 10 || steps.length === 1);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  return {
    origin,
    destination,
    points,
    distanceSvgUnits,
    distanceMeters,
    walkingMinutes,
    steps: cleanSteps,
    bounds: { minX, minY, maxX, maxY },
  };
}

export function buildSvgRoutePath(points: ValbrumePoint[]): string {
  if (points.length === 0) return '';
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}
