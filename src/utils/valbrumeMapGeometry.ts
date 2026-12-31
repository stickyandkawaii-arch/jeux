import {
  ValbrumeAnnouncement,
  ValbrumeBuilding,
  ValbrumeDecoration,
  ValbrumeIntroBanner,
  ValbrumeMapData,
  ValbrumeMapLabel,
  ValbrumePoint,
  ValbrumeStreet,
  ValbrumeZone,
} from '../types/valbrumeMap';
import { DEFAULT_VALBRUME_MAP, VALBRUME_PALETTE } from '../data/defaultValbrumeMap';

export const DEFAULT_VALBRUME_INTRO_BANNER: ValbrumeIntroBanner = {
  enabled: true,
  kicker: 'Club Sticky · Le village vivant du Mail Club',
  title: 'Et si tu venais habiter virtuellement à Valbrume ?',
  body: 'Valbrume est le village imaginaire de Sticky & Kawaii, blotti entre montagne et forêt, qui s’anime et s’enrichit de nouveaux commerces au fil des éditions du Mail Club. En t’abonnant, tu reçois chaque mois ton courrier illustré et ses créations papeterie dans ta boîte aux lettres — et tu peux prendre place parmi les habitants de Valbrume pour suivre ses histoires et contribuer à son évolution.',
  ctaLabel: 'Découvrir le Mail Club et s’abonner',
  ctaUrl: '/mailclub',
};

export function isSafeImageUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed.length <= 750_000;
  }
  return false;
}

export function isSafeLinkUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^https?:\/\//i.test(trimmed)) return true;
  return false;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function cleanHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const t = val.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(t)) return t;
  return fallback;
}

function cleanPoints(points: unknown, maxCount = 64): ValbrumePoint[] {
  if (!Array.isArray(points)) return [];
  const result: ValbrumePoint[] = [];
  for (const pt of points.slice(0, maxCount)) {
    if (pt && typeof pt === 'object') {
      const p = pt as Record<string, unknown>;
      const x = clampNum(p.x, -400, 1800, NaN);
      const y = clampNum(p.y, -400, 1400, NaN);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        result.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
      }
    }
  }
  return result;
}

function cleanDetails(raw: unknown) {
  const d = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const illustrationUrl = cleanStr(d.illustrationUrl, 750_000);
  const linkUrl = cleanStr(d.linkUrl, 500);
  return {
    ...(cleanStr(d.address, 180) ? { address: cleanStr(d.address, 180) } : {}),
    summary: cleanStr(d.summary, 280),
    description: cleanStr(d.description, 3000),
    ...(isSafeImageUrl(illustrationUrl) ? { illustrationUrl } : {}),
    ...(cleanStr(d.illustrationCaption, 180) ? { illustrationCaption: cleanStr(d.illustrationCaption, 180) } : {}),
    ...(cleanStr(d.characterName, 120) ? { characterName: cleanStr(d.characterName, 120) } : {}),
    ...(cleanStr(d.characterRole, 160) ? { characterRole: cleanStr(d.characterRole, 160) } : {}),
    ...(cleanStr(d.businessName, 140) ? { businessName: cleanStr(d.businessName, 140) } : {}),
    ...(cleanStr(d.businessType, 140) ? { businessType: cleanStr(d.businessType, 140) } : {}),
    ...(cleanStr(d.openingHours, 160) ? { openingHours: cleanStr(d.openingHours, 160) } : {}),
    ...(isSafeLinkUrl(linkUrl) ? { linkUrl } : {}),
    ...(cleanStr(d.linkLabel, 80) ? { linkLabel: cleanStr(d.linkLabel, 80) } : {}),
    ...(cleanStr(d.editionNote, 120) ? { editionNote: cleanStr(d.editionNote, 120) } : {}),
  };
}

