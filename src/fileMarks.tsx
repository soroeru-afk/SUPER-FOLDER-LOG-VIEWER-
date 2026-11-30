import React, { useState } from 'react';

export type FileMarkId =
  | 'pin'
  | 'star'
  | 'check'
  | 'sparkles'
  | 'bulb'
  | 'alert'
  | 'flag'
  | 'bookmark'
  | 'flame'
  | 'bolt'
  | 'clock'
  | 'lock';

export interface FileMarkDef {
  id: FileMarkId;
  labelJa: string;
  labelEn: string;
  defaultColor: string;
  legacySymbols?: string[];
}

export const FILE_MARK_DEFS: FileMarkDef[] = [
  { id: 'pin',      labelJa: 'ピン留め',     labelEn: 'Pin',      defaultColor: '#EF4444', legacySymbols: ['📌'] },
  { id: 'star',     labelJa: '星',           labelEn: 'Star',     defaultColor: '#F59E0B', legacySymbols: ['★'] },
  { id: 'check',    labelJa: 'チェック',     labelEn: 'Check',    defaultColor: '#10B981', legacySymbols: ['✓'] },
  { id: 'sparkles', labelJa: 'スパークル',   labelEn: 'Sparkles', defaultColor: '#38BDF8', legacySymbols: ['✨'] },
  { id: 'bulb',     labelJa: 'アイデア',     labelEn: 'Idea',     defaultColor: '#EAB308', legacySymbols: ['💡'] },
  { id: 'alert',    labelJa: '注意',         labelEn: 'Alert',    defaultColor: '#F97316', legacySymbols: ['⚠️', '⚠'] },
  { id: 'flag',     labelJa: 'フラグ',       labelEn: 'Flag',     defaultColor: '#EC4899' },
  { id: 'bookmark', labelJa: 'ブックマーク', labelEn: 'Bookmark', defaultColor: '#3B82F6' },
  { id: 'flame',    labelJa: '炎・最優先',   labelEn: 'Flame',    defaultColor: '#EA580C' },
  { id: 'bolt',     labelJa: '稲妻・閃き',   labelEn: 'Bolt',     defaultColor: '#A855F7' },
  { id: 'clock',    labelJa: '時計・保留',   labelEn: 'Clock',    defaultColor: '#14B8A6' },
  { id: 'lock',     labelJa: '鍵・確定保管', labelEn: 'Lock',     defaultColor: '#94A3B8' },
];

export const DEFAULT_MARK_COLORS: Record<FileMarkId, string> = FILE_MARK_DEFS.reduce(
  (acc, def) => {
    acc[def.id] = def.defaultColor;
    return acc;
  },
  {} as Record<FileMarkId, string>
);

const LEGACY_TO_ID: Record<string, FileMarkId> = {};
const VALID_ID_SET = new Set<string>();
FILE_MARK_DEFS.forEach(def => {
  VALID_ID_SET.add(def.id);
  def.legacySymbols?.forEach(sym => {
    LEGACY_TO_ID[sym] = def.id;
  });
});

/**
 * 保存されているマーク文字列（旧絵文字・記号または新ID）を正規の FileMarkId に変換
 */
export function normalizeMarkId(raw: string | null | undefined): FileMarkId | null {
  if (!raw) return null;
  if (VALID_ID_SET.has(raw)) return raw as FileMarkId;
  if (LEGACY_TO_ID[raw]) return LEGACY_TO_ID[raw];
  return null;
}

export function getMarkDef(raw: string | null | undefined): FileMarkDef | null {
  const id = normalizeMarkId(raw);
  if (!id) return null;
  return FILE_MARK_DEFS.find(d => d.id === id) || null;
}

