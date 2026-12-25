// ============================================================================
// フォルダー別スマートビジュアル＆カバー生成ユーティリティ
// ============================================================================

import colConcreteWeatheredUrl from './assets/images/col_concrete_weathered_1798191732650.jpg';
import colConcreteTerrazzoUrl from './assets/images/col_concrete_terrazzo_1798191759343.jpg';
import colConcreteBoardformedUrl from './assets/images/col_concrete_boardformed_1798201206349.jpg';
import colWoodWalnutUrl from './assets/images/col_wood_walnut_1798191732246.jpg';
import colWoodDriftwoodUrl from './assets/images/col_wood_driftwood_1798191760930.jpg';
import colWoodCharredUrl from './assets/images/col_wood_charred_1798201208602.jpg';
import colLeavesForestUrl from './assets/images/col_leaves_forest_1798191732121.jpg';
import colLeavesAutumnUrl from './assets/images/col_leaves_autumn_1798191758770.jpg';
import colLeavesMossUrl from './assets/images/col_leaves_moss_1798201208914.jpg';
import colEarthTerracottaUrl from './assets/images/col_earth_terracotta_1798191730871.jpg';
import colEarthBasaltUrl from './assets/images/col_earth_basalt_1798191759640.jpg';
import colEarthSandstoneUrl from './assets/images/col_earth_sandstone_1798201208746.jpg';
import colBrickTerracottaUrl from './assets/images/col_brick_terracotta_1798191734747.jpg';
import colBrickSlateUrl from './assets/images/col_brick_slate_1798191762702.jpg';
import colBrickCinderUrl from './assets/images/col_brick_cinder_1798201209355.jpg';
import colIceGlacialUrl from './assets/images/col_ice_glacial_1798191733996.jpg';
import colIceFrostUrl from './assets/images/col_ice_frost_1798191760455.jpg';
import colIceDeepUrl from './assets/images/col_ice_deep_1798201209645.jpg';

export type FolderCoverStyle = 'illustration' | 'photo' | 'pattern' | 'solid';
export type FolderColorTone =
  | 'natural'
  | 'gradient-mono'
  | 'gradient-dual'
  | 'dark-earth'
  | 'smoky-pastel'
  | 'monochrome'
  | 'slate-navy'
  | 'raw'
  | 'custom';
export type FolderTextureMixMode = 'random' | 'single';
export type GradientDirection = 'light-to-dark' | 'dark-to-light';
export type FolderTextureType =
  | 'auto'
  | 'concrete'
  | 'wood'
  | 'leaves'
  | 'earth'
  | 'brick'
  | 'ice'
  | 'hairline'
  | 'grid'
  | 'grain'
  | 'dots'
  | 'hatch';
export type FolderCoverLayout = 'banner' | 'card-bg';
export type FolderCoverPosition = 'top' | 'center' | 'bottom' | string | number;

/**
 * 位置指定（'top' | 'center' | 'bottom' またはパーセント文字列/数値）を 0〜100 の数値に変換
 */
export function parsePositionPercent(pos?: FolderCoverPosition): number {
  if (pos === undefined || pos === null) return 50;
  if (pos === 'top') return 0;
  if (pos === 'center') return 50;
  if (pos === 'bottom') return 100;
  if (typeof pos === 'number') {
    return Math.max(0, Math.min(100, Math.round(pos)));
  }
  const parsed = parseFloat(String(pos).replace('%', ''));
  return isNaN(parsed) ? 50 : Math.max(0, Math.min(100, Math.round(parsed)));
}

export interface FolderVisualSettings {
  enabled: boolean;
  style: FolderCoverStyle;
  colorTone?: FolderColorTone;
  customTintColor?: string;
  solidColorTone?: FolderColorTone;
  solidCustomTintColor?: string;
  textureType?: FolderTextureType;
  textureMixMode?: FolderTextureMixMode;
  shuffleSeed?: number;
  gradientBaseColor?: string;
  gradientStartColor?: string;
  gradientEndColor?: string;
  gradientDirection?: GradientDirection;
  deriveSubGradient?: boolean;
  solidGradientBaseColor?: string;
  solidGradientStartColor?: string;
  solidGradientEndColor?: string;
  solidGradientDirection?: GradientDirection;
  solidDeriveSubGradient?: boolean;
  layout: FolderCoverLayout;
  opacity: number; // 0.1 ~ 1.0
  brightness?: number; // 0.7 ~ 1.4
  cardBgVeilOpacity?: number; // 0.0 ~ 0.95 (全面背景時のカード全体白ベール濃度)
  cardBgIconOpacity?: number; // 0.0 ~ 1.0 (全面背景時のアイコン・ボタン背景の不透明度)
  defaultPosition?: FolderCoverPosition; // 全体のデフォルト位置
  customCovers: Record<string, string>; // folderPath or name -> custom URL or Data URI
  variations?: Record<string, number>;  // folderPath or name -> variation index
  customPositions?: Record<string, FolderCoverPosition>; // folderPath or name -> 'top' | 'center' | 'bottom' or percentage string/number
}

export const DEFAULT_FOLDER_VISUAL_SETTINGS: FolderVisualSettings = {
  enabled: false,
  style: 'illustration',
  colorTone: 'dark-earth',
  customTintColor: '#5C6B57',
  solidColorTone: 'gradient-mono',
  solidCustomTintColor: '#5C6B57',
  textureType: 'auto',
  textureMixMode: 'random',
  shuffleSeed: 0,
  gradientBaseColor: '#B85D43',
  gradientStartColor: '#5B8A82',
  gradientEndColor: '#A86B58',
  gradientDirection: 'light-to-dark',
  deriveSubGradient: true,
  solidGradientBaseColor: '#B85D43',
  solidGradientStartColor: '#5B8A82',
  solidGradientEndColor: '#A86B58',
  solidGradientDirection: 'light-to-dark',
  solidDeriveSubGradient: true,
  layout: 'banner',
  opacity: 1.0,
  brightness: 1.05,
  cardBgVeilOpacity: 0.0,
  cardBgIconOpacity: 0.7,
  defaultPosition: 'center',
  customCovers: {},
  variations: {},
  customPositions: {}
};

export interface ActiveColorConfig {
  colorTone: FolderColorTone;
  customTintColor: string;
  gradientBaseColor: string;
  gradientStartColor: string;
  gradientEndColor: string;
  gradientDirection: GradientDirection;
  deriveSubGradient: boolean;
}

export function getActiveColorConfig(
  settings: FolderVisualSettings,
  styleOverride?: FolderCoverStyle
): ActiveColorConfig {
  const style = styleOverride ?? settings.style;
  if (style === 'solid') {
    const rawTone = settings.solidColorTone || 'gradient-mono';
    return {
      colorTone: rawTone === 'natural' ? 'dark-earth' : rawTone,
      customTintColor: settings.solidCustomTintColor || '#5C6B57',
      gradientBaseColor: settings.solidGradientBaseColor || '#B85D43',
      gradientStartColor: settings.solidGradientStartColor || '#5B8A82',
      gradientEndColor: settings.solidGradientEndColor || '#A86B58',
      gradientDirection: settings.solidGradientDirection || 'light-to-dark',
      deriveSubGradient: settings.solidDeriveSubGradient !== false
    };
  }
  return {
    colorTone: settings.colorTone || 'dark-earth',
    customTintColor: settings.customTintColor || '#5C6B57',
    gradientBaseColor: settings.gradientBaseColor || '#B85D43',
    gradientStartColor: settings.gradientStartColor || '#5B8A82',
    gradientEndColor: settings.gradientEndColor || '#A86B58',
    gradientDirection: settings.gradientDirection || 'light-to-dark',
    deriveSubGradient: settings.deriveSubGradient !== false
  };
}

export function withUpdatedActiveColor(
  settings: FolderVisualSettings,
  patch: Partial<ActiveColorConfig>,
  styleOverride?: FolderCoverStyle
): FolderVisualSettings {
  const style = styleOverride ?? settings.style;
  const next: FolderVisualSettings = { ...settings };
  if (style === 'solid') {
    if (patch.colorTone !== undefined) {
      next.solidColorTone = patch.colorTone === 'natural' ? 'dark-earth' : patch.colorTone;
    }
    if (patch.customTintColor !== undefined) next.solidCustomTintColor = patch.customTintColor;
    if (patch.gradientBaseColor !== undefined) next.solidGradientBaseColor = patch.gradientBaseColor;
    if (patch.gradientStartColor !== undefined) next.solidGradientStartColor = patch.gradientStartColor;
    if (patch.gradientEndColor !== undefined) next.solidGradientEndColor = patch.gradientEndColor;
    if (patch.gradientDirection !== undefined) next.solidGradientDirection = patch.gradientDirection;
    if (patch.deriveSubGradient !== undefined) next.solidDeriveSubGradient = patch.deriveSubGradient;
    return next;
  }
  if (patch.colorTone !== undefined) next.colorTone = patch.colorTone;
  if (patch.customTintColor !== undefined) next.customTintColor = patch.customTintColor;
  if (patch.gradientBaseColor !== undefined) next.gradientBaseColor = patch.gradientBaseColor;
  if (patch.gradientStartColor !== undefined) next.gradientStartColor = patch.gradientStartColor;
  if (patch.gradientEndColor !== undefined) next.gradientEndColor = patch.gradientEndColor;
  if (patch.gradientDirection !== undefined) next.gradientDirection = patch.gradientDirection;
  if (patch.deriveSubGradient !== undefined) next.deriveSubGradient = patch.deriveSubGradient;
  return next;
}

export function loadFolderVisualSettings(): FolderVisualSettings {
  try {
    const raw = localStorage.getItem('lv_folder_visual_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      const merged: FolderVisualSettings = { ...DEFAULT_FOLDER_VISUAL_SETTINGS, ...parsed };
      if (parsed.solidColorTone === undefined && parsed.style === 'solid' && parsed.colorTone) {
        merged.solidColorTone = parsed.colorTone === 'natural' ? 'gradient-mono' : parsed.colorTone;
        if (parsed.customTintColor) merged.solidCustomTintColor = parsed.customTintColor;
        if (parsed.gradientBaseColor) merged.solidGradientBaseColor = parsed.gradientBaseColor;
        if (parsed.gradientStartColor) merged.solidGradientStartColor = parsed.gradientStartColor;
        if (parsed.gradientEndColor) merged.solidGradientEndColor = parsed.gradientEndColor;
        if (parsed.gradientDirection) merged.solidGradientDirection = parsed.gradientDirection;
        if (parsed.deriveSubGradient !== undefined) merged.solidDeriveSubGradient = parsed.deriveSubGradient;
      }
      if (merged.solidColorTone === 'natural') {
        merged.solidColorTone = 'dark-earth';
      }
      return merged;
    }
  } catch (e) {
    console.error('Failed to load folder visual settings', e);
  }
  return DEFAULT_FOLDER_VISUAL_SETTINGS;
}