export function sanitizeValbrumeMapData(input: unknown): ValbrumeMapData {
  const base = structuredClone(DEFAULT_VALBRUME_MAP);
  if (!input || typeof input !== 'object') return base;
  const obj = input as Record<string, unknown>;

  const rawMeta = obj.meta && typeof obj.meta === 'object' ? (obj.meta as Record<string, unknown>) : {};
  const coatUrl = cleanStr(rawMeta.coatOfArmsUrl, 750_000);

  let announcement: ValbrumeAnnouncement | undefined;
  if (rawMeta.announcement && typeof rawMeta.announcement === 'object') {
    const a = rawMeta.announcement as Record<string, unknown>;
    const badgeLabel = cleanStr(a.badgeLabel, 60);
    const title = cleanStr(a.title, 160);
    const dateLabel = cleanStr(a.dateLabel, 80);
    const mapNumber = cleanStr(a.mapNumber, 12);
    const address = cleanStr(a.address, 180);
    const message = cleanStr(a.message, 600);
    const buildingId = cleanStr(a.buildingId, 120);
    announcement = {
      enabled: Boolean(a.enabled),
      ...(badgeLabel ? { badgeLabel } : {}),
      title,
      ...(dateLabel ? { dateLabel } : {}),
      ...(mapNumber ? { mapNumber } : {}),
      ...(address ? { address } : {}),
      ...(message ? { message } : {}),
      ...(buildingId ? { buildingId } : {}),
    };
  }

  let introBanner: ValbrumeIntroBanner | undefined;
  if (rawMeta.introBanner && typeof rawMeta.introBanner === 'object') {
    const ib = rawMeta.introBanner as Record<string, unknown>;
    const rawCtaUrl = cleanStr(ib.ctaUrl, 500, DEFAULT_VALBRUME_INTRO_BANNER.ctaUrl);
    introBanner = {
      enabled: typeof ib.enabled === 'boolean' ? ib.enabled : true,
      kicker: cleanStr(ib.kicker, 140, DEFAULT_VALBRUME_INTRO_BANNER.kicker),
      title: cleanStr(ib.title, 200, DEFAULT_VALBRUME_INTRO_BANNER.title),
      body: cleanStr(ib.body, 1200, DEFAULT_VALBRUME_INTRO_BANNER.body),
      ctaLabel: cleanStr(ib.ctaLabel, 80, DEFAULT_VALBRUME_INTRO_BANNER.ctaLabel),
      ctaUrl: isSafeLinkUrl(rawCtaUrl) ? rawCtaUrl : DEFAULT_VALBRUME_INTRO_BANNER.ctaUrl,
    };
  }

  const meta = {
    title: cleanStr(rawMeta.title, 80, base.meta.title) || base.meta.title,
    subtitle: cleanStr(rawMeta.subtitle, 140, base.meta.subtitle),
    municipalityLabel: cleanStr(rawMeta.municipalityLabel, 140, base.meta.municipalityLabel),
    editionLabel: cleanStr(rawMeta.editionLabel, 120, base.meta.editionLabel),
    scaleLabel: cleanStr(rawMeta.scaleLabel, 40, base.meta.scaleLabel),
    coatOfArmsUrl: isSafeImageUrl(coatUrl) ? coatUrl : '',
    viewBoxWidth: clampNum(rawMeta.viewBoxWidth, 800, 2000, 1200),
    viewBoxHeight: clampNum(rawMeta.viewBoxHeight, 600, 1500, 848),
    backgroundColor: cleanHexColor(rawMeta.backgroundColor, VALBRUME_PALETTE.creamGround),
    showGrid: typeof rawMeta.showGrid === 'boolean' ? rawMeta.showGrid : true,
    showCompass: typeof rawMeta.showCompass === 'boolean' ? rawMeta.showCompass : true,
    showLegend: typeof rawMeta.showLegend === 'boolean' ? rawMeta.showLegend : true,
    showCoatOfArms: typeof rawMeta.showCoatOfArms === 'boolean' ? rawMeta.showCoatOfArms : true,
    ...(announcement ? { announcement } : {}),
    ...(introBanner ? { introBanner } : {}),
  };

  const validZoneKinds = new Set([
    'parcel',
    'courtyard',
    'garden',
    'park',
    'forest',
    'square',
    'playground',
    'cemetery',
    'water',
    'reserved_zone',
  ]);
  const zones: ValbrumeZone[] = Array.isArray(obj.zones)
    ? obj.zones
        .slice(0, 120)
        .map((item, idx): ValbrumeZone | null => {
          if (!item || typeof item !== 'object') return null;
          const z = item as Record<string, unknown>;
          const pts = cleanPoints(z.points, 48);
          if (pts.length < 3) return null;
          const kind = validZoneKinds.has(String(z.kind)) ? (z.kind as ValbrumeZone['kind']) : 'garden';
          const out: ValbrumeZone = {
            id: cleanStr(z.id, 80) || `zone-${idx + 1}`,
            name: cleanStr(z.name, 120) || `Zone ${idx + 1}`,
            kind,
            points: pts,
            fillColor: cleanHexColor(z.fillColor, VALBRUME_PALETTE.sageGarden),
            strokeColor: cleanHexColor(z.strokeColor, '#A3B896'),
            showLabel: Boolean(z.showLabel),
            isClickable: Boolean(z.isClickable),
            isHidden: Boolean(z.isHidden),
            isProvisional: Boolean(z.isProvisional),
          };
          if (z.labelX !== undefined) out.labelX = clampNum(z.labelX, 0, 1600, pts[0].x);
          if (z.labelY !== undefined) out.labelY = clampNum(z.labelY, 0, 1200, pts[0].y);
          if (z.details && typeof z.details === 'object') {
            out.details = cleanDetails(z.details);
          }
          return out;
        })
        .filter((x): x is ValbrumeZone => x !== null)
    : base.zones;

  const validRoadTypes = new Set(['main', 'secondary', 'alley', 'footpath', 'railway']);
  const streets: ValbrumeStreet[] = Array.isArray(obj.streets)
    ? obj.streets
        .slice(0, 120)
        .map((item, idx): ValbrumeStreet | null => {
          if (!item || typeof item !== 'object') return null;
          const s = item as Record<string, unknown>;
          const pts = cleanPoints(s.points, 48);
          if (pts.length < 2) return null;
          const roadType = validRoadTypes.has(String(s.roadType))
            ? (s.roadType as ValbrumeStreet['roadType'])
            : 'secondary';
          return {
            id: cleanStr(s.id, 80) || `st-${idx + 1}`,
            name: cleanStr(s.name, 120) || `Rue ${idx + 1}`,
            roadType,
            width: clampNum(s.width, 4, 48, 16),
            points: pts,
            smooth: s.smooth !== false,
            showLabel: s.showLabel !== false,
            labelOffsetPercent: clampNum(s.labelOffsetPercent, 10, 90, 50),
            isHidden: Boolean(s.isHidden),
            isProvisional: Boolean(s.isProvisional),
          };
        })
        .filter((x): x is ValbrumeStreet => x !== null)
    : base.streets;

  const validCategories = new Set(['landmark', 'commerce', 'habitation', 'reserved', 'public_facility']);
  const validShapes = new Set(['rect', 'l_shape', 'u_shape', 'chamfered', 'cross', 'polygon']);
  const buildings: ValbrumeBuilding[] = Array.isArray(obj.buildings)
    ? obj.buildings
        .slice(0, 300)
        .map((item, idx): ValbrumeBuilding | null => {
          if (!item || typeof item !== 'object') return null;
          const b = item as Record<string, unknown>;
          const category = validCategories.has(String(b.category))
            ? (b.category as ValbrumeBuilding['category'])
            : 'habitation';
          const shape = validShapes.has(String(b.shape))
            ? (b.shape as ValbrumeBuilding['shape'])
            : 'rect';
          const defaultFill =
            category === 'landmark' || category === 'commerce'
              ? VALBRUME_PALETTE.burgundy
              : VALBRUME_PALETTE.terracotta;
          const defaultStroke =
            category === 'landmark' || category === 'commerce'
              ? VALBRUME_PALETTE.burgundyStroke
              : VALBRUME_PALETTE.terracottaStroke;
          const pts = shape === 'polygon' ? cleanPoints(b.points, 24) : undefined;
          const rawMapLabel = typeof b.mapLabel === 'string' ? b.mapLabel.trim().slice(0, 80) : '';
          const residentialAddresses = Array.isArray(b.residentialAddresses)
            ? b.residentialAddresses
                .slice(0, 20)
                .map((a) => cleanStr(a, 140))
                .filter(Boolean)
            : undefined;
          return {
            id: cleanStr(b.id, 80) || `bldg-${idx + 1}`,
            name: cleanStr(b.name, 120) || `Bâtiment ${idx + 1}`,
            ...(rawMapLabel ? { mapLabel: rawMapLabel } : {}),
            category,
            shape,
            x: clampNum(b.x, 20, 1580, 600),
            y: clampNum(b.y, 20, 1180, 420),
            width: clampNum(b.width, 10, 360, 28),
            height: clampNum(b.height, 10, 360, 20),
            rotation: clampNum(b.rotation, -360, 360, 0),
            ...(pts && pts.length >= 3 ? { points: pts } : {}),
            wingRatio: clampNum(b.wingRatio, 0.25, 0.75, 0.46),
            color: cleanHexColor(b.color, defaultFill),
            strokeColor: cleanHexColor(b.strokeColor, defaultStroke),
            isClickable: typeof b.isClickable === 'boolean' ? b.isClickable : category !== 'habitation',
            isLandmark: typeof b.isLandmark === 'boolean' ? b.isLandmark : category === 'landmark' || category === 'commerce',
            ...(cleanStr(b.mapNumber, 6) ? { mapNumber: cleanStr(b.mapNumber, 6) } : {}),
            showLabelOnMap: Boolean(b.showLabelOnMap),
            labelOffsetX: clampNum(b.labelOffsetX, -220, 220, 0),
            labelOffsetY: clampNum(b.labelOffsetY, -220, 220, -34),
            ...(residentialAddresses && residentialAddresses.length > 0 ? { residentialAddresses } : {}),
            ...(b.isOccupied ? { isOccupied: true } : {}),
            ...(typeof b.residentNumber === 'number' &&
            Number.isFinite(b.residentNumber) &&
            b.residentNumber >= 1
              ? { residentNumber: Math.min(99999, Math.floor(b.residentNumber)) }
              : {}),
            isHidden: Boolean(b.isHidden),
            isProvisional: Boolean(b.isProvisional),
            ...(cleanStr(b.revealEditionLabel, 100) ? { revealEditionLabel: cleanStr(b.revealEditionLabel, 100) } : {}),
            details: cleanDetails(b.details),
          };
        })
        .filter((x): x is ValbrumeBuilding => x !== null)
    : base.buildings;

  const validDecoKinds = new Set([
    'tree',
    'tree_cluster',
    'pine',
    'pine_cluster',
    'fountain',
    'playground',
    'cemetery',
    'plaza_circle',
    'hedge',
    'bench',
    'contour_ridge',
  ]);
  const decorations: ValbrumeDecoration[] = Array.isArray(obj.decorations)
    ? obj.decorations
        .slice(0, 320)
        .map((item, idx): ValbrumeDecoration | null => {
          if (!item || typeof item !== 'object') return null;
          const d = item as Record<string, unknown>;
          const kind = validDecoKinds.has(String(d.kind))
            ? (d.kind as ValbrumeDecoration['kind'])
            : 'tree';
          return {
            id: cleanStr(d.id, 80) || `deco-${idx + 1}`,
            kind,
            x: clampNum(d.x, 10, 1590, 500),
            y: clampNum(d.y, 10, 1190, 400),
            scale: clampNum(d.scale, 0.35, 3.5, 1),
            rotation: clampNum(d.rotation, -360, 360, 0),
            ...(d.color ? { color: cleanHexColor(d.color, VALBRUME_PALETTE.sageTreeLight) } : {}),
            ...(cleanStr(d.label, 80) ? { label: cleanStr(d.label, 80) } : {}),
            isHidden: Boolean(d.isHidden),
            isProvisional: Boolean(d.isProvisional),
          };
        })
        .filter((x): x is ValbrumeDecoration => x !== null)
    : base.decorations;

  const validLabelStyles = new Set(['district', 'landmark', 'note', 'relief']);
  const validLabelSizes = new Set(['sm', 'md', 'lg']);
  const labels: ValbrumeMapLabel[] = Array.isArray(obj.labels)
    ? obj.labels
        .slice(0, 100)
        .map((item, idx): ValbrumeMapLabel | null => {
          if (!item || typeof item !== 'object') return null;
          const l = item as Record<string, unknown>;
          const text = cleanStr(l.text, 100);
          if (!text) return null;
          return {
            id: cleanStr(l.id, 80) || `lbl-${idx + 1}`,
            text,
            ...(cleanStr(l.subtext, 100) ? { subtext: cleanStr(l.subtext, 100) } : {}),
            x: clampNum(l.x, 10, 1590, 600),
            y: clampNum(l.y, 10, 1190, 400),
            rotation: clampNum(l.rotation, -180, 180, 0),
            size: validLabelSizes.has(String(l.size)) ? (l.size as ValbrumeMapLabel['size']) : 'sm',
            style: validLabelStyles.has(String(l.style)) ? (l.style as ValbrumeMapLabel['style']) : 'district',
            isHidden: Boolean(l.isHidden),
            isProvisional: Boolean(l.isProvisional),
          };
        })
        .filter((x): x is ValbrumeMapLabel => x !== null)
    : base.labels;

  return {
    schemaVersion: 2,
    updatedAt: clampNum(obj.updatedAt, 0, 9_999_999_999_999, Date.now()),
    ...(typeof obj.publishedAt === 'number' && Number.isFinite(obj.publishedAt)
      ? { publishedAt: obj.publishedAt }
      : {}),
    meta,
    zones,
    streets,
    buildings,
    decorations,
    labels,
  };
}

