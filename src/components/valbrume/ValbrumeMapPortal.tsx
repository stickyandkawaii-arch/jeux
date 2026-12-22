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
  Pencil,
  X,
  MapPin,
  Route,
  Compass,
  Eye,
  ChevronDown,
  Calendar,
  Megaphone,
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
  exportValbrumeMapJson,
  fetchAdminValbrumeMap,
  fetchPublicValbrumeMap,
  parseImportedValbrumeJson,
  printValbrumeA5Sheet,
  publishValbrumeMap,
  revertValbrumeDraft,
  saveValbrumeDraft,
} from '../../utils/valbrumeMapService';
import { getPolygonCentroid, stripHiddenValbrumeEntities } from '../../utils/valbrumeMapGeometry';
import { auditValbrumeMap } from '../../utils/valbrumeMapAudit';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { ShopTabRoute, navigateToPath } from '../../utils/appRouter';
import { ValbrumeCanvasTool, ValbrumeMapSvg } from './ValbrumeMapSvg';
import { ValbrumePlaceDrawer } from './ValbrumePlaceDrawer';
import { ValbrumeMapEditorPanel } from './ValbrumeMapEditorPanel';

export interface ValbrumeMapPortalProps {
  currentUserEmail?: string | null;
  isSubscriber?: boolean;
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

  const [liveMap, setLiveMap] = useState<ValbrumeMapData>(() =>
    stripHiddenValbrumeEntities(DEFAULT_VALBRUME_MAP)
  );
  const [draftMap, setDraftMap] = useState<ValbrumeMapData>(() => structuredClone(DEFAULT_VALBRUME_MAP));
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Admin editing state
  const [editMode, setEditMode] = useState(false);
  const [previewAsVisitor, setPreviewAsVisitor] = useState(false);
  const [activeTool, setActiveTool] = useState<ValbrumeCanvasTool>('select');
  const [selectedEntity, setSelectedEntity] = useState<ValbrumeSelectedEntity>(null);
  const [drawingPoints, setDrawingPoints] = useState<ValbrumePoint[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Public viewing state
  const [activeBuilding, setActiveBuilding] = useState<ValbrumeBuilding | null>(null);
  const [activeZone, setActiveZone] = useState<ValbrumeZone | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dismissedAnnouncementKey, setDismissedAnnouncementKey] = useState<string | null>(null);