export function saveFolderVisualSettings(settings: FolderVisualSettings) {
  try {
    localStorage.setItem('lv_folder_visual_settings', JSON.stringify(settings));
    window.dispatchEvent(new Event('folderVisualSettingsChanged'));
  } catch (e) {
    console.error('Failed to save folder visual settings', e);
  }
}

/**
 * ローカル画像ファイルを読み込み、最適化してData URI (base64) に変換
 */
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      if (!src) {
        reject(new Error('Failed to read file'));
        return;
      }
      
      // SVGや小型画像（300KB以下）は変換劣化を避けるためそのまま使用
      if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg') || file.size < 300 * 1024) {
        resolve(src);
        return;
      }

      const img = new Image();
      img.onload = () => {
        try {
          const MAX_W = 1200;
          const MAX_H = 700;
          let w = img.width;
          let h = img.height;
          if (w > MAX_W || h > MAX_H) {
            const ratio = Math.min(MAX_W / w, MAX_H / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const format = (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')) ? 'image/png' : 'image/jpeg';
            resolve(canvas.toDataURL(format, 0.88));
          } else {
            resolve(src);
          }
        } catch {
          resolve(src);
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// テーマカテゴリーのキーワード定義
export interface CategoryTheme {
  id: string;
  keywords: string[];
  title: string;
  badge: string;
  gradient: [string, string];
  illustrationSvgs: string[];
  photoUrls: string[];
}

const CATEGORY_THEMES: CategoryTheme[] = [
  {
    id: 'ai',
    keywords: ['ai', 'エージェント', 'gpt', 'claude', 'gemini', 'テクノロジー', 'tech', 'bot', '機械学習', 'llm', 'deep', 'ロボット', '人工知能'],
    title: 'AI & Technology',
    badge: '⚡ AI / TECH',
    gradient: ['#0f172a', '#1e3a8a'],
    photoUrls: [
      'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ai1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#1e1b4b"/>
            <stop offset="50%" stop-color="#312e81"/>
            <stop offset="100%" stop-color="#0284c7"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ai1)"/>
        <circle cx="270" cy="60" r="45" fill="#38bdf8" opacity="0.15"/>
        <circle cx="50" cy="30" r="30" fill="#818cf8" opacity="0.12"/>
        <g stroke="#38bdf8" stroke-width="1.5" opacity="0.75" fill="none">
          <path d="M 40,80 L 100,40 L 170,75 L 240,35 L 290,65"/>
          <path d="M 80,100 L 140,90 L 200,45 L 260,85"/>
          <path d="M 100,40 L 140,90"/>
          <path d="M 170,75 L 200,45"/>
          <path d="M 240,35 L 260,85"/>
        </g>
        <circle cx="40" cy="80" r="4" fill="#38bdf8"/>
        <circle cx="100" cy="40" r="5" fill="#818cf8"/>
        <circle cx="170" cy="75" r="5" fill="#38bdf8"/>
        <circle cx="200" cy="45" r="4" fill="#a855f7"/>
        <circle cx="240" cy="35" r="6" fill="#38bdf8"/>
        <circle cx="260" cy="85" r="4" fill="#818cf8"/>
        <circle cx="290" cy="65" r="5" fill="#38bdf8"/>
        <g transform="translate(145, 25)" opacity="0.9">
          <rect x="0" y="0" width="30" height="30" rx="6" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
          <path d="M 7,15 L 23,15 M 15,7 L 15,23" stroke="#818cf8" stroke-width="2" stroke-linecap="round"/>
          <circle cx="15" cy="15" r="3" fill="#38bdf8"/>
        </g>
      </svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ai2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#090d16"/>
            <stop offset="50%" stop-color="#1e1b4b"/>
            <stop offset="100%" stop-color="#6366f1"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ai2)"/>
        <g transform="translate(60, 20)" stroke="#67e8f9" stroke-width="2" fill="none">
          <polygon points="100,10 140,30 140,70 100,90 60,70 60,30"/>
          <line x1="100" y1="10" x2="100" y2="50"/>
          <line x1="60" y1="70" x2="100" y2="50"/>
          <line x1="140" y1="70" x2="100" y2="50"/>
          <circle cx="100" cy="50" r="8" fill="#818cf8"/>
        </g>
        <g fill="#38bdf8" opacity="0.6">
          <circle cx="260" cy="35" r="3"/><circle cx="280" cy="55" r="4"/><circle cx="250" cy="75" r="3"/>
          <circle cx="45" cy="45" r="4"/><circle cx="35" cy="75" r="3"/>
        </g>
      </svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ai3" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#030712"/>
            <stop offset="50%" stop-color="#111827"/>
            <stop offset="100%" stop-color="#0284c7"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ai3)"/>
        <g stroke="#38bdf8" stroke-width="1.5" fill="none" opacity="0.85">
          <circle cx="160" cy="60" r="40" stroke-dasharray="4 4"/>
          <circle cx="160" cy="60" r="25"/>
          <circle cx="160" cy="60" r="10" fill="#38bdf8"/>
          <line x1="80" y1="60" x2="120" y2="60"/>
          <line x1="200" y1="60" x2="240" y2="60"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'music',
    keywords: ['音楽', 'エンタメ', 'music', 'audio', 'sound', 'バンド', 'ボカロ', 'ライブ', 'ソング', '歌', 'cd', 'アルバム', '演劇', '声優'],
    title: 'Music & Entertainment',
    badge: '🎵 MUSIC',
    gradient: ['#18181b', '#701a75'],
    photoUrls: [
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_mu1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3b0764"/>
            <stop offset="50%" stop-color="#701a75"/>
            <stop offset="100%" stop-color="#db2777"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_mu1)"/>
        <circle cx="250" cy="60" r="50" fill="#09090b" stroke="#f472b6" stroke-width="1.5" opacity="0.8"/>
        <circle cx="250" cy="60" r="35" fill="none" stroke="#a21caf" stroke-width="1" opacity="0.6"/>
        <circle cx="250" cy="60" r="20" fill="none" stroke="#f472b6" stroke-width="1" opacity="0.6"/>
        <circle cx="250" cy="60" r="10" fill="#db2777"/>
        <g fill="#f472b6" opacity="0.85">
          <rect x="30" y="70" width="6" height="30" rx="3"/>
          <rect x="42" y="45" width="6" height="55" rx="3"/>
          <rect x="54" y="25" width="6" height="75" rx="3"/>
          <rect x="66" y="50" width="6" height="50" rx="3"/>
          <rect x="78" y="35" width="6" height="65" rx="3"/>
          <rect x="90" y="60" width="6" height="40" rx="3"/>
          <rect x="102" y="40" width="6" height="60" rx="3"/>
          <rect x="114" y="20" width="6" height="80" rx="3"/>
          <rect x="126" y="55" width="6" height="45" rx="3"/>
          <rect x="138" y="75" width="6" height="25" rx="3"/>
        </g>
        <path d="M 175,45 Q 185,25 200,30 L 200,60 M 175,45 L 175,70" stroke="#fbcfe8" stroke-width="2.5" fill="none"/>
        <circle cx="170" cy="72" r="6" fill="#fbcfe8"/>
        <circle cx="195" cy="62" r="6" fill="#fbcfe8"/>
      </svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_mu2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#18181b"/>
            <stop offset="50%" stop-color="#4c1d95"/>
            <stop offset="100%" stop-color="#c026d3"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_mu2)"/>
        <g transform="translate(100, 20)" stroke="#f472b6" stroke-width="3" fill="none">
          <path d="M 20,60 C 20,25 90,25 90,60"/>
          <rect x="10" y="55" width="20" height="30" rx="6" fill="#ec4899"/>
          <rect x="80" y="55" width="20" height="30" rx="6" fill="#ec4899"/>
        </g>
        <circle cx="50" cy="40" r="15" fill="#a855f7" opacity="0.3"/>
        <circle cx="260" cy="70" r="25" fill="#f43f5e" opacity="0.25"/>
      </svg>`
    ]
  },
  {
    id: 'game',
    keywords: ['ゲーム', 'game', 'rpg', 'steam', 'switch', 'ps5', '攻略', 'プレイ', '任天堂', 'ポケモン', 'ソシャゲ', 'ゲーミング'],
    title: 'Gaming & Interactive',
    badge: '🎮 GAMING',
    gradient: ['#052e16', '#14532d'],
    photoUrls: [
      'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1612287233215-68a8677c772b?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_gm1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#022c22"/>
            <stop offset="50%" stop-color="#065f46"/>
            <stop offset="100%" stop-color="#10b981"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_gm1)"/>
        <g fill="#34d399" opacity="0.25">
          <rect x="240" y="20" width="12" height="12"/>
          <rect x="256" y="20" width="12" height="12"/>
          <rect x="256" y="36" width="12" height="12"/>
          <rect x="272" y="36" width="12" height="12"/>
          <rect x="288" y="20" width="12" height="12"/>
        </g>
        <g transform="translate(60, 28)">
          <path d="M 25,10 C 15,10 5,20 5,45 C 5,60 15,68 30,68 C 45,68 55,55 70,55 C 85,55 95,68 110,68 C 125,68 135,60 135,45 C 135,20 125,10 115,10 Z" fill="#047857" stroke="#6ee7b7" stroke-width="2.5"/>
          <rect x="26" y="27" width="10" height="26" fill="#a7f3d0" rx="2"/>
          <rect x="18" y="35" width="26" height="10" fill="#a7f3d0" rx="2"/>
          <circle cx="108" cy="32" r="4" fill="#fbbf24"/>
          <circle cx="118" cy="42" r="4" fill="#f87171"/>
          <circle cx="98" cy="42" r="4" fill="#60a5fa"/>
          <circle cx="108" cy="52" r="4" fill="#34d399"/>
        </g>
      </svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_gm2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="50%" stop-color="#064e3b"/>
            <stop offset="100%" stop-color="#059669"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_gm2)"/>
        <g stroke="#34d399" stroke-width="2" fill="none">
          <polygon points="160,20 220,60 160,100 100,60"/>
          <polygon points="160,35 200,60 160,85 120,60" fill="#10b981" opacity="0.4"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'movie',
    keywords: ['映画', '特撮', 'movie', 'film', 'cinema', 'アニメ', 'hero', 'ライダー', 'ウルトラ', '戦隊', 'ドラマ', '劇場版', '怪獣', 'godzilla'],
    title: 'Cinema & Tokusatsu',
    badge: '🎬 CINEMA / HERO',
    gradient: ['#450a0a', '#991b1b'],
    photoUrls: [
      'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_mv1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#450a0a"/>
            <stop offset="50%" stop-color="#7f1d1d"/>
            <stop offset="100%" stop-color="#ea580c"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_mv1)"/>
        <polygon points="50,0 120,120 280,120 150,0" fill="#fef08a" opacity="0.12"/>
        <g transform="translate(40, 25)">
          <rect x="0" y="0" width="90" height="68" rx="4" fill="#1c1917" stroke="#fca5a5" stroke-width="2"/>
          <rect x="0" y="0" width="90" height="20" fill="#292524"/>
          <polygon points="10,0 22,0 12,20 0,20" fill="#ffffff"/>
          <polygon points="34,0 46,0 36,20 24,20" fill="#ffffff"/>
          <polygon points="58,0 70,0 60,20 48,20" fill="#ffffff"/>
          <polygon points="82,0 90,0 84,20 72,20" fill="#ffffff"/>
          <polygon points="45,35 48,44 57,44 50,50 53,59 45,53 37,59 40,50 33,44 42,44" fill="#f59e0b"/>
        </g>
        <g transform="translate(200, 30)">
          <polygon points="50,10 75,55 25,55" fill="none" stroke="#fef08a" stroke-width="2.5" opacity="0.8"/>
          <circle cx="50" cy="40" r="10" fill="#ef4444"/>
        </g>
      </svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_mv2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#18181b"/>
            <stop offset="50%" stop-color="#991b1b"/>
            <stop offset="100%" stop-color="#f59e0b"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_mv2)"/>
        <g transform="translate(80, 20)" fill="none" stroke="#fef08a" stroke-width="2">
          <circle cx="80" cy="40" r="30"/>
          <circle cx="80" cy="40" r="10" fill="#ef4444"/>
          <path d="M 30,70 L 130,70"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'design',
    keywords: ['デザイン', 'クリエイティブ', 'design', 'creative', 'ui', 'ux', 'イラスト', 'アート', 'art', 'グラフィック', 'ロゴ', 'フォント', '配色'],
    title: 'Design & Creative',
    badge: '🎨 DESIGN / ART',
    gradient: ['#4c1d95', '#c026d3'],
    photoUrls: [
      'https://images.unsplash.com/photo-1558655146-d09347e92766?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ds1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#311042"/>
            <stop offset="50%" stop-color="#581c87"/>
            <stop offset="100%" stop-color="#ec4899"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ds1)"/>
        <circle cx="70" cy="60" r="42" fill="none" stroke="#f472b6" stroke-width="2" stroke-dasharray="6,4" opacity="0.6"/>
        <circle cx="55" cy="45" r="12" fill="#38bdf8"/>
        <circle cx="85" cy="45" r="12" fill="#f43f5e"/>
        <circle cx="55" cy="75" r="12" fill="#fbbf24"/>
        <circle cx="85" cy="75" r="12" fill="#4ade80"/>
        <path d="M 150,90 C 180,20 220,110 270,35" stroke="#fdf4ff" stroke-width="3" fill="none"/>
        <circle cx="180" cy="48" r="4" fill="#a855f7" stroke="#ffffff" stroke-width="1.5"/>
        <circle cx="240" cy="72" r="4" fill="#a855f7" stroke="#ffffff" stroke-width="1.5"/>
        <circle cx="270" cy="35" r="6" fill="#ec4899" stroke="#ffffff" stroke-width="2"/>
      </svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ds2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="50%" stop-color="#3b0764"/>
            <stop offset="100%" stop-color="#06b6d4"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ds2)"/>
        <g stroke="#38bdf8" stroke-width="2" fill="none">
          <rect x="50" y="30" width="50" height="50" rx="4"/>
          <circle cx="160" cy="55" r="25"/>
          <polygon points="250,30 280,80 220,80"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'dev',
    keywords: ['開発', 'ツール', 'アプリ', 'dev', 'code', 'プログラミング', '企画', 'script', 'python', 'react', 'ts', 'js', 'エンジニア', 'システム'],
    title: 'Tools & Engineering',
    badge: '💻 DEV / TOOLS',
    gradient: ['#0f172a', '#334155'],
    photoUrls: [
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_dv1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#090d16"/>
            <stop offset="50%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#0284c7"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_dv1)"/>
        <g transform="translate(40, 20)">
          <rect x="0" y="0" width="150" height="80" rx="6" fill="#020617" stroke="#38bdf8" stroke-width="1.5"/>
          <rect x="0" y="0" width="150" height="18" fill="#1e293b"/>
          <circle cx="10" cy="9" r="3" fill="#ef4444"/>
          <circle cx="18" cy="9" r="3" fill="#f59e0b"/>
          <circle cx="26" cy="9" r="3" fill="#10b981"/>
          <text x="12" y="38" font-family="monospace" font-size="12" fill="#38bdf8" font-weight="bold">&gt; npm run dev</text>
          <text x="12" y="56" font-family="monospace" font-size="11" fill="#4ade80">✓ Ready on :3000</text>
        </g>
        <g transform="translate(225, 25)" stroke="#38bdf8" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M 20,15 L 5,35 L 20,55"/>
          <path d="M 45,15 L 60,35 L 45,55"/>
          <line x1="38" y1="12" x2="27" y2="58" stroke="#f59e0b" stroke-width="2.5"/>
        </g>
      </svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_dv2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#052e16"/>
            <stop offset="50%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#3b82f6"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_dv2)"/>
        <g transform="translate(60, 25)" fill="none" stroke="#38bdf8" stroke-width="2">
          <path d="M 30,10 L 10,35 L 30,60"/>
          <path d="M 80,10 L 100,35 L 80,60"/>
          <line x1="65" y1="10" x2="45" y2="60" stroke="#f59e0b"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'life',
    keywords: ['生活', 'ライフ', '住宅', '車', '住まい', 'life', 'home', 'car', 'インテリア', '料理', 'レシピ', '家電', '環境', '健康', '散歩'],
    title: 'Life & Environment',
    badge: '🏡 LIFE / HOME',
    gradient: ['#14532d', '#15803d'],
    photoUrls: [
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_lf1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#14532d"/>
            <stop offset="50%" stop-color="#15803d"/>
            <stop offset="100%" stop-color="#84cc16"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_lf1)"/>
        <circle cx="260" cy="40" r="24" fill="#fef08a" opacity="0.3"/>
        <g transform="translate(45, 25)">
          <polygon points="40,5 5,35 75,35" fill="#fde047" stroke="#ffffff" stroke-width="2"/>
          <rect x="15" y="35" width="50" height="35" fill="#ffffff" rx="2"/>
          <rect x="32" y="45" width="16" height="25" fill="#854d0e"/>
          <rect x="20" y="42" width="10" height="10" fill="#38bdf8"/>
          <circle cx="95" cy="40" r="18" fill="#4ade80"/>
          <rect x="92" y="55" width="6" height="15" fill="#713f12"/>
        </g>
        <g transform="translate(160, 45)">
          <path d="M 10,25 Q 25,25 35,15 Q 45,5 70,5 Q 90,5 105,18 L 120,22 C 125,22 130,28 130,35 L 5,35 C 5,28 8,25 10,25 Z" fill="#bbf7d0" opacity="0.9"/>
          <circle cx="30" cy="38" r="8" fill="#1e293b"/>
          <circle cx="105" cy="38" r="8" fill="#1e293b"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'nostalgia',
    keywords: ['懐かしい', '思い出', 'レトロ', '昭和', 'nostalgia', 'retro', 'memory', '歴史', '昔', '記念', 'ノスタルジック', '少年時代'],
    title: 'Nostalgia & Memories',
    badge: '📻 NOSTALGIA',
    gradient: ['#78350f', '#b45309'],
    photoUrls: [
      'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1495567720989-cebdbdd97913?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ns1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#451a03"/>
            <stop offset="50%" stop-color="#78350f"/>
            <stop offset="100%" stop-color="#d97706"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ns1)"/>
        <circle cx="160" cy="110" r="60" fill="#fde68a" opacity="0.4"/>
        <g transform="translate(40, 25)">
          <rect x="0" y="0" width="100" height="64" rx="6" fill="#292524" stroke="#fde68a" stroke-width="2"/>
          <rect x="15" y="15" width="70" height="34" rx="4" fill="#44403c"/>
          <circle cx="35" cy="32" r="10" fill="#292524" stroke="#fde68a" stroke-width="1.5"/>
          <circle cx="65" cy="32" r="10" fill="#292524" stroke="#fde68a" stroke-width="1.5"/>
          <rect x="42" y="27" width="16" height="10" fill="#78716c"/>
        </g>
        <g stroke="#fed7aa" stroke-width="2" fill="none" opacity="0.8">
          <path d="M 210,50 Q 230,30 250,50 Q 270,70 290,50"/>
          <path d="M 210,65 Q 230,45 250,65 Q 270,85 290,65"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'finance',
    keywords: ['投資', '株式', '経済', 'finance', 'stock', 'money', '暗号資産', '仮想通貨', '相場', '配当', '積立', '金利', 'ドル', '円', 'トレード'],
    title: 'Finance & Markets',
    badge: '📈 FINANCE',
    gradient: ['#042f2e', '#0f766e'],
    photoUrls: [
      'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_fn1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#042f2e"/>
            <stop offset="50%" stop-color="#115e59"/>
            <stop offset="100%" stop-color="#14b8a6"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_fn1)"/>
        <g stroke="#2dd4bf" stroke-width="1.5">
          <line x1="45" y1="35" x2="45" y2="85"/>
          <rect x="38" y="45" width="14" height="25" fill="#0d9488"/>
          <line x1="85" y1="25" x2="85" y2="75"/>
          <rect x="78" y="32" width="14" height="30" fill="#2dd4bf"/>
          <line x1="125" y1="40" x2="125" y2="90"/>
          <rect x="118" y="50" width="14" height="28" fill="#0d9488"/>
        </g>
        <path d="M 30,85 L 75,65 L 120,72 L 170,45 L 220,50 L 285,18" fill="none" stroke="#5eead4" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="285" cy="18" r="6" fill="#facc15" stroke="#ffffff" stroke-width="2"/>
        <g transform="translate(230, 60)" fill="#facc15" stroke="#ca8a04" stroke-width="1.5">
          <ellipse cx="20" cy="30" rx="18" ry="6"/>
          <ellipse cx="20" cy="22" rx="18" ry="6"/>
          <ellipse cx="20" cy="14" rx="18" ry="6"/>
          <ellipse cx="20" cy="6" rx="18" ry="6"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'fortune',
    keywords: ['開運', '宝くじ', 'ギャンブル', '占い', 'fortune', 'lucky', '金運', '神社', 'パワースポット', '当選', '吉日', 'スピリチュアル'],
    title: 'Fortune & Luck',
    badge: '🍀 FORTUNE',
    gradient: ['#713f12', '#ca8a04'],
    photoUrls: [
      'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ft1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#422006"/>
            <stop offset="50%" stop-color="#854d0e"/>
            <stop offset="100%" stop-color="#eab308"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ft1)"/>
        <g fill="#fef08a" opacity="0.8">
          <polygon points="60,20 63,28 71,31 63,34 60,42 57,34 49,31 57,28"/>
          <polygon points="180,15 182,21 188,23 182,25 180,31 178,25 172,23 178,21"/>
          <polygon points="260,35 262,41 268,43 262,45 260,51 258,45 252,43 258,41"/>
        </g>
        <g transform="translate(100, 25)" fill="#4ade80" stroke="#15803d" stroke-width="1.5">
          <circle cx="20" cy="20" r="14"/>
          <circle cx="44" cy="20" r="14"/>
          <circle cx="20" cy="44" r="14"/>
          <circle cx="44" cy="44" r="14"/>
          <path d="M 32,36 Q 30,65 20,70" stroke="#15803d" stroke-width="3" fill="none"/>
        </g>
        <g transform="translate(200, 48)">
          <polygon points="15,20 45,20 55,40 5,40" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>
          <ellipse cx="30" cy="20" rx="15" ry="5" fill="#facc15"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'self',
    keywords: ['自己分析', '自分史', '誕生日', '牡牛座', '星座', 'ホロスコープ', '日記', 'メンタル', '振り返り', '内省', 'マインド', '哲学', '性格'],
    title: 'Self Analysis & Identity',
    badge: '🌌 IDENTITY',
    gradient: ['#1e1b4b', '#4338ca'],
    photoUrls: [
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_sf1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="50%" stop-color="#312e81"/>
            <stop offset="100%" stop-color="#6366f1"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_sf1)"/>
        <g stroke="#a5b4fc" stroke-width="1.5" opacity="0.8" fill="none">
          <path d="M 40,70 L 90,40 L 140,55 L 180,25 L 220,60 L 270,30 L 290,75"/>
          <path d="M 90,40 L 110,85 L 140,55"/>
          <path d="M 180,25 L 200,75 L 220,60"/>
        </g>
        <circle cx="40" cy="70" r="4" fill="#ffffff"/>
        <circle cx="90" cy="40" r="5" fill="#c7d2fe"/>
        <circle cx="110" cy="85" r="3" fill="#ffffff"/>
        <circle cx="140" cy="55" r="5" fill="#818cf8"/>
        <circle cx="180" cy="25" r="6" fill="#ffffff"/>
        <circle cx="200" cy="75" r="3" fill="#c7d2fe"/>
        <circle cx="220" cy="60" r="5" fill="#818cf8"/>
        <circle cx="270" cy="30" r="5" fill="#ffffff"/>
        <circle cx="290" cy="75" r="4" fill="#c7d2fe"/>
        <g transform="translate(145, 60)" stroke="#e0e7ff" stroke-width="2" fill="none">
          <circle cx="15" cy="25" r="10"/>
          <path d="M 5,15 Q 15,22 25,15"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'memo',
    keywords: ['日常', 'メモ', '備忘録', '緊急', 'todo', 'memo', 'note', 'タスク', '日課', '記録', '保存', '一覧', '連絡先'],
    title: 'Daily Notes & Quick Memo',
    badge: '📝 DAILY MEMO',
    gradient: ['#1e293b', '#475569'],
    photoUrls: [
      'https://images.unsplash.com/photo-1517842645767-c639042777db?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1507925921958-8a62f3d1a50d?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_mm1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#18181b"/>
            <stop offset="50%" stop-color="#3f3f46"/>
            <stop offset="100%" stop-color="#71717a"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_mm1)"/>
        <g transform="translate(45, 20)">
          <rect x="0" y="0" width="110" height="80" rx="4" fill="#f4f4f5" stroke="#e4e4e7" stroke-width="2"/>
          <line x1="25" y1="20" x2="95" y2="20" stroke="#a1a1aa" stroke-width="2"/>
          <line x1="25" y1="36" x2="95" y2="36" stroke="#a1a1aa" stroke-width="2"/>
          <line x1="25" y1="52" x2="95" y2="52" stroke="#a1a1aa" stroke-width="2"/>
          <line x1="25" y1="68" x2="70" y2="68" stroke="#a1a1aa" stroke-width="2"/>
          <circle cx="12" cy="20" r="4" fill="#22c55e"/>
          <circle cx="12" cy="36" r="4" fill="#22c55e"/>
          <circle cx="12" cy="52" r="4" fill="#3b82f6"/>
          <circle cx="12" cy="68" r="4" fill="#e4e4e7"/>
        </g>
        <g transform="translate(195, 30) rotate(35)">
          <rect x="0" y="0" width="12" height="60" rx="2" fill="#f59e0b"/>
          <polygon points="0,60 12,60 6,75" fill="#fde68a"/>
          <polygon points="4,70 8,70 6,75" fill="#18181b"/>
        </g>
      </svg>`
    ]
  },
  {
    id: 'future',
    keywords: ['将来', '今後', '未来', '目標', '暮らし', 'future', 'vision', 'goal', '夢', '計画', 'プラン', '方針'],
    title: 'Future & Vision',
    badge: '🚀 FUTURE VISION',
    gradient: ['#1e1b4b', '#0284c7'],
    photoUrls: [
      'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=600&auto=format&fit=crop&q=80'
    ],
    illustrationSvgs: [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
        <defs>
          <linearGradient id="g_ftr1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#0c0a09"/>
            <stop offset="50%" stop-color="#1e1b4b"/>
            <stop offset="100%" stop-color="#0284c7"/>
          </linearGradient>
        </defs>
        <rect width="320" height="120" fill="url(#g_ftr1)"/>
        <circle cx="160" cy="85" r="40" fill="#38bdf8" opacity="0.35"/>
        <polygon points="40,120 110,60 180,120" fill="#1e293b"/>
        <polygon points="130,120 210,40 290,120" fill="#0f172a"/>
        <polygon points="190,58 210,40 230,58" fill="#f0f9ff"/>
        <g transform="translate(230, 20)">
          <line x1="10" y1="40" x2="40" y2="10" stroke="#f0f9ff" stroke-width="3"/>
          <line x1="35" y1="5" x2="45" y2="15" stroke="#38bdf8" stroke-width="2.5"/>
          <polygon points="45,5 48,11 54,14 48,17 45,23 42,17 36,14 42,11" fill="#facc15"/>
        </g>
      </svg>`
    ]
  }
];

// デフォルトのフォルダー用ビジュアル
const DEFAULT_CATEGORY_THEME: CategoryTheme = {
  id: 'general',
  keywords: [],
  title: 'Folder Directory',
  badge: '📁 DIRECTORY',
  gradient: ['#1e293b', '#334155'],
  photoUrls: [
    'https://images.unsplash.com/photo-1507842229451-7f01be7f70d2?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&auto=format&fit=crop&q=80'
  ],
  illustrationSvgs: [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
      <defs>
        <linearGradient id="g_gen1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1e293b"/>
          <stop offset="50%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#64748b"/>
        </linearGradient>
      </defs>
      <rect width="320" height="120" fill="url(#g_gen1)"/>
      <g transform="translate(110, 25)" fill="#e2e8f0" opacity="0.85">
        <path d="M 10,0 L 40,0 L 50,12 L 90,12 C 95,12 100,17 100,22 L 100,60 C 100,65 95,70 90,70 L 10,70 C 5,70 0,65 0,60 L 0,10 C 0,5 5,0 10,0 Z" fill="#475569" stroke="#94a3b8" stroke-width="2"/>
      </g>
    </svg>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%">
      <defs>
        <linearGradient id="g_gen2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="50%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#3b82f6"/>
        </linearGradient>
      </defs>
      <rect width="320" height="120" fill="url(#g_gen2)"/>
      <g stroke="#60a5fa" stroke-width="2" fill="none" opacity="0.7">
        <circle cx="160" cy="60" r="35"/>
        <line x1="80" y1="60" x2="240" y2="60"/>
        <line x1="160" y1="20" x2="160" y2="100"/>
      </g>
    </svg>`
  ]
};

/**
 * フォルダー名から最適なテーマを自動判定して取得
 */
export function getCategoryTheme(folderName: string): CategoryTheme {
  if (!folderName) return DEFAULT_CATEGORY_THEME;
  // 00_, 01_, 02-, 1. などの数字・記号プレフィックスを取り除いたコア名もチェック
  const rawLower = folderName.toLowerCase().trim();
  const strippedLower = rawLower.replace(/^[\d_.\-\s]+/, '').trim();
  
  for (const theme of CATEGORY_THEMES) {
    if (theme.keywords.some(kw => {
      const k = kw.toLowerCase();
      return rawLower.includes(k) || (strippedLower && strippedLower.includes(k));
    })) {
      return theme;
    }
  }
  return DEFAULT_CATEGORY_THEME;
}

export interface TonePaletteEntry {
  name: string;
  base: string;
  end: string;
  ink: string;
  isLight: boolean;
}

export type PaletteToneKey = 'dark-earth' | 'smoky-pastel' | 'monochrome' | 'slate-navy';

export const FOLDER_COLOR_TONE_PALETTES: Record<PaletteToneKey, {
  labelJa: string;
  labelEn: string;
  colors: TonePaletteEntry[];
}> = {
  'dark-earth': {
    labelJa: 'ダークアース（色分け）',
    labelEn: 'Dark Earth',
    colors: [
      { name: 'Olive Moss', base: '#748C5E', end: '#4E613E', ink: '#D2DFC5', isLight: false },
      { name: 'Terracotta Rust', base: '#A86B58', end: '#784839', ink: '#EACBC1', isLight: false },
      { name: 'Deep Teal', base: '#5B8A82', end: '#3D615B', ink: '#C3DFDA', isLight: false },
      { name: 'Bronze Ochre', base: '#A68D5E', end: '#75623F', ink: '#EAE0CC', isLight: false },
      { name: 'Iron Slate', base: '#667994', end: '#455469', ink: '#CBD6E6', isLight: false },
      { name: 'Warm Umber', base: '#8F7564', end: '#635043', ink: '#E0D2C8', isLight: false },
      { name: 'Smoked Plum', base: '#8C6D7B', end: '#614954', ink: '#DFCDD5', isLight: false },
      { name: 'Charcoal Stone', base: '#7B8087', end: '#53575C', ink: '#D4D7DC', isLight: false }
    ]
  },
  'smoky-pastel': {
    labelJa: 'スモーキーパステル（色分け）',
    labelEn: 'Smoky Pastel',
    colors: [
      { name: 'Dusty Blue', base: '#9BB5D4', end: '#7F99B8', ink: '#2B3A4A', isLight: true },
      { name: 'Sage Mist', base: '#96BEA3', end: '#7AA387', ink: '#273B2E', isLight: true },
      { name: 'Warm Sand', base: '#D4BFA8', end: '#B8A28B', ink: '#42362B', isLight: true },
      { name: 'Ash Lavender', base: '#B3A6CA', end: '#9789B0', ink: '#363042', isLight: true },
      { name: 'Muted Clay', base: '#CC9E99', end: '#B0827D', ink: '#452E2C', isLight: true },
      { name: 'Pale Pewter', base: '#A6B5C2', end: '#8B9AA8', ink: '#2D363E', isLight: true },
      { name: 'Soft Lichen', base: '#B2BD97', end: '#96A17B', ink: '#343A26', isLight: true },
      { name: 'Fog Taupe', base: '#C4B7AA', end: '#A89B8E', ink: '#3C342D', isLight: true }
    ]
  },
  'monochrome': {
    labelJa: 'モノトーン（濃淡）',
    labelEn: 'Monochrome',
    colors: [
      { name: 'Obsidian', base: '#52525B', end: '#36363D', ink: '#D4D4D8', isLight: false },
      { name: 'Graphite', base: '#686873', end: '#4A4A52', ink: '#E4E4E7', isLight: false },
      { name: 'Carbon', base: '#7E7E8A', end: '#5C5C66', ink: '#E4E4E7', isLight: false },
      { name: 'Steel Gray', base: '#9494A0', end: '#71717D', ink: '#18181B', isLight: true },
      { name: 'Titanium', base: '#ABABB5', end: '#888894', ink: '#18181B', isLight: true },
      { name: 'Concrete', base: '#C0C5CE', end: '#9EA4AE', ink: '#1F2937', isLight: true },
      { name: 'Ash Silver', base: '#D1D5DC', end: '#B0B6BF', ink: '#27272A', isLight: true },
      { name: 'Matte Paper', base: '#E2E5EB', end: '#C2C7D0', ink: '#27272A', isLight: true }
    ]
  },
  'slate-navy': {
    labelJa: 'スレートネイビー（色分け）',
    labelEn: 'Slate Navy',
    colors: [
      { name: 'Deep Navy', base: '#4B678A', end: '#324761', ink: '#BFD0E3', isLight: false },
      { name: 'Industrial Blue', base: '#547494', end: '#395169', ink: '#C5D6E8', isLight: false },
      { name: 'Harbor Slate', base: '#5E7C99', end: '#41576E', ink: '#CCDCEB', isLight: false },
      { name: 'Night Petrol', base: '#477582', end: '#2E515B', ink: '#BEDAE0', isLight: false },
      { name: 'Storm Gray', base: '#62778C', end: '#445463', ink: '#CEDAE6', isLight: false },
      { name: 'Cadet Steel', base: '#6D849E', end: '#4D5F73', ink: '#D4E0ED', isLight: false },
      { name: 'Midnight Ink', base: '#54627D', end: '#394459', ink: '#C7D0E0', isLight: false },
      { name: 'Nordic Slate', base: '#597282', end: '#3D505C', ink: '#C8D8E3', isLight: false }
    ]
  }
};

export type TactileMaterialKey = 'concrete' | 'wood' | 'leaves' | 'earth' | 'brick' | 'ice';
export type GeometricTextureKey = 'hairline' | 'grid' | 'grain' | 'dots' | 'hatch';

export interface TactileColorVariant {
  labelJa: string;
  labelEn: string;
  badge: string;
  url: string;
}

export const TACTILE_MATERIALS: Record<TactileMaterialKey, {
  labelJa: string;
  labelEn: string;
  badge: string;
  url: string;
  colorVariants: TactileColorVariant[];
}> = {
  concrete: {
    labelJa: 'コンクリート (3種)',
    labelEn: 'Concrete (3)',
    badge: 'CONCRETE',
    url: colConcreteWeatheredUrl,
    colorVariants: [
      { labelJa: '打放しコンクリート', labelEn: 'Weathered Concrete', badge: 'CONCRETE · RAW', url: colConcreteWeatheredUrl },
      { labelJa: '骨材・粗面モルタル', labelEn: 'Aggregate Mortar', badge: 'CONCRETE · AGGREGATE', url: colConcreteTerrazzoUrl },
      { labelJa: '木型枠コンクリート', labelEn: 'Board-Formed', badge: 'CONCRETE · FORMED', url: colConcreteBoardformedUrl }
    ]
  },
  wood: {
    labelJa: '木肌・木目 (3種)',
    labelEn: 'Wood & Bark (3)',
    badge: 'WOOD',
    url: colWoodWalnutUrl,
    colorVariants: [
      { labelJa: 'ウォールナット木目', labelEn: 'Walnut Grain', badge: 'WOOD · WALNUT', url: colWoodWalnutUrl },
      { labelJa: '流木・樹皮', labelEn: 'Driftwood & Bark', badge: 'WOOD · BARK', url: colWoodDriftwoodUrl },
      { labelJa: '焼杉・黒炭木目', labelEn: 'Charred Cedar', badge: 'WOOD · CHARRED', url: colWoodCharredUrl }
    ]
  },
  leaves: {
    labelJa: '葉・落ち葉 (3種)',
    labelEn: 'Foliage & Leaves (3)',
    badge: 'FOLIAGE',
    url: colLeavesForestUrl,
    colorVariants: [
      { labelJa: '深緑・シダ葉', labelEn: 'Forest Green', badge: 'LEAVES · FOREST', url: colLeavesForestUrl },
      { labelJa: '落ち葉・紅葉', labelEn: 'Autumn Leaves', badge: 'LEAVES · AUTUMN', url: colLeavesAutumnUrl },
      { labelJa: '苔・セージ小葉', labelEn: 'Sage Moss', badge: 'LEAVES · MOSS', url: colLeavesMossUrl }
    ]
  },
  earth: {
    labelJa: '地面・土石 (3種)',
    labelEn: 'Earth & Soil (3)',
    badge: 'EARTH',
    url: colEarthTerracottaUrl,
    colorVariants: [
      { labelJa: '乾いた赤土', labelEn: 'Dry Clay Earth', badge: 'EARTH · CLAY', url: colEarthTerracottaUrl },
      { labelJa: '黒玄武岩・森林土', labelEn: 'Basalt & Soil', badge: 'EARTH · BASALT', url: colEarthBasaltUrl },
      { labelJa: '砂岩・地層', labelEn: 'Desert Sandstone', badge: 'EARTH · SANDSTONE', url: colEarthSandstoneUrl }
    ]
  },
  brick: {
    labelJa: 'レンガ・石積 (3種)',
    labelEn: 'Brick & Masonry (3)',
    badge: 'BRICK',
    url: colBrickTerracottaUrl,
    colorVariants: [
      { labelJa: '赤レンガ壁', labelEn: 'Terracotta Brick', badge: 'BRICK · CLAY', url: colBrickTerracottaUrl },
      { labelJa: '黒石積・スレート', labelEn: 'Slate Masonry', badge: 'BRICK · SLATE', url: colBrickSlateUrl },
      { labelJa: 'セメントブロック', labelEn: 'Cinder Block', badge: 'BRICK · CINDER', url: colBrickCinderUrl }
    ]
  },
  ice: {
    labelJa: '氷・霜結晶 (3種)',
    labelEn: 'Ice & Frost (3)',
    badge: 'ICE',
    url: colIceGlacialUrl,
    colorVariants: [
      { labelJa: '氷河・ブルーアイス', labelEn: 'Glacial Ice', badge: 'ICE · GLACIAL', url: colIceGlacialUrl },
      { labelJa: '霜・氷結晶', labelEn: 'Frost Crust', badge: 'ICE · FROST', url: colIceFrostUrl },
      { labelJa: '深氷・ブラックアイス', labelEn: 'Deep Arctic Ice', badge: 'ICE · DEEP', url: colIceDeepUrl }
    ]
  },
};

const TACTILE_ROTATION: TactileMaterialKey[] = ['concrete', 'wood', 'leaves', 'earth', 'brick', 'ice'];

export const ALL_TACTILE_VARIANTS: Array<TactileColorVariant & { matKey: TactileMaterialKey }> = [
  ...TACTILE_MATERIALS.concrete.colorVariants.map(v => ({ ...v, matKey: 'concrete' as const })),
  ...TACTILE_MATERIALS.wood.colorVariants.map(v => ({ ...v, matKey: 'wood' as const })),
  ...TACTILE_MATERIALS.leaves.colorVariants.map(v => ({ ...v, matKey: 'leaves' as const })),
  ...TACTILE_MATERIALS.earth.colorVariants.map(v => ({ ...v, matKey: 'earth' as const })),
  ...TACTILE_MATERIALS.brick.colorVariants.map(v => ({ ...v, matKey: 'brick' as const })),
  ...TACTILE_MATERIALS.ice.colorVariants.map(v => ({ ...v, matKey: 'ice' as const })),
];

const GEOMETRIC_LABELS: Record<GeometricTextureKey, string> = {
  hairline: 'HAIRLINE',
  grid: 'GRID',
  grain: 'GRAIN',
  dots: 'DOTS',
  hatch: 'HATCH'
};

function isTactileMaterial(t: FolderTextureType): t is TactileMaterialKey {
  return t === 'concrete' || t === 'wood' || t === 'leaves' || t === 'earth' || t === 'brick' || t === 'ice';
}

function hashFolderSeed(name: string): number {
  const clean = (name || 'folder').replace(/^[\d_.\-\s]+/, '').trim() || name || 'folder';
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

// ============================================================================
// カラーステップ・グラデーション ＆ 子カテゴリー派生グラデーション計算
// ============================================================================

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeHex(hex?: string, fallback = '#B85D43'): string {
  return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : fallback;
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = normalizeHex(hex);
  const r = parseInt(clean.slice(1, 3), 16) / 255;
  const g = parseInt(clean.slice(3, 5), 16) / 255;
  const b = parseInt(clean.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 100) / 100;
  const ll = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0, g = 0, b = 0;
  if (hh < 60) { r = c; g = x; b = 0; }
  else if (hh < 120) { r = x; g = c; b = 0; }
  else if (hh < 180) { r = 0; g = c; b = x; }
  else if (hh < 240) { r = 0; g = x; b = c; }
  else if (hh < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function interpolateHexHsl(hexA: string, hexB: string, t: number): string {
  const ratio = clamp(t, 0, 1);
  const a = hexToHsl(hexA);
  const b = hexToHsl(hexB);
  let dh = b.h - a.h;
  if (a.s < 2) {
    dh = 0;
    return hslToHex(b.h, a.s + (b.s - a.s) * ratio, a.l + (b.l - a.l) * ratio);
  }
  if (b.s < 2) {
    return hslToHex(a.h, a.s + (b.s - a.s) * ratio, a.l + (b.l - a.l) * ratio);
  }
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const h = a.h + dh * ratio;
  const s = a.s + (b.s - a.s) * ratio;
  const l = a.l + (b.l - a.l) * ratio;
  return hslToHex(h, s, l);
}

/**
 * 1色ベース（Tints→Shades）または2色グラデーション・子階層派生グラデーションの色を算出
 */
export function computeGradientStepHex(
  index: number,
  total: number,
  settings: FolderVisualSettings,
  parentAnchorHex?: string
): string {
  const colorCfg = getActiveColorConfig(settings);
  const tRaw = total <= 1 ? 0.5 : clamp(index / (total - 1), 0, 1);
  const t = colorCfg.gradientDirection === 'dark-to-light' ? 1 - tRaw : tRaw;
  const tone = colorCfg.colorTone || 'gradient-mono';

  // 子階層にいる＆派生グラデーション有効時は、親カテゴリーの色を軸にTints→Shades＋微細な類似色相シフトを作る
  if (parentAnchorHex && colorCfg.deriveSubGradient) {
    const p = hexToHsl(parentAnchorHex);
    const lightTint = hslToHex(p.h - 10, clamp(p.s * 0.85, 8, 72), clamp(p.l + 22, 54, 84));
    const deepShade = hslToHex(p.h + 12, clamp(p.s * 1.05, 8, 78), clamp(p.l - 20, 22, 46));
    if (tRaw < 0.5) {
      return interpolateHexHsl(
        colorCfg.gradientDirection === 'dark-to-light' ? deepShade : lightTint,
        parentAnchorHex,
        tRaw * 2
      );
    }
    return interpolateHexHsl(
      parentAnchorHex,
      colorCfg.gradientDirection === 'dark-to-light' ? lightTint : deepShade,
      (tRaw - 0.5) * 2
    );
  }

  if (tone === 'gradient-dual') {
    const startHex = normalizeHex(colorCfg.gradientStartColor, '#5B8A82');
    const endHex = normalizeHex(colorCfg.gradientEndColor, '#A86B58');
    return interpolateHexHsl(startHex, endHex, tRaw);
  }

  // 単色Tints→Shades（画像3スタイル：1色から明→暗へステップ展開）
  const baseHex = normalizeHex(colorCfg.gradientBaseColor, '#B85D43');
  const b = hexToHsl(baseHex);
  const tintHex = hslToHex(b.h, clamp(b.s * 0.78, 6, 75), clamp(Math.max(b.l + 26, 74), 68, 88));
  const midHex = hslToHex(b.h, b.s, clamp(b.l, 38, 66));
  const shadeHex = hslToHex(b.h, clamp(b.s * 1.06, 6, 82), clamp(Math.min(b.l - 24, 30), 18, 38));
  if (t < 0.5) {
    return interpolateHexHsl(tintHex, midHex, t * 2);
  }
  return interpolateHexHsl(midHex, shadeHex, (t - 0.5) * 2);
}

function buildCustomToneEntry(hex: string): TonePaletteEntry {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#5C6B57';
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const isLight = luma > 138;
  const endR = Math.max(0, Math.round(r * 0.78));
  const endG = Math.max(0, Math.round(g * 0.78));
  const endB = Math.max(0, Math.round(b * 0.78));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return {
    name: clean.toUpperCase(),
    base: clean,
    end: `#${toHex(endR)}${toHex(endG)}${toHex(endB)}`,
    ink: isLight ? '#1E293B' : '#CBD5E1',
    isLight
  };
}

function buildMatteSolidSvgDataUri(entry: TonePaletteEntry): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%" preserveAspectRatio="none">
    <defs>
      <linearGradient id="m_g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${entry.base}"/>
        <stop offset="100%" stop-color="${entry.end}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="120" fill="url(#m_g)"/>
    <line x1="0" y1="119" x2="320" y2="119" stroke="${entry.ink}" stroke-opacity="0.22" stroke-width="1"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildTextureSvgDataUri(entry: TonePaletteEntry, texture: GeometricTextureKey): string {
  const strokeOpacity = entry.isLight ? '0.42' : '0.38';
  let patternDef = '';
  let overlayRect = '';

  if (texture === 'hairline') {
    patternDef = `<pattern id="tex_p" width="32" height="7" patternUnits="userSpaceOnUse">
      <line x1="0" y1="1.5" x2="32" y2="1.5" stroke="${entry.ink}" stroke-opacity="${strokeOpacity}" stroke-width="1.2"/>
      <line x1="0" y1="5" x2="32" y2="5" stroke="${entry.ink}" stroke-opacity="0.16" stroke-width="0.8"/>
    </pattern>`;
    overlayRect = `<rect width="320" height="120" fill="url(#tex_p)"/>`;
  } else if (texture === 'grid') {
    patternDef = `<pattern id="tex_p" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${entry.ink}" stroke-opacity="${strokeOpacity}" stroke-width="1.1"/>
      <path d="M 12 0 L 12 24 M 0 12 L 24 12" fill="none" stroke="${entry.ink}" stroke-opacity="0.15" stroke-width="0.7"/>
    </pattern>`;
    overlayRect = `<rect width="320" height="120" fill="url(#tex_p)"/>`;
  } else if (texture === 'dots') {
    patternDef = `<pattern id="tex_p" width="12" height="12" patternUnits="userSpaceOnUse">
      <circle cx="3.5" cy="3.5" r="1.4" fill="${entry.ink}" fill-opacity="${strokeOpacity}"/>
      <circle cx="9.5" cy="9.5" r="1.1" fill="${entry.ink}" fill-opacity="0.22"/>
    </pattern>`;
    overlayRect = `<rect width="320" height="120" fill="url(#tex_p)"/>`;
  } else if (texture === 'hatch') {
    patternDef = `<pattern id="tex_p" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="10" stroke="${entry.ink}" stroke-opacity="${strokeOpacity}" stroke-width="1.4"/>
    </pattern>`;
    overlayRect = `<rect width="320" height="120" fill="url(#tex_p)"/>`;
  } else {
    patternDef = `<pattern id="tex_p" width="24" height="24" patternUnits="userSpaceOnUse">
      <rect x="2" y="3" width="1.8" height="1.8" fill="${entry.ink}" fill-opacity="0.34"/>
      <rect x="10" y="7" width="1.4" height="1.4" fill="${entry.ink}" fill-opacity="0.25"/>
      <rect x="18" y="4" width="1.8" height="1.8" fill="${entry.ink}" fill-opacity="0.32"/>
      <rect x="5" y="13" width="1.5" height="1.5" fill="${entry.ink}" fill-opacity="0.28"/>
      <rect x="15" y="13" width="1.9" height="1.9" fill="${entry.ink}" fill-opacity="0.34"/>
      <rect x="21" y="18" width="1.5" height="1.5" fill="${entry.ink}" fill-opacity="0.24"/>
      <rect x="3" y="20" width="1.7" height="1.7" fill="${entry.ink}" fill-opacity="0.30"/>
      <rect x="12" y="21" width="1.5" height="1.5" fill="${entry.ink}" fill-opacity="0.35"/>
    </pattern>`;
    overlayRect = `<rect width="320" height="120" fill="url(#tex_p)"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="100%" height="100%" preserveAspectRatio="none">
    <defs>
      <linearGradient id="t_bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${entry.base}"/>
        <stop offset="100%" stop-color="${entry.end}"/>
      </linearGradient>
      ${patternDef}
    </defs>
    <rect width="320" height="120" fill="url(#t_bg)"/>
    ${overlayRect}
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function isGradientTone(tone: FolderColorTone): boolean {
  return tone === 'gradient-mono' || tone === 'gradient-dual';
}

function resolvePatternCandidateCount(settings: FolderVisualSettings): number {
  const toneKey: FolderColorTone = getActiveColorConfig(settings).colorTone;
  const texPref: FolderTextureType = settings.textureType || 'auto';
  const isSingleLock = settings.textureMixMode === 'single';
  const isCustomOrRaw = toneKey === 'custom' || toneKey === 'raw';
  const isNatural = toneKey === 'natural';
  const isGradient = isGradientTone(toneKey);
  const paletteKey: PaletteToneKey = (isCustomOrRaw || isNatural || isGradient) ? 'dark-earth' : (toneKey as PaletteToneKey);

  if (settings.style === 'solid') {
    if (isGradient || isCustomOrRaw) return 1;
    return FOLDER_COLOR_TONE_PALETTES[paletteKey].colors.length;
  }
  // pattern mode
  if (texPref === 'auto') {
    if (isSingleLock && (isNatural || isCustomOrRaw || isGradient)) return ALL_TACTILE_VARIANTS.length;
    if (isNatural || isCustomOrRaw || isGradient) return ALL_TACTILE_VARIANTS.length; // 18 variants
    return 24;
  }
  if (isTactileMaterial(texPref)) {
    const varCount = TACTILE_MATERIALS[texPref].colorVariants.length; // 3 variants
    if (isNatural || isCustomOrRaw || isGradient) return varCount;
    return Math.max(varCount, FOLDER_COLOR_TONE_PALETTES[paletteKey].colors.length);
  }
  return (isCustomOrRaw || isGradient) ? 1 : FOLDER_COLOR_TONE_PALETTES[paletteKey].colors.length;
}

export interface FolderCoverDataResult {
  backgroundUrl: string;
  fallbackSvgDataUri: string;
  badge: string;
  gradient: [string, string];
  tintColor?: string;
  desaturate?: boolean;
  blendMode?: 'multiply' | 'overlay' | 'normal';
  isCustom: boolean;
  currentIndex: number;
  totalCandidates: number;
  position: FolderCoverPosition;
  positionPercent: number;
  backgroundPosition: string;
}

export interface CoverSlotOverride {
  variantIndex?: number;
  paletteIndex?: number;
  gradientTintHex?: string;
  gradientStepInfo?: string;
}

/**
 * フォルダーに対応するカバー画像URLまたはSVG Data URIを取得
 */
export function getFolderCoverData(
  folderName: string,
  folderPath: string,
  settings: FolderVisualSettings,
  displayIndex?: number,
  slotOverride?: CoverSlotOverride
): FolderCoverDataResult {
  const theme = getCategoryTheme(folderName);
  const key = folderPath || folderName;
  const customUrl = settings.customCovers?.[folderPath] || settings.customCovers?.[folderName];
  const hasCustom = !!customUrl;

  const pos: FolderCoverPosition = settings.customPositions?.[folderPath] 
    ?? settings.customPositions?.[folderName] 
    ?? settings.defaultPosition 
    ?? 'center';

  const positionPercent = parsePositionPercent(pos);
  const backgroundPosition = `center ${positionPercent}%`;

  const colorCfg = getActiveColorConfig(settings);
  const toneKey: FolderColorTone = colorCfg.colorTone;
  const mixSeed = settings.shuffleSeed || 0;
  const seed = hashFolderSeed((folderName || folderPath) + '::v4::' + mixSeed);
  const hueSeed = hashFolderSeed((folderName || folderPath) + '::hue_v4::' + mixSeed);
  const hasDisplayIdx = typeof displayIndex === 'number' && displayIndex >= 0;
  const isPatternOrSolid = settings.style === 'pattern' || settings.style === 'solid';

  const presetsCount = settings.style === 'photo'
    ? (theme.photoUrls && theme.photoUrls.length > 0 ? theme.photoUrls.length : DEFAULT_CATEGORY_THEME.photoUrls.length)
    : isPatternOrSolid
      ? resolvePatternCandidateCount(settings)
      : (theme.illustrationSvgs && theme.illustrationSvgs.length > 0 ? theme.illustrationSvgs.length : DEFAULT_CATEGORY_THEME.illustrationSvgs.length);

  const totalCandidates = hasCustom ? 1 + presetsCount : presetsCount;
  const rawIdx = settings.variations?.[key] ?? settings.variations?.[folderName] ?? 0;
  const currentIndex = ((rawIdx % totalCandidates) + totalCandidates) % totalCandidates;

  const illustrations = theme.illustrationSvgs && theme.illustrationSvgs.length > 0 ? theme.illustrationSvgs : DEFAULT_CATEGORY_THEME.illustrationSvgs;
  const fallbackSvgClean = illustrations[0].trim();
  const defaultSvgDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(fallbackSvgClean)}`;

  if (hasCustom && currentIndex === 0) {
    return {
      backgroundUrl: customUrl,
      fallbackSvgDataUri: defaultSvgDataUri,
      badge: 'CUSTOM',
      gradient: theme.gradient || ['#0f172a', '#1e293b'],
      desaturate: false,
      blendMode: 'normal',
      isCustom: true,
      currentIndex: 1,
      totalCandidates,
      position: pos,
      positionPercent,
      backgroundPosition
    };
  }

  const presetIdx = hasCustom ? currentIndex - 1 : currentIndex;

  if (settings.style === 'pattern' || settings.style === 'solid') {
    const texPref: FolderTextureType = settings.textureType || 'auto';
    const isNatural = toneKey === 'natural';
    const isGradient = isGradientTone(toneKey);
    const effectivePaletteKey: PaletteToneKey = (toneKey === 'raw' || toneKey === 'custom' || isNatural || isGradient)
      ? 'dark-earth'
      : (toneKey as PaletteToneKey);

    let entry: TonePaletteEntry;
    let tintColor: string | undefined;
    let blendMode: 'multiply' | 'overlay' | 'normal' = 'normal';
    let desaturate = false;

    if (toneKey === 'raw' || (isNatural && settings.style === 'pattern')) {
      entry = { name: isNatural ? 'NATURAL' : 'RAW MONO', base: '#18181B', end: '#27272A', ink: '#A1A1AA', isLight: false };
      tintColor = undefined;
      blendMode = 'normal';
      desaturate = toneKey === 'raw';
    } else if (isGradient) {
      const stepHex = slotOverride?.gradientTintHex || computeGradientStepHex(displayIndex ?? 0, Math.max(1, (displayIndex ?? 0) + 1), settings);
      entry = buildCustomToneEntry(stepHex);
      if (slotOverride?.gradientStepInfo) {
        entry.name = slotOverride.gradientStepInfo;
      }
      tintColor = entry.base;
      blendMode = 'multiply';
      desaturate = true;
    } else if (toneKey === 'custom') {
      entry = buildCustomToneEntry(colorCfg.customTintColor || '#5C6B57');
      tintColor = entry.base;
      const r = parseInt(entry.base.slice(1, 3), 16);
      const g = parseInt(entry.base.slice(3, 5), 16);
      const b = parseInt(entry.base.slice(5, 7), 16);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      blendMode = luma < 72 ? 'overlay' : 'multiply';
      desaturate = true;
    } else {
      const palette = FOLDER_COLOR_TONE_PALETTES[effectivePaletteKey].colors;
      const colorIdx = slotOverride?.paletteIndex !== undefined
        ? ((slotOverride.paletteIndex + presetIdx) % palette.length)
        : (((hueSeed + presetIdx * 3) % palette.length) + palette.length) % palette.length;
      entry = palette[colorIdx];
      tintColor = entry.base;
      blendMode = 'multiply';
      desaturate = true;
    }

    if (settings.style === 'solid') {
      const svgUri = buildMatteSolidSvgDataUri(entry);
      return {
        backgroundUrl: svgUri,
        fallbackSvgDataUri: '',
        badge: isGradient ? `GRADIENT · ${entry.name}` : `MATTE · ${entry.name.toUpperCase()}`,
        gradient: [entry.base, entry.end],
        tintColor: undefined,
        desaturate: false,
        blendMode: 'normal',
        isCustom: false,
        currentIndex: currentIndex + 1,
        totalCandidates,
        position: pos,
        positionPercent,
        backgroundPosition
      };
    }

    // 18種の写真素材ベース（自然カラー / 白黒 / パレット着色 / グラデーションすべて共通で利用可能）
    if (texPref === 'auto' || isTactileMaterial(texPref)) {
      const pool = texPref === 'auto'
        ? ALL_TACTILE_VARIANTS
        : TACTILE_MATERIALS[texPref].colorVariants;
      let vIdx: number;
      if (slotOverride?.variantIndex !== undefined) {
        vIdx = ((slotOverride.variantIndex + presetIdx) % pool.length + pool.length) % pool.length;
      } else if (settings.textureMixMode === 'single') {
        vIdx = ((mixSeed + presetIdx) % pool.length + pool.length) % pool.length;
      } else {
        vIdx = (((hasDisplayIdx ? (seed + displayIndex!) : seed) + presetIdx) % pool.length + pool.length) % pool.length;
      }
      const variant = pool[vIdx];
      const badgeLabel = isNatural ? variant.badge : `${variant.badge.split(' · ')[0]} · ${entry.name.toUpperCase()}`;

      return {
        backgroundUrl: variant.url,
        fallbackSvgDataUri: '',
        badge: badgeLabel,
        gradient: isNatural ? ['#18181B', '#27272A'] : [entry.base, entry.end],
        tintColor,
        desaturate,
        blendMode,
        isCustom: false,
        currentIndex: currentIndex + 1,
        totalCandidates,
        position: pos,
        positionPercent,
        backgroundPosition
      };
    }

    // Geometric SVG texture (hairline / grid / grain / dots / hatch)
    const geoKey = texPref as GeometricTextureKey;
    const svgUri = buildTextureSvgDataUri(entry, geoKey);
    return {
      backgroundUrl: svgUri,
      fallbackSvgDataUri: '',
      badge: `${GEOMETRIC_LABELS[geoKey]} · ${entry.name.toUpperCase()}`,
      gradient: [entry.base, entry.end],
      tintColor: undefined,
      desaturate: false,
      blendMode: 'normal',
      isCustom: false,
      currentIndex: currentIndex + 1,
      totalCandidates,
      position: pos,
      positionPercent,
      backgroundPosition
    };
  }

  const currentSvgClean = illustrations[presetIdx % illustrations.length].trim();
  const currentSvgDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(currentSvgClean)}`;

  if (settings.style === 'photo') {
    const photos = theme.photoUrls && theme.photoUrls.length > 0 ? theme.photoUrls : DEFAULT_CATEGORY_THEME.photoUrls;
    const photoUrl = photos[presetIdx % photos.length];
    return {
      backgroundUrl: photoUrl,
      fallbackSvgDataUri: '', // 写真モード時はイラストを背後に重ねず、背景グラデーションから直接写真をロード
      badge: theme.badge,
      gradient: theme.gradient,
      blendMode: 'normal',
      isCustom: false,
      currentIndex: currentIndex + 1,
      totalCandidates,
      position: pos,
      positionPercent,
      backgroundPosition
    };
  }

  // イラスト
  return {
    backgroundUrl: currentSvgDataUri,
    fallbackSvgDataUri: currentSvgDataUri,
    badge: theme.badge,
    gradient: theme.gradient,
    blendMode: 'normal',
    isCustom: false,
    currentIndex: currentIndex + 1,
    totalCandidates,
    position: pos,
    positionPercent,
    backgroundPosition
  };
}

/**
 * 親フォルダーのパス階層をルートから辿り、現在開いているカテゴリーの基準色（グラデーション上の色）を算出
 */
export function resolveCategoryAnchorColor(
  targetPath: string | null,
  getSiblingsAtParent: (parentPath: string | null) => string[],
  settings: FolderVisualSettings
): string | undefined {
  if (!targetPath) return undefined;
  if (settings.style !== 'pattern' && settings.style !== 'solid') return undefined;
  const toneKey: FolderColorTone = getActiveColorConfig(settings).colorTone;
  if (!isGradientTone(toneKey)) return undefined;

  const segments = targetPath.split('/');
  let anchorHex: string | undefined = undefined;
  let currentPath = '';

  for (let d = 0; d < segments.length; d++) {
    const parentPath = d === 0 ? null : currentPath;
    currentPath = d === 0 ? segments[0] : `${currentPath}/${segments[d]}`;
    const siblings = getSiblingsAtParent(parentPath);
    const total = Math.max(1, siblings.length);
    const idx = Math.max(0, siblings.indexOf(currentPath));
    anchorHex = computeGradientStepHex(idx, total, settings, anchorHex);
  }

  return anchorHex;
}

/**
 * サブカテゴリー一覧全体に対して、互い違いの縞模様や隣り合わせ被りを防いだランダム配置＆グラデーションを一括算出
 */
export function computeSubCategoryCoverMap(
  items: Array<{ name: string; shortName: string }>,
  settings: FolderVisualSettings,
  parentAnchorHex?: string
): Record<string, FolderCoverDataResult> {
  const result: Record<string, FolderCoverDataResult> = {};
  if (!settings.enabled || items.length === 0) return result;

  const toneKey: FolderColorTone = getActiveColorConfig(settings).colorTone;
  const texPref: FolderTextureType = settings.textureType || 'auto';
  const mixSeed = settings.shuffleSeed || 0;
  const isSingleLock = settings.textureMixMode === 'single';
  const isGradient = isGradientTone(toneKey);
  const isPaletteTone = !isGradient && toneKey !== 'natural' && toneKey !== 'raw' && toneKey !== 'custom';
  const effectivePaletteKey: PaletteToneKey = isPaletteTone ? (toneKey as PaletteToneKey) : 'dark-earth';
  const paletteLen = FOLDER_COLOR_TONE_PALETTES[effectivePaletteKey].colors.length;

  const texPoolLen = (settings.style === 'pattern' && (texPref === 'auto' || isTactileMaterial(texPref)))
    ? (texPref === 'auto' ? ALL_TACTILE_VARIANTS.length : TACTILE_MATERIALS[texPref].colorVariants.length)
    : 0;

  const assignedVariants: number[] = [];
  const assignedPalettes: number[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const override: CoverSlotOverride = {};

    if (texPoolLen > 0) {
      if (isSingleLock) {
        const fixedSlot = ((mixSeed % texPoolLen) + texPoolLen) % texPoolLen;
        assignedVariants.push(fixedSlot);
        override.variantIndex = fixedSlot;
      } else {
        let v = hashFolderSeed(item.name + '::mat_v4::' + mixSeed) % texPoolLen;
        if (texPoolLen >= 2) {
          const prev1 = i >= 1 ? assignedVariants[i - 1] : -1;
          const prev4 = i >= 4 ? assignedVariants[i - 4] : -1;
          const prev3 = i >= 3 ? assignedVariants[i - 3] : -1;
          for (let attempt = 0; attempt < texPoolLen; attempt++) {
            const candidate = (v + attempt) % texPoolLen;
            const clashesImmediate = candidate === prev1;
            const clashesCol = texPoolLen >= 3 && (candidate === prev4 || (texPoolLen >= 4 && candidate === prev3));
            if (!clashesImmediate && !clashesCol) {
              v = candidate;
              break;
            }
          }
          // 最低でも左隣(prev1)だけは回避するフォールバック
          if (v === prev1 && texPoolLen >= 2) {
            v = (v + 1) % texPoolLen;
          }
        }
        assignedVariants.push(v);
        override.variantIndex = v;
      }
    }

    if (isPaletteTone && (settings.style === 'pattern' || settings.style === 'solid')) {
      let c = hashFolderSeed(item.name + '::pal_v4::' + mixSeed) % paletteLen;
      const prevC1 = i >= 1 ? assignedPalettes[i - 1] : -1;
      const prevC4 = i >= 4 ? assignedPalettes[i - 4] : -1;
      const prevC3 = i >= 3 ? assignedPalettes[i - 3] : -1;
      for (let attempt = 0; attempt < paletteLen; attempt++) {
        const candidate = (c + attempt) % paletteLen;
        if (candidate !== prevC1 && candidate !== prevC4 && candidate !== prevC3) {
          c = candidate;
          break;
        }
      }
      assignedPalettes.push(c);
      override.paletteIndex = c;
    }

    if (isGradient && (settings.style === 'pattern' || settings.style === 'solid')) {
      override.gradientTintHex = computeGradientStepHex(i, items.length, settings, parentAnchorHex);
      override.gradientStepInfo = `${i + 1}/${items.length}`;
    }

    result[item.name] = getFolderCoverData(item.shortName, item.name, settings, i, override);
  }

  return result;
}

/**
 * フォルダーのカバー画像を次の候補に順送り（シャッフル）
 * ※ 独自画像が登録されている場合も消去せず、巡回リストの1つとして保持します
 */
export function shuffleFolderCover(
  folderPath: string,
  folderName: string,
  settings: FolderVisualSettings
): FolderVisualSettings {
  const key = folderPath || folderName;
  const theme = getCategoryTheme(folderName);
  const customUrl = settings.customCovers?.[folderPath] || settings.customCovers?.[folderName];
  const hasCustom = !!customUrl;

  const presetsLength = settings.style === 'photo'
    ? (theme.photoUrls && theme.photoUrls.length > 0 ? theme.photoUrls.length : DEFAULT_CATEGORY_THEME.photoUrls.length)
    : (settings.style === 'pattern' || settings.style === 'solid')
      ? resolvePatternCandidateCount(settings)
      : (theme.illustrationSvgs && theme.illustrationSvgs.length > 0 ? theme.illustrationSvgs.length : DEFAULT_CATEGORY_THEME.illustrationSvgs.length);

  const totalCandidates = hasCustom ? 1 + presetsLength : presetsLength;
  const currentIdx = settings.variations?.[key] ?? settings.variations?.[folderName] ?? 0;
  const nextIdx = (currentIdx + 1) % totalCandidates;

  const nextSettings: FolderVisualSettings = {
    ...settings,
    variations: {
      ...(settings.variations || {}),
      [key]: nextIdx,
      [folderName]: nextIdx
    }
  };

  saveFolderVisualSettings(nextSettings);
  return nextSettings;
}

/**
 * フォルダーのカバー画像表示位置（上 / 中央 / 下）を設定
 */
export function setFolderCoverPosition(
  folderPath: string,
  folderName: string,
  position: FolderCoverPosition,
  settings: FolderVisualSettings
): FolderVisualSettings {
  const key = folderPath || folderName;
  const nextPositions = { ...(settings.customPositions || {}) };
  nextPositions[key] = position;
  if (folderName) nextPositions[folderName] = position;
  if (folderPath) nextPositions[folderPath] = position;

  const nextSettings: FolderVisualSettings = {
    ...settings,
    customPositions: nextPositions
  };

  saveFolderVisualSettings(nextSettings);
  return nextSettings;
}

/**
 * フォルダーのリネーム時に、保存されているビジュアル設定（独自画像、候補インデックス、画像位置）を
 * 新しいフォルダー名・パスへと自動引き継ぎ・移行する
 */
export function migrateFolderVisualSettings(
  oldPath: string,
  newPath: string,
  existingSettings?: FolderVisualSettings
): FolderVisualSettings {
  const settings = existingSettings ? { ...existingSettings } : loadFolderVisualSettings();
  const oldShort = oldPath.split('/').pop() || oldPath;
  const newShort = newPath.split('/').pop() || newPath;

  const nextCovers = { ...(settings.customCovers || {}) };
  const nextVariations = { ...(settings.variations || {}) };
  const nextPositions = { ...(settings.customPositions || {}) };

  // 1. 直下フォルダーの引き継ぎ
  if (nextCovers[oldPath]) {
    nextCovers[newPath] = nextCovers[oldPath];
  }
  if (nextCovers[oldShort]) {
    nextCovers[newShort] = nextCovers[oldShort];
  }

  if (nextVariations[oldPath] !== undefined) {
    nextVariations[newPath] = nextVariations[oldPath];
  }
  if (nextVariations[oldShort] !== undefined) {
    nextVariations[newShort] = nextVariations[oldShort];
  }

  if (nextPositions[oldPath] !== undefined) {
    nextPositions[newPath] = nextPositions[oldPath];
  }
  if (nextPositions[oldShort] !== undefined) {
    nextPositions[newShort] = nextPositions[oldShort];
  }

  // 2. 配下のサブフォルダー群の引き継ぎ（例: oldPath/2026-03 -> newPath/2026-03）
  const oldPrefix = oldPath + '/';
  const newPrefix = newPath + '/';

  Object.keys(nextCovers).forEach(key => {
    if (key.startsWith(oldPrefix)) {
      const subKey = newPrefix + key.slice(oldPrefix.length);
      nextCovers[subKey] = nextCovers[key];
    }
  });

  Object.keys(nextVariations).forEach(key => {
    if (key.startsWith(oldPrefix)) {
      const subKey = newPrefix + key.slice(oldPrefix.length);
      nextVariations[subKey] = nextVariations[key];
    }
  });

  Object.keys(nextPositions).forEach(key => {
    if (key.startsWith(oldPrefix)) {
      const subKey = newPrefix + key.slice(oldPrefix.length);
      nextPositions[subKey] = nextPositions[key];
    }
  });

  const updatedSettings: FolderVisualSettings = {
    ...settings,
    customCovers: nextCovers,
    variations: nextVariations,
    customPositions: nextPositions
  };

  saveFolderVisualSettings(updatedSettings);
  return updatedSettings;
}

/**
 * フォルダーカバー画像（高精細フォト）をブラウザメモリに先行事前ロードし、
 * フォルダーを開いた瞬間やリロード時に下地の色を挟まず0msでパッと一発表示されるようにする
 */
const preloadedUrlSet = new Set<string>();

export function preloadCoverImages(urls?: string[]) {
  if (typeof window === 'undefined') return;
  const targetUrls = urls || Object.values(CATEGORY_THEMES).flatMap(t => t.photoUrls || []);
  targetUrls.forEach(url => {
    if (!url || url.startsWith('data:') || preloadedUrlSet.has(url)) return;
    preloadedUrlSet.add(url);
    const img = new Image();
    img.src = url;
  });
}

// アプリ起動時に高精細フォト設定がONの場合のみプリセットカバー写真をバックグラウンドロード
try {
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      const current = loadFolderVisualSettings();
      if (current.enabled && current.style === 'photo') {
        preloadCoverImages();
      }
    }, 100);
  }
} catch(e) {}