function anonymizeProvisionalId(id: string): string {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `bldg-hab-p-${(hash >>> 0).toString(36)}`;
}

/**
 * Masks a provisional building as an anonymous terracotta residential house (logement)
 * for public visitors and A5 PDF/print exports without leaking any unpublished name, ID, or details.
 */
export function maskProvisionalBuildingAsHabitation(b: ValbrumeBuilding): ValbrumeBuilding {
  return {
    id: anonymizeProvisionalId(b.id),
    name: 'Habitation',
    category: 'habitation',
    shape: b.shape,
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
    rotation: b.rotation,
    ...(b.wingRatio !== undefined ? { wingRatio: b.wingRatio } : {}),
    ...(b.points ? { points: b.points.map((p) => ({ x: p.x, y: p.y })) } : {}),
    color: VALBRUME_PALETTE.terracotta,
    strokeColor: VALBRUME_PALETTE.terracottaStroke,
    isClickable: false,
    isLandmark: false,
    showLabelOnMap: false,
    isHidden: false,
    isProvisional: false,
    details: {
      summary: '',
      description: '',
    },
  };
}

/**
 * Strips hidden entities and converts provisional buildings into anonymous
 * terracotta dwellings (logements) so unpublished places never leak publicly
 * while preserving the village's built fabric until they are officially revealed.
 */