export function loadMarkColors(): Record<FileMarkId, string> {
  try {
    const raw = localStorage.getItem('lv_mark_colors');
    if (raw) {
      const parsed = JSON.parse(raw);
      const merged: Record<FileMarkId, string> = { ...DEFAULT_MARK_COLORS };
      FILE_MARK_DEFS.forEach(def => {
        if (typeof parsed[def.id] === 'string' && parsed[def.id].trim()) {
          merged[def.id] = parsed[def.id].trim();
        }
      });
      return merged;
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_MARK_COLORS };
}

export function saveMarkColors(colors: Record<FileMarkId, string>) {
  try {
    localStorage.setItem('lv_mark_colors', JSON.stringify(colors));
  } catch {
    // ignore storage errors
  }
}

export function getMarkColor(
  raw: string | null | undefined,
  customColors?: Partial<Record<FileMarkId, string>>
): string {
  const id = normalizeMarkId(raw);
  if (!id) return 'currentColor';
  if (customColors && customColors[id]) {
    return customColors[id] as string;
  }
  return DEFAULT_MARK_COLORS[id];
}

export const MarkOutlineIcon = ({
  size = 14,
  className,
  style,
}: {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) => (
  <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="square"
    strokeLinejoin="miter"
    style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}
  >
    <polygon points="12 2.2 15.1 8.4 21.8 9.4 16.9 14.1 18.1 20.8 12 17.6 5.9 20.8 7.1 14.1 2.2 9.4 8.9 8.4 12 2.2" />
  </svg>
);

export const FileMarkIcon = ({
  mark,
  size = 16,
  colors,
  colorOverride,
  className,
  style,
}: {
  mark: string | null | undefined;
  size?: number;
  colors?: Partial<Record<FileMarkId, string>>;
  colorOverride?: string;
  className?: string;
  style?: React.CSSProperties;
}) => {
  const id = normalizeMarkId(mark);
  if (!id) {
    if (!mark) return null;
    return (
      <span className={className} style={{ fontSize: `${size}px`, lineHeight: 1, ...style }}>
        {mark}
      </span>
    );
  }

  const resolvedColor = colorOverride ?? getMarkColor(id, colors);
  const svgStyle: React.CSSProperties = {
    color: resolvedColor,
    flexShrink: 0,
    display: 'inline-block',
    verticalAlign: 'middle',
    ...style,
  };

  switch (id) {
    case 'pin':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          <path d="M6.2 2h11.6v2.8h-2.1l1.2 6.1L19.8 13.3v2.7h-6.5V22h-2.6v-6H4.2v-2.7l2.9-2.4 1.2-6.1H6.2V2z" />
        </svg>
      );

    case 'star':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" style={svgStyle} aria-hidden="true">
          <path d="M12 1.8l3.2 6.45 7.1 1.05-5.15 5 1.22 7.05L12 18l-6.37 3.35 1.22-7.05-5.15-5 7.1-1.05L12 1.8z" />
        </svg>
      );

    case 'check':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="square" strokeLinejoin="miter" style={svgStyle} aria-hidden="true">
          <polyline points="3.5 12.6 9.4 18.4 20.8 6.2" />
        </svg>
      );

    case 'sparkles':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          {/* 太めで存在感のある中央4芒星 */}
          <path
            d="M12 3.2 C13.5 8.9 15.4 10.8 20.8 12.3 C15.4 13.8 13.5 15.7 12 21.4 C10.5 15.7 8.6 13.8 3.2 12.3 C8.6 10.8 10.5 8.9 12 3.2 Z"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* 右上のくっきりした小星（十字スパークル） */}
          <path
            d="M19.2 2.1V8.3M16.1 5.2H22.3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* 左下のしっかりした光点 */}
          <circle cx="5.4" cy="18.8" r="2.5" />
        </svg>
      );

    case 'bulb':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          <path d="M12 1.8a7.4 7.4 0 0 0-4.7 13.1c.72.6 1.2 1.4 1.32 2.3h6.76c.12-.9.6-1.7 1.32-2.3A7.4 7.4 0 0 0 12 1.8z" />
          <rect x="8.3" y="18.3" width="7.4" height="2" />
          <rect x="9.4" y="21" width="5.2" height="1.8" />
        </svg>
      );

    case 'alert':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" style={svgStyle} aria-hidden="true">
          <path d="M12 2.6L2.1 20.4h19.8L12 2.6z" />
          <line x1="12" y1="8.8" x2="12" y2="14.2" strokeWidth="2.8" />
          <rect x="10.7" y="16.1" width="2.6" height="2.6" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'flag':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          <rect x="3.8" y="2.2" width="2.8" height="19.8" />
          <path d="M7.2 3h13.6l-3 5.4 3 5.4H7.2V3z" />
        </svg>
      );

    case 'bookmark':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          <path d="M4.5 2.2h15v19.6L12 17l-7.5 4.8V2.2z" />
        </svg>
      );

    case 'flame':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12.2 1.8 C15.2 4.8 19.8 8.6 19.8 14.2 C19.8 18.7 16.4 22 12 22 C7.6 22 4.2 18.7 4.2 14.2 C4.2 11.2 5.6 8.5 7.4 6.5 C7.2 8.4 7.8 9.8 9 10.6 C8.8 7.4 10.2 4.2 12.2 1.8 Z M12 13.2 C10.4 14.8 9.5 16 9.5 17.2 C9.5 18.6 10.6 19.6 12 19.6 C13.4 19.6 14.5 18.6 14.5 17.2 C14.5 16 13.6 14.8 12 13.2 Z"
          />
        </svg>
      );

    case 'bolt':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          <polygon points="14.2 1.5 3.8 13.8 11.2 13.8 9.8 22.5 20.2 10.2 12.8 10.2 14.2 1.5" />
        </svg>
      );

    case 'clock':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="square" strokeLinejoin="miter" style={svgStyle} aria-hidden="true">
          <circle cx="12" cy="12" r="9.2" />
          <polyline points="12 6.8 12 12.2 16 14.4" />
        </svg>
      );

    case 'lock':
      return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={svgStyle} aria-hidden="true">
          <path d="M6.8 10V7.4a5.2 5.2 0 0 1 10.4 0V10h-2.6V7.4a2.6 2.6 0 0 0-5.2 0V10H6.8z" />
          <path fillRule="evenodd" clipRule="evenodd" d="M4 10h16v12H4V10zm6.7 3.4v4.6h2.6v-4.6h-2.6z" />
        </svg>
      );
  }
};

