export const THEMES: Record<string, any> = {
  white: { 
    label: 'WHITE', 
    sbBg: '#FFFFFF', 
    sbMain: '#111827', 
    mainBg: '#FFFFFF', 
    mainCard: '#FFFFFF', 
    mainText: '#111827', 
    cardBorder: '#8C8C8C', 
    sbAccent: '#64748B', 
    dateAccent: '#475569', 
    footerBg: 'rgba(255,255,255,0.95)', 
    footerBorder: '#8C8C8C', 
    scrollbar: 'rgba(0,0,0,0.35)', 
    summaryBg: '#F3F4F6', 
    summaryBorder: '#8C8C8C', 
    summaryText: '#111827', 
    summaryLabel: '#1F2937', 
    btnBg: '#FFFFFF', 
    btnText: '#111827', 
    btnBorder: '#8C8C8C', 
    btnHover: '#EFEFEF', 
    panelBg: '#FFFFFF', 
    panelBorder: '#8C8C8C', 
    panelText: '#111827', 
    panelMuted: '#4B5563', 
    panelTabActive: '#111827', 
    panelTabBorder: '#9E9E9E', 
    panelItemBg: '#F8FAFC', 
    panelItemBorder: '#9E9E9E', 
    panelSliderBg: 'rgba(0,0,0,0.22)', 
    panelScrollbar: 'rgba(0,0,0,0.24)', 
    sbItemOpacity: '1', 
    sbMutedOverride: '#4B5563', 
    sbCategoryOpacity: '1',
    isDark: false,
    defaultFolderColor: '#64748B'
  },
  light: { label: 'LIGHT', sbBg: '#0F172A', sbMain: '#F8FAFC', mainBg: '#F8FAFC', mainCard: '#FFFFFF', mainText: '#1E293B', cardBorder: '#E2E8F0', sbAccent: '#3B82F6', dateAccent: '#60A5FA', footerBg: 'rgba(255,255,255,0.7)', footerBorder: '#E2E8F0', scrollbar: 'rgba(0,0,0,0.22)', summaryBg: '#EFF6FF', summaryBorder: '#3B82F6', summaryText: '#1E3A8A', summaryLabel: '#1D4ED8', btnBg: '#FFFFFF', btnText: '#1E293B', btnBorder: 'rgba(0,0,0,0.12)', btnHover: '#F1F5F9', panelBg: '#FFFFFF', panelBorder: 'rgba(0,0,0,0.10)', panelText: 'rgba(30,41,59,0.85)', panelMuted: 'rgba(30,41,59,0.4)', panelTabActive: '#1E293B', panelTabBorder: 'rgba(0,0,0,0.07)', panelItemBg: 'rgba(0,0,0,0.04)', panelItemBorder: 'rgba(0,0,0,0.09)', panelSliderBg: 'rgba(0,0,0,0.10)', panelScrollbar: 'rgba(0,0,0,0.10)', sbItemOpacity: '0.9', sbCategoryOpacity: '0.85', sbMutedOverride: '#94A3B8', isDark: false, defaultFolderColor: '#3B82F6' },
  mono: { label: 'MONO', sbBg: '#0A0A0A', sbMain: '#CCCCCC', mainBg: '#F3F4F6', mainCard: '#FFFFFF', mainText: '#111827', cardBorder: '#E5E7EB', sbAccent: '#888888', dateAccent: '#6B7280', footerBg: 'rgba(243,244,246,0.8)', footerBorder: '#E5E7EB', scrollbar: 'rgba(0,0,0,0.22)', summaryBg: '#F9FAFB', summaryBorder: '#E5E7EB', summaryText: '#111827', summaryLabel: '#4B5563', btnBg: '#FFFFFF', btnText: '#111827', btnBorder: '#E5E7EB', btnHover: '#F3F4F6', panelBg: '#FFFFFF', panelBorder: 'rgba(0,0,0,0.10)', panelText: 'rgba(17,24,39,0.85)', panelMuted: 'rgba(17,24,39,0.4)', panelTabActive: '#111827', panelTabBorder: 'rgba(0,0,0,0.07)', panelItemBg: 'rgba(0,0,0,0.04)', panelItemBorder: 'rgba(0,0,0,0.09)', panelSliderBg: 'rgba(0,0,0,0.10)', panelScrollbar: 'rgba(0,0,0,0.10)', sbItemOpacity: '0.9', sbCategoryOpacity: '0.85', sbMutedOverride: '#999999', isDark: false, defaultFolderColor: '#9CA3AF' },
  gray: {
    label: 'GRAY',
    sbBg: '#C7C7C7',
    sbMain: '#1F1F1F',
    mainBg: '#D6D6D6',
    mainCard: '#FFFFFF',
    mainText: '#1F1F1F',
    cardBorder: '#9A9A9A',
    sbAccent: '#444444',
    dateAccent: '#525252',
    footerBg: 'rgba(199,199,199,0.96)',
    footerBorder: '#9A9A9A',
    scrollbar: 'rgba(0,0,0,0.32)',
    summaryBg: '#DFDFDF',
    summaryBorder: '#707070',
    summaryText: '#1F1F1F',
    summaryLabel: '#262626',
    btnBg: '#FFFFFF',
    btnText: '#1F1F1F',
    btnBorder: '#9A9A9A',
    btnHover: '#E6E6E6',
    panelBg: '#D9D9D9',
    panelBorder: '#8C8C8C',
    panelText: '#1F1F1F',
    panelMuted: '#4A4A4A',
    panelTabActive: '#1F1F1F',
    panelTabBorder: '#A3A3A3',
    panelItemBg: '#FFFFFF',
    panelItemBorder: '#9A9A9A',
    panelSliderBg: 'rgba(0,0,0,0.24)',
    panelScrollbar: 'rgba(0,0,0,0.26)',
    sbItemOpacity: '1',
    sbMutedOverride: '#4A4A4A',
    sbCategoryOpacity: '1',
    isDark: false,
    defaultFolderColor: '#4A4A4A'
  },
  midnight: { 
    label: 'NAVY', 
    sbBg: '#101A2B', 
    sbMain: '#E2E8F0', 
    mainBg: '#090F1A', 
    mainCard: '#101A2B', 
    mainText: '#E2E8F0', 
    cardBorder: '#1B2E4B', 
    sbAccent: '#8FAFCF', 
    dateAccent: '#8FAFCF', 
    footerBg: 'rgba(16,26,43,0.95)', 
    footerBorder: '#1B2E4B', 
    scrollbar: 'rgba(143,175,207,0.25)', 
    summaryBg: '#132238', 
    summaryBorder: '#1B2E4B', 
    summaryText: '#8FAFCF', 
    summaryLabel: '#8FAFCF', 
    btnBg: '#132035', 
    btnText: '#E2E8F0', 
    btnBorder: '#1B2E4B', 
    btnHover: '#182944', 
    panelBg: '#101A2B', 
    panelBorder: '#1B2E4B', 
    panelText: '#F8FAFC', 
    panelMuted: '#A8C5E5', 
    panelTabActive: '#FFFFFF', 
    panelTabBorder: '#1B2E4B', 
    panelItemBg: '#132035', 
    panelItemBorder: '#1B2E4B', 
    panelSliderBg: 'rgba(143,175,207,0.20)', 
    panelScrollbar: 'rgba(143,175,207,0.20)', 
    sbItemOpacity: '0.92', 
    sbCategoryOpacity: '0.85', 
    sbMutedOverride: '#8FAFCF', 
    isDark: true, 
    defaultFolderColor: '#8FAFCF' 
  },
  black: { 
    label: 'BLACK', 
    sbBg: '#14161A', 
    sbMain: '#E2E8F0', 
    mainBg: '#0B0C0D', 
    mainCard: '#14161A', 
    mainText: '#E2E8F0', 
    cardBorder: '#23272F', 
    sbAccent: '#8C939E', 
    dateAccent: '#8C939E', 
    footerBg: 'rgba(20,22,26,0.95)', 
    footerBorder: '#23272F', 
    scrollbar: 'rgba(255,255,255,0.18)', 
    summaryBg: '#14161A', 
    summaryBorder: '#23272F', 
    summaryText: '#E2E8F0', 
    summaryLabel: '#8C939E', 
    btnBg: '#191C22', 
    btnText: '#E2E8F0', 
    btnBorder: '#282D37', 
    btnHover: '#222630', 
    panelBg: '#14161A', 
    panelBorder: 'rgba(255,255,255,0.12)', 
    panelText: '#F8FAFC', 
    panelMuted: '#94A3B8', 
    panelTabActive: '#FFFFFF', 
    panelTabBorder: 'rgba(255,255,255,0.12)', 
    panelItemBg: '#191C22', 
    panelItemBorder: '#282D37', 
    panelSliderBg: 'rgba(255,255,255,0.20)', 
    panelScrollbar: 'rgba(255,255,255,0.15)', 
    sbItemOpacity: '0.9', 
    sbCategoryOpacity: '0.85', 
    sbMutedOverride: '#8C939E', 
    isDark: true, 
    defaultFolderColor: '#E2E8F0' 
  },
  obsidian: { label: 'OBSIDIAN', sbBg: '#0A0A0A', sbMain: '#CCCCCC', mainBg: '#111111', mainCard: '#1A1A1A', mainText: '#CCCCCC', cardBorder: '#2A2A2A', sbAccent: '#888888', dateAccent: '#888888', footerBg: 'rgba(17,17,17,0.9)', footerBorder: '#2A2A2A', scrollbar: 'rgba(255,255,255,0.20)', summaryBg: '#1A1A2A', summaryBorder: '#555', summaryText: '#AAAACC', summaryLabel: '#888', btnBg: '#1A1A1A', btnText: '#CCCCCC', btnBorder: '#2A2A2A', btnHover: '#222222', panelBg: '#0A0A0A', panelBorder: 'rgba(255,255,255,0.08)', panelText: 'rgba(204,204,204,0.85)', panelMuted: 'rgba(204,204,204,0.35)', panelTabActive: '#CCC', panelTabBorder: 'rgba(255,255,255,0.08)', panelItemBg: 'rgba(255,255,255,0.04)', panelItemBorder: 'rgba(255,255,255,0.08)', panelSliderBg: 'rgba(255,255,255,0.10)', panelScrollbar: 'rgba(255,255,255,0.08)', sbItemOpacity: '0.9', sbCategoryOpacity: '0.85', sbMutedOverride: '#999999', isDark: true, defaultFolderColor: '#A3A3A3' },
  peper: { 
    label: 'PEPER', 
    sbBg: '#EBE4D5', 
    sbMain: '#40352A', 
    mainBg: '#F2EFE6', 
    mainCard: '#FFFFFF', 
    mainText: '#40352A', 
    cardBorder: '#DDD5C7', 
    sbAccent: '#D95430', 
    dateAccent: '#D95430', 
    footerBg: 'rgba(235, 228, 213, 0.95)', 
    footerBorder: '#DDD5C7', 
    scrollbar: 'rgba(115, 99, 79, 0.30)', 
    summaryBg: '#EBE4D5', 
    summaryBorder: '#D95430', 
    summaryText: '#40352A', 
    summaryLabel: '#D95430', 
    btnBg: '#FFFFFF', 
    btnText: '#73634F', 
    btnBorder: '#73634F', 
    btnHover: '#EBE4D5', 
    panelBg: '#F2EFE6', 
    panelBorder: '#DDD5C7', 
    panelText: '#40352A', 
    panelMuted: '#73634F', 
    panelTabActive: '#D95430', 
    panelTabBorder: '#DDD5C7', 
    panelItemBg: '#EBE4D5', 
    panelItemBorder: '#DDD5C7', 
    panelSliderBg: 'rgba(115, 99, 79, 0.20)', 
    panelScrollbar: 'rgba(115, 99, 79, 0.20)', 
    sbItemOpacity: '1', 
    sbCategoryOpacity: '0.9', 
    sbMutedOverride: '#73634F', 
    isDark: false, 
    defaultFolderColor: '#D95430' 
  },
  red: { label: 'RED', sbBg: '#0A0101', sbMain: '#FFFFFF', mainBg: '#140202', mainCard: '#210404', mainText: '#CCCCCC', cardBorder: '#380A0A', sbAccent: '#EF4444', dateAccent: '#FCA5A5', footerBg: 'rgba(20,2,2,0.9)', footerBorder: '#380A0A', scrollbar: 'rgba(255,255,255,0.22)', summaryBg: '#210404', summaryBorder: '#5C1010', summaryText: '#FCA5A5', summaryLabel: '#EF4444', btnBg: '#210404', btnText: '#FFFFFF', btnBorder: '#380A0A', btnHover: '#2D0606', panelBg: '#0A0101', panelBorder: 'rgba(255,255,255,0.1)', panelText: 'rgba(255,255,255,0.9)', panelMuted: 'rgba(255,255,255,0.45)', panelTabActive: '#FFFFFF', panelTabBorder: 'rgba(255,255,255,0.1)', panelItemBg: 'rgba(255,255,255,0.05)', panelItemBorder: 'rgba(255,255,255,0.1)', panelSliderBg: 'rgba(255,255,255,0.15)', panelScrollbar: 'rgba(255,255,255,0.15)', sbItemOpacity: '0.9', sbCategoryOpacity: '0.85', sbMutedOverride: '#FCA5A5', isDark: true, defaultFolderColor: '#EF4444' }
};