export function stripHiddenValbrumeEntities(mapData: ValbrumeMapData): ValbrumeMapData {
  const isVisible = (item: { isHidden?: boolean; isProvisional?: boolean }) =>
    !item.isHidden && !item.isProvisional;

  const publicBuildings: ValbrumeBuilding[] = [];
  const publicClickableBuildingIds = new Set<string>();
  const resolvedResidentNumbers = resolveValbrumeResidentNumbers(mapData);
  for (const b of mapData.buildings) {
    if (b.isProvisional) {
      publicBuildings.push(maskProvisionalBuildingAsHabitation(b));
    } else if (!b.isHidden) {
      if (b.category === 'habitation') {
        const { details, ...rest } = b;
        const cleanDetails = { ...details };
        delete cleanDetails.characterName;
        delete cleanDetails.characterRole;
        const hasAnonOccupancy = Boolean(
          b.isOccupied || b.residentNumber || details?.characterName?.trim()
        );
        const safeResidentNumber = resolvedResidentNumbers.get(b.id);
        const safePublicName =
          /^habitation\b/i.test((b.name || '').trim()) ||
          /^maison\s*[—–-]\s*\d/i.test((b.name || '').trim())
            ? b.name
            : details?.address?.trim()
              ? `Maison — ${details.address.trim()}`
              : b.residentialAddresses?.[0]?.trim()
                ? `Maison — ${b.residentialAddresses[0].trim()}`
                : 'Habitation';
        const nextPublicBuilding: ValbrumeBuilding = {
          ...rest,
          name: safePublicName,
          ...(hasAnonOccupancy ? { isOccupied: true } : {}),
          ...(safeResidentNumber ? { residentNumber: safeResidentNumber } : {}),
          details: cleanDetails,
        };
        if (!hasAnonOccupancy) {
          delete nextPublicBuilding.isOccupied;
          delete nextPublicBuilding.residentNumber;
        }
        publicBuildings.push(nextPublicBuilding);
      } else {
        publicBuildings.push(b);
      }
      if (b.isClickable) publicClickableBuildingIds.add(b.id);
    }
  }

  let publicAnnouncement: ValbrumeAnnouncement | undefined;
  const rawAnn = mapData.meta.announcement;
  if (rawAnn && rawAnn.enabled && (rawAnn.title.trim() || rawAnn.message?.trim())) {
    publicAnnouncement = { ...rawAnn };
    if (publicAnnouncement.buildingId && !publicClickableBuildingIds.has(publicAnnouncement.buildingId)) {
      delete publicAnnouncement.buildingId;
    }
  }

  const nextMeta = { ...mapData.meta };
  if (publicAnnouncement) {
    nextMeta.announcement = publicAnnouncement;
  } else {
    delete nextMeta.announcement;
  }

  return {
    ...mapData,
    meta: nextMeta,
    zones: mapData.zones.filter(isVisible),
    streets: mapData.streets.filter(isVisible),
    buildings: publicBuildings,
    decorations: mapData.decorations.filter(isVisible),
    labels: mapData.labels.filter(isVisible),
  };
}