interface MarkPickerGridProps {
  activeMark?: string | null;
  colors: Record<FileMarkId, string>;
  lang: 'ja' | 'en';
  onSelect: (markId: FileMarkId) => void;
  onClear: () => void;
  title?: string;
  className?: string;
}

export const MarkPickerGrid: React.FC<MarkPickerGridProps> = ({
  activeMark,
  colors,
  lang,
  onSelect,
  onClear,
  title,
  className = '',
}) => {
  const [hoveredId, setHoveredId] = useState<FileMarkId | null>(null);
  const normalizedActive = normalizeMarkId(activeMark);
  const hoveredDef = hoveredId ? FILE_MARK_DEFS.find(d => d.id === hoveredId) : null;
  const activeDef = normalizedActive ? FILE_MARK_DEFS.find(d => d.id === normalizedActive) : null;

  const headerText = hoveredDef
    ? (lang === 'en' ? hoveredDef.labelEn : hoveredDef.labelJa)
    : activeDef
      ? `${lang === 'en' ? 'Current' : '現在'}: ${lang === 'en' ? activeDef.labelEn : activeDef.labelJa}`
      : (title || (lang === 'en' ? 'Select Mark' : 'マークを選択'));

  return (
    <div
      className={`mark-picker-popup ${className}`}
      onClick={e => e.stopPropagation()}
    >
      <div className="mark-picker-header">
        <span className="mark-picker-header-label">{headerText}</span>
      </div>

      <div className="mark-picker-grid">
        {FILE_MARK_DEFS.map(def => {
          const isActive = normalizedActive === def.id;
          const label = lang === 'en' ? def.labelEn : def.labelJa;
          return (
            <button
              key={def.id}
              type="button"
              className={`mark-picker-tile ${isActive ? 'active' : ''}`}
              onClick={() => onSelect(def.id)}
              onMouseEnter={() => setHoveredId(def.id)}
              onMouseLeave={() => setHoveredId(null)}
              title={label}
              aria-label={label}
            >
              <FileMarkIcon mark={def.id} size={18} colors={colors} />
            </button>
          );
        })}
      </div>

      <div className="mark-picker-footer">
        <button
          type="button"
          className="mark-picker-clear-btn"
          onClick={onClear}
          title={lang === 'en' ? 'Clear Mark' : 'マークを解除'}
        >
          <span>✕</span>
          <span>{lang === 'en' ? 'Clear Mark' : 'マークを解除'}</span>
        </button>
      </div>
    </div>
  );
};