// paperエイリアスを列挙対象外として定義（UIの重複を防ぎつつ安全参照を保証）
Object.defineProperty(THEMES, 'paper', {
  value: THEMES.peper,
  enumerable: false,
  configurable: true,
  writable: true
});

export const FONT_MAP: Record<string, string> = {
  hiragino: "'Hiragino Sans', 'Hiragino Kaku Gothic ProN', sans-serif",
  yugothic: "'Yu Gothic UI', '游ゴシック UI', '游ゴシック', 'YuGothic', sans-serif",
  meiryo: "'Meiryo UI', 'Meiryo', 'メイリオ', sans-serif",
  noto: "'Noto Sans JP', 'Noto Sans', sans-serif",
  mono: "'Menlo', 'Consolas', 'Courier New', monospace",
  system: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

export function hexToRgba(hex: string, alpha: number) {
  if (!hex || hex.startsWith('rgba') || hex.startsWith('rgb(')) return hex;
  let h = hex.replace('#',''); if (h.length === 3) h = h.split('').map(c=>c+c).join('');
  return `rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${alpha})`;
}

export function getFolderColorForTheme(themeKey: string): string {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'sepia' || themeKey === 'paper') themeKey = 'peper';
  if (themeKey === 'rose') themeKey = 'gray';
  const saved = localStorage.getItem(`lv_folderColor_${themeKey}`);
  // blackテーマの場合、以前の青色(#60A5FA / #3B82F6)が残っていれば新しい白抜きデフォルト(#E2E8F0)に移行
  if (themeKey === 'black' && (saved === '#60A5FA' || saved === '#3B82F6')) {
    localStorage.setItem('lv_folderColor_black', '#E2E8F0');
    return '#E2E8F0';
  }
  // midnightテーマの場合、以前の黄色(#FBBF24)が残っていればリンクマネージャーのアイスブルー(#8FAFCF)に移行
  if (themeKey === 'midnight' && (!saved || saved === '#FBBF24')) {
    localStorage.setItem('lv_folderColor_midnight', '#8FAFCF');
    return '#8FAFCF';
  }
  if (saved) return saved;
  const t = THEMES[themeKey] || THEMES.mono;
  return t?.defaultFolderColor || localStorage.getItem('lv_folderColor') || (themeKey === 'black' ? '#E2E8F0' : themeKey === 'peper' ? '#D95430' : '#FBBF24');
}