/**
 * Generates an SVG path string in local coordinates centered around (0, 0)
 * for any 2D top-down building footprint.
 */
export function buildBuildingLocalPath(b: ValbrumeBuilding): string {
  const hw = b.width / 2;
  const hh = b.height / 2;
  const ratio = Math.max(0.28, Math.min(0.72, b.wingRatio ?? 0.46));

  if (b.shape === 'polygon' && b.points && b.points.length >= 3) {
    return (
      b.points
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ') + ' Z'
    );
  }

  if (b.shape === 'l_shape') {
    const cutX = -hw + b.width * ratio;
    const cutY = -hh + b.height * ratio;
    return [
      `M ${(-hw).toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${cutY.toFixed(1)}`,
      `L ${cutX.toFixed(1)} ${cutY.toFixed(1)}`,
      `L ${cutX.toFixed(1)} ${hh.toFixed(1)}`,
      `L ${(-hw).toFixed(1)} ${hh.toFixed(1)}`,
      'Z',
    ].join(' ');
  }

  if (b.shape === 'u_shape') {
    const armW = b.width * (ratio * 0.62);
    const barH = b.height * ratio;
    const innerLeft = -hw + armW;
    const innerRight = hw - armW;
    const innerBottom = -hh + barH;
    return [
      `M ${(-hw).toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${hh.toFixed(1)}`,
      `L ${innerRight.toFixed(1)} ${hh.toFixed(1)}`,
      `L ${innerRight.toFixed(1)} ${innerBottom.toFixed(1)}`,
      `L ${innerLeft.toFixed(1)} ${innerBottom.toFixed(1)}`,
      `L ${innerLeft.toFixed(1)} ${hh.toFixed(1)}`,
      `L ${(-hw).toFixed(1)} ${hh.toFixed(1)}`,
      'Z',
    ].join(' ');
  }

  if (b.shape === 'chamfered') {
    const c = Math.min(b.width, b.height) * 0.24;
    return [
      `M ${(-hw + c).toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${(hw - c).toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${(-hh + c).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${(hh - c).toFixed(1)}`,
      `L ${(hw - c).toFixed(1)} ${hh.toFixed(1)}`,
      `L ${(-hw + c).toFixed(1)} ${hh.toFixed(1)}`,
      `L ${(-hw).toFixed(1)} ${(hh - c).toFixed(1)}`,
      `L ${(-hw).toFixed(1)} ${(-hh + c).toFixed(1)}`,
      'Z',
    ].join(' ');
  }

  if (b.shape === 'cross') {
    // Classic French cadastral Latin-cross church plan (nave + transept + choir)
    const nh = Math.max(4, hh * 0.4);
    const tw = Math.max(4, hw * 0.24);
    const tx = hw * 0.16;
    const tLeft = Math.max(-hw + 3, tx - tw);
    const tRight = Math.min(hw - 3, tx + tw);
    return [
      `M ${(-hw).toFixed(1)} ${(-nh).toFixed(1)}`,
      `L ${tLeft.toFixed(1)} ${(-nh).toFixed(1)}`,
      `L ${tLeft.toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${tRight.toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${tRight.toFixed(1)} ${(-nh).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${(-nh).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${nh.toFixed(1)}`,
      `L ${tRight.toFixed(1)} ${nh.toFixed(1)}`,
      `L ${tRight.toFixed(1)} ${hh.toFixed(1)}`,
      `L ${tLeft.toFixed(1)} ${hh.toFixed(1)}`,
      `L ${tLeft.toFixed(1)} ${nh.toFixed(1)}`,
      `L ${(-hw).toFixed(1)} ${nh.toFixed(1)}`,
      'Z',
    ].join(' ');
  }

  // Default: crisp architectural rectangle
  return [
    `M ${(-hw).toFixed(1)} ${(-hh).toFixed(1)}`,
    `L ${hw.toFixed(1)} ${(-hh).toFixed(1)}`,
    `L ${hw.toFixed(1)} ${hh.toFixed(1)}`,
    `L ${(-hw).toFixed(1)} ${hh.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/**
 * Generates an optional delicate 2D plan roof-ridge line strictly inside the footprint
 * (conveys authentic French cadastral map texture without any 3D perspective).
 */
export function buildBuildingPlanDetailPath(b: ValbrumeBuilding): string | null {
  if (b.category === 'reserved') return null;
  const hw = b.width / 2;
  const hh = b.height / 2;
  const inset = Math.min(b.width, b.height) * 0.24;

  if (b.shape === 'rect') {
    if (b.width >= b.height) {
      return `M ${(-hw + inset).toFixed(1)} 0 L ${(hw - inset).toFixed(1)} 0`;
    }
    return `M 0 ${(-hh + inset).toFixed(1)} L 0 ${(hh - inset).toFixed(1)}`;
  }

  if (b.shape === 'chamfered') {
    const r = Math.min(hw, hh) * 0.48;
    return `M ${(-r).toFixed(1)} 0 A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${r.toFixed(1)} 0 A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r).toFixed(1)} 0`;
  }

  if (b.shape === 'u_shape') {
    const ratio = Math.max(0.28, Math.min(0.72, b.wingRatio ?? 0.46));
    const barMidY = -hh + (b.height * ratio) / 2;
    return `M ${(-hw + inset * 0.7).toFixed(1)} ${barMidY.toFixed(1)} L ${(hw - inset * 0.7).toFixed(1)} ${barMidY.toFixed(1)}`;
  }

  if (b.shape === 'cross') {
    const tx = hw * 0.16;
    const rx = Math.max(3, inset * 0.75);
    const ry = Math.max(3, inset * 0.75);
    return `M ${(-hw + rx).toFixed(1)} 0 L ${(hw - rx).toFixed(1)} 0 M ${tx.toFixed(1)} ${(-hh + ry).toFixed(1)} L ${tx.toFixed(1)} ${(hh - ry).toFixed(1)}`;
  }

  return null;
}

/**
 * Converts street waypoints into a smooth organic SVG path using Catmull-Rom -> Cubic Bézier.
 */
export function buildStreetPath(points: ValbrumePoint[], smooth = true): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (!smooth || points.length === 2) {
    return points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
  }

  const d: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];
  const tension = 0.22;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    );
  }
  return d.join(' ');
}

/**
 * Ensures street textPaths read left-to-right (never upside-down).
 */
export function buildReadableStreetTextPath(points: ValbrumePoint[], smooth = true): string {
  if (points.length < 2) return '';
  const first = points[0];
  const last = points[points.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const shouldReverse = Math.abs(dx) >= Math.abs(dy) ? dx < 0 : dy < 0;
  const ordered = shouldReverse ? [...points].reverse() : points;
  return buildStreetPath(ordered, smooth);
}

/**
 * Builds a closed polygon SVG path (optionally gently softened for natural parks/water).
 */
export function buildZonePath(points: ValbrumePoint[], organic = false): string {
  if (points.length < 3) return '';
  if (!organic) {
    return (
      points
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ') + ' Z'
    );
  }
  const n = points.length;
  const mid = (a: ValbrumePoint, b: ValbrumePoint) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const start = mid(points[n - 1], points[0]);
  const segs: string[] = [`M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`];
  for (let i = 0; i < n; i++) {
    const curr = points[i];
    const next = points[(i + 1) % n];
    const m = mid(curr, next);
    segs.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}, ${m.x.toFixed(1)} ${m.y.toFixed(1)}`);
  }
  segs.push('Z');
  return segs.join(' ');
}