  // Pan & Zoom Viewport state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pinchDistRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const printMenuRef = useRef<HTMLDivElement | null>(null);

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
  }, [isAdmin]);

  const isEditingCanvas = isAdmin && editMode && !previewAsVisitor;

  // Which map dataset is currently rendered on screen
  const renderedMap = useMemo(() => {
    if (isAdmin && editMode) {
      return previewAsVisitor ? stripHiddenValbrumeEntities(draftMap) : draftMap;
    }
    return liveMap;
  }, [isAdmin, editMode, previewAsVisitor, draftMap, liveMap]);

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

  // Search index built strictly from currently visible map elements (never exposes hidden/provisional places publicly)
  const searchResults = useMemo<SearchHit[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    for (const b of renderedMap.buildings) {
      if (!isEditingCanvas && (b.isHidden || b.isProvisional)) continue;
      // Only expose public notable places or addressed buildings in search
      if (!isEditingCanvas && !b.isClickable && (!b.residentialAddresses || b.residentialAddresses.length === 0)) {
        continue;
      }
      const haystack = [
        b.name,
        b.details.address,
        ...(b.residentialAddresses || []),
        b.details.summary,
        b.details.description,
        b.details.businessName,
        b.details.businessType,
        b.details.characterName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (haystack.includes(q)) {
        hits.push({
          id: b.id,
          entityType: 'building',
          title: b.name,
          subtitle:
            b.details.address ||
            (b.residentialAddresses && b.residentialAddresses[0]) ||
            b.details.businessType ||
            b.details.summary ||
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

    return hits.slice(0, 10);
  }, [renderedMap, searchQuery, isEditingCanvas]);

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

    setIsPanning(true);
    panOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panOriginRef.current) return;
    const dx = e.clientX - panOriginRef.current.x;
    const dy = e.clientY - panOriginRef.current.y;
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
      const isProv = activeTool === 'add_provisional';
      const nextNum = isLm
        ? String(
            draftMap.buildings.filter((b) => b.isLandmark && !b.isHidden && !b.isProvisional).length + 1
          )
        : undefined;
      const newBuilding: ValbrumeBuilding = {
        id,
        name: isLm
          ? 'Nouveau bâtiment remarquable'
          : isProv
            ? 'Nouveau lieu provisoire'
            : 'Habitation',
        category: isLm ? 'landmark' : isProv ? 'commerce' : 'habitation',
        shape: 'rect',
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        width: isLm || isProv ? 44 : 22,
        height: isLm || isProv ? 28 : 18,
        rotation: 0,
        color: isLm || isProv ? VALBRUME_PALETTE.burgundy : VALBRUME_PALETTE.terracotta,
        strokeColor:
          isLm || isProv ? VALBRUME_PALETTE.burgundyStroke : VALBRUME_PALETTE.terracottaStroke,
        isClickable: isLm || isProv,
        isLandmark: isLm || isProv,
        mapNumber: nextNum,
        showLabelOnMap: isLm || isProv,
        labelOffsetX: 0,
        labelOffsetY: -26,
        isHidden: false,
        isProvisional: isProv,
        details: {
          summary: isLm || isProv ? 'Description courte du lieu.' : '',
          description: '',
        },
      };
      mutateDraft((prev) => ({ ...prev, buildings: [...prev.buildings, newBuilding] }));
      setSelectedEntity({ type: 'building', id });
      setActiveTool('select');
      return;
    }

    if (activeTool === 'add_tree' || activeTool === 'add_pine' || activeTool === 'add_fountain') {
      const id = makePermanentId('deco');
      const newDeco: ValbrumeDecoration = {
        id,
        kind:
          activeTool === 'add_fountain'
            ? 'fountain'
            : activeTool === 'add_pine'
              ? 'pine_cluster'
              : 'tree_cluster',
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        scale: activeTool === 'add_fountain' ? 0.95 : 1,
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

  const handleSaveDraftAction = async () => {
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const res = await saveValbrumeDraft(draftMap);
      setDraftMap(res.draft);
      setHasUnpublishedChanges(res.hasUnpublishedChanges);
      setStatusMessage('Brouillon enregistré en sécurité.');
    } catch (err: any) {
      setStatusMessage(err?.message || 'Erreur lors de la sauvegarde du brouillon.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublishAction = async () => {
    setIsPublishing(true);
    setStatusMessage(null);
    try {
      const res = await publishValbrumeMap(draftMap);
      setLiveMap(stripHiddenValbrumeEntities(res.live));
      setDraftMap(res.draft);
      setHasUnpublishedChanges(false);
      setStatusMessage('Plan publié et visible par les visiteurs.');
    } catch (err: any) {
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
      setStatusMessage('Brouillon réinitialisé sur la version publiée.');
    } catch (err: any) {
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
      setStatusMessage(
        `JSON importé dans le brouillon (${imported.buildings.length} bâtiments, ${imported.streets.length} rues).`
      );
    } catch (err: any) {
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

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E4] text-[#2E2620] font-sans">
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

      {/* Municipal Editorial Subheader & Controls */}
      <div className="border-b border-[#DACBB0] bg-[#FAF6EC]/95 backdrop-blur-xs sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Title & Context */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#7A2334] text-[#FAF6EC] flex items-center justify-center shrink-0 shadow-xs">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  className="text-lg sm:text-xl font-extrabold text-[#2E2620] truncate"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  Plan de {renderedMap.meta.title}
                </h1>
                {isAdmin && editMode && previewAsVisitor && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2E2620] text-[#FFFDF8] text-[10px] font-bold uppercase tracking-wider">
                    <Eye className="w-3 h-3" />
                    Aperçu visiteur
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B5D4F] truncate">
                {renderedMap.meta.subtitle} · Clique sur les bâtiments remarquables pour ouvrir leur fiche
              </p>
            </div>
          </div>

          {/* Search, A5 Printable Export, Admin Edit Toggle */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#7C6E60] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-[#D4C5AA] bg-[#FFFDF8] text-xs sm:text-sm text-[#2E2620] placeholder:text-[#968778] focus:outline-none focus:border-[#7A2334]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#857564] hover:text-[#2E2620] cursor-pointer"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#FFFDF8] border border-[#D4C5AA] rounded-xl shadow-xl overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-[#7D6E5F]">
                      Aucun lieu trouvé pour « {searchQuery} ».
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EFE6D4] max-h-64 overflow-y-auto">
                      {searchResults.map((hit) => (
                        <li key={`${hit.entityType}-${hit.id}`}>
                          <button
                            type="button"
                            onClick={() => handleSelectSearchHit(hit)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#F5EFE2] flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            {hit.entityType === 'street' ? (
                              <Route className="w-4 h-4 text-[#857564] shrink-0" />
                            ) : (
                              <MapPin className="w-4 h-4 text-[#7A2334] shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#2E2620] truncate">
                                {hit.mapNumber ? `${hit.mapNumber}. ` : ''}
                                {hit.title}
                              </div>
                              <div className="text-[11px] text-[#786A5C] truncate">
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

            {/* Printable A5 Export Menu */}
            <div ref={printMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setPrintMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBBBA0] bg-[#FFFDF8] hover:bg-[#EFE6D5] text-xs font-bold text-[#3C3129] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#7A2334]" />
                <span className="hidden md:inline">Version A5</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#847668]" />
              </button>

              {printMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 bg-[#FFFDF8] border border-[#D4C5AA] rounded-xl shadow-xl p-1.5 z-50">
                  <button
                    type="button"
                    onClick={handleDownloadPdfA5}
                    disabled={isExportingPdf}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#F4ECDC] flex items-start gap-2.5 cursor-pointer disabled:opacity-60"
                  >
                    <FileDown className="w-4 h-4 text-[#7A2334] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-[#2E2620]">
                        {isExportingPdf ? 'Génération du PDF…' : 'Télécharger en PDF (A5)'}
                      </div>
                      <div className="text-[10.5px] text-[#786A5C]">
                        Document PDF haute définition 210 × 148 mm
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintA5}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[#F4ECDC] flex items-start gap-2.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-[#7A2334] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-[#2E2620]">Imprimer le plan (A5)</div>
                      <div className="text-[10.5px] text-[#786A5C]">
                        Plan propre sans boutons, format A5 paysage
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Admin Visual Editor Toggle (Existing site admin auth only) */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  const next = !editMode;
                  setEditMode(next);
                  setPreviewAsVisitor(false);
                  setActiveTool('select');
                  setDrawingPoints([]);
                  setActiveBuilding(null);
                  setActiveZone(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  editMode
                    ? 'bg-[#2E2620] text-[#FFFDF8] hover:bg-[#443931]'
                    : 'bg-[#7A2334] text-[#FFFDF8] hover:bg-[#611B29]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{editMode ? 'Fermer l’éditeur' : 'Éditer le plan'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Workspace: Interactive Map Stage + Place Sheet / Admin Panel */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row gap-4 items-start">
        {/* Interactive Vector Map Stage */}
        <section className="flex-1 w-full min-w-0 flex flex-col gap-3">
          {/* Optional Municipal Announcement Card for a New Building */}
          {(() => {
            const ann = renderedMap.meta.announcement;
            if (!ann || !ann.enabled || (!ann.title?.trim() && !ann.message?.trim())) return null;
            const annKey = `${ann.title}|${ann.dateLabel || ''}|${ann.mapNumber || ''}|${ann.address || ''}|${ann.message || ''}`;
            if (dismissedAnnouncementKey === annKey && !isEditingCanvas) return null;

            const linkedBuilding = ann.buildingId
              ? renderedMap.buildings.find(
                  (b) => b.id === ann.buildingId && !b.isHidden && !b.isProvisional
                ) || null
              : null;

            return (
              <div className="bg-[#FFFDF8] border border-[#D8C5A8] border-l-4 border-l-[#7A2334] rounded-2xl px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-extrabold uppercase tracking-[0.12em] text-[#7A2334]">
                      <Megaphone className="w-3.5 h-3.5 shrink-0" />
                      {ann.badgeLabel || 'Nouveau à Valbrume'}
                    </span>

                    {ann.mapNumber && (
                      <span className="inline-flex items-center gap-1 font-bold text-[#7A2334]">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#7A2334] text-[#FFFDF8] text-[9.5px] font-extrabold">
                          {ann.mapNumber}
                        </span>
                        <span>Repère n° {ann.mapNumber}</span>
                      </span>
                    )}

                    {ann.dateLabel && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#5E5043]">
                        <Calendar className="w-3.5 h-3.5 text-[#8A7662] shrink-0" />
                        <span>{ann.dateLabel}</span>
                      </span>
                    )}

                    {ann.address && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#5E5043]">
                        <MapPin className="w-3.5 h-3.5 text-[#8A7662] shrink-0" />
                        <span>{ann.address}</span>
                      </span>
                    )}
                  </div>

                  {ann.title && (
                    <h2
                      className="text-sm sm:text-[15px] font-extrabold text-[#2E2620] leading-snug"
                      style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                    >
                      {ann.title}
                    </h2>
                  )}

                  {ann.message && (
                    <p className="text-xs text-[#5A4D41] leading-relaxed whitespace-pre-line">
                      {ann.message}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  {linkedBuilding && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveZone(null);
                        setActiveBuilding(linkedBuilding);
                        focusOnMapCoords(linkedBuilding.x, linkedBuilding.y, 1.75);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7A2334] hover:bg-[#611B29] text-[#FFFDF8] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Voir sur le plan</span>
                    </button>
                  )}

                  {!isEditingCanvas && (
                    <button
                      type="button"
                      onClick={() => setDismissedAnnouncementKey(annKey)}
                      className="p-1.5 rounded-lg text-[#8A7A6B] hover:bg-[#EFE6D4] hover:text-[#2E2620] transition-colors cursor-pointer"
                      title="Fermer l’annonce"
                      aria-label="Fermer l’annonce"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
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
                : 'relative w-full aspect-[1200/848] min-h-[340px] sm:min-h-[480px] max-h-[78vh] rounded-2xl border border-[#CFC0A5] bg-[#F6F1E5] shadow-md'
            } overflow-hidden touch-none ${
              isPanning ? 'cursor-grabbing' : isEditingCanvas && activeTool !== 'select' ? 'cursor-crosshair' : 'cursor-grab'
            }`}
          >
            {isLoading && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#F6F1E5]/75 text-xs font-semibold text-[#6D5F50]">
                Chargement du plan de Valbrume…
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
                drawingPoints={drawingPoints}
                onSelectBuilding={(b) => {
                  setActiveZone(null);
                  setActiveBuilding(b);
                }}
                onSelectZone={(z) => {
                  setActiveBuilding(null);
                  setActiveZone(z);
                }}
                onSelectEntity={setSelectedEntity}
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
              className="absolute top-3 right-3 z-20 flex flex-col gap-1 bg-[#FAF6EC]/95 border border-[#CFC0A5] rounded-xl p-1 shadow-sm"
            >
              <button
                type="button"
                onClick={() => adjustZoom(0.25)}
                className="p-2 rounded-lg text-[#4C4035] hover:bg-[#EBE1CE] transition-colors cursor-pointer"
                title="Zoomer"
                aria-label="Zoomer sur le plan"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(-0.25)}
                className="p-2 rounded-lg text-[#4C4035] hover:bg-[#EBE1CE] transition-colors cursor-pointer"
                title="Dézoomer"
                aria-label="Dézoomer le plan"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={resetView}
                  className="p-2 rounded-lg text-[#4C4035] hover:bg-[#EBE1CE] transition-colors cursor-pointer"
                  title="Recentrer la vue"
                  aria-label="Recentrer le plan"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <div className="h-px bg-[#DFD2BC] mx-1" />
              <button
                type="button"
                onClick={toggleFullscreen}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'bg-[#7A2334] text-[#FFFDF8] hover:bg-[#611B29]'
                    : 'text-[#4C4035] hover:bg-[#EBE1CE]'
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
                className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-[#FAF6EC]/95 border border-[#CFC0A5] rounded-xl px-2.5 py-1.5 shadow-sm"
              >
                <span
                  className="text-xs font-extrabold text-[#2E2620] px-1"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  {renderedMap.meta.title}
                </span>
                <div className="w-px h-4 bg-[#DFD2BC]" />
                <button
                  type="button"
                  onClick={handleDownloadPdfA5}
                  disabled={isExportingPdf}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#3C3129] hover:bg-[#EBE1CE] cursor-pointer disabled:opacity-60"
                  title="Télécharger en PDF (A5)"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#7A2334]" />
                  <span className="hidden sm:inline">{isExportingPdf ? 'PDF…' : 'PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintA5}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#3C3129] hover:bg-[#EBE1CE] cursor-pointer"
                  title="Imprimer le plan (A5)"
                >
                  <Printer className="w-3.5 h-3.5 text-[#7A2334]" />
                  <span className="hidden sm:inline">Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#2E2620] text-[#FFFDF8] hover:bg-[#443931] cursor-pointer"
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

            {/* Zoom percentage discreet badge */}
            {zoom !== 1 && (
              <div className="absolute bottom-3 right-3 z-10 px-2.5 py-1 rounded-lg bg-[#FAF6EC]/90 border border-[#D4C5AA] text-[11px] font-semibold text-[#5F5347] tabular-nums pointer-events-none">
                {Math.round(zoom * 100)}%
              </div>
            )}
          </div>

          {/* Quick Landmarks Index Strip (Responsive & accessible directory below map) */}
          {!isEditingCanvas && notableLandmarks.length > 0 && (
            <div className="bg-[#FAF6EC] border border-[#DACBB0] rounded-2xl px-4 py-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A2334]">
                  Lieux remarquables à explorer
                </span>
                <span className="text-[11px] text-[#7E7061]">
                  Clique sur un lieu pour le situer sur le plan
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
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
                          ? 'bg-[#7A2334] text-[#FFFDF8] border-[#7A2334]'
                          : b.category === 'reserved'
                            ? 'bg-[#F3E9D6] text-[#7A5444] border-dashed border-[#BFA48B] hover:bg-[#EAE0CC]'
                            : 'bg-[#FFFDF8] text-[#3B312A] border-[#D7C8AE] hover:border-[#7A2334] hover:text-[#7A2334]'
                      }`}
                    >
                      {b.mapNumber && (
                        <span
                          className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-extrabold ${
                            isCurrent
                              ? 'bg-[#FFFDF8] text-[#7A2334]'
                              : 'bg-[#7A2334] text-[#FFFDF8]'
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
            hasUnpublishedChanges={hasUnpublishedChanges}
            isSaving={isSaving}
            isPublishing={isPublishing}
            statusMessage={statusMessage}
            auditIssues={auditIssues}
            onChangeTool={(tool) => {
              setActiveTool(tool);
              setDrawingPoints([]);
            }}
            onFinishDrawing={handleFinishDrawing}
            onCancelDrawing={() => {
              setDrawingPoints([]);
              setActiveTool('select');
            }}
            onSelectEntity={setSelectedEntity}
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
        ) : (
          (activeBuilding || activeZone) && (
            <div className="w-full lg:w-[360px] shrink-0">
              <ValbrumePlaceDrawer
                building={activeBuilding}
                zone={activeZone}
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
    </div>
  );
};