export function setFolderColorForTheme(themeKey: string, color: string) {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'sepia' || themeKey === 'paper') themeKey = 'peper';
  if (themeKey === 'rose') themeKey = 'gray';
  localStorage.setItem(`lv_folderColor_${themeKey}`, color);
  localStorage.setItem('lv_folderColor', color);
}

export function getMainBgWhiteForTheme(themeKey: string): boolean {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'sepia' || themeKey === 'paper') themeKey = 'peper';
  if (themeKey === 'rose') themeKey = 'gray';
  const saved = localStorage.getItem(`lv_mainBgWhite_${themeKey}`);
  if (saved !== null) return saved === '1';
  // Whiteテーマは元々メイン背景が白
  if (themeKey === 'white') return true;
  return false;
}

export function setMainBgWhiteForTheme(themeKey: string, val: boolean) {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'sepia' || themeKey === 'paper') themeKey = 'peper';
  if (themeKey === 'rose') themeKey = 'gray';
  localStorage.setItem(`lv_mainBgWhite_${themeKey}`, val ? '1' : '0');
  localStorage.setItem('lv_mainBgWhite', val ? '1' : '0');
}

export function getPaperSettingsForTheme(themeKey: string): { mode: boolean; color: 'beige' | 'white' } {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'sepia' || themeKey === 'paper') themeKey = 'peper';
  if (themeKey === 'rose') themeKey = 'gray';
  const savedMode = localStorage.getItem(`lv_paperMode_${themeKey}`);
  const savedColor = localStorage.getItem(`lv_paperColor_${themeKey}`);

  // 各テーマ個別の設定があればそれを適用。未設定のテーマは必ずペーパーOFF（通常テーマ色）で開始
  const mode = savedMode !== null ? savedMode === '1' : false;
  const color = (savedColor === 'white' || savedColor === 'beige') ? (savedColor as 'beige' | 'white') : 'beige';

  return { mode, color };
}