export function getPolygonCentroid(points: ValbrumePoint[]): ValbrumePoint {
  if (points.length === 0) return { x: 600, y: 424 };
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / points.length, y: sy / points.length };
}

/**
 * Samples a street's rendered centerline (including Catmull-Rom smooth curves)
 * into dense polyline points for sub-pixel closest-point & tangent computation.
 */
export function sampleStreetCenterline(street: ValbrumeStreet, stepsPerSegment = 24): ValbrumePoint[] {
  const pts = street.points || [];
  if (pts.length <= 1) return pts;
  if (street.smooth === false || pts.length === 2) {
    return pts;
  }

  const sampled: ValbrumePoint[] = [pts[0]];
  const tension = 0.22;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    for (let s = 1; s <= stepsPerSegment; s++) {
      const t = s / stepsPerSegment;
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      const x =
        mt2 * mt * p1.x +
        3 * mt2 * t * cp1x +
        3 * mt * t2 * cp2x +
        t2 * t * p2.x;
      const y =
        mt2 * mt * p1.y +
        3 * mt2 * t * cp1y +
        3 * mt * t2 * cp2y +
        t2 * t * p2.y;
      sampled.push({ x, y });
    }
  }
  return sampled;
}

export interface NearestStreetHit {
  street: ValbrumeStreet;
  closestPoint: ValbrumePoint;
  distance: number;
  tangentX: number;
  tangentY: number;
  normalX: number;
  normalY: number;
  angleDeg: number;
}

export function findNearestPointOnStreet(
  target: ValbrumePoint,
  street: ValbrumeStreet
): NearestStreetHit | null {
  const polyline = sampleStreetCenterline(street);
  if (polyline.length < 2) return null;

  let bestDistSq = Infinity;
  let bestPoint: ValbrumePoint = polyline[0];
  let bestTx = 1;
  let bestTy = 0;

  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-6) continue;

    const apx = target.x - a.x;
    const apy = target.y - a.y;
    const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / lenSq));
    const cx = a.x + abx * t;
    const cy = a.y + aby * t;
    const dx = target.x - cx;
    const dy = target.y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestPoint = { x: cx, y: cy };
      const len = Math.sqrt(lenSq);
      bestTx = abx / len;
      bestTy = aby / len;
    }
  }

  if (!Number.isFinite(bestDistSq)) return null;

  // Outward unit normal pointing toward the side of the street where `target` currently lies
  const perpX = -bestTy;
  const perpY = bestTx;
  const sideDot = (target.x - bestPoint.x) * perpX + (target.y - bestPoint.y) * perpY;
  const sideSign = sideDot < 0 ? -1 : 1;

  let angleDeg = (Math.atan2(bestTy, bestTx) * 180) / Math.PI;
  // Normalize angle to [-90, 90] for clean readable orientation
  while (angleDeg > 90) angleDeg -= 180;
  while (angleDeg <= -90) angleDeg += 180;

  return {
    street,
    closestPoint: bestPoint,
    distance: Math.sqrt(bestDistSq),
    tangentX: bestTx,
    tangentY: bestTy,
    normalX: perpX * sideSign,
    normalY: perpY * sideSign,
    angleDeg,
  };
}

export function findNearestStreetForPoint(
  target: ValbrumePoint,
  streets: ValbrumeStreet[],
  preferredStreetId?: string
): NearestStreetHit | null {
  if (preferredStreetId) {
    const chosen = streets.find((s) => s.id === preferredStreetId);
    if (chosen) {
      return findNearestPointOnStreet(target, chosen);
    }
  }

  const candidates = streets.filter((s) => !s.isHidden && s.roadType !== 'railway' && s.points.length >= 2);
  const pool = candidates.length > 0 ? candidates : streets.filter((s) => s.points.length >= 2);

  let best: NearestStreetHit | null = null;
  for (const street of pool) {
    const hit = findNearestPointOnStreet(target, street);
    if (hit && (!best || hit.distance < best.distance)) {
      best = hit;
    }
  }
  return best;
}

