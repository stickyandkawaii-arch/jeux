import React, { useRef, useState } from 'react';
import {
  Building2,
  Route,
  Trees,
  TreePine,
  Square,
  Type,
  MousePointer2,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  Upload,
  Download,
  RotateCcw,
  Save,
  Send,
  Settings,
  Layers,
  Sliders,
  Droplets,
  Clock,
  Check,
  X,
  AlertTriangle,
  CheckCircle2,
  Megaphone,
  Magnet,
  Smile,
  Cross,
} from 'lucide-react';
import type {
  ValbrumeAnnouncement,
  ValbrumeBuilding,
  ValbrumeBuildingCategory,
  ValbrumeBuildingShape,
  ValbrumeDecoration,
  ValbrumeDecorationKind,
  ValbrumeMapData,
  ValbrumeMapLabel,
  ValbrumeRoadType,
  ValbrumeSelectedEntity,
  ValbrumeStreet,
  ValbrumeZone,
  ValbrumeZoneKind,
} from '../../types/valbrumeMap';
import { VALBRUME_PALETTE } from '../../data/defaultValbrumeMap';
import type { ValbrumeCanvasTool, ValbrumeHabitationOverlayMode } from './ValbrumeMapSvg';
import type { ValbrumeAuditIssue } from '../../utils/valbrumeMapAudit';
import {
  findNearestStreetForPoint,
  getPolygonCentroid,
  getValbrumeHabitationAddresses,
  isSafeImageUrl,
  isValbrumeHabitationUsed,
} from '../../utils/valbrumeMapGeometry';

export interface ValbrumeMapEditorPanelProps {
  draftMap: ValbrumeMapData;
  selectedEntity: ValbrumeSelectedEntity;
  activeTool: ValbrumeCanvasTool;
  drawingPointsCount: number;
  previewAsVisitor: boolean;
  hasUnpublishedChanges: boolean;
  isSaving: boolean;
  isPublishing: boolean;
  statusMessage: string | null;
  statusTone?: 'success' | 'warning' | 'error';
  firebaseAdminEmail?: string | null;
  isSigningInGoogle?: boolean;
  onConnectGoogleAdmin?: () => void;
  auditIssues: ValbrumeAuditIssue[];
  onChangeTool: (tool: ValbrumeCanvasTool) => void;
  onFinishDrawing: () => void;
  onCancelDrawing: () => void;
  onSelectEntity: (entity: ValbrumeSelectedEntity) => void;
  onUpdateMeta: (patch: Partial<ValbrumeMapData['meta']>) => void;
  onUpdateBuilding: (id: string, patch: Partial<ValbrumeBuilding>) => void;
  onDuplicateBuilding: (id: string) => void;
  onDeleteBuilding: (id: string) => void;
  onUpdateStreet: (id: string, patch: Partial<ValbrumeStreet>) => void;
  onRemoveStreetLastPoint: (id: string) => void;
  onDeleteStreet: (id: string) => void;
  onUpdateZone: (id: string, patch: Partial<ValbrumeZone>) => void;
  onDeleteZone: (id: string) => void;
  onUpdateDecoration: (id: string, patch: Partial<ValbrumeDecoration>) => void;
  onDeleteDecoration: (id: string) => void;
  onUpdateLabel: (id: string, patch: Partial<ValbrumeMapLabel>) => void;
  onDeleteLabel: (id: string) => void;
  onTogglePreviewAsVisitor: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onRevertDraft: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  streetSnapMargin?: number;
  streetSnapAlignAngle?: boolean;
  streetSnapTargetId?: string;
  onChangeStreetSnapMargin?: (margin: number) => void;
  onChangeStreetSnapAlignAngle?: (align: boolean) => void;
  onChangeStreetSnapTargetId?: (streetId: string) => void;
  onSnapSelectedToStreet?: () => void;
  landmarkPreset?: 'building' | 'church';
  onChangeLandmarkPreset?: (preset: 'building' | 'church') => void;
  onQuickPlaceCurrentTool?: () => void;
  adminHabOverlay?: ValbrumeHabitationOverlayMode;
  onChangeAdminHabOverlay?: (mode: ValbrumeHabitationOverlayMode) => void;
  assignedBuildingIds?: Set<string>;
}

const COLOR_SWATCHES = [
  { label: 'Bordeaux remarquable', value: VALBRUME_PALETTE.burgundy },
  { label: 'Bordeaux profond', value: VALBRUME_PALETTE.burgundyDeep },
  { label: 'Terracotta', value: VALBRUME_PALETTE.terracotta },
  { label: 'Terracotta clair', value: VALBRUME_PALETTE.terracottaLight },
  { label: 'Terracotta soutenu', value: VALBRUME_PALETTE.terracottaWarm },
  { label: 'Terracotta brique', value: VALBRUME_PALETTE.terracottaDeep },
  { label: 'Vert sauge forêt', value: VALBRUME_PALETTE.sageForest },
  { label: 'Vert sauge jardin', value: VALBRUME_PALETTE.sageGarden },
  { label: 'Pierre place', value: VALBRUME_PALETTE.squareStone },
];

const SITE_LINK_PRESETS = [
  { label: 'Bureau de Poste', url: '/poste' },
  { label: 'Le Mail Club', url: '/mailclub' },
  { label: 'La Boutique', url: '/boutique' },
  { label: 'Jeux & Aventures', url: '/jeux' },
  { label: 'Le Blog', url: '/blog' },
];

