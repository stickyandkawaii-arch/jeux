import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  EyeOff,
  ImagePlus,
  Link2,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { navigateToPath } from '../../utils/appRouter';
import { useSiteTheme } from '../../utils/siteTheme';

interface DirectEditToggleButtonProps {
  editing: boolean;
  onClick: () => void;
  label?: string;
  cancelLabel?: string;
  className?: string;
}

export const DirectEditToggleButton: React.FC<DirectEditToggleButtonProps> = ({
  editing,
  onClick,
  label = 'Modifier la page',
  cancelLabel = 'Quitter l’édition',
  className = '',
}) => {
  const siteTheme = useSiteTheme();
  const activeLabel = editing ? cancelLabel : label;

  const themeClasses = editing
    ? siteTheme === 'hiver'
      ? 'bg-[#F0F7FC] hover:bg-white text-[#1F4A66] border border-[#BDD5E6]'
      : siteTheme === 'classique'
      ? 'bg-[#F7F2FC] hover:bg-white text-[#5D3B82] border border-[#D8C5ED]'
      : 'bg-[#FAF6EE] hover:bg-white text-[#21463A] border border-[#C99A3B]/60'
    : siteTheme === 'hiver'
    ? 'bg-[#2B5B7A] hover:bg-[#1F4A66] text-white border border-[#98CBE8]/60'
    : siteTheme === 'classique'
    ? 'bg-[#5D3B82] hover:bg-[#734998] text-white border border-[#C2A3E3]/60'
    : 'bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border border-[#C99A3B]/60';

  const iconColorClass = editing
    ? siteTheme === 'hiver'
      ? 'text-[#3D7195]'
      : siteTheme === 'classique'
      ? 'text-[#8A5EB0]'
      : 'text-[#B82E3D]'
    : siteTheme === 'hiver'
    ? 'text-[#EBF4FA]'
    : siteTheme === 'classique'
    ? 'text-[#E7D4FA]'
    : 'text-[#F3D27A]';

  return (
    <button
      type="button"
      onClick={onClick}
      title={activeLabel}
      aria-label={activeLabel}
      className={`w-9 h-9 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center shrink-0 shadow-2xs ${themeClasses} ${className}`}
    >
      {editing ? (
        <X className={`w-4 h-4 shrink-0 ${iconColorClass}`} />
      ) : (
        <Edit3 className={`w-4 h-4 shrink-0 ${iconColorClass}`} />
      )}
    </button>
  );
};

interface AdminBvButtonProps {
  onClick?: () => void;
  title?: string;
  className?: string;
}