function computeBuildingHalfExtentAlongNormal(
  building: ValbrumeBuilding,
  rotationDeg: number,
  nx: number,
  ny: number
): number {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  if (building.shape === 'polygon' && building.points && building.points.length >= 3) {
    let maxProj = 0;
    for (const pt of building.points) {
      const wx = pt.x * cos - pt.y * sin;
      const wy = pt.x * sin + pt.y * cos;
      const proj = Math.abs(wx * nx + wy * ny);
      if (proj > maxProj) maxProj = proj;
    }
    return maxProj || Math.min(building.width, building.height) / 2;
  }

  // Exact support function of rotated rectangle along unit normal (nx, ny)
  const ux = cos;
  const uy = sin;
  const vx = -sin;
  const vy = cos;
  return (
    (building.width / 2) * Math.abs(ux * nx + uy * ny) +
    (building.height / 2) * Math.abs(vx * nx + vy * ny)
  );
}

export function computeSnapBuildingToStreet(
  building: ValbrumeBuilding,
  streets: ValbrumeStreet[],
  options?: {
    marginPx?: number;
    alignRotation?: boolean;
    streetId?: string;
    maxW?: number;
    maxH?: number;
  }
): { x: number; y: number; rotation: number; streetName: string } | null {
  const hit = findNearestStreetForPoint({ x: building.x, y: building.y }, streets, options?.streetId);
  if (!hit) return null;

  const marginPx = Math.max(0, Math.min(40, options?.marginPx ?? 4));
  const alignRotation = options?.alignRotation !== false;
  const maxW = options?.maxW ?? 1200;
  const maxH = options?.maxH ?? 848;

  let nextRotation = building.rotation || 0;
  if (alignRotation) {
    // Align the building's longer side parallel to the street centerline
    let targetAngle = building.height > building.width ? hit.angleDeg + 90 : hit.angleDeg;
    while (targetAngle > 90) targetAngle -= 180;
    while (targetAngle <= -90) targetAngle += 180;
    nextRotation = Math.round(targetAngle);
  }

  const halfRoad = (hit.street.width || 12) / 2 + 1;
  const halfExtent = computeBuildingHalfExtentAlongNormal(
    building,
    nextRotation,
    hit.normalX,
    hit.normalY
  );
  const centerDist = halfRoad + marginPx + halfExtent;

  const rawX = hit.closestPoint.x + hit.normalX * centerDist;
  const rawY = hit.closestPoint.y + hit.normalY * centerDist;

  return {
    x: Math.round(Math.max(12, Math.min(maxW - 12, rawX)) * 10) / 10,
    y: Math.round(Math.max(12, Math.min(maxH - 12, rawY)) * 10) / 10,
    rotation: nextRotation,
    streetName: hit.street.name,
  };
}

export function computeSnapPointElementToStreet(
  point: ValbrumePoint,
  halfRadius: number,
  streets: ValbrumeStreet[],
  options?: {
    marginPx?: number;
    streetId?: string;
    maxW?: number;
    maxH?: number;
  }
): { x: number; y: number; angleDeg: number; streetName: string } | null {
  const hit = findNearestStreetForPoint(point, streets, options?.streetId);
  if (!hit) return null;

  const marginPx = Math.max(0, Math.min(40, options?.marginPx ?? 4));
  const maxW = options?.maxW ?? 1200;
  const maxH = options?.maxH ?? 848;
  const halfRoad = (hit.street.width || 12) / 2 + 1;
  const centerDist = halfRoad + marginPx + Math.max(0, halfRadius);

  const rawX = hit.closestPoint.x + hit.normalX * centerDist;
  const rawY = hit.closestPoint.y + hit.normalY * centerDist;

  return {
    x: Math.round(Math.max(10, Math.min(maxW - 10, rawX)) * 10) / 10,
    y: Math.round(Math.max(10, Math.min(maxH - 10, rawY)) * 10) / 10,
    angleDeg: Math.round(hit.angleDeg),
    streetName: hit.street.name,
  };
}

export function computeSnapZoneToStreet(
  zone: ValbrumeZone,
  streets: ValbrumeStreet[],
  options?: {
    marginPx?: number;
    streetId?: string;
    maxW?: number;
    maxH?: number;
  }
): { points: ValbrumePoint[]; labelX?: number; labelY?: number; streetName: string } | null {
  if (!zone.points || zone.points.length < 3) return null;
  const centroid = getPolygonCentroid(zone.points);
  const hit = findNearestStreetForPoint(centroid, streets, options?.streetId);
  if (!hit) return null;

  const marginPx = Math.max(0, Math.min(40, options?.marginPx ?? 4));
  const maxW = options?.maxW ?? 1200;
  const maxH = options?.maxH ?? 848;
  const halfRoad = (hit.street.width || 12) / 2 + 1;

  // Find the vertex closest to the street along the street normal so the zone's edge kisses the curb
  let minProj = Infinity;
  for (const pt of zone.points) {
    const proj = (pt.x - hit.closestPoint.x) * hit.normalX + (pt.y - hit.closestPoint.y) * hit.normalY;
    if (proj < minProj) minProj = proj;
  }
  if (!Number.isFinite(minProj)) return null;

  const shift = halfRoad + marginPx - minProj;
  const dx = hit.normalX * shift;
  const dy = hit.normalY * shift;

  return {
    points: zone.points.map((pt) => ({
      x: Math.round(Math.max(8, Math.min(maxW - 8, pt.x + dx)) * 10) / 10,
      y: Math.round(Math.max(8, Math.min(maxH - 8, pt.y + dy)) * 10) / 10,
    })),
    ...(typeof zone.labelX === 'number'
      ? { labelX: Math.round(Math.max(8, Math.min(maxW - 8, zone.labelX + dx)) * 10) / 10 }
      : {}),
    ...(typeof zone.labelY === 'number'
      ? { labelY: Math.round(Math.max(8, Math.min(maxH - 8, zone.labelY + dy)) * 10) / 10 }
      : {}),
    streetName: hit.street.name,
  };
}