function readFileAsDataUrl(file: File, maxBytes = 600_000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes && !file.type.startsWith('image/')) {
      reject(new Error('Fichier trop volumineux (max 600 Ko).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      // SVG files can be embedded directly if under limit
      if (file.type === 'image/svg+xml' || result.length <= maxBytes) {
        if (result.length > 740_000) {
          reject(new Error('Image trop lourde. Utilise une image plus légère ou une URL.'));
          return;
        }
        resolve(result);
        return;
      }
      // Compress large raster image to WebP/JPEG via canvas so Firestore/JSON stay light
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/webp', 0.84);
        resolve(compressed);
      };
      img.onerror = () => reject(new Error('Format d’image non pris en charge.'));
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export const ValbrumeMapEditorPanel: React.FC<ValbrumeMapEditorPanelProps> = ({
  draftMap,
  selectedEntity,
  activeTool,
  drawingPointsCount,
  previewAsVisitor,
  hasUnpublishedChanges,
  isSaving,
  isPublishing,
  statusMessage,
  statusTone = 'success',
  firebaseAdminEmail,
  isSigningInGoogle,
  onConnectGoogleAdmin,
  auditIssues,
  onChangeTool,
  onFinishDrawing,
  onCancelDrawing,
  onSelectEntity,
  onUpdateMeta,
  onUpdateBuilding,
  onDuplicateBuilding,
  onDeleteBuilding,
  onUpdateStreet,
  onRemoveStreetLastPoint,
  onDeleteStreet,
  onUpdateZone,
  onDeleteZone,
  onUpdateDecoration,
  onDeleteDecoration,
  onUpdateLabel,
  onDeleteLabel,
  onTogglePreviewAsVisitor,
  onSaveDraft,
  onPublish,
  onRevertDraft,
  onExportJson,
  onImportJsonFile,
  streetSnapMargin = 4,
  streetSnapAlignAngle = true,
  streetSnapTargetId = '',
  onChangeStreetSnapMargin,
  onChangeStreetSnapAlignAngle,
  onChangeStreetSnapTargetId,
  onSnapSelectedToStreet,
  landmarkPreset = 'building',
  onChangeLandmarkPreset,
  onQuickPlaceCurrentTool,
  adminHabOverlay = 'off',
  onChangeAdminHabOverlay,
  assignedBuildingIds,
}) => {
  const [tab, setTab] = useState<'inspector' | 'layers' | 'settings'>('inspector');
  const [layersFilter, setLayersFilter] = useState<'notable' | 'streets' | 'habitation' | 'all'>('notable');
  const [habUsageFilter, setHabUsageFilter] = useState<'all' | 'used' | 'free'>('used');
  const [layersSearch, setLayersSearch] = useState('');
  const [auditOpen, setAuditOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const coatInputRef = useRef<HTMLInputElement | null>(null);
  const buildingImgInputRef = useRef<HTMLInputElement | null>(null);

  const selectedBuilding =
    selectedEntity?.type === 'building'
      ? draftMap.buildings.find((b) => b.id === selectedEntity.id) || null
      : null;
  const selectedStreet =
    selectedEntity?.type === 'street'
      ? draftMap.streets.find((s) => s.id === selectedEntity.id) || null
      : null;
  const selectedZone =
    selectedEntity?.type === 'zone'
      ? draftMap.zones.find((z) => z.id === selectedEntity.id) || null
      : null;
  const selectedDecoration =
    selectedEntity?.type === 'decoration'
      ? draftMap.decorations.find((d) => d.id === selectedEntity.id) || null
      : null;
  const selectedLabel =
    selectedEntity?.type === 'label'
      ? draftMap.labels.find((l) => l.id === selectedEntity.id) || null
      : null;

  const isMultiPointTool =
    activeTool === 'add_street' ||
    activeTool === 'add_garden' ||
    activeTool === 'add_forest' ||
    activeTool === 'add_square';

  const handleCoatUpload = async (file: File) => {
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file, 450_000);
      onUpdateMeta({ coatOfArmsUrl: dataUrl, showCoatOfArms: true });
    } catch (err: any) {
      setUploadError(err?.message || 'Erreur lors de l’import des armoiries.');
    }
  };

  const currentAnnouncement: ValbrumeAnnouncement = draftMap.meta.announcement || {
    enabled: false,
    badgeLabel: 'Nouveau à Valbrume',
    title: '',
    dateLabel: '',
    mapNumber: '',
    address: '',
    message: '',
    buildingId: '',
  };

  const updateAnnouncement = (patch: Partial<ValbrumeAnnouncement>) => {
    onUpdateMeta({
      announcement: {
        ...currentAnnouncement,
        ...patch,
      },
    });
  };

  const fillAnnouncementFromBuilding = (b: ValbrumeBuilding, openSettingsTab = false) => {
    const addr = b.details.address || (b.residentialAddresses && b.residentialAddresses[0]) || '';
    const todayFr = new Date().toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    updateAnnouncement({
      enabled: true,
      badgeLabel: currentAnnouncement.badgeLabel || 'Nouveau à Valbrume',
      title: `Arrivée de : ${b.name}`,
      dateLabel: currentAnnouncement.dateLabel || b.details.editionNote || todayFr,
      mapNumber: b.mapNumber || '',
      address: addr,
      buildingId: b.id,
      message: currentAnnouncement.message || b.details.summary || '',
    });
    if (openSettingsTab) setTab('settings');
  };

  const handlePlaceIllustrationUpload = async (file: File) => {
    if (!selectedBuilding) return;
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file, 500_000);
      onUpdateBuilding(selectedBuilding.id, {
        details: { ...selectedBuilding.details, illustrationUrl: dataUrl },
      });
    } catch (err: any) {
      setUploadError(err?.message || 'Erreur lors de l’import de l’illustration.');
    }
  };

  const tools: {
    id: ValbrumeCanvasTool;
    label: string;
    renderIcon: (active: boolean) => React.ReactNode;
  }[] = [
    {
      id: 'select',
      label: 'Sélection',
      renderIcon: (a) => <MousePointer2 className={`w-3.5 h-3.5 ${a ? 'text-white' : ''}`} />,
    },
    {
      id: 'add_landmark',
      label: 'Remarquable',
      renderIcon: (a) => (
        <Building2 className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#7A2334]'}`} />
      ),
    },
    {
      id: 'add_habitation',
      label: 'Habitation',
      renderIcon: (a) => (
        <Building2 className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#C8785A]'}`} />
      ),
    },
    {
      id: 'add_provisional',
      label: 'Provisoire',
      renderIcon: (a) => (
        <Clock className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#475569]'}`} />
      ),
    },
    {
      id: 'add_street',
      label: 'Rue',
      renderIcon: (a) => <Route className={`w-3.5 h-3.5 ${a ? 'text-white' : ''}`} />,
    },
    {
      id: 'add_square',
      label: 'Place',
      renderIcon: (a) => (
        <Square className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#9D8B6E]'}`} />
      ),
    },
    {
      id: 'add_garden',
      label: 'Jardin',
      renderIcon: (a) => (
        <Trees className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#627E58]'}`} />
      ),
    },
    {
      id: 'add_forest',
      label: 'Forêt',
      renderIcon: (a) => (
        <TreePine className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#4F6E47]'}`} />
      ),
    },
    {
      id: 'add_tree',
      label: 'Arbre',
      renderIcon: (a) => <Trees className={`w-3.5 h-3.5 ${a ? 'text-white' : ''}`} />,
    },
    {
      id: 'add_pine',
      label: 'Sapin',
      renderIcon: (a) => (
        <TreePine className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#5D7A55]'}`} />
      ),
    },
    {
      id: 'add_fountain',
      label: 'Fontaine',
      renderIcon: (a) => (
        <Droplets className={`w-3.5 h-3.5 ${a ? 'text-white' : 'text-[#5D838A]'}`} />
      ),
    },
    {
      id: 'add_label',
      label: 'Texte',
      renderIcon: (a) => <Type className={`w-3.5 h-3.5 ${a ? 'text-white' : ''}`} />,
    },
  ];

  const errorCount = auditIssues.filter((i) => i.severity === 'error').length;
  const warningCount = auditIssues.filter((i) => i.severity === 'warning').length;

  return (
    <aside className="w-full lg:w-[370px] shrink-0 bg-[#FAF6EC] border border-[#D4C5AA] rounded-2xl shadow-lg flex flex-col max-h-[84vh] overflow-hidden text-[#2E2620]">
      {/* Top Action Bar: Save Draft / Preview / Publish */}
      <div className="p-3.5 bg-[#F2E9D7] border-b border-[#D8C9AE] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A2334]">
              Éditeur du plan
            </div>
            <div className="text-xs text-[#6B5D4F]">
              {hasUnpublishedChanges ? 'Modifications en brouillon' : 'Plan synchronisé et publié'}
            </div>
          </div>
          <button
            type="button"
            onClick={onTogglePreviewAsVisitor}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              previewAsVisitor
                ? 'bg-[#2E2620] text-[#FFFDF8] border-[#2E2620]'
                : 'bg-[#FFFDF8] text-[#4C4035] border-[#CFC0A5] hover:bg-[#EFE5D2]'
            }`}
          >
            {previewAsVisitor ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{previewAsVisitor ? 'Quitter aperçu' : 'Aperçu visiteur'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={isSaving || isPublishing}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFDF8] hover:bg-[#EFE6D5] border border-[#CBBBA0] text-xs font-bold text-[#3D332B] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Sauvegarde…' : 'Brouillon'}</span>
          </button>
          <button
            type="button"
            onClick={onPublish}
            disabled={isSaving || isPublishing}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#7A2334] hover:bg-[#611B29] text-xs font-bold text-[#FFFDF8] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isPublishing ? 'Publication…' : 'Publier'}</span>
          </button>
        </div>

        {(!firebaseAdminEmail ||
          (firebaseAdminEmail.toLowerCase().trim() !== 'stickyandkawaii@gmail.com' &&
            firebaseAdminEmail.toLowerCase().trim() !== 'gruyere59@gmail.com')) &&
          onConnectGoogleAdmin && (
            <div className="rounded-xl border border-[#E5C691] bg-[#FFF8EB] p-2.5 text-[11px] text-[#7A4B16] space-y-2">
              <div className="leading-snug">
                <strong className="font-bold">Connexion Google requise pour publier :</strong>{' '}
                {firebaseAdminEmail
                  ? `compte actuel (${firebaseAdminEmail}) non autorisé.`
                  : 'connecte ton compte Google Admin pour enregistrer sur Firestore.'}
              </div>
              <button
                type="button"
                onClick={onConnectGoogleAdmin}
                disabled={isSigningInGoogle}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#7A2334] hover:bg-[#611B29] text-[#FFFDF8] font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSigningInGoogle ? 'Connexion Google…' : 'Connecter Google Admin (Firebase)'}
              </button>
            </div>
          )}

        {statusMessage && (
          <div
            className={`text-[11px] font-medium rounded-lg px-2.5 py-1.5 border leading-snug ${
              statusTone === 'error'
                ? 'text-[#991B1B] bg-[#FEF2F2] border-[#F3BFC2]'
                : statusTone === 'warning'
                  ? 'text-[#854D0E] bg-[#FEF9C3] border-[#EAB308]/50'
                  : 'text-[#36543A] bg-[#E3EFE1] border-[#BDD3B9]'
            }`}
          >
            {statusMessage}
          </div>
        )}

        {/* Live Quality & Collision Control Bar */}
        <div
          className={`rounded-xl border px-2.5 py-2 text-[11px] ${
            auditIssues.length === 0
              ? 'bg-[#EAF3E8] border-[#C1D8BC] text-[#2F5233]'
              : 'bg-[#FEF2F2] border-[#F3BFC2] text-[#991B1B]'
          }`}
        >
          <button
            type="button"
            onClick={() => auditIssues.length > 0 && setAuditOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 font-bold">
              {auditIssues.length === 0 ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#3B7040]" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />
              )}
              {auditIssues.length === 0
                ? 'Contrôle qualité : aucune collision'
                : `${auditIssues.length} anomalie${auditIssues.length > 1 ? 's' : ''} (${errorCount} collision${errorCount > 1 ? 's' : ''}, ${warningCount} texte${warningCount > 1 ? 's' : ''})`}
            </span>
            {auditIssues.length > 0 && (
              <span className="text-[10px] underline shrink-0">
                {auditOpen ? 'Masquer' : 'Voir'}
              </span>
            )}
          </button>

          {auditOpen && auditIssues.length > 0 && (
            <ul className="mt-2 pt-2 border-t border-[#F3C5C8] space-y-1 max-h-36 overflow-y-auto">
              {auditIssues.map((issue) => (
                <li key={issue.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectEntity({ type: issue.entityType, id: issue.entityId });
                      setTab('inspector');
                    }}
                    className="w-full text-left px-2 py-1 rounded-md hover:bg-[#FEE2E2] text-[10.5px] leading-snug cursor-pointer"
                  >
                    {issue.message}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Creation Toolbar */}
      {!previewAsVisitor && (
        <div className="p-3 border-b border-[#E2D6BF] bg-[#F7F1E4]">
          <div className="grid grid-cols-4 gap-1.5">
            {tools.map((t) => {
              const isActive = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onChangeTool(t.id);
                    if (t.id !== 'select') setTab('inspector');
                  }}
                  title={t.label}
                  className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#7A2334] text-white border-[#7A2334]'
                      : 'bg-[#FFFDF8] text-[#4C4035] border-[#DBD0BA] hover:bg-[#EFE6D4]'
                  }`}
                >
                  {t.renderIcon(isActive)}
                  <span className="truncate max-w-full">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChangeTool('add_playground');
                setTab('inspector');
              }}
              className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer ${
                activeTool === 'add_playground'
                  ? 'bg-[#7A2334] text-white border-[#7A2334]'
                  : 'bg-[#FFF9ED] text-[#6B4F32] border-[#D8BFA0] hover:bg-[#F7E8CF]'
              }`}
            >
              <Smile
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeTool === 'add_playground' ? 'text-white' : 'text-[#BA544B]'
                }`}
              />
              <span className="truncate">Square de jeux</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onChangeTool('add_cemetery');
                setTab('inspector');
              }}
              className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer ${
                activeTool === 'add_cemetery'
                  ? 'bg-[#7A2334] text-white border-[#7A2334]'
                  : 'bg-[#F3F4F0] text-[#4F4942] border-[#BEB8AC] hover:bg-[#E7E5DF]'
              }`}
            >
              <Cross
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeTool === 'add_cemetery' ? 'text-white' : 'text-[#5C7357]'
                }`}
              />
              <span className="truncate">Cimetière</span>
            </button>
          </div>

          {!isMultiPointTool && activeTool !== 'select' && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-[#FDF4F5] border border-[#DFB6BE] space-y-2 text-[11px] text-[#5E1D2A]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">
                  {activeTool === 'add_landmark'
                    ? 'Ajout : Bâtiment remarquable'
                    : activeTool === 'add_habitation'
                      ? 'Ajout : Habitation'
                      : activeTool === 'add_provisional'
                        ? 'Ajout : Bâtiment provisoire'
                        : activeTool === 'add_tree'
                          ? 'Ajout : Arbre'
                          : activeTool === 'add_pine'
                            ? 'Ajout : Sapin'
                            : activeTool === 'add_fountain'
                              ? 'Ajout : Fontaine'
                              : activeTool === 'add_playground'
                                ? 'Ajout : Square de jeux (enfants)'
                                : activeTool === 'add_cemetery'
                                  ? 'Ajout : Cimetière'
                                  : 'Ajout : Texte'}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeTool('select')}
                  className="p-0.5 rounded hover:bg-[#F5DCE0] text-[#7A2334] cursor-pointer"
                  title="Quitter le mode ajout"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {activeTool === 'add_landmark' && onChangeLandmarkPreset && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeLandmarkPreset('building')}
                    className={`py-1.5 px-2 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                      landmarkPreset === 'building'
                        ? 'bg-[#7A2334] text-white border-[#7A2334]'
                        : 'bg-white text-[#5E1D2A] border-[#DEC1C7] hover:bg-[#FAF0F2]'
                    }`}
                  >
                    Bâtiment classique
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLandmarkPreset('church')}
                    className={`py-1.5 px-2 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                      landmarkPreset === 'church'
                        ? 'bg-[#7A2334] text-white border-[#7A2334]'
                        : 'bg-white text-[#5E1D2A] border-[#DEC1C7] hover:bg-[#FAF0F2]'
                    }`}
                  >
                    Église (en croix)
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] leading-snug">
                  Clique sur le plan pour le placer.
                </span>
                {onQuickPlaceCurrentTool && (
                  <button
                    type="button"
                    onClick={onQuickPlaceCurrentTool}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#7A2334] hover:bg-[#611B29] text-white font-bold text-[10.5px] cursor-pointer transition-colors"
                  >
                    Poser au centre
                  </button>
                )}
              </div>
            </div>
          )}

          {isMultiPointTool && (
            <div className="mt-2.5 p-2 rounded-xl bg-[#EEF4FF] border border-[#BFD5FA] flex items-center justify-between gap-2 text-[11px] text-[#1E40AF]">
              <span>
                Clique sur la carte ({drawingPointsCount} pt{drawingPointsCount > 1 ? 's' : ''})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onFinishDrawing}
                  disabled={activeTool === 'add_street' ? drawingPointsCount < 2 : drawingPointsCount < 3}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#2563EB] text-white font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  Valider
                </button>
                <button
                  type="button"
                  onClick={onCancelDrawing}
                  className="p-1 rounded-md bg-white text-[#475569] border border-[#CBD5E1] cursor-pointer"
                  aria-label="Annuler le tracé"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 border-b border-[#DFD3BC] bg-[#F5EEE0] text-xs font-bold">
        <button
          type="button"
          onClick={() => setTab('inspector')}
          className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            tab === 'inspector'
              ? 'border-[#7A2334] text-[#7A2334] bg-[#FAF6EC]'
              : 'border-transparent text-[#6E6052] hover:text-[#2E2620]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Élément
        </button>
        <button
          type="button"
          onClick={() => setTab('layers')}
          className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            tab === 'layers'
              ? 'border-[#7A2334] text-[#7A2334] bg-[#FAF6EC]'
              : 'border-transparent text-[#6E6052] hover:text-[#2E2620]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Lieux &amp; Rues
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            tab === 'settings'
              ? 'border-[#7A2334] text-[#7A2334] bg-[#FAF6EC]'
              : 'border-transparent text-[#6E6052] hover:text-[#2E2620]'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          Plan &amp; JSON
        </button>
      </div>

      {/* Panel Scroll Body */}
      <div className="p-4 overflow-y-auto flex-1 space-y-4 text-xs">
        {uploadError && (
          <div className="p-2.5 rounded-lg bg-[#FDF2F2] border border-[#E7B5B8] text-[#8E2430]">
            {uploadError}
          </div>
        )}

        {/* TAB 1: CONTEXTUAL INSPECTOR */}
        {tab === 'inspector' && (
          <>
            {!selectedEntity && (
              <div className="rounded-xl border border-dashed border-[#CFC0A5] bg-[#FFFDF8] p-4 text-center space-y-2 text-[#6B5D4F]">
                <p className="font-semibold text-[#3C3129]">Aucun élément sélectionné</p>
                <p className="leading-relaxed">
                  Clique sur un bâtiment, une rue, un jardin ou un arbre directement sur le plan pour le
                  déplacer (souris ou flèches du clavier), le redimensionner, le faire pivoter ou modifier sa fiche descriptive.
                </p>
              </div>
            )}

            {selectedEntity && (
              <div className="rounded-lg border border-[#D9CEBA] bg-[#FFFDF8] px-2.5 py-1.5 text-[11px] text-[#5B4F44] flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-[#2E2620]">Déplacement clavier :</span>
                <span>Flèches = 1 px · Maj = 10 px · Alt = 0,5 px</span>
              </div>
            )}

            {/* Automatic Snap-to-Street Alignment Controls (Buildings, Houses, Decorations, Labels, Zones) */}
            {selectedEntity &&
              selectedEntity.type !== 'street' &&
              onSnapSelectedToStreet &&
              draftMap.streets.length > 0 &&
              (() => {
                const anchorPoint = selectedBuilding
                  ? { x: selectedBuilding.x, y: selectedBuilding.y }
                  : selectedDecoration
                    ? { x: selectedDecoration.x, y: selectedDecoration.y }
                    : selectedLabel
                      ? { x: selectedLabel.x, y: selectedLabel.y }
                      : selectedZone
                        ? getPolygonCentroid(selectedZone.points)
                        : null;
                const nearestHit = anchorPoint
                  ? findNearestStreetForPoint(
                      anchorPoint,
                      draftMap.streets,
                      streetSnapTargetId || undefined
                    )
                  : null;
                const selectableStreets = draftMap.streets.filter((s) => s.points.length >= 2);
                const supportsAngle =
                  selectedEntity.type === 'building' || selectedEntity.type === 'label';

                return (
                  <div className="rounded-xl border border-[#D4E0DC] bg-[#F4F9F7] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-[#21463A]">
                        <Magnet className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                        <span>Rapprocher de la rue</span>
                      </div>
                      <button
                        type="button"
                        onClick={onSnapSelectedToStreet}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#21463A] hover:bg-[#19362C] text-white text-[11px] font-bold transition-colors cursor-pointer"
                        title="Rapprocher automatiquement de la rue (raccourci clavier : R)"
                      >
                        <span>Aligner (R)</span>
                      </button>
                    </div>

                    <label className="block">
                      <span className="text-[10.5px] font-semibold text-[#475569]">
                        Rue ciblée{' '}
                        {!streetSnapTargetId && nearestHit ? (
                          <span className="text-[#21463A]">
                            (détectée : {nearestHit.street.name})
                          </span>
                        ) : null}
                      </span>
                      <select
                        value={streetSnapTargetId}
                        onChange={(e) => onChangeStreetSnapTargetId?.(e.target.value)}
                        className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#CBD9D4] bg-white text-[11.5px] text-[#1E293B]"
                      >
                        <option value="">
                          Automatique — rue la plus proche
                          {nearestHit ? ` (${nearestHit.street.name})` : ''}
                        </option>
                        {selectableStreets.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#475569]">
                        <span>Écart du bord de rue (trottoir)</span>
                        <span className="font-bold text-[#21463A] tabular-nums">
                          {streetSnapMargin} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={streetSnapMargin}
                        onChange={(e) => onChangeStreetSnapMargin?.(Number(e.target.value))}
                        className="w-full accent-[#21463A]"
                      />
                    </div>

                    {supportsAngle && (
                      <label className="flex items-center gap-2 text-[11px] font-medium text-[#334155] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={streetSnapAlignAngle}
                          onChange={(e) => onChangeStreetSnapAlignAngle?.(e.target.checked)}
                          className="accent-[#21463A]"
                        />
                        <span>Aligner l’angle parallèlement à la rue</span>
                      </label>
                    )}
                  </div>
                );
              })()}

            {/* BUILDING INSPECTOR */}
            {selectedBuilding && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5DAC4]">
                  <span className="font-bold text-sm text-[#2E2620] truncate">
                    {selectedBuilding.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicateBuilding(selectedBuilding.id)}
                      className="p-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8] hover:bg-[#EFE6D5] cursor-pointer"
                      title="Dupliquer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBuilding(selectedBuilding.id)}
                      className="p-1.5 rounded-lg border border-[#E5B8BC] bg-[#FFF5F5] text-[#9B2335] hover:bg-[#FDE8E8] cursor-pointer"
                      title="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Visibility & Provisional work toggles */}
                <div className="grid grid-cols-1 gap-2">
                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#D8DDE6] bg-[#F8FAFC] cursor-pointer">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#475569]" />
                      <div>
                        <div className="font-bold text-[#1E293B]">Élément provisoire (en cours)</div>
                        <div className="text-[10.5px] text-[#64748B]">
                          Apparaît comme un logement ordinaire (sans nom ni fiche) sur le plan public et le PDF A5 en attendant
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedBuilding.isProvisional)}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          isProvisional: e.target.checked,
                          ...(e.target.checked ? { isHidden: false } : {}),
                        })
                      }
                      className="w-4 h-4 accent-[#475569]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#DFD2BC] bg-[#FFFDF8] cursor-pointer">
                    <div className="flex items-center gap-2">
                      {selectedBuilding.isHidden && !selectedBuilding.isProvisional ? (
                        <EyeOff className="w-4 h-4 text-[#92400E]" />
                      ) : (
                        <Eye className="w-4 h-4 text-[#4C6B48]" />
                      )}
                      <div>
                        <div className="font-bold text-[#2E2620]">Masquer totalement au public</div>
                        <div className="text-[10.5px] text-[#7A6C5D]">
                          Totalement invisible aux visiteurs et sur le PDF A5
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedBuilding.isHidden && !selectedBuilding.isProvisional)}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          isHidden: e.target.checked,
                          ...(e.target.checked ? { isProvisional: false } : {}),
                        })
                      }
                      className="w-4 h-4 accent-[#7A2334]"
                    />
                  </label>

                  {selectedBuilding.category !== 'habitation' && (
                    <button
                      type="button"
                      onClick={() => fillAnnouncementFromBuilding(selectedBuilding, true)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4B8BC] bg-[#FAF0F2] hover:bg-[#F3E2E5] text-[11px] font-bold text-[#7A2334] transition-colors cursor-pointer"
                    >
                      <Megaphone className="w-3.5 h-3.5" />
                      <span>Annoncer l’arrivée de ce bâtiment</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="col-span-2 block">
                    <span className="font-semibold text-[#5A4D41]">Nom complet du bâtiment / lieu</span>
                    <input
                      type="text"
                      value={selectedBuilding.name}
                      onChange={(e) => onUpdateBuilding(selectedBuilding.id, { name: e.target.value })}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                    />
                  </label>

                  <label className="col-span-2 block">
                    <span className="font-semibold text-[#5A4D41]">
                      Libellé affiché sur la carte (retour ligne autorisé)
                    </span>
                    <textarea
                      rows={2}
                      placeholder="Laisse vide pour utiliser le nom complet"
                      value={selectedBuilding.mapLabel || ''}
                      onChange={(e) => onUpdateBuilding(selectedBuilding.id, { mapLabel: e.target.value })}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">Catégorie</span>
                    <select
                      value={selectedBuilding.category}
                      onChange={(e) => {
                        const cat = e.target.value as ValbrumeBuildingCategory;
                        const isLm = cat === 'landmark' || cat === 'commerce';
                        onUpdateBuilding(selectedBuilding.id, {
                          category: cat,
                          isLandmark: isLm,
                          isClickable: isLm || cat === 'public_facility',
                          showLabelOnMap: isLm,
                          color: isLm ? VALBRUME_PALETTE.burgundy : VALBRUME_PALETTE.terracotta,
                          strokeColor: isLm
                            ? VALBRUME_PALETTE.burgundyStroke
                            : VALBRUME_PALETTE.terracottaStroke,
                        });
                      }}
                      className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                    >
                      <option value="landmark">Bâtiment remarquable</option>
                      <option value="commerce">Commerce</option>
                      <option value="habitation">Habitation (sans nom)</option>
                      <option value="public_facility">Équipement communal</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">Forme au sol</span>
                    <select
                      value={selectedBuilding.shape}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          shape: e.target.value as ValbrumeBuildingShape,
                        })
                      }
                      className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                    >
                      <option value="rect">Rectangle</option>
                      <option value="l_shape">En L</option>
                      <option value="u_shape">En U (cour)</option>
                      <option value="chamfered">Octogonal / Beffroi</option>
                      <option value="cross">Église (plan en croix)</option>
                    </select>
                  </label>
                </div>

                {/* Geometry Sliders */}
                <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF] space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      <span className="text-[10.5px] font-semibold text-[#6A5C4D]">
                        Largeur ({Math.round(selectedBuilding.width)})
                      </span>
                      <input
                        type="range"
                        min={18}
                        max={220}
                        value={selectedBuilding.width}
                        onChange={(e) =>
                          onUpdateBuilding(selectedBuilding.id, { width: Number(e.target.value) })
                        }
                        className="w-full accent-[#7A2334]"
                      />
                    </label>
                    <label>
                      <span className="text-[10.5px] font-semibold text-[#6A5C4D]">
                        Profondeur ({Math.round(selectedBuilding.height)})
                      </span>
                      <input
                        type="range"
                        min={16}
                        max={180}
                        value={selectedBuilding.height}
                        onChange={(e) =>
                          onUpdateBuilding(selectedBuilding.id, { height: Number(e.target.value) })
                        }
                        className="w-full accent-[#7A2334]"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <div className="flex justify-between text-[10.5px] font-semibold text-[#6A5C4D]">
                      <span>Rotation</span>
                      <span>{Math.round(selectedBuilding.rotation || 0)}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={selectedBuilding.rotation || 0}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, { rotation: Number(e.target.value) })
                      }
                      className="w-full accent-[#7A2334]"
                    />
                  </label>

                  {(selectedBuilding.shape === 'l_shape' || selectedBuilding.shape === 'u_shape') && (
                    <label className="block">
                      <div className="flex justify-between text-[10.5px] font-semibold text-[#6A5C4D]">
                        <span>Proportion des ailes</span>
                        <span>{Math.round((selectedBuilding.wingRatio ?? 0.46) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.3}
                        max={0.7}
                        step={0.02}
                        value={selectedBuilding.wingRatio ?? 0.46}
                        onChange={(e) =>
                          onUpdateBuilding(selectedBuilding.id, { wingRatio: Number(e.target.value) })
                        }
                        className="w-full accent-[#7A2334]"
                      />
                    </label>
                  )}

                  {/* Color Swatches */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10.5px] font-semibold text-[#6A5C4D]">Couleur</span>
                      <input
                        type="color"
                        value={selectedBuilding.color}
                        onChange={(e) => onUpdateBuilding(selectedBuilding.id, { color: e.target.value })}
                        className="w-6 h-5 rounded cursor-pointer border border-[#D4C5AA]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.value}
                          type="button"
                          title={sw.label}
                          onClick={() => onUpdateBuilding(selectedBuilding.id, { color: sw.value })}
                          className={`w-5 h-5 rounded-md border cursor-pointer ${
                            selectedBuilding.color.toLowerCase() === sw.value.toLowerCase()
                              ? 'ring-2 ring-[#2563EB] border-white'
                              : 'border-[#B9AA92]'
                          }`}
                          style={{ backgroundColor: sw.value }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Map Marker & Label Options */}
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedBuilding.isClickable}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, { isClickable: e.target.checked })
                      }
                      className="accent-[#7A2334]"
                    />
                    <span>Cliquable</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedBuilding.showLabelOnMap)}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, { showLabelOnMap: e.target.checked })
                      }
                      className="accent-[#7A2334]"
                    />
                    <span>Nom sur carte</span>
                  </label>
                  {selectedBuilding.category === 'habitation' && (
                    <>
                      <label className="col-span-2 flex items-center gap-1.5 cursor-pointer text-[#1E5643] font-semibold">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedBuilding.isOccupied)}
                          onChange={(e) =>
                            onUpdateBuilding(selectedBuilding.id, { isOccupied: e.target.checked })
                          }
                          className="accent-[#2E7D5B]"
                        />
                        <span>Maison occupée (anonyme en public)</span>
                      </label>
                      <label className="col-span-2 block">
                        <span className="text-[10.5px] text-[#6A5C4D]">
                          N° abonné(e) résident(e) anonyme
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={99999}
                          placeholder="Ex: 12 (affiché : n° 012)"
                          value={selectedBuilding.residentNumber ?? ''}
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            if (!val) {
                              onUpdateBuilding(selectedBuilding.id, { residentNumber: undefined });
                              return;
                            }
                            const n = Number.parseInt(val, 10);
                            if (Number.isFinite(n) && n >= 1) {
                              onUpdateBuilding(selectedBuilding.id, {
                                residentNumber: Math.min(99999, n),
                                isOccupied: true,
                              });
                            }
                          }}
                          className="mt-0.5 w-full px-2 py-1 rounded border border-[#D4C5AA] bg-white tabular-nums"
                        />
                      </label>
                    </>
                  )}
                  <label className="block">
                    <span className="text-[10.5px] text-[#6A5C4D]">Numéro repère</span>
                    <input
                      type="text"
                      maxLength={3}
                      placeholder="Ex: 6"
                      value={selectedBuilding.mapNumber || ''}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, { mapNumber: e.target.value })
                      }
                      className="mt-0.5 w-full px-2 py-1 rounded border border-[#D4C5AA] bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10.5px] text-[#6A5C4D]">Décalage nom Y</span>
                    <input
                      type="number"
                      value={selectedBuilding.labelOffsetY ?? -34}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          labelOffsetY: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full px-2 py-1 rounded border border-[#D4C5AA] bg-white"
                    />
                  </label>
                </div>

                {/* Place Detail Sheet & Residential Addresses Fields */}
                <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF] space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A2334]">
                    Adresses &amp; fiche du lieu
                  </div>

                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">Adresse principale</span>
                    <input
                      type="text"
                      placeholder="Ex: 8, rue des Tilleuls"
                      value={selectedBuilding.details.address || ''}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          details: { ...selectedBuilding.details, address: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">
                      Adresses résidentielles (une par ligne)
                    </span>
                    <textarea
                      rows={2}
                      placeholder={'Ex:\n10, rue des Tilleuls\n10 bis, rue des Tilleuls'}
                      value={(selectedBuilding.residentialAddresses || []).join('\n')}
                      onChange={(e) => {
                        const list = e.target.value
                          .split('\n')
                          .map((line) => line.trim())
                          .filter(Boolean);
                        onUpdateBuilding(selectedBuilding.id, {
                          residentialAddresses: list,
                          ...(selectedBuilding.category === 'habitation' && list[0]
                            ? {
                                name: `Maison — ${list[0]}`,
                                details: { ...selectedBuilding.details, address: list[0] },
                              }
                            : {}),
                        });
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">Accroche courte</span>
                    <input
                      type="text"
                      value={selectedBuilding.details.summary}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          details: { ...selectedBuilding.details, summary: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">Description détaillée</span>
                    <textarea
                      rows={3}
                      value={selectedBuilding.details.description}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          details: { ...selectedBuilding.details, description: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      <span className="font-semibold text-[#5A4D41]">Personnage</span>
                      <input
                        type="text"
                        placeholder="Ex: Léonie"
                        value={selectedBuilding.details.characterName || ''}
                        onChange={(e) =>
                          onUpdateBuilding(selectedBuilding.id, {
                            details: { ...selectedBuilding.details, characterName: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA]"
                      />
                    </label>
                    <label>
                      <span className="font-semibold text-[#5A4D41]">Commerce / Lieu</span>
                      <input
                        type="text"
                        placeholder="Ex: Boulangerie"
                        value={selectedBuilding.details.businessName || ''}
                        onChange={(e) =>
                          onUpdateBuilding(selectedBuilding.id, {
                            details: { ...selectedBuilding.details, businessName: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA]"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">Horaires / Note</span>
                    <input
                      type="text"
                      placeholder="Ex: Ouvert du mardi au dimanche"
                      value={selectedBuilding.details.openingHours || ''}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          details: { ...selectedBuilding.details, openingHours: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                  </label>

                  {/* Illustration */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#5A4D41]">Illustration associée</span>
                      <button
                        type="button"
                        onClick={() => buildingImgInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#F2E9D7] hover:bg-[#E7DAC1] text-[10.5px] font-bold cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        Importer
                      </button>
                      <input
                        ref={buildingImgInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handlePlaceIllustrationUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="https://... ou /assets/..."
                      value={selectedBuilding.details.illustrationUrl || ''}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          details: { ...selectedBuilding.details, illustrationUrl: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                  </div>

                  {/* Site Link */}
                  <div className="space-y-1.5">
                    <span className="font-semibold text-[#5A4D41] block">Lien vers une page du site</span>
                    <div className="flex flex-wrap gap-1">
                      {SITE_LINK_PRESETS.map((p) => (
                        <button
                          key={p.url}
                          type="button"
                          onClick={() =>
                            onUpdateBuilding(selectedBuilding.id, {
                              details: {
                                ...selectedBuilding.details,
                                linkUrl: p.url,
                                linkLabel: selectedBuilding.details.linkLabel || `Ouvrir ${p.label}`,
                              },
                            })
                          }
                          className="px-2 py-0.5 rounded bg-[#F2E9D7] hover:bg-[#E5D7BC] text-[10px] font-semibold cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="/poste ou https://..."
                      value={selectedBuilding.details.linkUrl || ''}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          details: { ...selectedBuilding.details, linkUrl: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                    <input
                      type="text"
                      placeholder="Texte du bouton (ex: Découvrir le lieu)"
                      value={selectedBuilding.details.linkLabel || ''}
                      onChange={(e) =>
                        onUpdateBuilding(selectedBuilding.id, {
                          details: { ...selectedBuilding.details, linkLabel: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STREET INSPECTOR */}
            {selectedStreet && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5DAC4]">
                  <span className="font-bold text-sm truncate">{selectedStreet.name}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteStreet(selectedStreet.id)}
                    className="p-1.5 rounded-lg border border-[#E5B8BC] bg-[#FFF5F5] text-[#9B2335] cursor-pointer"
                    title="Supprimer la rue"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">Nom de la rue</span>
                  <input
                    type="text"
                    value={selectedStreet.name}
                    onChange={(e) => onUpdateStreet(selectedStreet.id, { name: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className="font-semibold text-[#5A4D41]">Type de voie</span>
                    <select
                      value={selectedStreet.roadType}
                      onChange={(e) =>
                        onUpdateStreet(selectedStreet.id, {
                          roadType: e.target.value as ValbrumeRoadType,
                        })
                      }
                      className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                    >
                      <option value="main">Axe principal</option>
                      <option value="secondary">Rue secondaire</option>
                      <option value="alley">Ruelle / Chemin</option>
                      <option value="footpath">Sentier piéton</option>
                      <option value="railway">Voie ferrée</option>
                    </select>
                  </label>
                  <label>
                    <span className="font-semibold text-[#5A4D41]">
                      Largeur ({selectedStreet.width}px)
                    </span>
                    <input
                      type="range"
                      min={4}
                      max={34}
                      value={selectedStreet.width}
                      onChange={(e) =>
                        onUpdateStreet(selectedStreet.id, { width: Number(e.target.value) })
                      }
                      className="mt-2 w-full accent-[#7A2334]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedStreet.smooth !== false}
                      onChange={(e) => onUpdateStreet(selectedStreet.id, { smooth: e.target.checked })}
                      className="accent-[#7A2334]"
                    />
                    <span>Courbe</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedStreet.showLabel !== false}
                      onChange={(e) =>
                        onUpdateStreet(selectedStreet.id, { showLabel: e.target.checked })
                      }
                      className="accent-[#7A2334]"
                    />
                    <span>Nom</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedStreet.isProvisional)}
                      onChange={(e) =>
                        onUpdateStreet(selectedStreet.id, { isProvisional: e.target.checked })
                      }
                      className="accent-[#475569]"
                    />
                    <span>Provisoire</span>
                  </label>
                </div>

                <div className="p-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF] space-y-1.5">
                  <div className="text-[11px] text-[#6A5C4D]">
                    Glisse les points bleus sur la carte ou clique sur « + » pour courber la rue.
                  </div>
                  {selectedStreet.points.length > 2 && (
                    <button
                      type="button"
                      onClick={() => onRemoveStreetLastPoint(selectedStreet.id)}
                      className="px-2.5 py-1 rounded-lg border border-[#D4C5AA] bg-[#FAF6EC] hover:bg-[#EFE5D2] font-semibold cursor-pointer"
                    >
                      Retirer le dernier point ({selectedStreet.points.length} pts)
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ZONE INSPECTOR */}
            {selectedZone && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5DAC4]">
                  <span className="font-bold text-sm truncate">{selectedZone.name}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteZone(selectedZone.id)}
                    className="p-1.5 rounded-lg border border-[#E5B8BC] bg-[#FFF5F5] text-[#9B2335] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">Nom de l’espace</span>
                  <input
                    type="text"
                    value={selectedZone.name}
                    onChange={(e) => onUpdateZone(selectedZone.id, { name: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label>
                    <span className="font-semibold text-[#5A4D41]">Nature</span>
                    <select
                      value={selectedZone.kind}
                      onChange={(e) => {
                        const nextKind = e.target.value as ValbrumeZoneKind;
                        onUpdateZone(selectedZone.id, {
                          kind: nextKind,
                          ...(nextKind === 'playground'
                            ? {
                                fillColor: '#F1E2C1',
                                strokeColor: '#AE8657',
                                showLabel: true,
                              }
                            : nextKind === 'cemetery'
                              ? {
                                  fillColor: '#DFE6D7',
                                  strokeColor: '#7A7368',
                                  showLabel: true,
                                }
                              : {}),
                        });
                      }}
                      className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                    >
                      <option value="garden">Jardin</option>
                      <option value="forest">Espace forestier</option>
                      <option value="courtyard">Cour intérieure</option>
                      <option value="park">Parc arboré</option>
                      <option value="square">Place publique</option>
                      <option value="playground">Square de jeux (enfants)</option>
                      <option value="cemetery">Cimetière</option>
                      <option value="parcel">Parcelle</option>
                      <option value="water">Point d’eau</option>
                    </select>
                  </label>
                  <label>
                    <span className="font-semibold text-[#5A4D41]">Couleur</span>
                    <input
                      type="color"
                      value={selectedZone.fillColor || VALBRUME_PALETTE.sageGarden}
                      onChange={(e) => onUpdateZone(selectedZone.id, { fillColor: e.target.value })}
                      className="mt-1 w-full h-8 rounded border border-[#D4C5AA] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-3 p-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedZone.showLabel)}
                      onChange={(e) => onUpdateZone(selectedZone.id, { showLabel: e.target.checked })}
                      className="accent-[#7A2334]"
                    />
                    <span>Afficher le nom</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedZone.isHidden)}
                      onChange={(e) => onUpdateZone(selectedZone.id, { isHidden: e.target.checked })}
                      className="accent-[#7A2334]"
                    />
                    <span>Masquer</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedZone.isProvisional)}
                      onChange={(e) =>
                        onUpdateZone(selectedZone.id, { isProvisional: e.target.checked })
                      }
                      className="accent-[#475569]"
                    />
                    <span>Provisoire</span>
                  </label>
                </div>
              </div>
            )}

            {/* DECORATION INSPECTOR */}
            {selectedDecoration && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5DAC4]">
                  <span className="font-bold text-sm">
                    {selectedDecoration.kind === 'playground'
                      ? 'Square de jeux (enfants)'
                      : selectedDecoration.kind === 'cemetery'
                        ? 'Cimetière'
                        : 'Élément décoratif'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteDecoration(selectedDecoration.id)}
                    className="p-1.5 rounded-lg border border-[#E5B8BC] bg-[#FFF5F5] text-[#9B2335] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">Type</span>
                  <select
                    value={selectedDecoration.kind}
                    onChange={(e) => {
                      const nextKind = e.target.value as ValbrumeDecorationKind;
                      onUpdateDecoration(selectedDecoration.id, {
                        kind: nextKind,
                        ...(nextKind === 'playground' && !selectedDecoration.label
                          ? { label: 'Square de jeux' }
                          : nextKind === 'cemetery' && !selectedDecoration.label
                            ? { label: 'Cimetière' }
                            : {}),
                      });
                    }}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                  >
                    <option value="tree">Arbre isolé</option>
                    <option value="tree_cluster">Bosquet d’arbres</option>
                    <option value="pine">Sapin isolé</option>
                    <option value="pine_cluster">Bosquet de sapins</option>
                    <option value="fountain">Fontaine</option>
                    <option value="playground">Square de jeux (enfants)</option>
                    <option value="cemetery">Cimetière</option>
                    <option value="bench">Banc</option>
                    <option value="hedge">Haie végétale</option>
                    <option value="plaza_circle">Cercle pavé</option>
                  </select>
                </label>
                {(selectedDecoration.kind === 'playground' ||
                  selectedDecoration.kind === 'cemetery') && (
                  <label className="block">
                    <span className="font-semibold text-[#5A4D41]">
                      {selectedDecoration.kind === 'cemetery'
                        ? 'Nom affiché sous le cimetière (optionnel)'
                        : 'Nom affiché sous le square (optionnel)'}
                    </span>
                    <input
                      type="text"
                      placeholder={
                        selectedDecoration.kind === 'cemetery'
                          ? 'Ex: Cimetière de Valbrume'
                          : 'Ex: Square des Enfants'
                      }
                      value={selectedDecoration.label || ''}
                      onChange={(e) =>
                        onUpdateDecoration(selectedDecoration.id, { label: e.target.value })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">
                    Échelle ({selectedDecoration.scale.toFixed(2)})
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={2.4}
                    step={0.05}
                    value={selectedDecoration.scale}
                    onChange={(e) =>
                      onUpdateDecoration(selectedDecoration.id, { scale: Number(e.target.value) })
                    }
                    className="w-full accent-[#7A2334]"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between font-semibold text-[#5A4D41]">
                    <span>Rotation</span>
                    <span>{Math.round(selectedDecoration.rotation || 0)}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedDecoration.rotation || 0}
                    onChange={(e) =>
                      onUpdateDecoration(selectedDecoration.id, { rotation: Number(e.target.value) })
                    }
                    className="w-full accent-[#7A2334]"
                  />
                </label>
              </div>
            )}

            {/* LABEL INSPECTOR */}
            {selectedLabel && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5DAC4]">
                  <span className="font-bold text-sm">Étiquette de carte</span>
                  <button
                    type="button"
                    onClick={() => onDeleteLabel(selectedLabel.id)}
                    className="p-1.5 rounded-lg border border-[#E5B8BC] bg-[#FFF5F5] text-[#9B2335] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">Texte</span>
                  <input
                    type="text"
                    value={selectedLabel.text}
                    onChange={(e) => onUpdateLabel(selectedLabel.id, { text: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">Taille</span>
                  <select
                    value={selectedLabel.size || 'sm'}
                    onChange={(e) =>
                      onUpdateLabel(selectedLabel.id, {
                        size: e.target.value as ValbrumeMapLabel['size'],
                      })
                    }
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
                  >
                    <option value="sm">Discrète</option>
                    <option value="md">Moyenne</option>
                    <option value="lg">Grande</option>
                  </select>
                </label>
                <div className="flex flex-wrap gap-3 p-2.5 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedLabel.isHidden)}
                      onChange={(e) => onUpdateLabel(selectedLabel.id, { isHidden: e.target.checked })}
                      className="accent-[#7A2334]"
                    />
                    <span>Masquer</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedLabel.isProvisional)}
                      onChange={(e) =>
                        onUpdateLabel(selectedLabel.id, { isProvisional: e.target.checked })
                      }
                      className="accent-[#475569]"
                    />
                    <span>Provisoire</span>
                  </label>
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: LAYERS, STREETS, PROVISIONAL & RESIDENTIAL BUILDINGS */}
        {tab === 'layers' && (() => {
          const q = layersSearch.trim().toLowerCase();
          const notableCount = draftMap.buildings.filter(
            (b) => b.category !== 'habitation' || b.isProvisional || b.isHidden
          ).length;
          const habBuildings = draftMap.buildings.filter((b) => b.category === 'habitation');
          const habCount = habBuildings.length;
          const isHabOccupied = (b: ValbrumeBuilding) =>
            isValbrumeHabitationUsed(b) || Boolean(assignedBuildingIds?.has(b.id));
          const usedHabCount = habBuildings.filter(isHabOccupied).length;
          const freeHabCount = habCount - usedHabCount;
          const streetsCount = draftMap.streets.length;
          const filteredStreets = draftMap.streets.filter((st) => {
            if (!q) return true;
            return (
              st.name.toLowerCase().includes(q) ||
              st.roadType.toLowerCase().includes(q)
            );
          });
          const filtered = draftMap.buildings.filter((b) => {
            if (layersFilter === 'notable' && b.category === 'habitation' && !b.isProvisional && !b.isHidden) {
              return false;
            }
            if (layersFilter === 'habitation') {
              if (b.category !== 'habitation') return false;
              const used = isHabOccupied(b);
              if (habUsageFilter === 'used' && !used) return false;
              if (habUsageFilter === 'free' && used) return false;
            }
            if (!q) return true;
            const hay = [
              b.name,
              b.details.address,
              ...(b.residentialAddresses || []),
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase();
            return hay.includes(q);
          });

          const roadTypeLabel = (rt: ValbrumeRoadType) => {
            switch (rt) {
              case 'main':
                return 'Axe principal';
              case 'secondary':
                return 'Rue secondaire';
              case 'alley':
                return 'Ruelle';
              case 'footpath':
                return 'Sentier';
              case 'railway':
                return 'Voie ferrée';
              default:
                return rt;
            }
          };

          return (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-1 bg-[#EFE7D6] p-1 rounded-xl text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setLayersFilter('notable')}
                  className={`py-1 rounded-lg cursor-pointer ${
                    layersFilter === 'notable' ? 'bg-[#FFFDF8] text-[#7A2334] shadow-2xs' : 'text-[#6A5C4D]'
                  }`}
                >
                  Lieux ({notableCount})
                </button>
                <button
                  type="button"
                  onClick={() => setLayersFilter('streets')}
                  className={`py-1 rounded-lg cursor-pointer ${
                    layersFilter === 'streets' ? 'bg-[#FFFDF8] text-[#7A2334] shadow-2xs' : 'text-[#6A5C4D]'
                  }`}
                >
                  Rues ({streetsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setLayersFilter('habitation')}
                  className={`py-1 rounded-lg cursor-pointer ${
                    layersFilter === 'habitation' ? 'bg-[#FFFDF8] text-[#7A2334] shadow-2xs' : 'text-[#6A5C4D]'
                  }`}
                >
                  Maisons ({habCount})
                </button>
                <button
                  type="button"
                  onClick={() => setLayersFilter('all')}
                  className={`py-1 rounded-lg cursor-pointer ${
                    layersFilter === 'all' ? 'bg-[#FFFDF8] text-[#7A2334] shadow-2xs' : 'text-[#6A5C4D]'
                  }`}
                >
                  Tout ({draftMap.buildings.length})
                </button>
              </div>

              {layersFilter === 'habitation' && (
                <div className="p-2 rounded-xl bg-[#F6EFE2] border border-[#E2D6BF] space-y-2">
                  <div className="grid grid-cols-3 gap-1 bg-[#EAE0CD] p-0.5 rounded-lg text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setHabUsageFilter('used')}
                      className={`py-1 rounded-md cursor-pointer transition-colors ${
                        habUsageFilter === 'used'
                          ? 'bg-[#2E7D5B] text-white shadow-2xs'
                          : 'text-[#5A4D3E] hover:bg-white/60'
                      }`}
                    >
                      Occupées ({usedHabCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setHabUsageFilter('free')}
                      className={`py-1 rounded-md cursor-pointer transition-colors ${
                        habUsageFilter === 'free'
                          ? 'bg-[#C98A3A] text-white shadow-2xs'
                          : 'text-[#5A4D3E] hover:bg-white/60'
                      }`}
                    >
                      Libres ({freeHabCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setHabUsageFilter('all')}
                      className={`py-1 rounded-md cursor-pointer transition-colors ${
                        habUsageFilter === 'all'
                          ? 'bg-[#FFFDF8] text-[#7A2334] shadow-2xs'
                          : 'text-[#5A4D3E] hover:bg-white/60'
                      }`}
                    >
                      Toutes ({habCount})
                    </button>
                  </div>

                  {onChangeAdminHabOverlay && (
                    <div className="flex items-center justify-between gap-1.5 text-[10px]">
                      <span className="font-semibold text-[#5C4E3E]">Sur le plan :</span>
                      <div className="flex items-center gap-1">
                        {([
                          { id: 'off', label: 'Normal' },
                          { id: 'used', label: 'Occupées' },
                          { id: 'free', label: 'Libres' },
                          { id: 'both', label: 'Comparer' },
                        ] as const).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChangeAdminHabOverlay(opt.id)}
                            className={`px-1.5 py-0.5 rounded-md font-bold border transition-colors cursor-pointer ${
                              adminHabOverlay === opt.id
                                ? opt.id === 'used'
                                  ? 'bg-[#2E7D5B] text-white border-[#174B35]'
                                  : opt.id === 'free'
                                    ? 'bg-[#C98A3A] text-white border-[#7C4D12]'
                                    : opt.id === 'both'
                                      ? 'bg-[#21463A] text-white border-[#17352B]'
                                      : 'bg-[#FFFDF8] text-[#2E2620] border-[#B8A88C]'
                                : 'bg-[#FFFDF8] text-[#6A5C4D] border-[#D8CBB3] hover:bg-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <input
                type="search"
                value={layersSearch}
                onChange={(e) => setLayersSearch(e.target.value)}
                placeholder={
                  layersFilter === 'streets'
                    ? 'Rechercher une rue ou voie…'
                    : 'Filtrer par nom ou adresse…'
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FFFDF8]"
              />

              {layersFilter === 'streets' ? (
                <div className="space-y-1.5">
                  <p className="text-[10.5px] text-[#6A5C4D] px-0.5 leading-snug">
                    Nomme n’importe quelle rue ci-dessous et active l’œil pour afficher son nom directement sur le plan.
                  </p>
                  {filteredStreets.map((st) => {
                    const isSel = selectedEntity?.type === 'street' && selectedEntity.id === st.id;
                    const labelShown = st.showLabel !== false;
                    return (
                      <div
                        key={st.id}
                        className={`p-2 rounded-xl border transition-colors space-y-1.5 ${
                          isSel
                            ? 'bg-[#F3E5E7] border-[#7A2334]'
                            : 'bg-[#FFFDF8] border-[#E2D6BF]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectEntity({ type: 'street', id: st.id });
                              setTab('inspector');
                            }}
                            title="Modifier le tracé et les options de cette rue"
                            className="p-1 rounded-md bg-[#F2E9D7] text-[#6A5C4D] hover:text-[#7A2334] cursor-pointer shrink-0"
                          >
                            <Route className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="text"
                            value={st.name}
                            onChange={(e) => onUpdateStreet(st.id, { name: e.target.value })}
                            placeholder="Nom de la rue…"
                            aria-label={`Nom de la voie ${st.id}`}
                            className="min-w-0 flex-1 px-2 py-1 rounded-md border border-[#D8CAB0] bg-white text-[11.5px] font-semibold text-[#2E2620] focus:outline-none focus:border-[#7A2334]"
                          />
                          <button
                            type="button"
                            onClick={() => onUpdateStreet(st.id, { showLabel: !labelShown })}
                            title={
                              labelShown
                                ? 'Nom affiché sur le plan (cliquer pour masquer)'
                                : 'Nom masqué sur le plan (cliquer pour afficher)'
                            }
                            className={`p-1.5 rounded-md cursor-pointer shrink-0 ${
                              labelShown
                                ? 'bg-[#E5F0E3] text-[#3B6B3F]'
                                : 'bg-[#F4EFE4] text-[#8B7D6D] hover:text-[#2E2620]'
                            }`}
                          >
                            {labelShown ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-[#7D6E5F] px-0.5">
                          <span>{roadTypeLabel(st.roadType)}</span>
                          <span>{labelShown ? 'Affiché sur le plan' : 'Nom masqué'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filtered.map((b) => {
                    const isSel = selectedEntity?.type === 'building' && selectedEntity.id === b.id;
                    const isHiddenOrProv = Boolean(b.isHidden || b.isProvisional);
                    const addrList = getValbrumeHabitationAddresses(b);
                    const addrPreview = addrList[0] || '';
                    const isHab = b.category === 'habitation';
                    const isAssignedSub = isHab && Boolean(assignedBuildingIds?.has(b.id));
                    const isHabUsed = isHab && (isValbrumeHabitationUsed(b) || isAssignedSub);
                    return (
                      <div
                        key={b.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors ${
                          isSel
                            ? 'bg-[#F3E5E7] border-[#7A2334]'
                            : 'bg-[#FFFDF8] border-[#E2D6BF] hover:bg-[#F5EFE2]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectEntity({ type: 'building', id: b.id });
                            setTab('inspector');
                          }}
                          className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                        >
                          <span
                            className="w-3 h-3 rounded-xs shrink-0 border border-black/20"
                            style={{
                              backgroundColor: isHab
                                ? isHabUsed
                                  ? '#2E7D5B'
                                  : '#E7C897'
                                : b.color,
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`truncate font-semibold ${
                                  isHiddenOrProv ? 'line-through text-[#8D7D6D]' : 'text-[#2E2620]'
                                }`}
                              >
                                {b.mapNumber ? `${b.mapNumber}. ` : ''}
                                {b.name}
                              </span>
                              {b.isProvisional && (
                                <span
                                  className="px-1.5 py-0.2 rounded bg-[#E2E8F0] text-[#475569] text-[9px] font-bold uppercase shrink-0"
                                  title="Apparaît comme un logement ordinaire sur le plan public"
                                >
                                  Logement prov.
                                </span>
                              )}
                              {isHab && !b.isProvisional && (
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase shrink-0 ${
                                    isHabUsed
                                      ? 'bg-[#E1F3EB] text-[#1E5643]'
                                      : 'bg-[#F5EFE2] text-[#7D6E5F]'
                                  }`}
                                >
                                  {isAssignedSub ? 'Attribuée' : isHabUsed ? 'Occupée' : 'Libre'}
                                </span>
                              )}
                            </div>
                            {addrPreview && (
                              <div className="text-[10px] text-[#7D6E5F] truncate">
                                {addrPreview}
                                {addrList.length > 1 ? ` (+${addrList.length - 1})` : ''}
                              </div>
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBuilding(b.id, {
                              isHidden: isHiddenOrProv ? false : true,
                              isProvisional: false,
                            })
                          }
                          title={
                            b.isProvisional
                              ? 'Révéler ce lieu au public'
                              : isHiddenOrProv
                                ? 'Rendre visible au public'
                                : 'Masquer au public'
                          }
                          className={`p-1 rounded-md cursor-pointer ${
                            isHiddenOrProv
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'text-[#5C7354] hover:bg-[#EAE1CE]'
                          }`}
                        >
                          {isHiddenOrProv ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* TAB 3: ANNOUNCEMENT, MAP SETTINGS, ARMOIRIES & JSON */}
        {tab === 'settings' && (
          <div className="space-y-4">
            {/* New Building Arrival Announcement Card */}
            <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#D8BFC3] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7A2334]">
                  <Megaphone className="w-3.5 h-3.5" />
                  Annonce d’un nouveau bâtiment
                </div>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-[#2E2620]">
                  <input
                    type="checkbox"
                    checked={Boolean(currentAnnouncement.enabled)}
                    onChange={(e) => updateAnnouncement({ enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#7A2334]"
                  />
                  <span>Activer</span>
                </label>
              </div>
              <p className="text-[10.5px] text-[#6A5C4D] leading-snug">
                Affiche un avis au-dessus du plan pour annoncer l’arrivée d’un lieu avec sa date, son numéro et son adresse (jamais imprimé sur le PDF A5).
              </p>

              <label className="block">
                <span className="font-semibold text-[#5A4D41]">Associer à un bâtiment du plan (facultatif)</span>
                <select
                  value={currentAnnouncement.buildingId || ''}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) {
                      updateAnnouncement({ buildingId: '' });
                      return;
                    }
                    const found = draftMap.buildings.find((b) => b.id === id);
                    if (found) {
                      const addr =
                        found.details.address ||
                        (found.residentialAddresses && found.residentialAddresses[0]) ||
                        '';
                      const todayFr = new Date().toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      });
                      updateAnnouncement({
                        buildingId: found.id,
                        title: currentAnnouncement.title || `Arrivée de : ${found.name}`,
                        dateLabel: currentAnnouncement.dateLabel || found.details.editionNote || todayFr,
                        mapNumber: found.mapNumber || currentAnnouncement.mapNumber || '',
                        address: addr || currentAnnouncement.address || '',
                      });
                    }
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-white"
                >
                  <option value="">Aucun bâtiment relié</option>
                  {draftMap.buildings
                    .filter((b) => b.category !== 'habitation' || b.isProvisional)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.mapNumber ? `${b.mapNumber}. ` : ''}
                        {b.name}
                        {b.isProvisional ? ' (Provisoire)' : ''}
                      </option>
                    ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">Surtitre</span>
                  <input
                    type="text"
                    placeholder="Ex: Nouveau à Valbrume"
                    value={currentAnnouncement.badgeLabel || ''}
                    onChange={(e) => updateAnnouncement({ badgeLabel: e.target.value })}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">Date</span>
                  <input
                    type="text"
                    placeholder="Ex: 15 mars 2026"
                    value={currentAnnouncement.dateLabel || ''}
                    onChange={(e) => updateAnnouncement({ dateLabel: e.target.value })}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-[#5A4D41]">Titre de l’annonce</span>
                <input
                  type="text"
                  placeholder="Ex: Ouverture de l’Atelier de reliure"
                  value={currentAnnouncement.title}
                  onChange={(e) => updateAnnouncement({ title: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                />
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="font-semibold text-[#5A4D41]">N° repère</span>
                  <input
                    type="text"
                    maxLength={8}
                    placeholder="Ex: 11"
                    value={currentAnnouncement.mapNumber || ''}
                    onChange={(e) => updateAnnouncement({ mapNumber: e.target.value })}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA]"
                  />
                </label>
                <label className="col-span-2 block">
                  <span className="font-semibold text-[#5A4D41]">Adresse</span>
                  <input
                    type="text"
                    placeholder="Ex: 14, rue des Platanes"
                    value={currentAnnouncement.address || ''}
                    onChange={(e) => updateAnnouncement({ address: e.target.value })}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4C5AA]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-[#5A4D41]">Message</span>
                <textarea
                  rows={2}
                  placeholder="Texte de présentation du nouveau lieu…"
                  value={currentAnnouncement.message || ''}
                  onChange={(e) => updateAnnouncement({ message: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                />
              </label>
            </div>

            {/* Armoiries upload */}
            <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF] space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A2334]">
                Armoiries de Valbrume
              </div>
              <p className="text-[11px] text-[#6A5C4D]">
                Aucun blason provisoire n’est affiché par défaut. Importe tes véritables armoiries
                (SVG ou PNG transparent recommandé) pour les intégrer dans le cartouche et la version A5.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => coatInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7A2334] text-white font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importer mes armoiries
                </button>
                {isSafeImageUrl(draftMap.meta.coatOfArmsUrl) && (
                  <button
                    type="button"
                    onClick={() => onUpdateMeta({ coatOfArmsUrl: '' })}
                    className="px-2.5 py-1.5 rounded-lg border border-[#D4C5AA] bg-[#FAF6EC] font-semibold cursor-pointer"
                  >
                    Retirer
                  </button>
                )}
                <input
                  ref={coatInputRef}
                  type="file"
                  accept="image/svg+xml,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleCoatUpload(f);
                    e.target.value = '';
                  }}
                />
              </div>
              <input
                type="text"
                placeholder="Ou URL d’image des armoiries..."
                value={draftMap.meta.coatOfArmsUrl}
                onChange={(e) => onUpdateMeta({ coatOfArmsUrl: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
              />
            </div>

            {/* Cartouche Texts */}
            <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A2334]">
                Cartouche &amp; habillage
              </div>
              <label className="block">
                <span className="font-semibold text-[#5A4D41]">Titre du plan</span>
                <input
                  type="text"
                  value={draftMap.meta.title}
                  onChange={(e) => onUpdateMeta({ title: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#5A4D41]">Sous-titre</span>
                <input
                  type="text"
                  value={draftMap.meta.subtitle}
                  onChange={(e) => onUpdateMeta({ subtitle: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#5A4D41]">Mention municipale</span>
                <input
                  type="text"
                  value={draftMap.meta.municipalityLabel}
                  onChange={(e) => onUpdateMeta({ municipalityLabel: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4C5AA]"
                />
              </label>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftMap.meta.showGrid}
                    onChange={(e) => onUpdateMeta({ showGrid: e.target.checked })}
                    className="accent-[#7A2334]"
                  />
                  <span>Carroyage A–F</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftMap.meta.showCompass}
                    onChange={(e) => onUpdateMeta({ showCompass: e.target.checked })}
                    className="accent-[#7A2334]"
                  />
                  <span>Rose des vents</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftMap.meta.showLegend}
                    onChange={(e) => onUpdateMeta({ showLegend: e.target.checked })}
                    className="accent-[#7A2334]"
                  />
                  <span>Légende</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftMap.meta.showCoatOfArms}
                    onChange={(e) => onUpdateMeta({ showCoatOfArms: e.target.checked })}
                    className="accent-[#7A2334]"
                  />
                  <span>Armoiries</span>
                </label>
              </div>
            </div>

            {/* JSON Import / Export + Revert */}
            <div className="p-3 rounded-xl bg-[#FFFDF8] border border-[#E2D6BF] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A2334]">
                Données géographiques (JSON)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportJson}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#D4C5AA] bg-[#FAF6EC] hover:bg-[#EFE5D2] font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exporter JSON
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#D4C5AA] bg-[#FAF6EC] hover:bg-[#EFE5D2] font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importer JSON
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportJsonFile(f);
                    e.target.value = '';
                  }}
                />
              </div>

              {hasUnpublishedChanges && (
                <button
                  type="button"
                  onClick={onRevertDraft}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#E5B8BC] bg-[#FFF5F5] text-[#9B2335] hover:bg-[#FDE8E8] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Annuler le brouillon (revenir au publié)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
