import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Gamepad2,
  Gift,
  Mail,
  Monitor,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import type {
  MailClubDigitalPerk,
  MailClubMemberEditionEntry,
} from '../../types';
import {
  downloadDigitalPerkFile,
  fetchMyMailClubEditions,
} from '../../utils/mailClubEditionsClient';
import {
  DIGITAL_PERK_CATEGORY_ORDER,
  DIGITAL_PERK_TYPE_META,
  isPerkNew,
} from '../../utils/mailClubEditionRules';
import type { AccountPreviewMode } from '../../utils/passportStampsClient';

interface MyMailClubEditionsSectionProps {
  userKey: string;
  previewMode?: AccountPreviewMode;
  embedded?: boolean;
  onNavigateInternal?: (path: string) => void;
  onScrollToStamps?: () => void;
  onOpenArchives?: () => void;
  onOpenArchiveReward?: (rewardId: string) => void;
}

function getSafePerkUrl(raw?: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function formatFormulaBadges(formulas: Array<'voyageur' | 'resident'>): string[] {
  const labels: string[] = [];
  if (formulas.includes('resident')) labels.push('Résident');
  if (formulas.includes('voyageur')) labels.push('Voyageur');
  return labels;
}

function formatModeLabel(modes: Array<'recurring' | 'pack_3m' | 'single'>): string {
  if (modes.includes('recurring')) return 'Abonnement';
  if (modes.includes('pack_3m')) return 'Pack 3 mois';
  if (modes.includes('single')) return 'Achat à l’unité';
  return '';
}

export const MyMailClubEditionsSection: React.FC<MyMailClubEditionsSectionProps> = ({
  userKey,
  previewMode = 'actual',
  embedded = false,
  onNavigateInternal,
  onScrollToStamps,
  onOpenArchives,
  onOpenArchiveReward,
}) => {
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [editions, setEditions] = useState<MailClubMemberEditionEntry[]>([]);
  const [expandedMonthKey, setExpandedMonthKey] = useState<string | null>(null);
  const [busyFileKey, setBusyFileKey] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string>('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFileError('');
    const effectiveMode: AccountPreviewMode =
      previewMode === 'non_subscriber' ||
      previewMode === 'voyageur' ||
      previewMode === 'resident'
        ? previewMode
        : 'actual';
    fetchMyMailClubEditions(effectiveMode).then((res) => {
      if (!active) return;
      setHasAccess(res.hasAccess);
      setEditions(res.editions);
      if (res.editions.length > 0) {
        const sorted = [...res.editions].sort((a, b) =>
          b.monthKey.localeCompare(a.monthKey)
        );
        setExpandedMonthKey(sorted[0].monthKey);
      } else {
        setExpandedMonthKey(null);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [userKey, previewMode]);

  const groupedByYear = useMemo(() => {
    const sorted = [...editions].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    const map = new Map<number, MailClubMemberEditionEntry[]>();
    for (const ed of sorted) {
      const y = ed.year || Number(ed.monthKey.slice(0, 4)) || 2027;
      if (!map.has(y)) map.set(y, []);
      map.get(y)!.push(ed);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [editions]);

  const handleOpenFile = async (
    perk: MailClubDigitalPerk,
    file: MailClubDigitalPerk['files'][number],
    inline: boolean
  ) => {
    const key = `${perk.id}:${file.id}:${inline ? 'v' : 'd'}`;
    setBusyFileKey(key);
    setFileError('');
    try {
      await downloadDigitalPerkFile(perk.id, file.id, file.fileName, inline);
    } catch (err: any) {
      setFileError(err?.message || 'Impossible d’ouvrir ce fichier.');
    } finally {
      setBusyFileKey(null);
    }
  };

  if (loading) {
    return embedded ? (
      <div className="py-8 text-center text-sm text-[#5C534A]">
        Chargement de tes éditions…
      </div>
    ) : null;
  }
  if (!hasAccess || editions.length === 0) {
    return embedded ? (
      <div className="rounded-xl border border-dashed border-[#D4E0DC] bg-white px-4 py-7 text-center space-y-1.5">
        <p className="text-[15px] font-semibold text-[#21463A]">
          Aucune édition ouverte pour le moment.
        </p>
        <p className="text-sm text-[#5C534A] leading-relaxed">
          Tes éditions apparaissent ici dès le 1er de chaque mois concerné.
        </p>
      </div>
    ) : null;
  }

  return (
    <div
      id="mes-editions-mail-club"
      className={
        embedded
          ? 'space-y-4 min-w-0 max-w-full'
          : 'rounded-[24px] bg-white border border-[#D4E0DC] p-4 sm:p-6 space-y-5 min-w-0 max-w-full'
      }
    >
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DC] pb-3">
          <div className="space-y-0.5">
            <h3 className="font-editorial text-xl font-semibold text-[#21463A] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#B82E3D]" />
              <span>Mes éditions du Mail Club</span>
            </h3>
            <p className="text-[11px] sm:text-xs text-[#6E655B]">
              Retrouve tous les courriers, téléchargements et activités associés à tes éditions acquises.
            </p>
          </div>
        </div>
      )}

      {fileError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-[#B82E3D]">
          {fileError}
        </div>
      )}

      <div className="space-y-5">
        {groupedByYear.map(([year, yearEditions]) => (
          <div key={year} className="space-y-2.5">
            <h4 className="text-sm font-extrabold uppercase tracking-[0.06em] text-[#5C534A]">
              {year}
            </h4>

            <div className="space-y-3">
              {yearEditions.map((ed) => {
                const isExpanded = expandedMonthKey === ed.monthKey;
                const formulaBadges = formatFormulaBadges(ed.acquiredFormulas);
                const modeLabel = formatModeLabel(ed.purchaseModes);
                const perksCount = ed.perks?.length || 0;

                // Group perks by the 6 official categories; hide empty ones
                const categorizedPerks = DIGITAL_PERK_CATEGORY_ORDER.map((cat) => ({
                  ...cat,
                  items: (ed.perks || []).filter((p) => p.category === cat.id),
                })).filter((g) => g.items.length > 0);

                return (
                  <article
                    key={ed.monthKey}
                    className={`rounded-2xl border overflow-hidden transition-colors bg-white shadow-xs ${
                      isExpanded
                        ? 'border-[#D4E0DC]'
                        : 'border-[#D4E0DC] hover:border-[#21463A]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMonthKey(isExpanded ? null : ed.monthKey)
                      }
                      className="w-full text-left p-4 flex items-center gap-3.5 cursor-pointer"
                    >
                      {ed.coverImageUrl ? (
                        <img
                          src={ed.coverImageUrl}
                          alt={ed.monthLabel}
                          className="w-14 h-14 rounded-xl object-cover border border-[#D4E0DC] shrink-0 shadow-xs"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] flex flex-col items-center justify-center shrink-0">
                          <Mail className="w-5 h-5 text-[#21463A]" />
                          <span className="font-postal-mono text-[11px] font-bold text-[#B82E3D] uppercase mt-0.5">
                            {ed.monthLabel.slice(0, 3)}
                          </span>
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-editorial text-lg font-bold text-[#1E1B18] leading-tight">
                            {ed.monthLabel}
                          </span>
                          {ed.hasNewPerk && (
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#B82E3D] text-white">
                              Nouveau
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-[#5C534A] truncate">
                          {ed.themeTitle || `Courrier de ${ed.monthLabel}`}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {formulaBadges.map((badge) => (
                            <span
                              key={badge}
                              className="text-xs font-bold text-[#21463A] bg-[#EEF6F3] border border-[#D4E0DC] rounded-full px-2.5 py-0.5"
                            >
                              {badge}
                            </span>
                          ))}
                          {modeLabel && (
                            <span className="text-xs font-medium text-[#5C534A] bg-[#FAF6EE] border border-[#D4E0DC] rounded-full px-2.5 py-0.5">
                              {modeLabel}
                            </span>
                          )}
                          {perksCount > 0 && (
                            <span className="text-xs font-semibold text-[#B82E3D] bg-[#FAF6EE] border border-[#B82E3D] rounded-full px-2.5 py-0.5">
                              {perksCount} bonus
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 w-9 h-9 rounded-full bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center text-[#21463A]">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-[#D4E0DC] bg-white p-4 space-y-4">
                        {categorizedPerks.length === 0 ? (
                          <div className="inline-flex items-center gap-2 rounded-full bg-[#EEF6F3] border border-[#D4E0DC] px-3.5 py-2 text-sm font-medium text-[#5C534A]">
                            <Sparkles className="w-4 h-4 text-[#B82E3D] shrink-0" />
                            <span>Bonus numériques à venir</span>
                          </div>
                        ) : (
                          categorizedPerks.map((group) => (
                            <div key={group.id} className="space-y-2.5">
                              <h5 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#21463A] flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-[#B82E3D]" />
                                <span>{group.label}</span>
                              </h5>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {group.items.map((perk) => {
                                  const typeMeta = DIGITAL_PERK_TYPE_META[perk.type];
                                  const safeLink = getSafePerkUrl(perk.linkUrl);
                                  const isNew = isPerkNew(perk);
                                  const isDesktopWallpaper = perk.type === 'wallpaper_desktop';
                                  const isMobileWallpaper = perk.type === 'wallpaper_mobile';

                                  return (
                                    <div
                                      key={perk.id}
                                      className="rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] p-3.5 flex flex-col justify-between gap-3"
                                    >
                                      <div className="space-y-2">
                                        {perk.previewImageUrl && (
                                          <div
                                            className={`overflow-hidden rounded-lg border border-[#D4E0DC] bg-white ${
                                              isMobileWallpaper
                                                ? 'aspect-[9/14] max-h-56 mx-auto w-auto'
                                                : isDesktopWallpaper
                                                ? 'aspect-[16/10] w-full'
                                                : 'aspect-[4/3] w-full'
                                            }`}
                                          >
                                            <img
                                              src={perk.previewImageUrl}
                                              alt={perk.title}
                                              className="w-full h-full object-cover"
                                              loading="lazy"
                                            />
                                          </div>
                                        )}

                                        <div className="space-y-1">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            {isDesktopWallpaper && (
                                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#21463A]">
                                                <Monitor className="w-3.5 h-3.5" /> Ordinateur
                                              </span>
                                            )}
                                            {isMobileWallpaper && (
                                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#21463A]">
                                                <Smartphone className="w-3.5 h-3.5" /> Smartphone
                                              </span>
                                            )}
                                            {isNew && (
                                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#B82E3D] text-white">
                                                Nouveau
                                              </span>
                                            )}
                                          </div>

                                          <p className="text-[15px] font-bold text-[#1E1B18] leading-snug">
                                            {perk.title}
                                          </p>
                                          {perk.description && (
                                            <p className="text-sm text-[#5C534A] leading-relaxed">
                                              {perk.description}
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        {perk.files?.map((file) => {
                                          const isPdfOrImage =
                                            file.mimeType === 'application/pdf' ||
                                            file.mimeType.startsWith('image/');
                                          const dlKey = `${perk.id}:${file.id}:d`;
                                          const viewKey = `${perk.id}:${file.id}:v`;
                                          return (
                                            <React.Fragment key={file.id}>
                                              <button
                                                type="button"
                                                disabled={busyFileKey === dlKey}
                                                onClick={() => handleOpenFile(perk, file, false)}
                                                className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                              >
                                                <Download className="w-3.5 h-3.5" />
                                                <span>
                                                  {perk.files.length > 1
                                                    ? file.fileName
                                                    : typeMeta?.actionLabel || 'Télécharger'}
                                                </span>
                                              </button>
                                              {isPdfOrImage && (
                                                <button
                                                  type="button"
                                                  disabled={busyFileKey === viewKey}
                                                  onClick={() => handleOpenFile(perk, file, true)}
                                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D4E0DC] hover:bg-[#F4F9F7] text-[#21463A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                                >
                                                  <Eye className="w-3.5 h-3.5" />
                                                  <span>Consulter</span>
                                                </button>
                                              )}
                                            </React.Fragment>
                                          );
                                        })}

                                        {safeLink && (
                                          safeLink.startsWith('/') ? (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (onNavigateInternal) {
                                                  onNavigateInternal(safeLink);
                                                } else {
                                                  window.location.href = safeLink;
                                                }
                                              }}
                                              className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                            >
                                              <span>
                                                {perk.linkLabel || typeMeta?.actionLabel || 'Découvrir'}
                                              </span>
                                              <ArrowRight className="w-3.5 h-3.5" />
                                            </button>
                                          ) : (
                                            <a
                                              href={safeLink}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold inline-flex items-center gap-1.5"
                                            >
                                              <span>
                                                {perk.linkLabel || typeMeta?.actionLabel || 'Découvrir'}
                                              </span>
                                              <ExternalLink className="w-3.5 h-3.5" />
                                            </a>
                                          )
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))
                        )}

                        {/* LINKS TO EXISTING ACTIVITIES / STAMPS / ARCHIVES */}
                        {ed.activityLinks && ed.activityLinks.length > 0 && (
                          <div className="border-t border-[#D4E0DC] pt-3.5 space-y-2.5">
                            <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C534A]">
                              Accès liés
                            </p>
                            <div className="grid grid-cols-1 gap-2">
                              {ed.activityLinks.map((act) => {
                                const icon =
                                  act.kind === 'archive' ? (
                                    <FileText className="w-4 h-4 text-[#B82E3D]" />
                                  ) : act.kind === 'stamp' ? (
                                    <Gift className="w-4 h-4 text-[#21463A]" />
                                  ) : (
                                    <Gamepad2 className="w-4 h-4 text-[#21463A]" />
                                  );
                                return (
                                  <button
                                    key={act.id}
                                    type="button"
                                    onClick={() => {
                                      if (act.kind === 'archive') {
                                        if (onOpenArchiveReward) {
                                          onOpenArchiveReward(act.id);
                                          return;
                                        }
                                        if (onOpenArchives) {
                                          onOpenArchives();
                                          return;
                                        }
                                      }
                                      const safe = getSafePerkUrl(act.url);
                                      if (act.kind === 'stamp' && (!safe || safe === '#compte-tampons')) {
                                        if (onScrollToStamps) onScrollToStamps();
                                        return;
                                      }
                                      if (!safe) return;
                                      if (safe.startsWith('#')) {
                                        const el = document.getElementById(safe.slice(1));
                                        el?.scrollIntoView({ behavior: 'smooth' });
                                      } else if (onNavigateInternal) {
                                        onNavigateInternal(safe);
                                      } else {
                                        window.location.href = safe;
                                      }
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] hover:border-[#21463A] text-sm font-semibold text-[#21463A] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                                  >
                                    <span className="inline-flex items-center gap-2.5 min-w-0">
                                      <span className="w-7 h-7 rounded-lg bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center shrink-0">
                                        {icon}
                                      </span>
                                      <span className="truncate">{act.label}</span>
                                    </span>
                                    <ArrowRight className="w-4 h-4 shrink-0 text-[#5C534A]" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