export function setPaperModeForTheme(themeKey: string, mode: boolean) {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'rose') themeKey = 'gray';
  localStorage.setItem(`lv_paperMode_${themeKey}`, mode ? '1' : '0');
  localStorage.setItem('lv_paperMode', mode ? '1' : '0');
}

export function setPaperColorForTheme(themeKey: string, color: 'beige' | 'white') {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'rose') themeKey = 'gray';
  localStorage.setItem(`lv_paperColor_${themeKey}`, color);
  localStorage.setItem('lv_paperColor', color);
}

export function setPaperSettingsForTheme(themeKey: string, mode: boolean, color?: 'beige' | 'white') {
  setPaperModeForTheme(themeKey, mode);
  if (color) {
    setPaperColorForTheme(themeKey, color);
  }
}

export function resetThemeToDefault(themeKey: string) {
  if (themeKey === 'ocean' || themeKey === 'dark') themeKey = 'black';
  if (themeKey === 'sepia' || themeKey === 'paper') themeKey = 'peper';
  if (themeKey === 'rose') themeKey = 'gray';
  const t = THEMES[themeKey] || THEMES.mono;
  localStorage.removeItem(`lv_mainBgWhite_${themeKey}`);
  if (themeKey === 'white') {
    localStorage.setItem(`lv_mainBgWhite_${themeKey}`, '1');
  } else {
    localStorage.setItem(`lv_mainBgWhite_${themeKey}`, '0');
  }
  const defaultFolder = t?.defaultFolderColor || (themeKey === 'black' ? '#E2E8F0' : themeKey === 'midnight' ? '#8FAFCF' : themeKey === 'peper' ? '#D95430' : '#FBBF24');
  localStorage.setItem(`lv_folderColor_${themeKey}`, defaultFolder);
  localStorage.setItem('lv_folderColor', defaultFolder);
  localStorage.removeItem(`lv_paperMode_${themeKey}`);
  localStorage.removeItem(`lv_paperColor_${themeKey}`);
  localStorage.setItem(`lv_paperMode_${themeKey}`, '0');
  localStorage.setItem('lv_paperMode', '0');
}