/**
 * Returns the deduplicated list of non-empty residential / street addresses
 * attributed to a Valbrume building.
 */
export function getValbrumeHabitationAddresses(b: ValbrumeBuilding): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const push = (raw?: string) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };
  if (Array.isArray(b.residentialAddresses)) {
    b.residentialAddresses.forEach(push);
  }
  if (b.details?.address) {
    push(b.details.address);
  }
  return result;
}

/**
 * Returns true when a residential building ("habitation") has real editorial
 * occupancy (character name, summary/description, or clickable sheet).
 * NOTE: Having only a street address (e.g. "3, place du Village") does NOT
 * mark a house as occupied — real Mail Club occupancy is tracked via
 * `assignedBuildingIds` from `shop_subscriptions`.
 */
export function formatValbrumeResidentNumber(num?: number | null): string {
  if (typeof num !== 'number' || !Number.isFinite(num) || num < 1) return '';
  const n = Math.floor(num);
  return `n° ${String(n).padStart(3, '0')}`;
}

/**
 * Returns a deterministic map of buildingId -> anonymous resident number for
 * every occupied visible habitation. Explicitly saved `residentNumber` values
 * are always preserved; legacy occupied habitations without a saved number
 * receive sequential numbers after the highest saved number (sorted by id).
 */
export function resolveValbrumeResidentNumbers(mapData: ValbrumeMapData): Map<string, number> {
  const result = new Map<string, number>();
  const used = new Set<number>();
  let maxNum = 0;

  const occupiedWithoutNum: ValbrumeBuilding[] = [];
  for (const b of mapData.buildings) {
    if (b.isHidden || b.isProvisional || b.category !== 'habitation') continue;
    const explicit =
      typeof b.residentNumber === 'number' &&
      Number.isFinite(b.residentNumber) &&
      b.residentNumber >= 1
        ? Math.floor(b.residentNumber)
        : null;
    const occupied = Boolean(explicit || b.isOccupied || b.details?.characterName?.trim());
    if (!occupied) continue;
    if (explicit !== null) {
      result.set(b.id, explicit);
      used.add(explicit);
      if (explicit > maxNum) maxNum = explicit;
    } else {
      occupiedWithoutNum.push(b);
    }
  }

  occupiedWithoutNum.sort((a, b) => a.id.localeCompare(b.id));
  let next = maxNum + 1;
  for (const b of occupiedWithoutNum) {
    while (used.has(next)) next += 1;
    result.set(b.id, next);
    used.add(next);
    next += 1;
  }

  return result;
}

export function getNextValbrumeResidentNumber(
  mapData: ValbrumeMapData,
  excludeBuildingId?: string
): number {
  const resolved = resolveValbrumeResidentNumbers(mapData);
  let maxNum = 0;
  for (const [id, num] of resolved.entries()) {
    if (excludeBuildingId && id === excludeBuildingId) continue;
    if (num > maxNum) maxNum = num;
  }
  return maxNum + 1;
}

export function isValbrumeHabitationUsed(b: ValbrumeBuilding): boolean {
  if (b.category !== 'habitation') return false;
  if (b.isOccupied) return true;
  if (typeof b.residentNumber === 'number' && b.residentNumber >= 1) return true;
  if (b.details?.characterName?.trim()) return true;
  if (b.details?.summary?.trim()) return true;
  if (b.details?.description?.trim()) return true;
  if (b.isClickable) return true;
  return false;
}

/**
 * Suggests an unused fictional street address for a Valbrume house based on
 * the nearest street and the highest house number already used on that street.
 */
export function suggestValbrumeStreetAddress(
  building: ValbrumeBuilding,
  mapData: ValbrumeMapData
): string {
  const existing = getValbrumeHabitationAddresses(building);
  if (existing.length > 0) return existing[0];

  const nearest = findNearestStreetForPoint(
    { x: building.x, y: building.y },
    mapData.streets.filter((s) => s.roadType !== 'railway' && s.name?.trim())
  );
  if (!nearest) return '';

  const streetName = nearest.street.name.trim();
  const streetNameLower = streetName.toLowerCase();
  const usedNumbers = new Set<number>();

  for (const b of mapData.buildings) {
    for (const addr of getValbrumeHabitationAddresses(b)) {
      if (addr.toLowerCase().includes(streetNameLower)) {
        const m = addr.match(/^\s*(\d+)/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (Number.isFinite(n) && n > 0) usedNumbers.add(n);
        }
      }
    }
  }

  let candidate = 1;
  while (usedNumbers.has(candidate) && candidate < 999) {
    candidate += 1;
  }
  const formattedStreet = streetName.charAt(0).toLowerCase() + streetName.slice(1);
  return `${candidate}, ${formattedStreet}`;
}


