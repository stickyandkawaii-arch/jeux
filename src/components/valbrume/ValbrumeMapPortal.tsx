import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Printer,
  FileDown,
  ImageDown,
  Pencil,
  X,
  MapPin,
  Route,
  Compass,
  Eye,
  ChevronDown,
  Calendar,
  Megaphone,
  ArrowRight,
  Home,
} from 'lucide-react';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { DEFAULT_VALBRUME_MAP, VALBRUME_PALETTE } from '../../data/defaultValbrumeMap';
import type {
  ValbrumeBuilding,
  ValbrumeDecoration,
  ValbrumeMapData,
  ValbrumeMapLabel,
  ValbrumePoint,
  ValbrumeSelectedEntity,
  ValbrumeStreet,
  ValbrumeZone,
} from '../../types/valbrumeMap';
import {
  downloadPrintableA5Pdf,
  downloadPrintableA5Png,
  downloadValbrumeItineraryA5WelcomePng,
  exportValbrumeMapJson,
  fetchAdminValbrumeMap,
  fetchPublicValbrumeMap,
  parseImportedValbrumeJson,
  printValbrumeA5Sheet,
  printValbrumeItineraryA5Sheet,
  publishValbrumeMap,
  revertValbrumeDraft,
  saveValbrumeDraft,
} from '../../utils/valbrumeMapService';
import type { ShopSubscription } from '../../types';
import {
  DEFAULT_VALBRUME_INTRO_BANNER,
  computeSnapBuildingToStreet,
  computeSnapPointElementToStreet,
  computeSnapZoneToStreet,
  formatValbrumeResidentNumber,
  getNextValbrumeResidentNumber,
  getPolygonCentroid,
  isValbrumeHabitationUsed,
  resolveValbrumeResidentNumbers,
  stripHiddenValbrumeEntities,
  suggestValbrumeStreetAddress,
} from '../../utils/valbrumeMapGeometry';
import { auditValbrumeMap } from '../../utils/valbrumeMapAudit';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { auth, onAuthStateChanged } from '../../firebase';
import { loginAdminWithGoogle } from '../../utils/adminAuth';
import { ShopTabRoute, navigateToPath } from '../../utils/appRouter';
import {
  DirectLinkPopoverButton,
  DirectPageToolbar,
  DirectSectionFrame,
  DirectText,
} from '../common/DirectEditPrimitives';
import {
  CHRISTMAS_PAGE_BG,
  CandyCaneRibbonTrim,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { Footer } from '../Footer';
import { useSiteTheme } from '../../utils/siteTheme';
import { ValbrumeCanvasTool, ValbrumeMapSvg } from './ValbrumeMapSvg';
import { ValbrumePlaceDrawer } from './ValbrumePlaceDrawer';
import { ValbrumeMapEditorPanel } from './ValbrumeMapEditorPanel';
import { ValbrumeHabitationAssignCard } from './ValbrumeHabitationAssignCard';
import { ValbrumeRoutePanel, type ValbrumeRouteRole } from './ValbrumeRoutePanel';
import {
  buildValbrumeRouteOptions,
  computeValbrumeRoute,
  describeMapPointAsRouteOption,
  makeRouteOptionFromBuilding,
  makeRouteOptionFromZone,
  type ValbrumeAdminResidentRef,
  type ValbrumeRouteOption,
} from '../../utils/valbrumeRouting';

export interface ValbrumeMapPortalProps {
  currentUserEmail?: string | null;
  isSubscriber?: boolean;
  subscriptions?: ShopSubscription[];
  onSaveSubscription?: (sub: ShopSubscription) => Promise<void> | void;
  onOpenMailClub?: () => void;
  onOpenGames?: () => void;
  onOpenPostOffice?: () => void;
  onOpenAdvent?: () => void;
  onOpenHome?: () => void;
  onOpenContact?: () => void;
  onOpenShop?: (tab?: ShopTabRoute) => void;
  onOpenShopBV?: () => void;
  onOpenBlog?: () => void;
  onOpenFaq?: () => void;
  onOpenAccount?: () => void;
}

interface SearchHit {
  id: string;
  entityType: 'building' | 'zone' | 'street';
  title: string;
  subtitle: string;
  x: number;
  y: number;
  mapNumber?: string;
}

function makePermanentId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const ValbrumeMapPortal: React.FC<ValbrumeMapPortalProps> = ({
  currentUserEmail,
  isSubscriber,
  subscriptions = [],
  onSaveSubscription,
  onOpenMailClub,
  onOpenGames,
  onOpenPostOffice,
  onOpenAdvent,
  onOpenHome,
  onOpenContact,
  onOpenShop,
  onOpenShopBV,
  onOpenBlog,
  onOpenFaq,
  onOpenAccount,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';

  const [liveMap, setLiveMap] = useState<ValbrumeMapData>(() =>
    stripHiddenValbrumeEntities(DEFAULT_VALBRUME_MAP)
  );
  const [draftMap, setDraftMap] = useState<ValbrumeMapData>(() => structuredClone(DEFAULT_VALBRUME_MAP));
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Admin editing state
  const [editMode, setEditMode] = useState(false);
  const [previewAsVisitor, setPreviewAsVisitor] = useState(false);
  const [adminHabOverlay, setAdminHabOverlay] = useState<'off' | 'used' | 'free' | 'both'>('off');
  const [activeTool, setActiveTool] = useState<ValbrumeCanvasTool>('select');
  const [landmarkPreset, setLandmarkPreset] = useState<'building' | 'church'>('building');
  const [selectedEntity, setSelectedEntity] = useState<ValbrumeSelectedEntity>(null);
  const [drawingPoints, setDrawingPoints] = useState<ValbrumePoint[]>([]);
  const [streetSnapMargin, setStreetSnapMargin] = useState<number>(4);
  const [streetSnapAlignAngle, setStreetSnapAlignAngle] = useState<boolean>(true);
  const [streetSnapTargetId, setStreetSnapTargetId] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'success' | 'warning' | 'error'>('success');
  const [firebaseAdminEmail, setFirebaseAdminEmail] = useState<string | null>(
    () => auth.currentUser?.email || null
  );
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);

  // Direct "Modifier la page" editing state for editorial banners (intro & announcement)
  const [pageDirectEdit, setPageDirectEdit] = useState(false);
  const [isSavingDirectPage, setIsSavingDirectPage] = useState(false);
  const [directPageFeedback, setDirectPageFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const directEditBackupRef = useRef<ValbrumeMapData | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setFirebaseAdminEmail(u?.email || null);
    });
  }, []);

  // Public viewing state
  const [activeBuilding, setActiveBuilding] = useState<ValbrumeBuilding | null>(null);
  const [activeZone, setActiveZone] = useState<ValbrumeZone | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dismissedAnnouncementKey, setDismissedAnnouncementKey] = useState<string | null>(null);
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const [routeOriginKey, setRouteOriginKey] = useState('');
  const [routeDestinationKey, setRouteDestinationKey] = useState('');
  const [routePickMode, setRoutePickMode] = useState<ValbrumeRouteRole | null>(null);
  const [routeCustomPoints, setRouteCustomPoints] = useState<Record<string, ValbrumeRouteOption>>({});
  const [isDownloadingRoutePng, setIsDownloadingRoutePng] = useState(false);
  const [routeNotice, setRouteNotice] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const didPanDragRef = useRef(false);

  // Pan & Zoom Viewport state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pinchDistRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const printMenuRef = useRef<HTMLDivElement | null>(null);
  const autoFocusedUrlRef = useRef(false);
  const [assignToast, setAssignToast] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!assignToast) return;
    const t = window.setTimeout(() => setAssignToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [assignToast]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (!printMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (printMenuRef.current && !printMenuRef.current.contains(e.target as Node)) {
        setPrintMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [printMenuOpen]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      try {
        if (isAdmin) {
          const payload = await fetchAdminValbrumeMap();
          if (!active) return;
          setLiveMap(stripHiddenValbrumeEntities(payload.live));
          setDraftMap(payload.draft);
          setHasUnpublishedChanges(payload.hasUnpublishedChanges);
        } else {
          const pub = await fetchPublicValbrumeMap();
          if (!active) return;
          setLiveMap(pub);
        }
      } catch {
        // Keep clean defaults
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [isAdmin, firebaseAdminEmail]);

  const isEditingCanvas = isAdmin && editMode && !previewAsVisitor;

  // Precision keyboard nudging (Arrow keys) for any selected map element in edit mode
  useEffect(() => {
    if (!isEditingCanvas) return;

    const handleEditorKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape' && !isFullscreen) {
        if (drawingPoints.length > 0) {
          setDrawingPoints([]);
          setActiveTool('select');
          e.preventDefault();
        } else if (selectedEntity) {
          setSelectedEntity(null);
          e.preventDefault();
        }
        return;
      }

      if (!selectedEntity) return;
      if (e.ctrlKey || e.metaKey) return;

      // Shortcut "R": snap selected building/decoration/label/zone to the street in front of it
      if ((e.key === 'r' || e.key === 'R') && !e.altKey && selectedEntity.type !== 'street') {
        e.preventDefault();
        handleSnapSelectedToStreet();
        return;
      }

      let dirX = 0;
      let dirY = 0;
      if (e.key === 'ArrowLeft') dirX = -1;
      else if (e.key === 'ArrowRight') dirX = 1;
      else if (e.key === 'ArrowUp') dirY = -1;
      else if (e.key === 'ArrowDown') dirY = 1;
      else return;

      e.preventDefault();

      const step = e.shiftKey ? 10 : e.altKey ? 0.5 : 1;
      const dx = dirX * step;
      const dy = dirY * step;
      const roundCoord = (val: number, max: number) => {
        const clamped = Math.max(0, Math.min(max, val));
        return e.altKey ? Math.round(clamped * 10) / 10 : Math.round(clamped);
      };

      setDraftMap((prev) => {
        const maxW = prev.meta.viewBoxWidth || 1200;
        const maxH = prev.meta.viewBoxHeight || 848;

        if (selectedEntity.type === 'building') {
          return {
            ...prev,
            buildings: prev.buildings.map((b) =>
              b.id === selectedEntity.id
                ? {
                    ...b,
                    x: roundCoord(b.x + dx, maxW),
                    y: roundCoord(b.y + dy, maxH),
                  }
                : b
            ),
          };
        }

        if (selectedEntity.type === 'decoration') {
          return {
            ...prev,
            decorations: prev.decorations.map((d) =>
              d.id === selectedEntity.id
                ? {
                    ...d,
                    x: roundCoord(d.x + dx, maxW),
                    y: roundCoord(d.y + dy, maxH),
                  }
                : d
            ),
          };
        }

        if (selectedEntity.type === 'label') {
          return {
            ...prev,
            labels: prev.labels.map((l) =>
              l.id === selectedEntity.id
                ? {
                    ...l,
                    x: roundCoord(l.x + dx, maxW),
                    y: roundCoord(l.y + dy, maxH),
                  }
                : l
            ),
          };
        }

        if (selectedEntity.type === 'zone') {
          return {
            ...prev,
            zones: prev.zones.map((z) =>
              z.id === selectedEntity.id
                ? {
                    ...z,
                    points: z.points.map((pt) => ({
                      x: roundCoord(pt.x + dx, maxW),
                      y: roundCoord(pt.y + dy, maxH),
                    })),
                    labelX:
                      typeof z.labelX === 'number' ? roundCoord(z.labelX + dx, maxW) : z.labelX,
                    labelY:
                      typeof z.labelY === 'number' ? roundCoord(z.labelY + dy, maxH) : z.labelY,
                  }
                : z
            ),
          };
        }

        if (selectedEntity.type === 'street') {
          return {
            ...prev,
            streets: prev.streets.map((s) =>
              s.id === selectedEntity.id
                ? {
                    ...s,
                    points: s.points.map((pt) => ({
                      x: roundCoord(pt.x + dx, maxW),
                      y: roundCoord(pt.y + dy, maxH),
                    })),
                  }
                : s
            ),
          };
        }

        return prev;
      });
      setHasUnpublishedChanges(true);
      setStatusMessage(null);
    };

    window.addEventListener('keydown', handleEditorKeyDown);
    return () => window.removeEventListener('keydown', handleEditorKeyDown);
  }, [
    isEditingCanvas,
    selectedEntity,
    isFullscreen,
    drawingPoints.length,
    streetSnapMargin,
    streetSnapAlignAngle,
    streetSnapTargetId,
  ]);

  const draftMapRef = useRef(draftMap);
  draftMapRef.current = draftMap;

  const handleSnapSelectedToStreet = (override?: {
    marginPx?: number;
    alignRotation?: boolean;
    streetId?: string;
  }) => {
    if (!selectedEntity || selectedEntity.type === 'street') return;

    const currentMap = draftMapRef.current;
    const marginPx = override?.marginPx ?? streetSnapMargin;
    const alignRotation = override?.alignRotation ?? streetSnapAlignAngle;
    const streetId = override?.streetId !== undefined ? override.streetId : streetSnapTargetId;
    const effectiveStreetId = streetId || undefined;
    const maxW = currentMap.meta.viewBoxWidth || 1200;
    const maxH = currentMap.meta.viewBoxHeight || 848;

    if (selectedEntity.type === 'building') {
      const target = currentMap.buildings.find((b) => b.id === selectedEntity.id);
      if (!target) return;
      const snap = computeSnapBuildingToStreet(target, currentMap.streets, {
        marginPx,
        alignRotation,
        streetId: effectiveStreetId,
        maxW,
        maxH,
      });
      if (!snap) return;
      setDraftMap((prev) => ({
        ...prev,
        buildings: prev.buildings.map((b) =>
          b.id === selectedEntity.id ? { ...b, x: snap.x, y: snap.y, rotation: snap.rotation } : b
        ),
      }));
      setHasUnpublishedChanges(true);
      setStatusTone('success');
      setStatusMessage(`Rapproché de « ${snap.streetName} » (écart ${marginPx} px).`);
      return;
    }

    if (selectedEntity.type === 'decoration') {
      const target = currentMap.decorations.find((d) => d.id === selectedEntity.id);
      if (!target) return;
      const snap = computeSnapPointElementToStreet(
        { x: target.x, y: target.y },
        7 * (target.scale || 1),
        currentMap.streets,
        { marginPx, streetId: effectiveStreetId, maxW, maxH }
      );
      if (!snap) return;
      setDraftMap((prev) => ({
        ...prev,
        decorations: prev.decorations.map((d) =>
          d.id === selectedEntity.id ? { ...d, x: snap.x, y: snap.y } : d
        ),
      }));
      setHasUnpublishedChanges(true);
      setStatusTone('success');
      setStatusMessage(`Rapproché de « ${snap.streetName} » (écart ${marginPx} px).`);
      return;
    }

    if (selectedEntity.type === 'label') {
      const target = currentMap.labels.find((l) => l.id === selectedEntity.id);
      if (!target) return;
      const snap = computeSnapPointElementToStreet(
        { x: target.x, y: target.y },
        6,
        currentMap.streets,
        { marginPx, streetId: effectiveStreetId, maxW, maxH }
      );
      if (!snap) return;
      setDraftMap((prev) => ({
        ...prev,
        labels: prev.labels.map((l) =>
          l.id === selectedEntity.id
            ? {
                ...l,
                x: snap.x,
                y: snap.y,
                ...(alignRotation ? { rotation: snap.angleDeg } : {}),
              }
            : l
        ),
      }));
      setHasUnpublishedChanges(true);
      setStatusTone('success');
      setStatusMessage(`Rapproché de « ${snap.streetName} » (écart ${marginPx} px).`);
      return;
    }

    if (selectedEntity.type === 'zone') {
      const target = currentMap.zones.find((z) => z.id === selectedEntity.id);
      if (!target) return;
      const snap = computeSnapZoneToStreet(target, currentMap.streets, {
        marginPx,
        streetId: effectiveStreetId,
        maxW,
        maxH,
      });
      if (!snap) return;
      setDraftMap((prev) => ({
        ...prev,
        zones: prev.zones.map((z) =>
          z.id === selectedEntity.id
            ? {
                ...z,
                points: snap.points,
                ...(snap.labelX !== undefined ? { labelX: snap.labelX } : {}),
                ...(snap.labelY !== undefined ? { labelY: snap.labelY } : {}),
              }
            : z
        ),
      }));
      setHasUnpublishedChanges(true);
      setStatusTone('success');
      setStatusMessage(`Rapproché de « ${snap.streetName} » (écart ${marginPx} px).`);
    }
  };

  const handleSelectEntity = (entity: ValbrumeSelectedEntity) => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (
      activeEl &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT')
    ) {
      activeEl.blur();
    }
    setStreetSnapTargetId('');
    setSelectedEntity(entity);
  };

  const isVerifiedAdmin = isAdmin && isAdminEmail(firebaseAdminEmail);
  const canManageAdminHabitations = isVerifiedAdmin && !previewAsVisitor;

  // Which map dataset is currently rendered on screen
  const renderedMap = useMemo(() => {
    const mergeAdminHabitationPrivacy = (
      publicBase: ValbrumeMapData,
      adminSource: ValbrumeMapData
    ): ValbrumeMapData => {
      const resolvedNums = resolveValbrumeResidentNumbers(adminSource);
      const privateById = new Map<
        string,
        {
          isOccupied?: boolean;
          residentNumber?: number;
          characterName?: string;
          characterRole?: string;
        }
      >();
      for (const b of adminSource.buildings) {
        if (b.category !== 'habitation') continue;
        const charName = b.details?.characterName?.trim();
        const charRole = b.details?.characterRole?.trim();
        const resNum = resolvedNums.get(b.id);
        if (b.isOccupied || resNum || charName || charRole) {
          privateById.set(b.id, {
            ...(b.isOccupied || resNum || charName ? { isOccupied: true } : {}),
            ...(resNum ? { residentNumber: resNum } : {}),
            ...(charName ? { characterName: charName } : {}),
            ...(charRole ? { characterRole: charRole } : {}),
          });
        }
      }
      if (privateById.size === 0) return publicBase;
      return {
        ...publicBase,
        buildings: publicBase.buildings.map((b) => {
          const priv = privateById.get(b.id);
          if (!priv) return b;
          return {
            ...b,
            ...(priv.isOccupied ? { isOccupied: true } : {}),
            ...(priv.residentNumber ? { residentNumber: priv.residentNumber } : {}),
            ...(priv.characterName || priv.characterRole
              ? {
                  details: {
                    ...b.details,
                    ...(priv.characterName ? { characterName: priv.characterName } : {}),
                    ...(priv.characterRole ? { characterRole: priv.characterRole } : {}),
                  },
                }
              : {}),
          };
        }),
      };
    };

    if (isAdmin && editMode) {
      return previewAsVisitor ? stripHiddenValbrumeEntities(draftMap) : draftMap;
    }
    if (isAdmin && pageDirectEdit) {
      const base = stripHiddenValbrumeEntities(draftMap);
      return canManageAdminHabitations ? mergeAdminHabitationPrivacy(base, draftMap) : base;
    }
    return canManageAdminHabitations ? mergeAdminHabitationPrivacy(liveMap, draftMap) : liveMap;
  }, [isAdmin, editMode, pageDirectEdit, previewAsVisitor, canManageAdminHabitations, draftMap, liveMap]);

  // Live collision & overlap quality audit for admin editor (evaluates visible public map layout)
  const auditIssues = useMemo(
    () => (isAdmin && editMode ? auditValbrumeMap(draftMap, false) : []),
    [isAdmin, editMode, draftMap]
  );

  const auditIssueEntityIds = useMemo(() => {
    const set = new Set<string>();
    auditIssues.forEach((issue) => set.add(issue.entityId));
    return set;
  }, [auditIssues]);

  const normalizedUserEmail = (currentUserEmail || auth.currentUser?.email || '').trim().toLowerCase();
  const currentUserUid = auth.currentUser?.uid || '';

  const myAssignedSubscription = useMemo(() => {
    if (!normalizedUserEmail && !currentUserUid) return null;
    const matching = subscriptions.filter((sub) => {
      if (!sub.valbrumeBuildingId) return false;
      const subEmail = (sub.customerEmail || sub.customer?.email || '').trim().toLowerCase();
      return (
        (normalizedUserEmail && subEmail === normalizedUserEmail) ||
        (currentUserUid && sub.customerUid === currentUserUid)
      );
    });
    if (matching.length === 0) return null;
    const rank = (s: ShopSubscription) =>
      s.status === 'active' ? 0 : s.status === 'paused' ? 1 : s.status === 'past_due' ? 2 : 3;
    return [...matching].sort((a, b) => rank(a) - rank(b) || (b.updatedAt || 0) - (a.updatedAt || 0))[0];
  }, [subscriptions, normalizedUserEmail, currentUserUid]);

  const myHomeBuildingId =
    myAssignedSubscription?.valbrumeBuildingId && !isEditingCanvas
      ? myAssignedSubscription.valbrumeBuildingId
      : null;

  // Search index built strictly from currently visible map elements (never exposes hidden/provisional places publicly)
  const searchResults = useMemo<SearchHit[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    const adminSubNameByBuildingId = new Map<string, string>();
    const adminSubSearchByBuildingId = new Map<string, string[]>();
    if (canManageAdminHabitations) {
      for (const sub of subscriptions) {
        if (!sub.valbrumeBuildingId) continue;
        const arr = adminSubSearchByBuildingId.get(sub.valbrumeBuildingId) || [];
        if (sub.customer?.fullName) {
          arr.push(sub.customer.fullName);
          if (!adminSubNameByBuildingId.has(sub.valbrumeBuildingId)) {
            adminSubNameByBuildingId.set(sub.valbrumeBuildingId, sub.customer.fullName);
          }
        }
        if (sub.customerEmail) arr.push(sub.customerEmail);
        if (sub.valbrumeAddress) arr.push(sub.valbrumeAddress);
        adminSubSearchByBuildingId.set(sub.valbrumeBuildingId, arr);
      }
    }

    for (const b of renderedMap.buildings) {
      if (!isEditingCanvas && (b.isHidden || b.isProvisional)) continue;
      const adminSubParts = adminSubSearchByBuildingId.get(b.id) || [];
      // Only expose public notable places, addressed buildings, or admin-assigned habitations in search
      if (
        !isEditingCanvas &&
        !b.isClickable &&
        (!b.residentialAddresses || b.residentialAddresses.length === 0) &&
        adminSubParts.length === 0
      ) {
        continue;
      }
      const isHab = b.category === 'habitation';
      const primaryAddr =
        b.details.address || (b.residentialAddresses && b.residentialAddresses[0]) || '';
      const residentNumLabel = formatValbrumeResidentNumber(b.residentNumber);
      const isPublicHab = isHab && !canManageAdminHabitations && !isEditingCanvas;
      const safeHabTitle =
        /^habitation\b/i.test((b.name || '').trim()) ||
        /^maison\s*[—–-]\s*\d/i.test((b.name || '').trim())
          ? b.name
          : primaryAddr
            ? `Maison — ${primaryAddr}`
            : 'Habitation';
      const haystack = (
        isPublicHab
          ? [
              safeHabTitle,
              b.details.address,
              ...(b.residentialAddresses || []),
              residentNumLabel
                ? `abonne resident ${residentNumLabel} ${b.residentNumber}`
                : b.isOccupied
                  ? 'abonne resident occupee'
                  : '',
            ]
          : [
              b.name,
              b.details.address,
              ...(b.residentialAddresses || []),
              b.details.summary,
              b.details.description,
              b.details.businessName,
              b.details.businessType,
              b.details.characterName,
              ...adminSubParts,
              residentNumLabel,
            ]
      )
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const qTokens = q
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .split(/\s+/)
        .filter(Boolean);
      const normHaystack = haystack.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (qTokens.length > 0 && qTokens.every((t) => normHaystack.includes(t))) {
        const anonOccSubtitle =
          isPublicHab && (b.isOccupied || residentNumLabel)
            ? `Abonné(e) résident(e)${residentNumLabel ? ` ${residentNumLabel}` : ''}`
            : '';
        const adminResidentSub = !isPublicHab
          ? adminSubNameByBuildingId.get(b.id) || ''
          : '';
        hits.push({
          id: b.id,
          entityType: 'building',
          title: isPublicHab ? safeHabTitle : b.name,
          subtitle:
            anonOccSubtitle ||
            (adminResidentSub
              ? `${adminResidentSub}${primaryAddr ? ` · ${primaryAddr}` : ''}`
              : primaryAddr) ||
            b.details.businessType ||
            (!isPublicHab ? b.details.summary : '') ||
            'Bâtiment de Valbrume',
          x: b.x,
          y: b.y,
          mapNumber: b.mapNumber,
        });
      }
    }

    for (const z of renderedMap.zones) {
      if (!isEditingCanvas && (z.isHidden || z.isProvisional)) continue;
      if (z.kind !== 'square' && !z.showLabel) continue;
      if (z.name.toLowerCase().includes(q) || z.details?.summary?.toLowerCase().includes(q)) {
        const c = getPolygonCentroid(z.points);
        hits.push({
          id: z.id,
          entityType: 'zone',
          title: z.name,
          subtitle: z.details?.summary || (z.kind === 'square' ? 'Place publique' : 'Espace vert'),
          x: c.x,
          y: c.y,
        });
      }
    }

    for (const s of renderedMap.streets) {
      if (!isEditingCanvas && (s.isHidden || s.isProvisional || !s.showLabel)) continue;
      if (s.name.toLowerCase().includes(q)) {
        const mid = s.points[Math.floor(s.points.length / 2)] || { x: 600, y: 424 };
        hits.push({
          id: s.id,
          entityType: 'street',
          title: s.name,
          subtitle: 'Rue du village',
          x: mid.x,
          y: mid.y,
        });
      }
    }

    // Prioritize subscriber's own assigned house when searching "ma maison" or their address
    if (!isEditingCanvas && myHomeBuildingId) {
      const myHomeBldg = renderedMap.buildings.find((b) => b.id === myHomeBuildingId);
      if (myHomeBldg) {
        const myAddr =
          myAssignedSubscription?.valbrumeAddress ||
          myHomeBldg.details.address ||
          (myHomeBldg.residentialAddresses && myHomeBldg.residentialAddresses[0]) ||
          'Mon adresse à Valbrume';
        const homeHaystack = `ma maison chez moi mon adresse ${myAddr}`.toLowerCase();
        if (homeHaystack.includes(q)) {
          const existingIdx = hits.findIndex(
            (h) => h.entityType === 'building' && h.id === myHomeBldg.id
          );
          if (existingIdx !== -1) hits.splice(existingIdx, 1);
          hits.unshift({
            id: myHomeBldg.id,
            entityType: 'building',
            title: 'Ma maison',
            subtitle: myAddr,
            x: myHomeBldg.x,
            y: myHomeBldg.y,
          });
        }
      }
    }

    return hits.slice(0, 10);
  }, [renderedMap, searchQuery, isEditingCanvas, canManageAdminHabitations, subscriptions, myHomeBuildingId, myAssignedSubscription]);

  const highlightedIds = useMemo(() => {
    const set = new Set<string>();
    if (searchQuery.trim().length >= 2) {
      searchResults.forEach((h) => set.add(h.id));
    }
    if (activeBuilding) set.add(activeBuilding.id);
    if (activeZone) set.add(activeZone.id);
    return set;
  }, [searchQuery, searchResults, activeBuilding, activeZone]);

  const notableLandmarks = useMemo(
    () =>
      renderedMap.buildings
        .filter((b) => !b.isHidden && !b.isProvisional && b.isClickable)
        .sort((a, b) => (Number(a.mapNumber) || 999) - (Number(b.mapNumber) || 999)),
    [renderedMap.buildings]
  );

  const effectiveAdminHabOverlay: 'off' | 'used' | 'free' | 'both' =
    canManageAdminHabitations ? adminHabOverlay : 'off';

  const assignedByBuildingId = useMemo(() => {
    const map = new Map<string, ShopSubscription>();
    if (!canManageAdminHabitations) return map;
    subscriptions.forEach((sub) => {
      if (sub.valbrumeBuildingId) {
        const existing = map.get(sub.valbrumeBuildingId);
        const rank = (s: ShopSubscription) =>
          s.status === 'active' ? 0 : s.status === 'paused' ? 1 : s.status === 'past_due' ? 2 : 3;
        if (!existing || rank(sub) < rank(existing)) {
          map.set(sub.valbrumeBuildingId, sub);
        }
      }
    });
    return map;
  }, [subscriptions, canManageAdminHabitations]);

  const assignedBuildingIds = useMemo(
    () => new Set<string>(assignedByBuildingId.keys()),
    [assignedByBuildingId]
  );

  const unassignedSubscribers = useMemo(() => {
    if (!canManageAdminHabitations) return [];
    return subscriptions.filter((sub) => !sub.valbrumeBuildingId);
  }, [subscriptions, canManageAdminHabitations]);

  const unassignedActiveCount = useMemo(
    () => unassignedSubscribers.filter((s) => s.status === 'active' || s.status === 'paused').length,
    [unassignedSubscribers]
  );

  const habitationStats = useMemo(() => {
    const habs = renderedMap.buildings.filter((b) => b.category === 'habitation');
    const used = habs.filter(
      (b) => isValbrumeHabitationUsed(b) || assignedBuildingIds.has(b.id)
    ).length;
    return {
      total: habs.length,
      used,
      free: habs.length - used,
    };
  }, [renderedMap.buildings, assignedBuildingIds]);

  const activeBuildingAssignedSub = activeBuilding
    ? assignedByBuildingId.get(activeBuilding.id) || null
    : null;

  const activeBuildingSuggestedAddress = useMemo(() => {
    if (!activeBuilding || activeBuilding.category !== 'habitation') return '';
    return suggestValbrumeStreetAddress(activeBuilding, isAdmin ? draftMap : renderedMap);
  }, [activeBuilding, isAdmin, draftMap, renderedMap]);

  const activeBuildingIsMyHome = Boolean(
    activeBuilding &&
      myAssignedSubscription?.valbrumeBuildingId &&
      activeBuilding.id === myAssignedSubscription.valbrumeBuildingId
  );

  const routeExtraBuildings = useMemo(() => {
    const list: Array<ValbrumeBuilding | null | undefined> = [];
    if (activeBuilding) list.push(activeBuilding);
    for (const k of [routeOriginKey, routeDestinationKey]) {
      if (k.startsWith('bldg:')) {
        const id = k.slice(5);
        list.push(renderedMap.buildings.find((b) => b.id === id));
      }
    }
    return list;
  }, [activeBuilding, routeOriginKey, routeDestinationKey, renderedMap.buildings]);

  const routeExtraOptions = useMemo(
    () =>
      [routeOriginKey, routeDestinationKey]
        .filter((k) => k.startsWith('pt:') && routeCustomPoints[k])
        .map((k) => routeCustomPoints[k]),
    [routeOriginKey, routeDestinationKey, routeCustomPoints]
  );

  const adminRouteSubscribersByBuildingId = useMemo(() => {
    const map = new Map<string, ValbrumeAdminResidentRef>();
    if (!canManageAdminHabitations) return map;
    assignedByBuildingId.forEach((sub, bldgId) => {
      const bldg = renderedMap.buildings.find((b) => b.id === bldgId);
      map.set(bldgId, {
        name: sub.customer?.fullName || bldg?.details?.characterName || undefined,
        email: sub.customerEmail || undefined,
        address: sub.valbrumeAddress || undefined,
        residentNumber: bldg?.residentNumber,
      });
    });
    return map;
  }, [canManageAdminHabitations, assignedByBuildingId, renderedMap.buildings]);

  const adminRouteAddressByBuildingId = useMemo(() => {
    const map = new Map<string, string>();
    if (!canManageAdminHabitations) return map;
    assignedByBuildingId.forEach((sub, bldgId) => {
      if (sub.valbrumeAddress?.trim()) {
        map.set(bldgId, sub.valbrumeAddress.trim());
      }
    });
    return map;
  }, [canManageAdminHabitations, assignedByBuildingId]);

  const routeOptions = useMemo(
    () =>
      buildValbrumeRouteOptions(renderedMap, {
        myHomeBuildingId: myAssignedSubscription?.valbrumeBuildingId || null,
        myHomeAddress: myAssignedSubscription?.valbrumeAddress,
        extraBuildings: routeExtraBuildings,
        extraOptions: routeExtraOptions,
        extraAddressByBuildingId: adminRouteAddressByBuildingId,
      }),
    [
      renderedMap,
      myAssignedSubscription,
      routeExtraBuildings,
      routeExtraOptions,
      adminRouteAddressByBuildingId,
    ]
  );

  const routeOriginOption = useMemo(
    () => (routeOriginKey ? routeOptions.find((o) => o.key === routeOriginKey) || null : null),
    [routeOptions, routeOriginKey]
  );

  const routeDestinationOption = useMemo(
    () =>
      routeDestinationKey ? routeOptions.find((o) => o.key === routeDestinationKey) || null : null,
    [routeOptions, routeDestinationKey]
  );

  const activeRoute = useMemo(() => {
    if (isEditingCanvas || !routeOriginOption || !routeDestinationOption) return null;
    if (routeOriginOption.key === routeDestinationOption.key) return null;
    return computeValbrumeRoute(renderedMap, routeOriginOption, routeDestinationOption);
  }, [isEditingCanvas, renderedMap, routeOriginOption, routeDestinationOption]);

  const focusOnRoute = (routeToFocus = activeRoute) => {
    if (!routeToFocus) return;
    const { minX, minY, maxX, maxY } = routeToFocus.bounds;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const spanX = Math.max(120, maxX - minX + 120);
    const spanY = Math.max(120, maxY - minY + 120);
    const vw = renderedMap.meta.viewBoxWidth || 1200;
    const vh = renderedMap.meta.viewBoxHeight || 848;
    const fitZoom = Math.min(2.4, Math.max(1.05, Math.min(vw / spanX, vh / spanY) * 0.9));
    focusOnMapCoords(cx, cy, Math.round(fitZoom * 100) / 100);
  };

  const applyRouteOptionForRole = (role: ValbrumeRouteRole, option: ValbrumeRouteOption) => {
    if (option.entityType === 'point') {
      setRouteCustomPoints((prev) => ({ ...prev, [option.key]: option }));
    }
    const nextOrigin = role === 'origin' ? option : routeOriginOption;
    const nextDest = role === 'destination' ? option : routeDestinationOption;
    if (role === 'origin') setRouteOriginKey(option.key);
    else setRouteDestinationKey(option.key);
    setRoutePickMode(null);

    if (nextOrigin && nextDest && nextOrigin.key !== nextDest.key) {
      const computed = computeValbrumeRoute(renderedMap, nextOrigin, nextDest);
      if (computed) window.setTimeout(() => focusOnRoute(computed), 40);
    } else {
      window.setTimeout(() => focusOnMapCoords(option.x, option.y, Math.max(zoom, 1.55)), 40);
    }
  };

  const openRouteFromActiveEntity = (role: 'origin' | 'destination') => {
    const key = activeBuilding
      ? `bldg:${activeBuilding.id}`
      : activeZone
        ? `zone:${activeZone.id}`
        : '';
    if (!key) return;
    setRoutePanelOpen(true);
    setRoutePickMode(null);
    setActiveBuilding(null);
    setActiveZone(null);
    if (role === 'origin') {
      setRouteOriginKey(key);
      if (routeDestinationKey === key) setRouteDestinationKey('');
    } else {
      setRouteDestinationKey(key);
      if (routeOriginKey === key) setRouteOriginKey('');
    }
  };

  const hasActiveRouteSelection = Boolean(
    routeOriginKey || routeDestinationKey || routePickMode
  );

  const cancelItinerary = (closePanel = false) => {
    const hadSelection = Boolean(routeOriginKey || routeDestinationKey || activeRoute);
    setRouteOriginKey('');
    setRouteDestinationKey('');
    setRouteCustomPoints({});
    setRoutePickMode(null);
    if (closePanel) setRoutePanelOpen(false);
    if (hadSelection) resetView();
  };

  const applyAnonymousAddressToDraft = async (
    buildingId: string,
    newAddr: string,
    markOccupied = false
  ): Promise<number | undefined> => {
    const target = draftMap.buildings.find((b) => b.id === buildingId);
    if (!target) return undefined;
    const cleanAddr = newAddr.trim();
    const prevAddrs = (target.residentialAddresses || []).filter(
      (a) => a.trim().toLowerCase() !== cleanAddr.toLowerCase()
    );
    const shouldRenameGeneric =
      !target.name?.trim() || /^habitation\b/i.test(target.name.trim());
    const nextResidentNumber =
      markOccupied
        ? typeof target.residentNumber === 'number' && target.residentNumber >= 1
          ? target.residentNumber
          : getNextValbrumeResidentNumber(draftMap, buildingId)
        : target.residentNumber;
    const nextBuilding: ValbrumeBuilding = {
      ...target,
      name: shouldRenameGeneric ? `Maison — ${cleanAddr}` : target.name,
      residentialAddresses: [cleanAddr, ...prevAddrs],
      ...(markOccupied ? { isOccupied: true } : {}),
      ...(nextResidentNumber ? { residentNumber: nextResidentNumber } : {}),
      details: {
        ...(target.details || {}),
        address: cleanAddr,
      },
    };
    const nextDraft: ValbrumeMapData = {
      ...draftMap,
      buildings: draftMap.buildings.map((b) => (b.id === buildingId ? nextBuilding : b)),
    };
    setDraftMap(nextDraft);
    setHasUnpublishedChanges(true);
    setActiveBuilding((prev) => (prev && prev.id === buildingId ? nextBuilding : prev));
    try {
      await saveValbrumeDraft(nextDraft);
    } catch {
      // Draft save error will not revert the subscription assignment
    }
    return nextResidentNumber;
  };

  const handleAssignSubscriberToBuilding = async (
    sub: ShopSubscription,
    address: string
  ) => {
    if (!activeBuilding || !onSaveSubscription) return;
    const cleanAddr = address.trim();
    const updatedSub: ShopSubscription = {
      ...sub,
      valbrumeBuildingId: activeBuilding.id,
      valbrumeAddress: cleanAddr,
      valbrumeAssignedAt: Date.now(),
      updatedAt: Date.now(),
    };
    await onSaveSubscription(updatedSub);
    const assignedNum = await applyAnonymousAddressToDraft(activeBuilding.id, cleanAddr, true);
    const numLabel = formatValbrumeResidentNumber(assignedNum);
    setAssignToast({
      tone: 'success',
      text: `Maison attribuée à ${sub.customer?.fullName || sub.customerEmail} (${cleanAddr})${
        numLabel ? ` — affiché publiquement : Abonné(e) résident(e) ${numLabel}` : ''
      }. Pense à publier le plan.`,
    });
  };

  const handleUpdateAssignedBuildingAddress = async (
    sub: ShopSubscription,
    address: string
  ) => {
    if (!activeBuilding || !onSaveSubscription) return;
    const cleanAddr = address.trim();
    const updatedSub: ShopSubscription = {
      ...sub,
      valbrumeAddress: cleanAddr,
      updatedAt: Date.now(),
    };
    await onSaveSubscription(updatedSub);
    await applyAnonymousAddressToDraft(activeBuilding.id, cleanAddr, true);
    setAssignToast({
      tone: 'success',
      text: `Adresse mise à jour : ${cleanAddr}. Pense à publier le plan.`,
    });
  };

  const handleUnassignSubscriberFromBuilding = async (sub: ShopSubscription) => {
    if (!onSaveSubscription) return;
    const buildingId = sub.valbrumeBuildingId;
    await onSaveSubscription({
      ...sub,
      valbrumeBuildingId: undefined,
      valbrumeAddress: undefined,
      valbrumeAssignedAt: undefined,
      updatedAt: Date.now(),
    });
    if (buildingId) {
      const target = draftMap.buildings.find((b) => b.id === buildingId);
      const hasEditorial = Boolean(
        target?.details?.characterName?.trim() ||
          target?.details?.summary?.trim() ||
          target?.details?.description?.trim() ||
          target?.isClickable
      );
      if (target && !hasEditorial) {
        const patchBuilding = (b: ValbrumeBuilding): ValbrumeBuilding => {
          if (b.id !== buildingId) return b;
          const next = { ...b };
          delete next.isOccupied;
          delete next.residentNumber;
          return next;
        };
        const nextDraft: ValbrumeMapData = {
          ...draftMap,
          buildings: draftMap.buildings.map(patchBuilding),
        };
        setDraftMap(nextDraft);
        setHasUnpublishedChanges(true);
        setActiveBuilding((prev) => (prev && prev.id === buildingId ? patchBuilding(prev) : prev));
        try {
          await saveValbrumeDraft(nextDraft);
        } catch {
          // Keep UI updated even if background draft sync hits a transient error
        }
      }
    }
    setAssignToast({
      tone: 'success',
      text: `Maison libérée (${sub.customer?.fullName || sub.customerEmail} n’est plus rattaché à ce bâtiment).`,
    });
  };

  const handleToggleBuildingOccupied = async (occupied: boolean) => {
    if (!activeBuilding) return;
    const buildingId = activeBuilding.id;
    const nextResidentNumber = occupied
      ? typeof activeBuilding.residentNumber === 'number' && activeBuilding.residentNumber >= 1
        ? activeBuilding.residentNumber
        : getNextValbrumeResidentNumber(draftMap, buildingId)
      : undefined;
    const patchBuilding = (b: ValbrumeBuilding): ValbrumeBuilding => {
      if (b.id !== buildingId) return b;
      const next = { ...b };
      if (occupied) {
        next.isOccupied = true;
        if (nextResidentNumber) next.residentNumber = nextResidentNumber;
      } else {
        delete next.isOccupied;
        delete next.residentNumber;
      }
      return next;
    };
    const nextDraft: ValbrumeMapData = {
      ...draftMap,
      buildings: draftMap.buildings.map(patchBuilding),
    };
    setDraftMap(nextDraft);
    setHasUnpublishedChanges(true);
    setActiveBuilding((prev) => (prev && prev.id === buildingId ? patchBuilding(prev) : prev));
    try {
      await saveValbrumeDraft(nextDraft);
    } catch {
      // Keep UI updated even if background draft sync hits a transient error
    }
    const numLabel = formatValbrumeResidentNumber(nextResidentNumber);
    setAssignToast({
      tone: 'success',
      text: occupied
        ? `Maison marquée occupée (anonyme${numLabel ? ` : ${numLabel}` : ''}). Pense à publier le plan.`
        : 'Maison marquée comme libre.',
    });
  };

  const handleUpdateBuildingResidentNumber = async (residentNumber: number | undefined) => {
    if (!activeBuilding) return;
    const buildingId = activeBuilding.id;
    const patchBuilding = (b: ValbrumeBuilding): ValbrumeBuilding => {
      if (b.id !== buildingId) return b;
      const next = { ...b };
      if (typeof residentNumber === 'number' && Number.isFinite(residentNumber) && residentNumber >= 1) {
        next.residentNumber = Math.min(99999, Math.floor(residentNumber));
        next.isOccupied = true;
      } else {
        delete next.residentNumber;
      }
      return next;
    };
    const nextDraft: ValbrumeMapData = {
      ...draftMap,
      buildings: draftMap.buildings.map(patchBuilding),
    };
    setDraftMap(nextDraft);
    setHasUnpublishedChanges(true);
    setActiveBuilding((prev) => (prev && prev.id === buildingId ? patchBuilding(prev) : prev));
    try {
      await saveValbrumeDraft(nextDraft);
    } catch {
      // Keep UI updated even if background draft sync hits a transient error
    }
    const numLabel = formatValbrumeResidentNumber(residentNumber);
    setAssignToast({
      tone: 'success',
      text: numLabel
        ? `Numéro anonyme enregistré : Abonné(e) résident(e) ${numLabel}. Pense à publier le plan.`
        : 'Numéro anonyme remis en attribution automatique.',
    });
  };

  const focusOnMyHome = () => {
    const bid = myAssignedSubscription?.valbrumeBuildingId;
    if (!bid) return;
    const b = renderedMap.buildings.find((item) => item.id === bid);
    if (!b) return;
    setRoutePanelOpen(false);
    setRoutePickMode(null);
    setActiveZone(null);
    setActiveBuilding(b);
    focusOnMapCoords(b.x, b.y, 1.85);
  };

  // Support URL query params: ?hab=free (admin), ?maisonId=<id> (admin), ?maison=1 (subscriber)
  useEffect(() => {
    if (isLoading || autoFocusedUrlRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const habParam = params.get('hab');
    const maisonIdParam = params.get('maisonId');
    const maisonParam = params.get('maison');

    if (isAdmin && habParam === 'free') {
      autoFocusedUrlRef.current = true;
      setAdminHabOverlay('free');
      return;
    }
    if (isAdmin && maisonIdParam) {
      const target = renderedMap.buildings.find((b) => b.id === maisonIdParam);
      if (target) {
        autoFocusedUrlRef.current = true;
        setAdminHabOverlay('both');
        setActiveZone(null);
        setActiveBuilding(target);
        window.setTimeout(() => focusOnMapCoords(target.x, target.y, 1.85), 120);
      }
      return;
    }
    if (maisonParam === '1' && myAssignedSubscription?.valbrumeBuildingId) {
      const target = renderedMap.buildings.find(
        (b) => b.id === myAssignedSubscription.valbrumeBuildingId
      );
      if (target) {
        autoFocusedUrlRef.current = true;
        setActiveZone(null);
        setActiveBuilding(target);
        window.setTimeout(() => focusOnMapCoords(target.x, target.y, 1.85), 120);
      }
    }
  }, [isLoading, isAdmin, renderedMap.buildings, myAssignedSubscription]);

  // Smooth zoom/focus to a map coordinate
  const focusOnMapCoords = (mapX: number, mapY: number, targetZoom = 1.65) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const vw = renderedMap.meta.viewBoxWidth || 1200;
    const vh = renderedMap.meta.viewBoxHeight || 848;
    const normX = mapX / vw - 0.5;
    const normY = mapY / vh - 0.5;
    setZoom(targetZoom);
    setPan({
      x: Math.round(-normX * rect.width * targetZoom * 0.85),
      y: Math.round(-normY * rect.height * targetZoom * 0.85),
    });
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(0.85, Math.min(3.4, Math.round((prev + delta) * 100) / 100));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.16 : -0.16;
    adjustZoom(step);
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow direct canvas editing when in edit mode with a tool or clicking interactive elements
    if (isEditingCanvas && activeTool !== 'select') return;
    if (e.button !== 0) return;
    const target = e.target as Element | null;
    if (target && target.closest('button, input, a')) return;
    if (isEditingCanvas && target && target.tagName !== 'rect' && target.tagName !== 'svg') return;

    didPanDragRef.current = false;
    setIsPanning(true);
    panOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panOriginRef.current) return;
    const dx = e.clientX - panOriginRef.current.x;
    const dy = e.clientY - panOriginRef.current.y;
    if (Math.hypot(dx, dy) > 6) {
      didPanDragRef.current = true;
    }
    setPan({
      x: panOriginRef.current.panX + dx,
      y: panOriginRef.current.panY + dy,
    });
  };

  const handleStagePointerUp = () => {
    setIsPanning(false);
    panOriginRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchDistRef.current !== null) {
        const diff = (dist - pinchDistRef.current) * 0.005;
        if (Math.abs(diff) > 0.02) {
          adjustZoom(diff);
          pinchDistRef.current = dist;
        }
      } else {
        pinchDistRef.current = dist;
      }
    }
  };

  const handleTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const handleSelectSearchHit = (hit: SearchHit) => {
    setSearchOpen(false);
    focusOnMapCoords(hit.x, hit.y, 1.7);
    if (hit.entityType === 'building') {
      const b = renderedMap.buildings.find((item) => item.id === hit.id) || null;
      setActiveZone(null);
      setActiveBuilding(b);
      if (isEditingCanvas && b) setSelectedEntity({ type: 'building', id: b.id });
    } else if (hit.entityType === 'zone') {
      const z = renderedMap.zones.find((item) => item.id === hit.id) || null;
      setActiveBuilding(null);
      setActiveZone(z);
      if (isEditingCanvas && z) setSelectedEntity({ type: 'zone', id: z.id });
    } else if (isEditingCanvas) {
      setSelectedEntity({ type: 'street', id: hit.id });
    }
  };

  // --- Draft mutation helpers (Admin) ---
  const mutateDraft = (updater: (prev: ValbrumeMapData) => ValbrumeMapData) => {
    setDraftMap((prev) => updater(prev));
    setHasUnpublishedChanges(true);
    setStatusMessage(null);
  };

  const handleCanvasClickInEditor = (pt: ValbrumePoint) => {
    if (
      activeTool === 'add_landmark' ||
      activeTool === 'add_habitation' ||
      activeTool === 'add_provisional'
    ) {
      const id = makePermanentId('bldg');
      const isLm = activeTool === 'add_landmark';
      const isChurch = isLm && landmarkPreset === 'church';
      const isProv = activeTool === 'add_provisional';
      const nextNum = isLm
        ? String(
            draftMap.buildings.filter((b) => b.isLandmark && !b.isHidden && !b.isProvisional).length + 1
          )
        : undefined;
      const newBuilding: ValbrumeBuilding = {
        id,
        name: isChurch
          ? 'Église de Valbrume'
          : isLm
            ? 'Nouveau bâtiment remarquable'
            : isProv
              ? 'Nouveau lieu provisoire'
              : 'Habitation',
        category: isLm ? 'landmark' : isProv ? 'commerce' : 'habitation',
        shape: isChurch ? 'cross' : 'rect',
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        width: isChurch ? 58 : isLm || isProv ? 44 : 22,
        height: isChurch ? 40 : isLm || isProv ? 28 : 18,
        rotation: 0,
        color: isLm || isProv ? VALBRUME_PALETTE.burgundy : VALBRUME_PALETTE.terracotta,
        strokeColor:
          isLm || isProv ? VALBRUME_PALETTE.burgundyStroke : VALBRUME_PALETTE.terracottaStroke,
        isClickable: isLm || isProv,
        isLandmark: isLm || isProv,
        mapNumber: nextNum,
        showLabelOnMap: isLm || isProv,
        labelOffsetX: 0,
        labelOffsetY: isChurch ? -32 : -26,
        isHidden: false,
        isProvisional: isProv,
        details: {
          summary: isChurch
            ? 'L’église du village et son clocher dominant les toits de Valbrume.'
            : isLm || isProv
              ? 'Description courte du lieu.'
              : '',
          description: '',
        },
      };
      mutateDraft((prev) => ({ ...prev, buildings: [...prev.buildings, newBuilding] }));
      setSelectedEntity({ type: 'building', id });
      setActiveTool('select');
      return;
    }

    if (
      activeTool === 'add_tree' ||
      activeTool === 'add_pine' ||
      activeTool === 'add_fountain' ||
      activeTool === 'add_playground' ||
      activeTool === 'add_cemetery'
    ) {
      const id = makePermanentId('deco');
      const isPlayground = activeTool === 'add_playground';
      const isCemetery = activeTool === 'add_cemetery';
      const newDeco: ValbrumeDecoration = {
        id,
        kind: isPlayground
          ? 'playground'
          : isCemetery
            ? 'cemetery'
            : activeTool === 'add_fountain'
              ? 'fountain'
              : activeTool === 'add_pine'
                ? 'pine_cluster'
                : 'tree_cluster',
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        scale: activeTool === 'add_fountain' ? 0.95 : 1,
        rotation: 0,
        ...(isPlayground ? { label: 'Square de jeux' } : {}),
        ...(isCemetery ? { label: 'Cimetière' } : {}),
      };
      mutateDraft((prev) => ({ ...prev, decorations: [...prev.decorations, newDeco] }));
      setSelectedEntity({ type: 'decoration', id });
      setActiveTool('select');
      return;
    }

    if (activeTool === 'add_label') {
      const id = makePermanentId('lbl');
      const newLabel: ValbrumeMapLabel = {
        id,
        text: 'NOUVELLE MENTION',
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        size: 'sm',
        style: 'note',
      };
      mutateDraft((prev) => ({ ...prev, labels: [...prev.labels, newLabel] }));
      setSelectedEntity({ type: 'label', id });
      setActiveTool('select');
      return;
    }

    if (
      activeTool === 'add_street' ||
      activeTool === 'add_garden' ||
      activeTool === 'add_forest' ||
      activeTool === 'add_square'
    ) {
      setDrawingPoints((prev) => [...prev, { x: Math.round(pt.x), y: Math.round(pt.y) }]);
    }
  };

  const handleFinishDrawing = () => {
    if (activeTool === 'add_street' && drawingPoints.length >= 2) {
      const id = makePermanentId('st');
      const newStreet: ValbrumeStreet = {
        id,
        name: 'Nouvelle Rue',
        roadType: 'secondary',
        width: 12,
        smooth: true,
        showLabel: true,
        labelOffsetPercent: 50,
        points: drawingPoints,
      };
      mutateDraft((prev) => ({ ...prev, streets: [...prev.streets, newStreet] }));
      setSelectedEntity({ type: 'street', id });
    } else if (
      (activeTool === 'add_garden' || activeTool === 'add_forest' || activeTool === 'add_square') &&
      drawingPoints.length >= 3
    ) {
      const id = makePermanentId('zone');
      const isSq = activeTool === 'add_square';
      const isForest = activeTool === 'add_forest';
      const c = getPolygonCentroid(drawingPoints);
      const newZone: ValbrumeZone = {
        id,
        name: isSq ? 'Nouvelle Place' : isForest ? 'Boisement' : 'Jardin',
        kind: isSq ? 'square' : isForest ? 'forest' : 'garden',
        points: drawingPoints,
        fillColor: isSq
          ? VALBRUME_PALETTE.squareStone
          : isForest
            ? VALBRUME_PALETTE.sageForest
            : VALBRUME_PALETTE.sageGarden,
        strokeColor: isSq
          ? VALBRUME_PALETTE.squareStroke
          : isForest
            ? VALBRUME_PALETTE.sageForestEdge
            : '#9EB491',
        showLabel: isSq,
        labelX: Math.round(c.x),
        labelY: Math.round(c.y),
        isClickable: isSq,
      };
      mutateDraft((prev) => ({ ...prev, zones: [...prev.zones, newZone] }));
      setSelectedEntity({ type: 'zone', id });
    }
    setDrawingPoints([]);
    setActiveTool('select');
  };

  const handleConnectGoogleAdmin = async () => {
    setIsSigningInGoogle(true);
    setStatusMessage(null);
    try {
      const res = await loginAdminWithGoogle();
      if (res.success && res.email) {
        setFirebaseAdminEmail(res.email);
        setStatusTone('success');
        setStatusMessage(`Connectée à Firebase avec ${res.email}. Tu peux enregistrer et publier sur le site.`);
      } else if (res.error) {
        setStatusTone('error');
        setStatusMessage(res.error);
      }
    } catch (err: any) {
      setStatusTone('error');
      setStatusMessage(err?.message || 'Impossible de connecter le compte Google Admin.');
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleSaveDraftAction = async () => {
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const res = await saveValbrumeDraft(draftMap);
      setDraftMap(res.draft);
      setHasUnpublishedChanges(res.hasUnpublishedChanges);
      if (res.cloudWarning) {
        setStatusTone('warning');
        setStatusMessage(`Enregistré en local uniquement. ${res.cloudWarning}`);
      } else {
        setStatusTone('success');
        setStatusMessage('Brouillon enregistré en sécurité sur Firestore.');
      }
    } catch (err: any) {
      setStatusTone('error');
      setStatusMessage(err?.message || 'Erreur lors de la sauvegarde du brouillon.');
    } finally {
      setIsSaving(false);
    }
  };

  const startPageDirectEdit = () => {
    directEditBackupRef.current = structuredClone(draftMap);
    setEditMode(false);
    setPreviewAsVisitor(false);
    setDirectPageFeedback(null);
    setPageDirectEdit(true);
  };

  const cancelPageDirectEdit = () => {
    if (directEditBackupRef.current) {
      setDraftMap(directEditBackupRef.current);
      directEditBackupRef.current = null;
    }
    setDirectPageFeedback(null);
    setPageDirectEdit(false);
  };

  const savePageDirectEdit = async () => {
    setIsSavingDirectPage(true);
    setDirectPageFeedback(null);
    try {
      const res = await publishValbrumeMap(draftMap);
      setLiveMap(stripHiddenValbrumeEntities(res.live));
      setDraftMap(res.draft);
      setHasUnpublishedChanges(false);
      directEditBackupRef.current = null;
      if (res.cloudWarning) {
        setDirectPageFeedback({
          tone: 'warning',
          text: `Modifié en local uniquement. ${res.cloudWarning}`,
        });
      } else {
        setPageDirectEdit(false);
      }
    } catch (err: any) {
      setDirectPageFeedback({
        tone: 'error',
        text: err?.message || 'Erreur lors de l’enregistrement de la page.',
      });
    } finally {
      setIsSavingDirectPage(false);
    }
  };

  const updateIntroBanner = (patch: Partial<NonNullable<ValbrumeMapData['meta']['introBanner']>>) => {
    mutateDraft((prev) => {
      const current = prev.meta.introBanner || DEFAULT_VALBRUME_INTRO_BANNER;
      return {
        ...prev,
        meta: {
          ...prev.meta,
          introBanner: {
            ...current,
            ...patch,
          },
        },
      };
    });
  };

  const updateDirectAnnouncement = (
    patch: Partial<NonNullable<ValbrumeMapData['meta']['announcement']>>
  ) => {
    mutateDraft((prev) => {
      const current = prev.meta.announcement || {
        enabled: true,
        badgeLabel: 'Nouveau à Valbrume',
        title: '',
      };
      return {
        ...prev,
        meta: {
          ...prev.meta,
          announcement: {
            ...current,
            ...patch,
          },
        },
      };
    });
  };

  const handlePublishAction = async () => {
    setIsPublishing(true);
    setStatusMessage(null);
    try {
      const res = await publishValbrumeMap(draftMap);
      setLiveMap(stripHiddenValbrumeEntities(res.live));
      setDraftMap(res.draft);
      setHasUnpublishedChanges(false);
      if (res.cloudWarning) {
        setStatusTone('warning');
        setStatusMessage(`Publié en local uniquement. ${res.cloudWarning}`);
      } else {
        setStatusTone('success');
        setStatusMessage('Plan publié sur Firestore et visible par les visiteurs.');
      }
    } catch (err: any) {
      setStatusTone('error');
      setStatusMessage(err?.message || 'Erreur lors de la publication.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleRevertDraftAction = async () => {
    setIsSaving(true);
    try {
      const res = await revertValbrumeDraft();
      setLiveMap(stripHiddenValbrumeEntities(res.live));
      setDraftMap(res.draft);
      setHasUnpublishedChanges(false);
      setSelectedEntity(null);
      setStatusTone('success');
      setStatusMessage('Brouillon réinitialisé sur la version publiée.');
    } catch (err: any) {
      setStatusTone('error');
      setStatusMessage(err?.message || 'Erreur lors de la réinitialisation.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseImportedValbrumeJson(text);
      setDraftMap(imported);
      setHasUnpublishedChanges(true);
      setSelectedEntity(null);
      setStatusTone('success');
      setStatusMessage(
        `JSON importé dans le brouillon (${imported.buildings.length} bâtiments, ${imported.streets.length} rues). Clique sur « Publier » pour le mettre en ligne.`
      );
    } catch (err: any) {
      setStatusTone('error');
      setStatusMessage(err?.message || 'Impossible d’importer ce fichier JSON.');
    }
  };

  const handleNavigateInternal = (path: string) => {
    if (path === '/poste' && onOpenPostOffice) {
      onOpenPostOffice();
    } else if (path === '/mailclub' && onOpenMailClub) {
      onOpenMailClub();
    } else if (path === '/boutique' && onOpenShop) {
      onOpenShop('all');
    } else if (path === '/jeux' && onOpenGames) {
      onOpenGames();
    } else if (path === '/blog' && onOpenBlog) {
      onOpenBlog();
    } else {
      navigateToPath(path);
    }
  };

  const handlePrintA5 = () => {
    setPrintMenuOpen(false);
    if (svgRef.current) {
      printValbrumeA5Sheet(svgRef.current, `Plan de ${renderedMap.meta.title} — Format A5`);
    }
  };

  const handleDownloadRoutePng = async (customSuccessMessage?: string) => {
    if (!svgRef.current || !activeRoute || isDownloadingRoutePng) return;
    setIsDownloadingRoutePng(true);
    if (!customSuccessMessage) setRouteNotice(null);
    try {
      await downloadValbrumeItineraryA5WelcomePng(svgRef.current, activeRoute, renderedMap);
      setRouteNotice({
        tone: customSuccessMessage ? 'warning' : 'success',
        message:
          customSuccessMessage ||
          'Fiche itinéraire A5 paysage téléchargée en PNG haute qualité.',
      });
    } catch (err) {
      console.error('Valbrume itinerary PNG download failed:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Impossible de générer le PNG A5 de l’itinéraire.';
      setRouteNotice({ tone: 'error', message });
      setStatusTone('error');
      setStatusMessage(message);
    } finally {
      setIsDownloadingRoutePng(false);
    }
  };

  const handlePrintRoute = () => {
    if (!svgRef.current || !activeRoute) return;
    setRouteNotice(null);
    try {
      const opened = printValbrumeItineraryA5Sheet(svgRef.current, activeRoute, renderedMap);
      if (!opened) {
        const msg =
          'Cet aperçu bloque la fenêtre d’impression : la fiche A5 paysage a été téléchargée en PNG haute qualité.';
        setRouteNotice({ tone: 'warning', message: msg });
        void handleDownloadRoutePng(msg);
      }
    } catch (err) {
      console.error('Valbrume itinerary print failed:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Impossible d’imprimer l’itinéraire au format A5.';
      setRouteNotice({ tone: 'error', message });
      setStatusTone('error');
      setStatusMessage(message);
    }
  };

  const handleDownloadPdfA5 = async () => {
    if (!svgRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadPrintableA5Pdf(svgRef.current, `plan-${renderedMap.meta.title}`);
      setPrintMenuOpen(false);
    } catch {
      // Fallback gracefully if PDF rendering fails
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadPngA5 = async () => {
    if (!svgRef.current || isExportingPng) return;
    setIsExportingPng(true);
    try {
      await downloadPrintableA5Png(svgRef.current, `plan-${renderedMap.meta.title}`);
      setPrintMenuOpen(false);
    } catch {
      // Fallback gracefully if PNG rendering fails
    } finally {
      setIsExportingPng(false);
    }
  };

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  return (
    <div
      className={`min-h-screen flex flex-col font-postal-sans text-[#1E1B18] overflow-x-clip ${CHRISTMAS_PAGE_BG}`}
    >
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenMailClub={onOpenMailClub}
        onOpenGames={onOpenGames}
        onOpenPostOffice={onOpenPostOffice}
        onOpenAdvent={onOpenAdvent}
        onOpenHome={onOpenHome}
        onOpenContact={onOpenContact}
        onOpenShop={onOpenShop}
        onOpenShopBV={onOpenShopBV}
        onOpenBlog={onOpenBlog}
        onOpenFaq={onOpenFaq}
        onOpenAccount={onOpenAccount}
      />

      {isAdmin && pageDirectEdit && (
        <DirectPageToolbar
          pageLabel="Page Plan de Valbrume"
          isSaving={isSavingDirectPage}
          saveLabel="Enregistrer & publier"
          hasUnsavedHint="Clique directement sur le texte, le bouton ou la date d’arrivée pour les modifier"
          onSave={savePageDirectEdit}
          onCancel={cancelPageDirectEdit}
        />
      )}

      {isAdmin && directPageFeedback && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-3">
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-medium border flex flex-wrap items-center justify-between gap-2 ${
              directPageFeedback.tone === 'error'
                ? 'bg-[#FEF2F2] border-[#F3BFC2] text-[#991B1B]'
                : directPageFeedback.tone === 'warning'
                  ? 'bg-[#FEF9C3] border-[#EAB308]/50 text-[#854D0E]'
                  : 'bg-[#EEF6F3] border-[#D4E0DC] text-[#21463A]'
            }`}
          >
            <span>{directPageFeedback.text}</span>
            {(!firebaseAdminEmail || !isAdminEmail(firebaseAdminEmail)) && (
              <button
                type="button"
                onClick={handleConnectGoogleAdmin}
                disabled={isSigningInGoogle}
                className="px-3 py-1 rounded-lg bg-[#B82E3D] hover:bg-[#9C2331] text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
              >
                {isSigningInGoogle ? 'Connexion Google…' : 'Connecter Google Admin'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Themed Editorial Subheader & Controls */}
      <div className="border-b border-[#D4E0DC] bg-white/95 backdrop-blur-xs sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Title & Context */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0 shadow-xs">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  className="text-lg sm:text-xl font-extrabold text-[#1D3B31] truncate"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  Plan de {renderedMap.meta.title}
                </h1>
                {isAdmin && editMode && previewAsVisitor && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#21463A] text-white text-[10px] font-bold uppercase tracking-wider">
                    <Eye className="w-3 h-3" />
                    Aperçu visiteur
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C534A] truncate">
                {renderedMap.meta.subtitle} · Clique sur les lieux publics et commerces pour ouvrir leur fiche
              </p>
            </div>
          </div>

          {/* Search, A5 Printable Export, Admin Edit Toggle */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#21463A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-70" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Rechercher un lieu, une rue…"
                aria-label="Rechercher un lieu ou une rue de Valbrume"
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/60 text-xs sm:text-sm text-[#1E1B18] placeholder:text-[#7D746A] focus:outline-none focus:border-[#21463A] focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B6259] hover:text-[#1D3B31] cursor-pointer"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-[#D4E0DC] rounded-xl shadow-xl overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-[#6B6259]">
                      Aucun lieu trouvé pour « {searchQuery} ».
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E5DDD0] max-h-64 overflow-y-auto">
                      {searchResults.map((hit) => (
                        <li key={`${hit.entityType}-${hit.id}`}>
                          <button
                            type="button"
                            onClick={() => handleSelectSearchHit(hit)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#EEF6F3] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            {hit.entityType === 'street' ? (
                              <Route className="w-4 h-4 text-[#21463A] shrink-0" />
                            ) : (
                              <MapPin className="w-4 h-4 text-[#B82E3D] shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#1D3B31] truncate">
                                {hit.mapNumber ? `${hit.mapNumber}. ` : ''}
                                {hit.title}
                              </div>
                              <div className="text-[11px] text-[#5C534A] truncate">
                                {hit.subtitle}
                              </div>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Connected Subscriber "Ma maison" button */}
            {myAssignedSubscription?.valbrumeBuildingId && !isEditingCanvas && (
              <button
                type="button"
                onClick={focusOnMyHome}
                title={myAssignedSubscription.valbrumeAddress || 'Situer ma maison à Valbrume'}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  activeBuildingIsMyHome
                    ? 'bg-[#B82E3D] text-white border-[#8E1F2C]'
                    : 'bg-[#FDF4F5] text-[#8E1F2C] border-[#E7C0C5] hover:bg-[#FCE8EB]'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>Ma maison</span>
              </button>
            )}

            {/* Printable A5 Export Menu */}
            <div ref={printMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setPrintMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-xs font-bold text-[#21463A] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#B82E3D]" />
                <span className="hidden md:inline">Version A5</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#21463A]/70" />
              </button>

              {printMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 bg-white border border-[#D4E0DC] rounded-xl shadow-xl p-1.5 z-50">
                  <button
                    type="button"
                    onClick={handleDownloadPdfA5}
                    disabled={isExportingPdf}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#EEF6F3] flex items-start gap-2.5 cursor-pointer disabled:opacity-60"
                  >
                    <FileDown className="w-4 h-4 text-[#B82E3D] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-[#1D3B31]">
                        {isExportingPdf ? 'Génération du PDF…' : 'Télécharger en PDF (A5)'}
                      </div>
                      <div className="text-[10.5px] text-[#5C534A]">
                        Document PDF haute définition 210 × 148 mm
                      </div>
                    </div>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleDownloadPngA5}
                      disabled={isExportingPng}
                      className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#EEF6F3] flex items-start gap-2.5 cursor-pointer disabled:opacity-60"
                    >
                      <ImageDown className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold text-[#1D3B31]">
                          {isExportingPng ? 'Génération du PNG…' : 'Télécharger en PNG (A5)'}
                        </div>
                        <div className="text-[10.5px] text-[#5C534A]">
                          Image PNG haute définition 300 DPI (2480 × 1748 px)
                        </div>
                      </div>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePrintA5}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#EEF6F3] flex items-start gap-2.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-[#B82E3D] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-[#1D3B31]">Imprimer le plan (A5)</div>
                      <div className="text-[10.5px] text-[#5C534A]">
                        Plan propre sans boutons, format A5 paysage
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Admin Direct Page Edit ("Modifier la page") & Map Visual Editor Toggle */}
            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                {isVerifiedAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setAdminHabOverlay((prev) => (prev === 'off' ? 'both' : 'off'))
                    }
                    title="Mettre en évidence les habitations occupées et libres sur le plan (admin)"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      effectiveAdminHabOverlay !== 'off'
                        ? 'bg-[#2E7D5B] text-white border-[#174B35] hover:bg-[#24664A]'
                        : 'bg-white text-[#21463A] border-[#D4E0DC] hover:bg-[#EEF6F3]'
                    }`}
                  >
                    <Home className={`w-3.5 h-3.5 ${effectiveAdminHabOverlay !== 'off' ? 'text-[#E1F3EB]' : 'text-[#2E7D5B]'}`} />
                    <span>
                      Habitations ({habitationStats.used}/{habitationStats.total})
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (pageDirectEdit) {
                      cancelPageDirectEdit();
                    } else {
                      startPageDirectEdit();
                    }
                  }}
                  title={pageDirectEdit ? 'Quitter l’édition' : 'Modifier la page'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    pageDirectEdit
                      ? 'bg-[#21463A] text-white border-[#21463A] hover:bg-[#19362C]'
                      : 'bg-white text-[#21463A] border-[#D4E0DC] hover:bg-[#EEF6F3]'
                  }`}
                >
                  {pageDirectEdit ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5 text-[#B82E3D]" />}
                  <span>{pageDirectEdit ? 'Quitter l’édition' : 'Modifier la page'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !editMode;
                    if (next && pageDirectEdit) cancelPageDirectEdit();
                    setEditMode(next);
                    setPreviewAsVisitor(false);
                    setActiveTool('select');
                    setDrawingPoints([]);
                    setActiveBuilding(null);
                    setActiveZone(null);
                    setRoutePickMode(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    editMode
                      ? 'bg-[#21463A] text-white hover:bg-[#19362C]'
                      : 'bg-[#B82E3D] text-white hover:bg-[#9C2331]'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{editMode ? 'Fermer l’éditeur' : 'Éditer le plan'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Seasonal Garland Ribbon (adapts automatically to Noël, Hiver, and Classique) */}
      {!isEditingCanvas && (
        <div className="w-full overflow-hidden -mb-2 sm:-mb-3">
          <FestivePineGarland className="h-9 sm:h-11" />
        </div>
      )}

      {/* Editorial Introduction & Mail Club Subscription Callout (above the map) */}
      {!isEditingCanvas &&
        (() => {
          const intro = {
            ...DEFAULT_VALBRUME_INTRO_BANNER,
            ...(renderedMap.meta.introBanner || {}),
          };
          const isVisible = intro.enabled !== false;
          if (!isVisible && !pageDirectEdit) return null;

          const effectiveCtaLabel =
            renderedMap.meta.introBanner?.ctaLabel?.trim() ||
            (isSubscriber ? 'Accéder au Mail Club' : DEFAULT_VALBRUME_INTRO_BANNER.ctaLabel);
          const effectiveCtaUrl = intro.ctaUrl || '/mailclub';

          return (
            <section
              aria-labelledby="valbrume-mailclub-heading"
              className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-3 sm:pt-4"
            >
              <DirectSectionFrame
                editing={pageDirectEdit}
                label="Encart présentation de Valbrume & Mail Club"
                onHide={
                  isVisible ? () => updateIntroBanner({ enabled: false }) : undefined
                }
                extraToolbarControls={
                  !isVisible ? (
                    <button
                      type="button"
                      onClick={() => updateIntroBanner({ enabled: true })}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Réafficher ce bloc
                    </button>
                  ) : undefined
                }
              >
                <div
                  className={`relative rounded-2xl overflow-hidden shadow-sm ${
                    isNoel
                      ? 'border-2 border-[#C99A3B]/55 bg-gradient-to-br from-[#FFFDF9] via-[#FDF7EC] to-[#FAF0E4]'
                      : 'border border-[#D4E0DC] bg-white/95'
                  } ${!isVisible && pageDirectEdit ? 'opacity-50' : ''}`}
                >
                  <CandyCaneRibbonTrim className="h-1.5" />
                  <HollySprigCorner className="top-2.5 right-2.5 opacity-85" />
                  <div className="px-5 py-4 sm:px-7 sm:py-5 pr-12 sm:pr-14 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <DirectText
                        editing={pageDirectEdit}
                        value={intro.kicker}
                        onChange={(v) => updateIntroBanner({ kicker: v })}
                        as="p"
                        placeholder="Surtitre (ex: Club Sticky · Le village vivant du Mail Club)"
                        className="text-xs font-bold tracking-[0.12em] uppercase text-[#B82E3D]"
                      />
                      <div
                        id="valbrume-mailclub-heading"
                        style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                      >
                        <DirectText
                          editing={pageDirectEdit}
                          value={intro.title}
                          onChange={(v) => updateIntroBanner({ title: v })}
                          as="h2"
                          placeholder="Titre de l’encart…"
                          className="text-lg sm:text-xl font-extrabold text-[#1D3B31] leading-snug text-balance"
                        />
                      </div>
                      <DirectText
                        editing={pageDirectEdit}
                        value={intro.body}
                        onChange={(v) => updateIntroBanner({ body: v })}
                        as="p"
                        multiline
                        placeholder="Présentation de Valbrume et du Mail Club…"
                        className="text-xs sm:text-[13.5px] text-[#554E47] leading-relaxed whitespace-pre-line"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
                      {pageDirectEdit ? (
                        <div className="flex flex-col items-start lg:items-end gap-2">
                          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B82E3D] border border-[#C99A3B]/60 text-white text-xs sm:text-sm font-bold">
                            <DirectText
                              editing
                              value={intro.ctaLabel}
                              onChange={(v) => updateIntroBanner({ ctaLabel: v })}
                              as="span"
                              placeholder="Texte du bouton…"
                              inputClassName="!bg-white/15 !text-white !border-white/50 placeholder:!text-white/70 !w-auto min-w-[180px]"
                            />
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </div>
                          <DirectLinkPopoverButton
                            url={effectiveCtaUrl}
                            onChangeUrl={(nextUrl) => updateIntroBanner({ ctaUrl: nextUrl })}
                            presets={[
                              { label: 'Mail Club', url: '/mailclub' },
                              { label: 'Boutique', url: '/boutique' },
                              { label: 'Bureau de Poste', url: '/poste' },
                              { label: 'Jeux', url: '/jeux' },
                              { label: 'Blog', url: '/blog' },
                            ]}
                            label="Lien du bouton"
                          />
                        </div>
                      ) : (
                        <a
                          href={effectiveCtaUrl}
                          onClick={(e) => {
                            if (effectiveCtaUrl.startsWith('/')) {
                              e.preventDefault();
                              handleNavigateInternal(effectiveCtaUrl);
                            }
                          }}
                          target={effectiveCtaUrl.startsWith('/') ? undefined : '_blank'}
                          rel={effectiveCtaUrl.startsWith('/') ? undefined : 'noopener noreferrer'}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] border border-[#C99A3B]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21463A] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>{effectiveCtaLabel}</span>
                          <ArrowRight className="w-4 h-4 shrink-0 text-[#F3D27A]" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </DirectSectionFrame>
            </section>
          );
        })()}

      {/* Main Workspace: Interactive Map Stage + Place Sheet / Admin Panel */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-4 sm:py-5 flex flex-col lg:flex-row gap-4 items-start">
        {/* Interactive Vector Map Stage */}
        <section className="flex-1 w-full min-w-0 flex flex-col gap-3">
          {/* Optional Municipal Announcement Card + Prominent Walking Itinerary Card on same row */}
          {(() => {
            const ann = renderedMap.meta.announcement;
            const hasAnnContent = Boolean(
              ann && ann.enabled && (ann.title?.trim() || ann.message?.trim())
            );
            const annKey = ann
              ? `${ann.title}|${ann.dateLabel || ''}|${ann.mapNumber || ''}|${ann.address || ''}|${ann.message || ''}`
              : '';
            const showAnnouncement = Boolean(
              hasAnnContent &&
                (dismissedAnnouncementKey !== annKey || isEditingCanvas || pageDirectEdit)
            );
            const showItineraryCard = !isEditingCanvas;

            if (!showAnnouncement && !showItineraryCard) return null;

            const linkedBuilding =
              showAnnouncement && ann?.buildingId
                ? renderedMap.buildings.find(
                    (b) => b.id === ann.buildingId && !b.isHidden && !b.isProvisional
                  ) || null
                : null;

            const rawDateValue = showAnnouncement && ann
              ? ann.dateLabel?.trim() ||
                linkedBuilding?.details.editionNote?.trim() ||
                (renderedMap.publishedAt || renderedMap.updatedAt
                  ? new Date(renderedMap.publishedAt || renderedMap.updatedAt).toLocaleDateString(
                      'fr-FR',
                      { day: 'numeric', month: 'long', year: 'numeric' }
                    )
                  : '')
              : '';

            const formattedArrivalDate = rawDateValue
              ? /^(arriv[ée]|ouvert|depuis|le |en |édition|edition)/i.test(rawDateValue)
                ? rawDateValue
                : `Arrivé le ${rawDateValue}`
              : '';

            return (
              <div className="flex flex-col lg:flex-row lg:items-stretch gap-3">
                {showAnnouncement && ann && (
                  <div className="flex-1 min-w-0 bg-white/95 border border-[#C99A3B]/50 border-l-4 border-l-[#B82E3D] rounded-2xl px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-extrabold uppercase tracking-[0.12em] text-[#B82E3D]">
                          <Megaphone className="w-3.5 h-3.5 shrink-0" />
                          {pageDirectEdit ? (
                            <DirectText
                              editing
                              value={ann.badgeLabel || 'Nouveau à Valbrume'}
                              onChange={(v) => updateDirectAnnouncement({ badgeLabel: v })}
                              as="span"
                              inputClassName="!w-auto min-w-[140px]"
                            />
                          ) : (
                            ann.badgeLabel || 'Nouveau à Valbrume'
                          )}
                        </span>

                        {ann.mapNumber && (
                          <span className="inline-flex items-center gap-1 font-bold text-[#21463A]">
                            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#21463A] text-[#F3D27A] text-[9.5px] font-extrabold">
                              {ann.mapNumber}
                            </span>
                            <span>Repère n° {ann.mapNumber}</span>
                          </span>
                        )}

                        {(formattedArrivalDate || pageDirectEdit) && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1D3B31]">
                            <Calendar className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                            {pageDirectEdit ? (
                              <DirectText
                                editing
                                value={ann.dateLabel || rawDateValue}
                                onChange={(v) => updateDirectAnnouncement({ dateLabel: v })}
                                as="span"
                                placeholder="Date d’arrivée (ex: 15 mars 2026)"
                                inputClassName="!w-auto min-w-[170px]"
                              />
                            ) : (
                              <span>{formattedArrivalDate}</span>
                            )}
                          </span>
                        )}

                        {(ann.address || pageDirectEdit) && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#5C534A]">
                            <MapPin className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                            {pageDirectEdit ? (
                              <DirectText
                                editing
                                value={ann.address || ''}
                                onChange={(v) => updateDirectAnnouncement({ address: v })}
                                as="span"
                                placeholder="Adresse du lieu…"
                                inputClassName="!w-auto min-w-[160px]"
                              />
                            ) : (
                              <span>{ann.address}</span>
                            )}
                          </span>
                        )}
                      </div>

                      {(ann.title || pageDirectEdit) && (
                        <div style={{ fontFamily: "'Fraunces', Georgia, serif" }}>
                          <DirectText
                            editing={pageDirectEdit}
                            value={ann.title}
                            onChange={(v) => updateDirectAnnouncement({ title: v })}
                            as="h2"
                            placeholder="Titre de l’annonce…"
                            className="text-sm sm:text-[15px] font-extrabold text-[#1D3B31] leading-snug"
                          />
                        </div>
                      )}

                      {(ann.message || pageDirectEdit) && (
                        <DirectText
                          editing={pageDirectEdit}
                          value={ann.message || ''}
                          onChange={(v) => updateDirectAnnouncement({ message: v })}
                          as="p"
                          multiline
                          placeholder="Ajouter un petit mot sur ce nouveau lieu (facultatif)…"
                          className="text-xs text-[#554E47] leading-relaxed whitespace-pre-line"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                      {linkedBuilding && !pageDirectEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveZone(null);
                            setActiveBuilding(linkedBuilding);
                            focusOnMapCoords(linkedBuilding.x, linkedBuilding.y, 1.75);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5 text-[#F3D27A]" />
                          <span>Voir sur le plan</span>
                        </button>
                      )}

                      {!isEditingCanvas && !pageDirectEdit && (
                        <button
                          type="button"
                          onClick={() => setDismissedAnnouncementKey(annKey)}
                          className="p-1.5 rounded-lg text-[#6B6259] hover:bg-[#EEF6F3] hover:text-[#1D3B31] transition-colors cursor-pointer"
                          title="Fermer l’annonce"
                          aria-label="Fermer l’annonce"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {showItineraryCard && (
                  <div
                    className={`shrink-0 ${
                      showAnnouncement
                        ? hasActiveRouteSelection
                          ? 'lg:w-[330px]'
                          : 'lg:w-[270px]'
                        : 'w-full'
                    } rounded-2xl border shadow-xs flex items-center gap-2 pr-2.5 transition-colors ${
                      routePanelOpen || hasActiveRouteSelection
                        ? 'bg-[#B82E3D] border-[#8E1F2C] text-white'
                        : 'bg-[#21463A] border-[#C99A3B]/65 text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setRoutePanelOpen((prev) => {
                          const next = !prev;
                          if (next) {
                            setActiveBuilding(null);
                            setActiveZone(null);
                          } else {
                            setRoutePickMode(null);
                          }
                          return next;
                        });
                      }}
                      className={`flex-1 min-w-0 pl-4 py-3 ${
                        hasActiveRouteSelection ? 'pr-1' : 'pr-1.5'
                      } rounded-l-2xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                        routePanelOpen || hasActiveRouteSelection
                          ? 'hover:bg-[#9C2331]'
                          : 'hover:bg-[#19362C]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            routePanelOpen || hasActiveRouteSelection
                              ? 'bg-white/20 text-[#FFF4D6]'
                              : 'bg-[#F3D27A]/20 text-[#F3D27A]'
                          }`}
                        >
                          <Route className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#F3D27A]">
                            Itinéraire à pied
                          </div>
                          <div className="text-xs font-semibold text-white/95 truncate">
                            {activeRoute
                              ? `${
                                  activeRoute.distanceMeters >= 1000
                                    ? `${(activeRoute.distanceMeters / 1000)
                                        .toFixed(2)
                                        .replace('.', ',')} km`
                                    : `${activeRoute.distanceMeters} m`
                                } · ~${activeRoute.walkingMinutes} min`
                              : routeOriginKey || routeDestinationKey
                                ? 'Trajet en cours…'
                                : 'Calculer un trajet'}
                          </div>
                        </div>
                      </div>
                      {!hasActiveRouteSelection && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 text-[11px] font-bold text-white shrink-0">
                          <span>{routePanelOpen ? 'Fermer' : 'Ouvrir'}</span>
                          <ArrowRight
                            className={`w-3.5 h-3.5 transition-transform ${
                              routePanelOpen ? 'rotate-90' : ''
                            }`}
                          />
                        </span>
                      )}
                    </button>

                    {hasActiveRouteSelection && (
                      <button
                        type="button"
                        onClick={() => cancelItinerary(true)}
                        title="Annuler et effacer l’itinéraire"
                        aria-label="Annuler et effacer l’itinéraire"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white text-[#8E1F2C] hover:bg-[#FFF4D6] text-[11px] font-extrabold shadow-xs transition-colors cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Annuler</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          <div
            ref={stageRef}
            onWheel={handleStageWheel}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerLeave={handleStagePointerUp}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className={`${
              isFullscreen
                ? 'fixed inset-0 z-[90] w-screen h-screen rounded-none border-0 bg-[#EFE8D8] p-2 sm:p-5'
                : 'relative w-full aspect-[1200/848] min-h-[340px] sm:min-h-[480px] max-h-[78vh] rounded-2xl border-2 border-[#C99A3B]/50 bg-[#F6F1E5] shadow-md'
            } overflow-hidden touch-none ${
              isPanning
                ? 'cursor-grabbing'
                : (isEditingCanvas && activeTool !== 'select') || (!isEditingCanvas && routePickMode)
                  ? 'cursor-crosshair'
                  : 'cursor-grab'
            }`}
          >
            {isLoading && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#F6F1E5]/75 text-xs font-semibold text-[#6D5F50]">
                Chargement du plan de Valbrume…
              </div>
            )}

            {assignToast && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[92%] px-3.5 py-2 rounded-xl border shadow-lg text-xs font-bold flex items-center gap-2 ${
                  assignToast.tone === 'error'
                    ? 'bg-[#FEE2E2] border-[#F5B4B4] text-[#991B1B]'
                    : 'bg-[#E1F3EB] border-[#8EC5AA] text-[#174B35]'
                }`}
              >
                <span>{assignToast.text}</span>
                <button
                  type="button"
                  onClick={() => setAssignToast(null)}
                  className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {effectiveAdminHabOverlay !== 'off' && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-2.5 left-2.5 right-2.5 sm:right-auto z-20 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-xs border border-[#2E7D5B]/35 shadow-md text-[11px] font-bold"
              >
                <span className="inline-flex items-center gap-1 text-[#174B35] pr-1">
                  <Home className="w-3.5 h-3.5 text-[#2E7D5B]" />
                  <span className="hidden sm:inline">Vue admin :</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAdminHabOverlay('used')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border cursor-pointer transition-colors ${
                    effectiveAdminHabOverlay === 'used'
                      ? 'bg-[#2E7D5B] text-white border-[#174B35]'
                      : 'bg-[#F3F8F5] text-[#174B35] border-[#CBE0D5] hover:bg-[#E1F3EB]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#2E7D5B] border border-white/80" />
                  <span>Occupées : {habitationStats.used}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminHabOverlay('free')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border cursor-pointer transition-colors ${
                    effectiveAdminHabOverlay === 'free'
                      ? 'bg-[#C98A3A] text-white border-[#7C4D12]'
                      : 'bg-[#FDF6EB] text-[#7C4D12] border-[#E7C897] hover:bg-[#F7E8CC]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#C98A3A] border border-white/80" />
                  <span>Libres : {habitationStats.free}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminHabOverlay('both')}
                  className={`px-2 py-0.5 rounded-lg border cursor-pointer transition-colors ${
                    effectiveAdminHabOverlay === 'both'
                      ? 'bg-[#21463A] text-white border-[#17352B]'
                      : 'bg-white text-[#2E2620] border-[#D4C5AA] hover:bg-[#F5EFE2]'
                  }`}
                >
                  Comparer
                </button>
                {unassignedActiveCount > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-[#FDF4F5] border border-[#E7C0C5] text-[#8E1F2C]">
                    À attribuer : {unassignedActiveCount}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setAdminHabOverlay('off')}
                  title="Fermer la vue habitations"
                  aria-label="Fermer la vue habitations"
                  className="p-0.5 rounded-md text-[#6D5F50] hover:bg-[#EEF2F0] hover:text-[#1D3B31] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {!isEditingCanvas && !routePickMode && (activeRoute || routeOriginOption || routeDestinationOption) && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[92%] px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-xs border border-[#C99A3B]/60 shadow-md text-xs font-bold flex items-center gap-2 text-[#1D3B31]"
              >
                <Route className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                <span className="truncate">
                  {activeRoute
                    ? `${
                        activeRoute.distanceMeters >= 1000
                          ? `${(activeRoute.distanceMeters / 1000).toFixed(2).replace('.', ',')} km`
                          : `${activeRoute.distanceMeters} m`
                      } · ~${activeRoute.walkingMinutes} min`
                    : 'Itinéraire en cours'}
                </span>
                {activeRoute && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrintRoute}
                      title="Imprimer la fiche itinéraire au format A5 paysage (kit de bienvenue)"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-[#C99A3B]/75 bg-[#FFFDF7] hover:bg-[#FFF6DE] text-[#7A5208] text-[11px] font-bold cursor-pointer shrink-0 transition-colors"
                    >
                      <Printer className="w-3 h-3" />
                      <span className="hidden sm:inline">Imprimer A5</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadRoutePng()}
                      disabled={isDownloadingRoutePng}
                      title="Télécharger la fiche itinéraire A5 paysage en PNG (300 DPI)"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-[#21463A]/35 bg-[#EEF6F3] hover:bg-[#DFEDE8] disabled:opacity-60 text-[#1D3B31] text-[11px] font-bold cursor-pointer shrink-0 transition-colors"
                    >
                      <FileDown className="w-3 h-3" />
                      <span className="hidden sm:inline">
                        {isDownloadingRoutePng ? 'PNG…' : 'PNG A5'}
                      </span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => cancelItinerary(true)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#B82E3D] hover:bg-[#9C2331] text-white text-[11px] font-bold cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-3 h-3" />
                  <span>Annuler l’itinéraire</span>
                </button>
              </div>
            )}

            {!isEditingCanvas && routePickMode && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[92%] px-3.5 py-2 rounded-xl border shadow-lg text-xs font-bold flex items-center gap-2.5 text-white ${
                  routePickMode === 'origin'
                    ? 'bg-[#21463A] border-[#C99A3B]/70'
                    : 'bg-[#B82E3D] border-[#F3D27A]/70'
                }`}
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-[10px] font-extrabold shrink-0">
                  {routePickMode === 'origin' ? 'A' : 'B'}
                </span>
                <span>
                  Clique sur une maison, un lieu ou une rue pour définir{' '}
                  {routePickMode === 'origin' ? 'le départ' : 'l’arrivée'}
                </span>
                <button
                  type="button"
                  onClick={() => setRoutePickMode(null)}
                  className="ml-1 px-2 py-0.5 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold cursor-pointer shrink-0"
                >
                  Annuler
                </button>
              </div>
            )}

            <div
              className="w-full h-full flex items-center justify-center transition-transform duration-100 ease-out origin-center"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              <ValbrumeMapSvg
                svgRef={svgRef}
                mapData={renderedMap}
                editMode={isEditingCanvas}
                activeTool={activeTool}
                selectedEntity={isEditingCanvas ? selectedEntity : null}
                highlightedIds={highlightedIds}
                auditIssueEntityIds={isEditingCanvas ? auditIssueEntityIds : undefined}
                adminHabitationOverlay={effectiveAdminHabOverlay}
                assignedBuildingIds={canManageAdminHabitations ? assignedBuildingIds : undefined}
                isAdminHabitationInteractive={canManageAdminHabitations && !isEditingCanvas}
                myHomeBuildingId={myHomeBuildingId}
                activeRoute={activeRoute}
                routeOriginPoint={
                  routeOriginOption ? { x: routeOriginOption.x, y: routeOriginOption.y } : null
                }
                routeDestinationPoint={
                  routeDestinationOption
                    ? { x: routeDestinationOption.x, y: routeDestinationOption.y }
                    : null
                }
                routePickMode={!isEditingCanvas ? routePickMode : null}
                drawingPoints={drawingPoints}
                onSelectBuilding={(b) => {
                  if (didPanDragRef.current) return;
                  if (!isEditingCanvas && routePickMode) {
                    const isMyHome = Boolean(
                      myAssignedSubscription?.valbrumeBuildingId &&
                        b.id === myAssignedSubscription.valbrumeBuildingId
                    );
                    applyRouteOptionForRole(
                      routePickMode,
                      makeRouteOptionFromBuilding(b, isMyHome, myAssignedSubscription?.valbrumeAddress)
                    );
                    return;
                  }
                  setRoutePanelOpen(false);
                  setActiveZone(null);
                  setActiveBuilding(b);
                }}
                onSelectZone={(z) => {
                  if (didPanDragRef.current) return;
                  if (!isEditingCanvas && routePickMode) {
                    applyRouteOptionForRole(routePickMode, makeRouteOptionFromZone(z));
                    return;
                  }
                  setRoutePanelOpen(false);
                  setActiveBuilding(null);
                  setActiveZone(z);
                }}
                onPickRoutePoint={(pt) => {
                  if (didPanDragRef.current || isEditingCanvas || !routePickMode) return;
                  applyRouteOptionForRole(
                    routePickMode,
                    describeMapPointAsRouteOption(renderedMap, pt)
                  );
                }}
                onSelectEntity={handleSelectEntity}
                onCanvasClick={handleCanvasClickInEditor}
                onUpdateBuilding={(id, patch) =>
                  mutateDraft((prev) => ({
                    ...prev,
                    buildings: prev.buildings.map((b) => (b.id === id ? { ...b, ...patch } : b)),
                  }))
                }
                onUpdateDecoration={(id, patch) =>
                  mutateDraft((prev) => ({
                    ...prev,
                    decorations: prev.decorations.map((d) => (d.id === id ? { ...d, ...patch } : d)),
                  }))
                }
                onUpdateLabel={(id, patch) =>
                  mutateDraft((prev) => ({
                    ...prev,
                    labels: prev.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)),
                  }))
                }
                onUpdateStreetPoint={(streetId, ptIdx, pt) =>
                  mutateDraft((prev) => ({
                    ...prev,
                    streets: prev.streets.map((s) =>
                      s.id === streetId
                        ? { ...s, points: s.points.map((old, i) => (i === ptIdx ? pt : old)) }
                        : s
                    ),
                  }))
                }
                onInsertStreetPoint={(streetId, afterIdx, pt) =>
                  mutateDraft((prev) => ({
                    ...prev,
                    streets: prev.streets.map((s) => {
                      if (s.id !== streetId) return s;
                      const nextPts = [...s.points];
                      nextPts.splice(afterIdx + 1, 0, pt);
                      return { ...s, points: nextPts };
                    }),
                  }))
                }
                onUpdateZonePoint={(zoneId, ptIdx, pt) =>
                  mutateDraft((prev) => ({
                    ...prev,
                    zones: prev.zones.map((z) =>
                      z.id === zoneId
                        ? { ...z, points: z.points.map((old, i) => (i === ptIdx ? pt : old)) }
                        : z
                    ),
                  }))
                }
                onInsertZonePoint={(zoneId, afterIdx, pt) =>
                  mutateDraft((prev) => ({
                    ...prev,
                    zones: prev.zones.map((z) => {
                      if (z.id !== zoneId) return z;
                      const nextPts = [...z.points];
                      nextPts.splice(afterIdx + 1, 0, pt);
                      return { ...z, points: nextPts };
                    }),
                  }))
                }
              />
            </div>

            {/* Interactive Zoom & Fullscreen Controls (never part of SVG, never printed) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-3 right-3 z-20 flex flex-col gap-1 bg-white/95 border border-[#D4E0DC] rounded-xl p-1 shadow-sm"
            >
              <button
                type="button"
                onClick={() => adjustZoom(0.25)}
                className="p-2 rounded-lg text-[#21463A] hover:bg-[#EEF6F3] transition-colors cursor-pointer"
                title="Zoomer"
                aria-label="Zoomer sur le plan"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(-0.25)}
                className="p-2 rounded-lg text-[#21463A] hover:bg-[#EEF6F3] transition-colors cursor-pointer"
                title="Dézoomer"
                aria-label="Dézoomer le plan"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={resetView}
                  className="p-2 rounded-lg text-[#21463A] hover:bg-[#EEF6F3] transition-colors cursor-pointer"
                  title="Recentrer la vue"
                  aria-label="Recentrer le plan"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <div className="h-px bg-[#E5DDD0] mx-1" />
              <button
                type="button"
                onClick={toggleFullscreen}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'bg-[#21463A] text-white hover:bg-[#19362C]'
                    : 'text-[#21463A] hover:bg-[#EEF6F3]'
                }`}
                title={isFullscreen ? 'Quitter le plein écran (Échap)' : 'Afficher en plein écran'}
                aria-label={isFullscreen ? 'Quitter le plein écran' : 'Afficher le plan en plein écran'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>

            {/* Fullscreen quick action bar (exit + PDF + print) */}
            {isFullscreen && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-white/95 border border-[#D4E0DC] rounded-xl px-2.5 py-1.5 shadow-sm"
              >
                <span
                  className="text-xs font-extrabold text-[#1D3B31] px-1"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  {renderedMap.meta.title}
                </span>
                <div className="w-px h-4 bg-[#E5DDD0]" />
                <button
                  type="button"
                  onClick={handleDownloadPdfA5}
                  disabled={isExportingPdf}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#21463A] hover:bg-[#EEF6F3] cursor-pointer disabled:opacity-60"
                  title="Télécharger en PDF (A5)"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#B82E3D]" />
                  <span className="hidden sm:inline">{isExportingPdf ? 'PDF…' : 'PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintA5}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#21463A] hover:bg-[#EEF6F3] cursor-pointer"
                  title="Imprimer le plan (A5)"
                >
                  <Printer className="w-3.5 h-3.5 text-[#B82E3D]" />
                  <span className="hidden sm:inline">Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#21463A] text-white hover:bg-[#19362C] cursor-pointer"
                  title="Quitter le plein écran"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Fermer</span>
                </button>
              </div>
            )}

            {/* Floating Place Drawer inside Fullscreen Mode */}
            {isFullscreen && !isEditingCanvas && (activeBuilding || activeZone) && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-3 z-20 w-[min(360px,calc(100vw-24px))] max-h-[calc(100vh-88px)] overflow-y-auto shadow-2xl rounded-2xl"
              >
                <ValbrumePlaceDrawer
                  building={activeBuilding}
                  zone={activeZone}
                  isMyHome={activeBuildingIsMyHome}
                  myHomeAddress={activeBuildingIsMyHome ? myAssignedSubscription?.valbrumeAddress : undefined}
                  adminAssignSlot={
                    canManageAdminHabitations &&
                    activeBuilding?.category === 'habitation' &&
                    onSaveSubscription ? (
                      <ValbrumeHabitationAssignCard
                        building={activeBuilding}
                        suggestedAddress={activeBuildingSuggestedAddress}
                        assignedSubscriber={activeBuildingAssignedSub}
                        unassignedSubscribers={unassignedSubscribers}
                        onAssign={handleAssignSubscriberToBuilding}
                        onUpdateAddress={handleUpdateAssignedBuildingAddress}
                        onUnassign={handleUnassignSubscriberFromBuilding}
                        onToggleOccupied={handleToggleBuildingOccupied}
                        onUpdateResidentNumber={handleUpdateBuildingResidentNumber}
                      />
                    ) : undefined
                  }
                  onClose={() => {
                    setActiveBuilding(null);
                    setActiveZone(null);
                  }}
                  onNavigateInternal={(path) => {
                    setIsFullscreen(false);
                    handleNavigateInternal(path);
                  }}
                />
              </div>
            )}

            {/* Keyboard precision nudge hint in edit mode */}
            {isEditingCanvas && selectedEntity && (
              <div className="absolute bottom-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-white/95 border border-[#D4E0DC] text-[11px] font-semibold text-[#21463A] shadow-xs pointer-events-none flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>↑↓←→ Déplacer (1 px)</span>
                <span className="text-[#94A3B8]">·</span>
                <span>Maj : 10 px</span>
                {selectedEntity.type !== 'street' && (
                  <>
                    <span className="text-[#94A3B8]">·</span>
                    <span>R : Rapprocher de la rue</span>
                  </>
                )}
              </div>
            )}

            {/* Zoom percentage discreet badge */}
            {zoom !== 1 && (
              <div className="absolute bottom-3 right-3 z-10 px-2.5 py-1 rounded-lg bg-white/95 border border-[#D4E0DC] text-[11px] font-semibold text-[#21463A] tabular-nums pointer-events-none">
                {Math.round(zoom * 100)}%
              </div>
            )}
          </div>

          {/* Quick Landmarks Index Strip (Responsive & accessible directory below map) */}
          {!isEditingCanvas && notableLandmarks.length > 0 && (
            <div className="bg-white/95 border border-[#C99A3B]/45 rounded-2xl px-4 py-3.5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#21463A]">
                  Lieux publics et commerces à explorer
                </span>
                <span className="text-[11px] text-[#5C534A]">
                  Clique sur un lieu pour le situer sur le plan
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {myHomeBuildingId && (
                  <button
                    type="button"
                    onClick={focusOnMyHome}
                    title={myAssignedSubscription?.valbrumeAddress || 'Situer ma maison à Valbrume'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      activeBuildingIsMyHome
                        ? 'bg-[#B82E3D] text-white border-[#8E1F2C]'
                        : 'bg-[#FDF4F5] text-[#8E1F2C] border-[#E7C0C5] hover:bg-[#FCE8EB]'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5 shrink-0" />
                    <span>Ma maison</span>
                  </button>
                )}
                {notableLandmarks.map((b) => {
                  const isCurrent = activeBuilding?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setActiveZone(null);
                        setActiveBuilding(b);
                        focusOnMapCoords(b.x, b.y, 1.55);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#21463A] text-white border-[#21463A]'
                          : b.category === 'reserved'
                            ? 'bg-[#EEF6F3] text-[#21463A] border-dashed border-[#D4E0DC] hover:bg-white'
                            : 'bg-[#FAF6EE] text-[#1D3B31] border-[#DFC799] hover:border-[#B82E3D] hover:text-[#B82E3D] hover:bg-white'
                      }`}
                    >
                      {b.mapNumber && (
                        <span
                          className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-extrabold ${
                            isCurrent
                              ? 'bg-[#F3D27A] text-[#1D3B31]'
                              : 'bg-[#B82E3D] text-white'
                          }`}
                        >
                          {b.mapNumber}
                        </span>
                      )}
                      <span>{b.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Side Column: Admin Visual Editor OR Public Place Detail Sheet */}
        {isAdmin && editMode ? (
          <ValbrumeMapEditorPanel
            draftMap={draftMap}
            selectedEntity={selectedEntity}
            activeTool={activeTool}
            drawingPointsCount={drawingPoints.length}
            previewAsVisitor={previewAsVisitor}
            adminHabOverlay={effectiveAdminHabOverlay}
            onChangeAdminHabOverlay={setAdminHabOverlay}
            assignedBuildingIds={assignedBuildingIds}
            hasUnpublishedChanges={hasUnpublishedChanges}
            streetSnapMargin={streetSnapMargin}
            streetSnapAlignAngle={streetSnapAlignAngle}
            streetSnapTargetId={streetSnapTargetId}
            onChangeStreetSnapMargin={(val) => {
              setStreetSnapMargin(val);
              handleSnapSelectedToStreet({ marginPx: val });
            }}
            onChangeStreetSnapAlignAngle={(val) => {
              setStreetSnapAlignAngle(val);
              handleSnapSelectedToStreet({ alignRotation: val });
            }}
            onChangeStreetSnapTargetId={(val) => {
              setStreetSnapTargetId(val);
              handleSnapSelectedToStreet({ streetId: val });
            }}
            onSnapSelectedToStreet={() => handleSnapSelectedToStreet()}
            isSaving={isSaving}
            isPublishing={isPublishing}
            statusMessage={statusMessage}
            statusTone={statusTone}
            firebaseAdminEmail={firebaseAdminEmail}
            isSigningInGoogle={isSigningInGoogle}
            onConnectGoogleAdmin={handleConnectGoogleAdmin}
            auditIssues={auditIssues}
            onChangeTool={(tool) => {
              setActiveTool(tool);
              setDrawingPoints([]);
              if (tool !== 'select') {
                setSelectedEntity(null);
              }
            }}
            landmarkPreset={landmarkPreset}
            onChangeLandmarkPreset={setLandmarkPreset}
            onQuickPlaceCurrentTool={() => {
              handleCanvasClickInEditor({
                x: Math.round((draftMap.meta.viewBoxWidth || 1200) / 2),
                y: Math.round((draftMap.meta.viewBoxHeight || 840) / 2),
              });
            }}
            onFinishDrawing={handleFinishDrawing}
            onCancelDrawing={() => {
              setDrawingPoints([]);
              setActiveTool('select');
            }}
            onSelectEntity={handleSelectEntity}
            onUpdateMeta={(patch) =>
              mutateDraft((prev) => ({ ...prev, meta: { ...prev.meta, ...patch } }))
            }
            onUpdateBuilding={(id, patch) =>
              mutateDraft((prev) => ({
                ...prev,
                buildings: prev.buildings.map((b) => (b.id === id ? { ...b, ...patch } : b)),
              }))
            }
            onDuplicateBuilding={(id) => {
              const orig = draftMap.buildings.find((b) => b.id === id);
              if (!orig) return;
              const copy: ValbrumeBuilding = {
                ...structuredClone(orig),
                id: makePermanentId('bldg'),
                name: `${orig.name} (copie)`,
                x: Math.min(1140, orig.x + 26),
                y: Math.min(790, orig.y + 26),
                mapNumber: undefined,
              };
              mutateDraft((prev) => ({ ...prev, buildings: [...prev.buildings, copy] }));
              setSelectedEntity({ type: 'building', id: copy.id });
            }}
            onDeleteBuilding={(id) => {
              mutateDraft((prev) => ({
                ...prev,
                buildings: prev.buildings.filter((b) => b.id !== id),
              }));
              setSelectedEntity(null);
            }}
            onUpdateStreet={(id, patch) =>
              mutateDraft((prev) => ({
                ...prev,
                streets: prev.streets.map((s) => (s.id === id ? { ...s, ...patch } : s)),
              }))
            }
            onRemoveStreetLastPoint={(id) =>
              mutateDraft((prev) => ({
                ...prev,
                streets: prev.streets.map((s) =>
                  s.id === id && s.points.length > 2 ? { ...s, points: s.points.slice(0, -1) } : s
                ),
              }))
            }
            onDeleteStreet={(id) => {
              mutateDraft((prev) => ({
                ...prev,
                streets: prev.streets.filter((s) => s.id !== id),
              }));
              setSelectedEntity(null);
            }}
            onUpdateZone={(id, patch) =>
              mutateDraft((prev) => ({
                ...prev,
                zones: prev.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
              }))
            }
            onDeleteZone={(id) => {
              mutateDraft((prev) => ({
                ...prev,
                zones: prev.zones.filter((z) => z.id !== id),
              }));
              setSelectedEntity(null);
            }}
            onUpdateDecoration={(id, patch) =>
              mutateDraft((prev) => ({
                ...prev,
                decorations: prev.decorations.map((d) => (d.id === id ? { ...d, ...patch } : d)),
              }))
            }
            onDeleteDecoration={(id) => {
              mutateDraft((prev) => ({
                ...prev,
                decorations: prev.decorations.filter((d) => d.id !== id),
              }));
              setSelectedEntity(null);
            }}
            onUpdateLabel={(id, patch) =>
              mutateDraft((prev) => ({
                ...prev,
                labels: prev.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)),
              }))
            }
            onDeleteLabel={(id) => {
              mutateDraft((prev) => ({
                ...prev,
                labels: prev.labels.filter((l) => l.id !== id),
              }));
              setSelectedEntity(null);
            }}
            onTogglePreviewAsVisitor={() => {
              setPreviewAsVisitor((v) => !v);
              setActiveBuilding(null);
              setActiveZone(null);
              setActiveTool('select');
            }}
            onSaveDraft={handleSaveDraftAction}
            onPublish={handlePublishAction}
            onRevertDraft={handleRevertDraftAction}
            onExportJson={() => exportValbrumeMapJson(draftMap)}
            onImportJsonFile={handleImportJsonFile}
          />
        ) : routePanelOpen ? (
          <div className="w-full lg:w-[360px] shrink-0">
            <ValbrumeRoutePanel
              mapData={renderedMap}
              options={routeOptions}
              originKey={routeOriginKey}
              destinationKey={routeDestinationKey}
              route={activeRoute}
              myHomeBuildingId={myAssignedSubscription?.valbrumeBuildingId || null}
              myHomeAddress={myAssignedSubscription?.valbrumeAddress}
              includeAdminPrivateNames={canManageAdminHabitations}
              adminSubscribersByBuildingId={adminRouteSubscribersByBuildingId}
              pickMode={routePickMode}
              onStartPickMode={(role) => setRoutePickMode(role)}
              onCancelPickMode={() => setRoutePickMode(null)}
              onSelectCustomOption={(role, opt) => applyRouteOptionForRole(role, opt)}
              onChangeOrigin={(key) => {
                setRouteOriginKey(key);
                setRoutePickMode(null);
                if (key && routeDestinationKey && key !== routeDestinationKey) {
                  const orig = routeOptions.find((o) => o.key === key);
                  const dest = routeOptions.find((o) => o.key === routeDestinationKey);
                  if (orig && dest) {
                    const computed = computeValbrumeRoute(renderedMap, orig, dest);
                    if (computed) window.setTimeout(() => focusOnRoute(computed), 40);
                  }
                }
              }}
              onChangeDestination={(key) => {
                setRouteDestinationKey(key);
                setRoutePickMode(null);
                if (routeOriginKey && key && routeOriginKey !== key) {
                  const orig = routeOptions.find((o) => o.key === routeOriginKey);
                  const dest = routeOptions.find((o) => o.key === key);
                  if (orig && dest) {
                    const computed = computeValbrumeRoute(renderedMap, orig, dest);
                    if (computed) window.setTimeout(() => focusOnRoute(computed), 40);
                  }
                }
              }}
              onSwap={() => {
                const prevO = routeOriginKey;
                const prevD = routeDestinationKey;
                setRouteOriginKey(prevD);
                setRouteDestinationKey(prevO);
                setRoutePickMode(null);
              }}
              onClear={() => {
                setRouteNotice(null);
                cancelItinerary(false);
              }}
              onFocusRoute={() => focusOnRoute(activeRoute)}
              onPrintRoute={handlePrintRoute}
              onDownloadRoutePng={() => void handleDownloadRoutePng()}
              isDownloadingRoutePng={isDownloadingRoutePng}
              routeNotice={routeNotice}
              onDismissRouteNotice={() => setRouteNotice(null)}
              onClose={() => {
                setRouteNotice(null);
                cancelItinerary(true);
              }}
            />
          </div>
        ) : (
          (activeBuilding || activeZone) && (
            <div className="w-full lg:w-[360px] shrink-0">
              <ValbrumePlaceDrawer
                building={activeBuilding}
                zone={activeZone}
                isMyHome={activeBuildingIsMyHome}
                myHomeAddress={activeBuildingIsMyHome ? myAssignedSubscription?.valbrumeAddress : undefined}
                onSetAsRouteOrigin={() => openRouteFromActiveEntity('origin')}
                onSetAsRouteDestination={() => openRouteFromActiveEntity('destination')}
                adminAssignSlot={
                  canManageAdminHabitations &&
                  activeBuilding?.category === 'habitation' &&
                  onSaveSubscription ? (
                    <ValbrumeHabitationAssignCard
                      building={activeBuilding}
                      suggestedAddress={activeBuildingSuggestedAddress}
                      assignedSubscriber={activeBuildingAssignedSub}
                      unassignedSubscribers={unassignedSubscribers}
                      onAssign={handleAssignSubscriberToBuilding}
                      onUpdateAddress={handleUpdateAssignedBuildingAddress}
                      onUnassign={handleUnassignSubscriberFromBuilding}
                      onToggleOccupied={handleToggleBuildingOccupied}
                      onUpdateResidentNumber={handleUpdateBuildingResidentNumber}
                    />
                  ) : undefined
                }
                onClose={() => {
                  setActiveBuilding(null);
                  setActiveZone(null);
                }}
                onNavigateInternal={handleNavigateInternal}
              />
            </div>
          )
        )}
      </main>

      {!isEditingCanvas && <Footer />}
    </div>
  );
};