export function resetAllThemesToDefault() {
  Object.keys(THEMES).forEach(key => {
    resetThemeToDefault(key);
  });
}

export function setAllThemesMainBgWhite(isWhite: boolean) {
  Object.keys(THEMES).forEach(key => {
    if (key === 'white') {
      localStorage.setItem(`lv_mainBgWhite_${key}`, '1');
    } else {
      localStorage.setItem(`lv_mainBgWhite_${key}`, isWhite ? '1' : '0');
    }
  });
  localStorage.setItem('lv_mainBgWhite', isWhite ? '1' : '0');
}

export function applyThemeStyle(key: string, isWhiteOverride?: boolean) {
  if (key === 'ocean' || key === 'dark') key = 'black';
  if (key === 'sepia' || key === 'paper') key = 'peper';
  if (key === 'rose') key = 'gray';
  const t = THEMES[key] || THEMES.mono;
  if (!t) return;
  const r = document.documentElement.style;
  const isDark = Boolean(t.isDark);
  r.colorScheme = isDark ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme-dark', isDark ? 'true' : 'false');
  document.documentElement.setAttribute('data-theme-key', key);

  const themeHeaderColor = t.sbBg || t.mainBg || '#14161A';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', themeHeaderColor);
  }
  if (document.body) {
    document.body.style.backgroundColor = t.mainBg || themeHeaderColor;
  }

  const folderColor = getFolderColorForTheme(key);
  r.setProperty('--sb-folder-color', folderColor);

  r.setProperty('--sb-bg', t.sbBg); r.setProperty('--sb-text', t.sbMain); r.setProperty('--sb-accent', t.sbAccent);
  if (key === 'peper') {
    r.setProperty('--sb-border', '#DDD5C7');
    r.setProperty('--sb-muted', '#73634F');
    r.setProperty('--sb-item-hover', 'rgba(115, 99, 79, 0.08)');
    r.setProperty('--sb-item-active', 'rgba(217, 84, 48, 0.12)');
    r.setProperty('--sb-input-bg', '#FFFFFF');
    r.setProperty('--sb-input-border', '#DDD5C7');
    r.setProperty('--input-bg', '#FFFFFF');
    r.setProperty('--input-border', '#DDD5C7');
    r.setProperty('--input-placeholder', '#8C7D6B');
  } else if (key === 'white') {
    r.setProperty('--sb-border', '#8C8C8C');
    r.setProperty('--sb-muted', '#4B5563');
    r.setProperty('--sb-item-hover', 'rgba(0,0,0,0.05)');
    r.setProperty('--sb-item-active', 'rgba(0,0,0,0.09)');
    r.setProperty('--sb-input-bg', '#FFFFFF');
    r.setProperty('--sb-input-border', '#8C8C8C');
    r.setProperty('--input-bg', '#FFFFFF');
    r.setProperty('--input-border', '#8C8C8C');
    r.setProperty('--input-placeholder', '#6B7280');
  } else if (key === 'gray') {
    r.setProperty('--sb-border', '#9A9A9A');
    r.setProperty('--sb-muted', '#4A4A4A');
    r.setProperty('--sb-item-hover', '#E6E6E6');
    r.setProperty('--sb-item-active', '#DFDFDF');
    r.setProperty('--sb-input-bg', '#FFFFFF');
    r.setProperty('--sb-input-border', '#9A9A9A');
    r.setProperty('--input-bg', '#FFFFFF');
    r.setProperty('--input-border', '#9A9A9A');
    r.setProperty('--input-placeholder', '#666666');
  } else if (key === 'black') {
    r.setProperty('--sb-border', '#23272F');
    r.setProperty('--sb-muted', '#8C939E');
    r.setProperty('--sb-item-hover', '#191C22');
    r.setProperty('--sb-item-active', '#222630');
    r.setProperty('--sb-input-bg', '#191C22');
    r.setProperty('--sb-input-border', '#23272F');
    r.setProperty('--input-bg', '#181A20');
    r.setProperty('--input-border', '#23272F');
    r.setProperty('--input-placeholder', '#6B7280');
  } else if (key === 'midnight') {
    r.setProperty('--sb-border', '#1E3557');
    r.setProperty('--sb-muted', '#8FAFCF');
    r.setProperty('--sb-item-hover', '#152238');
    r.setProperty('--sb-item-active', '#1C3050');
    r.setProperty('--sb-input-bg', '#090F1A');
    r.setProperty('--sb-input-border', '#1E3557');
    r.setProperty('--input-bg', '#090F1A');
    r.setProperty('--input-border', '#1E3557');
    r.setProperty('--input-placeholder', 'rgba(143,175,207,0.6)');
  } else {
    const sbHover = hexToRgba(t.sbMain, 0.05);
    const sbBorderSubtle = hexToRgba(t.sbMain, 0.10);
    r.setProperty('--sb-item-hover', sbHover); 
    r.setProperty('--sb-item-active', hexToRgba(t.sbMain, 0.10));
    r.setProperty('--sb-border', sbBorderSubtle); 
    r.setProperty('--sb-muted', hexToRgba(t.sbMain, 0.40));
    r.setProperty('--sb-input-bg', sbHover);
    r.setProperty('--sb-input-border', sbBorderSubtle);
    r.setProperty('--input-bg', t.mainCard || (isDark ? 'rgba(0,0,0,0.2)' : '#ffffff'));
    r.setProperty('--input-border', t.cardBorder || hexToRgba(t.sbMain, 0.15));
    r.setProperty('--input-placeholder', hexToRgba(t.sbMain, 0.45));
  }

  const isMainWhite = isWhiteOverride !== undefined ? isWhiteOverride : getMainBgWhiteForTheme(key);
  document.documentElement.setAttribute('data-main-white', isMainWhite ? 'true' : 'false');

  if (isMainWhite) {
    const isCrispBorderTheme = key === 'white' || key === 'gray';
    const mainBorder = key === 'white' ? '#8C8C8C' : key === 'gray' ? '#9A9A9A' : '#E2E8F0';
    const ctrlBorder = key === 'white' ? '#8C8C8C' : key === 'gray' ? '#9A9A9A' : '#CBD5E1';
    r.setProperty('--main-bg', '#FFFFFF');
    r.setProperty('--main-text', '#0F172A');
    r.setProperty('--main-muted', isCrispBorderTheme ? '#525252' : '#64748B');
    r.setProperty('--card-bg', '#FFFFFF');
    r.setProperty('--card-border', mainBorder);
    r.setProperty('--footer-bg', 'rgba(255, 255, 255, 0.95)');
    r.setProperty('--footer-border', mainBorder);
    r.setProperty('--scrollbar-thumb', 'rgba(0, 0, 0, 0.22)');
    r.setProperty('--scrollbar-track', 'transparent');
    r.setProperty('--scrollbar-thumb-hover', 'rgba(0, 0, 0, 0.40)');
    r.setProperty('--heading-color', '#0F172A');
    r.setProperty('--speaker-color', isCrispBorderTheme ? '#525252' : '#64748B');
    r.setProperty('--date-accent', t.dateAccent);
    r.setProperty('--summary-bg', isCrispBorderTheme ? '#F3F3F3' : '#F8FAFC');
    r.setProperty('--summary-border', isDark ? (key === 'red' ? '#DC2626' : key === 'midnight' ? '#2563EB' : '#CBD5E1') : (isCrispBorderTheme ? mainBorder : t.summaryBorder));
    r.setProperty('--summary-text', '#0F172A');
    r.setProperty('--summary-label', isDark ? (key === 'red' ? '#B91C1C' : key === 'midnight' ? '#1D4ED8' : '#334155') : t.summaryLabel);
    r.setProperty('--btn-bg', '#FFFFFF');
    r.setProperty('--btn-text', '#0F172A');
    r.setProperty('--btn-border', ctrlBorder);
    r.setProperty('--btn-hover', isCrispBorderTheme ? '#EFEFEF' : '#F1F5F9');
    r.setProperty('--input-bg', '#FFFFFF');
    r.setProperty('--input-border', ctrlBorder);
    r.setProperty('--input-placeholder', isCrispBorderTheme ? '#6B7280' : '#94A3B8');
    r.setProperty('--line-hover-bg', 'rgba(0, 0, 0, 0.04)');
    r.setProperty('--table-header-bg', isCrispBorderTheme ? '#EFEFEF' : '#F1F5F9');
    r.setProperty('--table-row-alt', '#F8FAFC');
    r.setProperty('--quote-bg', '#F8FAFC');
    r.setProperty('--link-color', '#2563EB');
    r.setProperty('--code-bg', isCrispBorderTheme ? '#F3F3F3' : '#F1F5F9');
    r.setProperty('--code-border', mainBorder);
    r.setProperty('--code-color', '#0F172A');
  } else {
    r.setProperty('--main-bg', t.mainBg);
    r.setProperty('--main-text', t.mainText);
    r.setProperty('--main-muted', key === 'gray' ? '#525252' : hexToRgba(t.mainText, 0.35));
    r.setProperty('--card-bg', t.mainCard);
    r.setProperty('--card-border', t.cardBorder);
    r.setProperty('--footer-bg', t.footerBg);
    r.setProperty('--footer-border', t.footerBorder);
    r.setProperty('--scrollbar-thumb', t.scrollbar);
    r.setProperty('--scrollbar-track', isDark ? 'rgba(0,0,0,0.2)' : 'transparent');
    r.setProperty('--scrollbar-thumb-hover', isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)');
    r.setProperty('--heading-color', t.mainText);
    r.setProperty('--speaker-color', key === 'gray' ? '#525252' : hexToRgba(t.mainText, 0.4));
    r.setProperty('--date-accent', t.dateAccent);
    r.setProperty('--summary-bg', t.summaryBg);
    r.setProperty('--summary-border', t.summaryBorder);
    r.setProperty('--summary-text', t.summaryText);
    r.setProperty('--summary-label', t.summaryLabel);
    r.setProperty('--btn-bg', t.btnBg);
    r.setProperty('--btn-text', t.btnText);
    r.setProperty('--btn-border', t.btnBorder);
    r.setProperty('--btn-hover', t.btnHover);
    r.setProperty('--input-bg', t.mainCard || (isDark ? 'rgba(0,0,0,0.2)' : '#ffffff'));
    r.setProperty('--input-border', t.cardBorder || hexToRgba(t.sbMain, 0.15));
    r.setProperty('--input-placeholder', key === 'gray' ? '#666666' : hexToRgba(t.sbMain, 0.45));
    r.setProperty('--line-hover-bg', isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)');
    r.setProperty('--table-header-bg', isDark ? 'rgba(255, 255, 255, 0.08)' : (key === 'gray' ? '#E6E6E6' : '#F1F5F9'));
    r.setProperty('--table-row-alt', isDark ? 'rgba(255, 255, 255, 0.04)' : '#F8FAFC');
    r.setProperty('--quote-bg', isDark ? 'rgba(255, 255, 255, 0.05)' : (key === 'gray' ? '#EFEFEF' : '#F8FAFC'));
    r.setProperty('--link-color', t.sbAccent || '#3B82F6');
    r.setProperty('--code-bg', isDark ? 'rgba(255, 255, 255, 0.08)' : (key === 'gray' ? '#EFEFEF' : '#F1F5F9'));
    r.setProperty('--code-border', t.cardBorder || 'transparent');
    r.setProperty('--code-color', t.sbAccent || 'inherit');
  }

  r.setProperty('--panel-bg', t.panelBg); r.setProperty('--panel-border', t.panelBorder);
  r.setProperty('--panel-text', t.panelText || 'rgba(255,255,255,0.85)');
  r.setProperty('--panel-muted', t.panelMuted || 'rgba(255,255,255,0.35)');
  r.setProperty('--panel-tab-active', t.panelTabActive || '#fff');
  r.setProperty('--panel-tab-border', t.panelTabBorder || 'rgba(255,255,255,0.08)');
  r.setProperty('--panel-item-bg', t.panelItemBg || 'rgba(255,255,255,0.06)');
  r.setProperty('--panel-item-border', t.panelItemBorder || 'rgba(255,255,255,0.10)');
  r.setProperty('--panel-slider-bg', t.panelSliderBg || 'rgba(255,255,255,0.15)');
  r.setProperty('--panel-scrollbar', t.panelScrollbar || 'rgba(255,255,255,0.10)');
  r.setProperty('--sb-item-opacity', t.sbItemOpacity || '0.85');
  r.setProperty('--sb-category-opacity', t.sbCategoryOpacity || '0.85');
  r.setProperty('--sb-category-color', t.sbMutedOverride || t.sbMain || '');
}