export const AdminBvButton: React.FC<AdminBvButtonProps> = ({
  onClick,
  title = 'Bureau Admin (BV)',
  className = '',
}) => {
  const siteTheme = useSiteTheme();

  const themeClasses =
    siteTheme === 'hiver'
      ? 'bg-[#4E82A6] hover:bg-[#2B5B7A] text-white border border-[#CFE6F5]/70'
      : siteTheme === 'classique'
      ? 'bg-[#8A5EB0] hover:bg-[#5D3B82] text-white border border-[#E7D4FA]/70'
      : 'bg-[#B82E3D] hover:bg-[#9C2331] text-white border border-[#F3D27A]/60';

  const iconColorClass =
    siteTheme === 'hiver'
      ? 'text-white'
      : siteTheme === 'classique'
      ? 'text-[#FAF5FF]'
      : 'text-[#F3D27A]';

  const handleClick = () => {
    if (onClick) {
      onClick();
      return;
    }
    if (typeof (window as any).__onOpenShopBV === 'function') {
      (window as any).__onOpenShopBV();
    } else if (typeof (window as any).__onOpenShop === 'function') {
      (window as any).__onOpenShop('bv');
    } else {
      navigateToPath('/bv');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={title}
      aria-label={title}
      className={`w-9 h-9 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center shrink-0 shadow-2xs ${themeClasses} ${className}`}
    >
      <ShieldCheck className={`w-4 h-4 shrink-0 ${iconColorClass}`} />
    </button>
  );
};

interface DirectPageToolbarProps {
  pageLabel: string;
  isSaving?: boolean;
  hasUnsavedHint?: string;
  onSave: () => void;
  onCancel: () => void;
  saveLabel?: string;
  extraActions?: React.ReactNode;
}

export const DirectPageToolbar: React.FC<DirectPageToolbarProps> = ({
  pageLabel,
  isSaving = false,
  hasUnsavedHint,
  onSave,
  onCancel,
  saveLabel = 'Enregistrer',
  extraActions,
}) => (
  <div className="sticky top-0 z-40 w-full bg-[#1E1B18] text-[#FAF6EE] border-b-2 border-[#C99A3B]/70 shadow-md">
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#C83E4D] text-white text-[11px] font-bold tracking-wide shrink-0">
          <Edit3 className="w-3 h-3" />
          <span>Vue directe</span>
        </span>
        <span className="text-xs sm:text-sm font-semibold text-[#FAF6EE] truncate">
          {pageLabel}
        </span>
        <span className="hidden md:inline text-[11px] text-[#D7CEBF]">
          · {hasUnsavedHint || 'Clique sur n’importe quel texte ou bloc pour le modifier directement sur la page'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {extraActions}
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="px-3.5 py-1.5 bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="px-4 py-1.5 bg-[#21463A] hover:bg-[#2B5D4D] text-white border border-[#C99A3B]/70 text-xs font-bold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60 shadow-xs whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5 text-[#F3D27A]" />
          <span>{isSaving ? 'Enregistrement…' : saveLabel}</span>
        </button>
      </div>
    </div>
  </div>
);

interface DirectTextProps {
  value: string;
  editing: boolean;
  onChange: (nextValue: string) => void;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';
  multiline?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  ariaLabel?: string;
  emptyFallback?: string;
}

export const DirectText: React.FC<DirectTextProps> = ({
  value,
  editing,
  onChange,
  as = 'span',
  multiline = false,
  placeholder = 'Saisis ton texte…',
  className = '',
  inputClassName = '',
  ariaLabel,
  emptyFallback = '',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const syncHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 26)}px`;
  };

  useLayoutEffect(() => {
    if (editing && multiline) {
      syncHeight();
    }
  }, [editing, multiline, value]);

  if (!editing) {
    const display = value || emptyFallback;
    if (!display) return null;
    const Tag = as;
    return <Tag className={className}>{display}</Tag>;
  }

  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const baseEditStyle =
    'w-full max-w-full rounded-lg border border-dashed border-[#C83E4D]/60 bg-white/70 hover:bg-white/95 focus:bg-white focus:border-solid focus:border-[#21463A] focus:ring-2 focus:ring-[#21463A]/20 px-2 py-0.5 -mx-2 outline-none transition-colors select-text text-inherit';

  if (multiline || as === 'p' || as === 'div' || as === 'h1' || as === 'h2') {
    return (
      <textarea
        ref={textareaRef}
        rows={1}
        value={value}
        aria-label={ariaLabel || placeholder}
        placeholder={placeholder}
        onClick={stopBubble}
        onMouseDown={stopBubble}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (!multiline && e.key === 'Enter') {
            e.preventDefault();
            (e.currentTarget as HTMLTextAreaElement).blur();
          }
        }}
        onChange={(e) => {
          onChange(e.target.value);
          syncHeight();
        }}
        className={`${className} ${baseEditStyle} resize-none overflow-hidden block leading-[inherit] ${inputClassName}`}
      />
    );
  }

  return (
    <input
      type="text"
      value={value}
      aria-label={ariaLabel || placeholder}
      placeholder={placeholder}
      onClick={stopBubble}
      onMouseDown={stopBubble}
      onKeyDown={(e) => e.stopPropagation()}
      onChange={(e) => onChange(e.target.value)}
      className={`${className} ${baseEditStyle} ${inputClassName}`}
    />
  );
};

interface DirectSectionFrameProps {
  editing: boolean;
  label: string;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onHide?: () => void;
  onDelete?: () => void;
  onOpenSettings?: () => void;
  settingsOpen?: boolean;
  settingsLabel?: string;
  extraToolbarControls?: React.ReactNode;
  settingsPanel?: React.ReactNode;
  children: React.ReactNode;
}

export const DirectSectionFrame: React.FC<DirectSectionFrameProps> = ({
  editing,
  label,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  onHide,
  onDelete,
  onOpenSettings,
  settingsOpen = false,
  settingsLabel = 'Réglages du bloc',
  extraToolbarControls,
  settingsPanel,
  children,
}) => {
  if (!editing) {
    return <>{children}</>;
  }

  return (
    <div className="relative group/directsec rounded-[30px] ring-2 ring-dashed ring-[#C83E4D]/45 hover:ring-[#C83E4D] transition-all p-1 sm:p-1.5 bg-white/30">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mb-2 rounded-2xl bg-[#1E1B18] text-[#FAF6EE] shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F3D27A] truncate">
            {label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {extraToolbarControls}
          {onMoveUp && (
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={onMoveUp}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white cursor-pointer disabled:cursor-not-allowed"
              title="Monter ce bloc"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          )}
          {onMoveDown && (
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={onMoveDown}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white cursor-pointer disabled:cursor-not-allowed"
              title="Descendre ce bloc"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          )}
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                settingsOpen
                  ? 'bg-[#C99A3B] text-[#1E1B18]'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{settingsLabel}</span>
            </button>
          )}
          {onHide && (
            <button
              type="button"
              onClick={onHide}
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              title="Masquer ce bloc"
            >
              <EyeOff className="w-3 h-3" />
              <span>Masquer</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="p-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/45 text-rose-200 cursor-pointer"
              title="Supprimer ce bloc"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {settingsOpen && settingsPanel && (
        <div className="mb-3 rounded-2xl border border-[#DFC799] bg-[#FFFDF9] p-4 sm:p-5 shadow-sm">
          {settingsPanel}
        </div>
      )}

      {children}
    </div>
  );
};

interface DirectLinkPopoverButtonProps {
  url: string;
  onChangeUrl: (nextUrl: string) => void;
  presets?: { label: string; url: string }[];
  label?: string;
}

export const DirectLinkPopoverButton: React.FC<DirectLinkPopoverButtonProps> = ({
  url,
  onChangeUrl,
  presets = [
    { label: 'Boutique', url: '/boutique' },
    { label: 'Mail Club', url: '/mail-club' },
    { label: 'Salon des Jeux', url: '/jeux' },
    { label: 'Bureau de Poste', url: '/poste' },
    { label: 'Calendrier', url: '/calendrier' },
    { label: 'Contact', url: '/contact' },
  ],
  label = 'Lien du bouton',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative inline-flex items-center"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="px-2 py-1 rounded-lg bg-[#FFF9EC] hover:bg-[#F7E8C6] border border-[#DFC799] text-[#5C3A0B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
        title={`${label} : ${url || 'aucun'}`}
      >
        <Link2 className="w-3 h-3" />
        <span className="max-w-[120px] truncate">{url || 'Lien'}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-50 w-72 bg-white border border-[#D6CEC2] rounded-xl shadow-xl p-3 space-y-2.5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#1E1B18]">{label}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-[#21463A]" />
            </button>
          </div>
          <input
            type="text"
            value={url}
            onChange={(e) => onChangeUrl(e.target.value)}
            placeholder="/boutique ou https://..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-mono text-[#1E1B18] select-text"
          />
          <div className="flex flex-wrap gap-1">
            {presets.map((p) => (
              <button
                key={p.url}
                type="button"
                onClick={() => onChangeUrl(p.url)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                  url === p.url
                    ? 'bg-[#21463A] text-white border-[#21463A]'
                    : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#37322D] border-[#D6CEC2]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface DirectImageControlsProps {
  imageUrl?: string;
  hideImage?: boolean;
  onUploadFile: (file: File) => void;
  onChangeUrl: (url: string) => void;
  onResetDefault?: () => void;
  onToggleHide?: (hide: boolean) => void;
  onCrop?: () => void;
  className?: string;
}

export const DirectImageControls: React.FC<DirectImageControlsProps> = ({
  imageUrl = '',
  hideImage = false,
  onUploadFile,
  onChangeUrl,
  onResetDefault,
  onToggleHide,
  onCrop,
  className = '',
}) => {
  const [showUrlInput, setShowUrlInput] = useState(false);

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <label className="px-2.5 py-1.5 rounded-lg bg-[#1E1B18]/90 hover:bg-[#C83E4D] text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 shadow-sm backdrop-blur-xs">
        <ImagePlus className="w-3.5 h-3.5" />
        <span>Changer photo</span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadFile(f);
            e.target.value = '';
          }}
        />
      </label>

      <button
        type="button"
        onClick={() => setShowUrlInput((s) => !s)}
        className="px-2.5 py-1.5 rounded-lg bg-white/95 hover:bg-white border border-[#D6CEC2] text-[#1E1B18] text-[11px] font-semibold cursor-pointer shadow-sm"
      >
        URL
      </button>

      {onCrop && !hideImage && imageUrl && (
        <button
          type="button"
          onClick={onCrop}
          className="px-2.5 py-1.5 rounded-lg bg-white/95 hover:bg-white border border-[#D6CEC2] text-[#21463A] text-[11px] font-semibold cursor-pointer shadow-sm"
        >
          Recadrer
        </button>
      )}

      {onResetDefault && (
        <button
          type="button"
          onClick={onResetDefault}
          className="p-1.5 rounded-lg bg-white/95 hover:bg-white border border-[#D6CEC2] text-[#5C534A] cursor-pointer shadow-sm"
          title="Image d'origine"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      )}

      {onToggleHide && (
        <button
          type="button"
          onClick={() => onToggleHide(!hideImage)}
          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer shadow-sm ${
            hideImage
              ? 'bg-[#21463A] text-white border-[#21463A]'
              : 'bg-white/95 hover:bg-[#FEF2F2] text-[#C83E4D] border-[#FECACA]'
          }`}
        >
          {hideImage ? 'Afficher l’image' : 'Masquer l’image'}
        </button>
      )}

      {showUrlInput && (
        <div className="w-full mt-1.5 flex items-center gap-1.5 bg-white border border-[#D6CEC2] rounded-lg p-1.5 shadow-md">
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => onChangeUrl(e.target.value)}
            placeholder="https://..."
            className="flex-1 px-2 py-1 text-xs text-[#1E1B18] bg-[#FAF7F2] rounded border border-[#E5DDD0] select-text"
          />
          <button
            type="button"
            onClick={() => setShowUrlInput(false)}
            className="px-2 py-1 bg-[#21463A] text-white text-[11px] font-semibold rounded cursor-pointer"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
};
