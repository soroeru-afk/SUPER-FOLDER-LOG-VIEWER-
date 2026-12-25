import React, { useState, useEffect, useRef } from 'react';
import { useAppContext } from '../AppContext';
import { THEMES, FONT_MAP, applyThemeStyle, getFolderColorForTheme, setFolderColorForTheme, getPaperSettingsForTheme, getMainBgWhiteForTheme, setMainBgWhiteForTheme, resetThemeToDefault, resetAllThemesToDefault, setAllThemesMainBgWhite } from '../theme';
import { applySettingsToDOM } from '../settingsSync';
import { loadFolderVisualSettings, saveFolderVisualSettings, getActiveColorConfig, withUpdatedActiveColor, FolderVisualSettings, FolderCoverStyle, FolderColorTone, FolderTextureType, FOLDER_COLOR_TONE_PALETTES, TACTILE_MATERIALS, TactileMaterialKey, computeGradientStepHex, FolderCoverLayout, FolderCoverPosition, parsePositionPercent, getCategoryTheme } from '../folderVisuals';
import { FILE_MARK_DEFS, DEFAULT_MARK_COLORS, FileMarkIcon } from '../fileMarks';
import { downloadFileBlob } from '../utils';
import { SYNC_FILENAME } from '../syncData';
import {
  TtsVoiceOption,
  checkLocalEdgeTtsHealth,
  playLocalEdgeTtsQueue,
  stopLocalEdgeTts,
  formatEdgeTtsRate,
  formatEdgeTtsPitch
} from '../localEdgeTts';

export const SettingsPanel = () => {
  const { 
    settingsOpen, toggleSettings, t, lang, speakerModeEnabled, setSpeakerMode, 
    ttsSettings, updateTtsSettings, resetTtsVoiceSettings, voiceRates, voicePitches, voiceVolumes, voices, paperMode, setPaperMode, 
    paperColor, setPaperColor, loadPaperForTheme, sidebarPosition, setSidebarPosition,
    showThumbnails, setShowThumbnails,
    dirHandle, fileShortcuts, exportShortcutsJson, importShortcuts, syncShortcutsToFolder, showToast,
    customFolderOrders, customFileOrders, fileMarks, exportOrdersAndMarksJson, importOrdersAndMarks, syncOrdersAndMarksToFolder,
    markColors, setMarkColor, resetMarkColors, setAllMarkColorsMono
  } = useAppContext();
  const [tab, setTab] = useState<'text' | 'layout' | 'theme' | 'folder' | 'audio'>('text');
  const panelRef = useRef<HTMLDivElement>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [isSyncImportModalOpen, setIsSyncImportModalOpen] = useState(false);
  const [syncImportJsonText, setSyncImportJsonText] = useState('');
  const syncImportFileInputRef = useRef<HTMLInputElement>(null);
  const [localTtsHealth, setLocalTtsHealth] = useState<{ checking: boolean; ok?: boolean; message?: string }>({ checking: false });

  const runLocalTtsHealthCheck = async () => {
    setLocalTtsHealth({ checking: true });
    const res = await checkLocalEdgeTtsHealth();
    if (res.ok) {
      setLocalTtsHealth({
        checking: false,
        ok: true,
        message: `接続OK (port ${res.port ?? 5055})`
      });
    } else {
      setLocalTtsHealth({
        checking: false,
        ok: false,
        message: res.error || '未接続'
      });
    }
  };

  useEffect(() => {
    if (settingsOpen && tab === 'audio') {
      runLocalTtsHealthCheck();
    }
  }, [settingsOpen, tab]);

  const [visualSettings, setVisualSettings] = useState<FolderVisualSettings>(loadFolderVisualSettings);

  const [vals, setVals] = useState({
    fontSize: '15', fontWeight: '400', lineHeight: '1.8', letterSpacing: '0',
    sbTitleSize: '13', sbCatSize: '10', headingSize: '48', sbWidth: '280', contentWidth: '900', vertCardHeight: '600',
    cardPadding: '24', cardRadius: '0', msgGap: '16', pagePad: '56',
    cardDigestSize: '13', dirTextSize: '14',
    theme: 'mono', font: 'meiryo', folderColor: '#FBBF24',
    mainBgWhite: false
  });

  useEffect(() => {
    if (!settingsOpen) return;
    const loadSettings = () => {
      const currentTheme = (localStorage.getItem('lv_theme') === 'ocean' || localStorage.getItem('lv_theme') === 'dark' ? 'black' : localStorage.getItem('lv_theme')) || 'mono';
      setVals({
        fontSize: localStorage.getItem('lv_fontSize') || '15',
        fontWeight: localStorage.getItem('lv_fontWeight') || '400',
        lineHeight: localStorage.getItem('lv_lineHeight') || '1.8',
        letterSpacing: localStorage.getItem('lv_letterSpacing') || '0',
        sbTitleSize: localStorage.getItem('lv_sbTitleSize') || '13',
        sbCatSize: localStorage.getItem('lv_sbCatSize') || '10',
        headingSize: localStorage.getItem('lv_headingSize') || '48',
        sbWidth: localStorage.getItem('lv_sbWidth') || '280',
        contentWidth: localStorage.getItem('lv_contentWidth') || '900',
        vertCardHeight: localStorage.getItem('lv_vertCardHeight') || '600',
        cardPadding: localStorage.getItem('lv_cardPadding') || '24',
        cardRadius: localStorage.getItem('lv_cardRadius') ?? '0',
        msgGap: localStorage.getItem('lv_msgGap') || '16',
        pagePad: localStorage.getItem('lv_pagePad') || '56',
        cardDigestSize: localStorage.getItem('lv_cardDigestSize') || '13',
        dirTextSize: localStorage.getItem('lv_dirTextSize') || String(parseInt(localStorage.getItem('lv_cardDigestSize') || '13', 10) + 1),
        theme: currentTheme,
        font: localStorage.getItem('lv_font') || 'meiryo',
        folderColor: getFolderColorForTheme(currentTheme),
        mainBgWhite: getMainBgWhiteForTheme(currentTheme)
      });
      setVisualSettings(loadFolderVisualSettings());
    };
    loadSettings();
    window.addEventListener('settingsChanged', loadSettings);
    window.addEventListener('folderVisualSettingsChanged', loadSettings);
    return () => {
      window.removeEventListener('settingsChanged', loadSettings);
      window.removeEventListener('folderVisualSettingsChanged', loadSettings);
    };
  }, [settingsOpen]);

  const updateVisualSettings = (updates: Partial<FolderVisualSettings>) => {
    const next = { ...visualSettings, ...updates };
    setVisualSettings(next);
    saveFolderVisualSettings(next);
  };

  const updateSetting = (key: string, val: string) => {
    if (key === 'theme') {
      localStorage.setItem('lv_theme', val);
      const themeColor = getFolderColorForTheme(val);
      const isWhite = getMainBgWhiteForTheme(val);
      setVals(prev => ({ ...prev, theme: val, folderColor: themeColor, mainBgWhite: isWhite }));
      applySettingsToDOM();
      loadPaperForTheme(val);
      window.dispatchEvent(new Event('settingsChanged'));
      return;
    }
    if (key === 'folderColor') {
      setFolderColorForTheme(vals.theme, val);
      setVals(prev => ({ ...prev, folderColor: val }));
      applySettingsToDOM();
      window.dispatchEvent(new Event('settingsChanged'));
      return;
    }
    localStorage.setItem(`lv_${key}`, val);
    setVals(prev => ({ ...prev, [key]: val }));
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const updateMainBgWhite = (val: boolean) => {
    setMainBgWhiteForTheme(vals.theme, val);
    setVals(prev => ({ ...prev, mainBgWhite: val }));
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const handleResetCurrentTheme = () => {
    resetThemeToDefault(vals.theme);
    const themeColor = getFolderColorForTheme(vals.theme);
    const isWhite = getMainBgWhiteForTheme(vals.theme);
    setVals(prev => ({ ...prev, folderColor: themeColor, mainBgWhite: isWhite }));
    setPaperMode(false);
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const handleResetAllThemes = () => {
    resetAllThemesToDefault();
    const themeColor = getFolderColorForTheme(vals.theme);
    const isWhite = getMainBgWhiteForTheme(vals.theme);
    setVals(prev => ({ ...prev, folderColor: themeColor, mainBgWhite: isWhite }));
    setPaperMode(false);
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const handleSetAllWhite = () => {
    setAllThemesMainBgWhite(true);
    setVals(prev => ({ ...prev, mainBgWhite: true }));
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  if (!settingsOpen) return null;

  return (
    <div 
      id="settings-panel" 
      ref={panelRef} 
      className={`open ${sidebarPosition === 'right' ? 'pos-right' : 'pos-left'}`}
      style={{
        left: sidebarPosition === 'right' ? 'auto' : '16px',
        right: sidebarPosition === 'right' ? '16px' : 'auto',
      }}
      onClick={e => e.stopPropagation()}
    >
      <div className="panel-tabs">
        <button className={`panel-tab ${tab === 'text' ? 'active' : ''}`} onClick={() => setTab('text')}>{t.settings.textOpen}</button>
        <button className={`panel-tab ${tab === 'layout' ? 'active' : ''}`} onClick={() => setTab('layout')}>{t.settings.layoutOpen}</button>
        <button className={`panel-tab ${tab === 'theme' ? 'active' : ''}`} onClick={() => setTab('theme')}>{t.settings.themeOpen}</button>
        <button className={`panel-tab ${tab === 'folder' ? 'active' : ''}`} onClick={() => setTab('folder')}>{t.settings.folderOpen}</button>
        <button className={`panel-tab ${tab === 'audio' ? 'active' : ''}`} onClick={() => setTab('audio')}>{t.settings.audioOpen}</button>
        <button
          className="panel-close-btn"
          onClick={toggleSettings}
          title={lang === 'en' ? 'Close Settings' : '設定を閉じる'}
          aria-label={lang === 'en' ? 'Close' : '閉じる'}
        >
          ✕
        </button>
      </div>
      <div className="panel-body">
        
        {tab === 'text' && (
          <div className="tab-section active">
            <div className="setting-row">
              <div className="setting-label">{t.settings.font}</div>
              <div className="font-grid">
                {[
                  {k: 'hiragino', n: lang === 'en' ? 'Hiragino' : 'ヒラギノ', s: lang === 'en' ? 'macOS Default' : 'macOS標準'},
                  {k: 'yugothic', n: lang === 'en' ? 'YuGothic' : '游ゴシック', s: 'Win/Mac'},
                  {k: 'meiryo', n: lang === 'en' ? 'Meiryo' : 'メイリオ', s: 'Windows'},
                  {k: 'noto', n: 'Noto Sans', s: 'Google'},
                  {k: 'mono', n: lang === 'en' ? 'Mono' : '等幅', s: 'Monospace'},
                  {k: 'system', n: lang === 'en' ? 'System' : 'システム', s: lang === 'en' ? 'Default' : '既定'},
                ].map(f => (
                  <button key={f.k} className={`font-btn ${vals.font === f.k ? 'active' : ''}`} onClick={() => updateSetting('font', f.k)}>
                    {f.n}<br/><span className="font-sub-label" style={{fontSize:'9px', fontWeight: 600}}>{f.s}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.fontSize} <span id="font-size-val">{vals.fontSize}px</span></div>
              <input className="setting-slider" type="range" min="11" max="26" step="1" value={vals.fontSize} onChange={e => updateSetting('fontSize', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.fontWeight}</div>
              <div className="weight-btns">
                {['300', '400', '500', '700', '900'].map(w => {
                  const label = lang === 'en' 
                    ? (w === '300' ? 'Light' : w === '400' ? 'Normal' : w === '500' ? 'Medium' : w === '700' ? 'Bold' : 'Black')
                    : (w === '300' ? '細' : w === '400' ? '普通' : w === '500' ? '中' : w === '700' ? '太' : '極太');
                  return (
                    <button key={w} className={`weight-btn ${vals.fontWeight === w ? 'active' : ''}`} onClick={() => updateSetting('fontWeight', w)}>{label}</button>
                  );
                })}
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.lineHeight} <span id="line-height-val">{parseFloat(vals.lineHeight).toFixed(1)}</span></div>
              <input className="setting-slider" type="range" min="1.2" max="3.0" step="0.1" value={vals.lineHeight} onChange={e => updateSetting('lineHeight', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.letterSpacing} <span id="letter-spacing-val">{parseFloat(vals.letterSpacing).toFixed(1)}px</span></div>
              <input className="setting-slider" type="range" min="-1" max="5" step="0.5" value={vals.letterSpacing} onChange={e => updateSetting('letterSpacing', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.sbTitleSize} <span id="sb-title-size-val">{vals.sbTitleSize}px</span></div>
              <input className="setting-slider" type="range" min="9" max="20" step="1" value={vals.sbTitleSize} onChange={e => updateSetting('sbTitleSize', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{lang === 'en' ? 'Category Text Size' : 'カテゴリー文字サイズ'} <span id="sb-cat-size-val">{vals.sbCatSize}px</span></div>
              <input className="setting-slider" type="range" min="8" max="18" step="1" value={vals.sbCatSize} onChange={e => updateSetting('sbCatSize', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.headingSize} <span id="heading-size-val">{vals.headingSize}px</span></div>
              <input className="setting-slider" type="range" min="36" max="72" step="2" value={vals.headingSize} onChange={e => updateSetting('headingSize', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'Card / List Text Size' : 'カード・リスト文字サイズ'}{' '}
                <span id="card-digest-size-val">{vals.cardDigestSize}px</span>
              </div>
              <input 
                className="setting-slider" 
                type="range" 
                min="10" 
                max="18" 
                step="1" 
                value={vals.cardDigestSize} 
                onChange={e => updateSetting('cardDigestSize', e.target.value)} 
              />
            </div>
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'Directory Text Size' : 'ディレクトリー文字サイズ'}{' '}
                <span id="dir-text-size-val">{vals.dirTextSize}px</span>
              </div>
              <input 
                className="setting-slider" 
                type="range" 
                min="11" 
                max="22" 
                step="1" 
                value={vals.dirTextSize} 
                onChange={e => updateSetting('dirTextSize', e.target.value)} 
              />
            </div>
          </div>
        )}

        {tab === 'layout' && (
          <div className="tab-section active">
            <div className="setting-row" style={{ paddingBottom: '4px' }}>
              <div className="setting-label" style={{ marginBottom: '8px', fontSize: '11px', display: 'block' }}>
                {lang === 'en' ? 'Speaker Mode' : '話者モード（スピーカー表示）'}
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  borderRadius: '0px',
                  overflow: 'hidden',
                  border: '1px solid var(--panel-item-border)',
                  background: 'var(--panel-item-bg)',
                  flexShrink: 0,
                  fontFamily: 'var(--font-body)',
                }}
              >
                <button
                  onClick={() => setSpeakerMode(true)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.5px',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    background: speakerModeEnabled ? 'var(--panel-tab-active)' : 'transparent',
                    color: speakerModeEnabled ? 'var(--panel-bg)' : 'var(--panel-muted)',
                  }}
                >
                  ON
                </button>
                <button
                  onClick={() => setSpeakerMode(false)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.5px',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    background: !speakerModeEnabled ? 'var(--panel-tab-active)' : 'transparent',
                    color: !speakerModeEnabled ? 'var(--panel-bg)' : 'var(--panel-muted)',
                  }}
                >
                  OFF
                </button>
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span>{lang === 'en' ? 'Image Thumbnails' : '画像サムネイル表示'}</span>
                  <div style={{ fontSize: '10px', opacity: 0.65, fontWeight: 400 }}>
                    {lang === 'en' ? 'Turn OFF for high-speed lightweight loading with Google Drive' : 'OFFにするとGoogle Drive等の画像読み込みをスキップして高速化'}
                  </div>
                </div>
                <div style={{
                  display: 'inline-flex',
                  background: 'var(--panel-item-bg)',
                  border: '1px solid var(--panel-item-border)',
                  borderRadius: '0px',
                  padding: '2px',
                  gap: '2px'
                }}>
                  <button
                    type="button"
                    onClick={() => setShowThumbnails(true)}
                    style={{
                      padding: '4px 10px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: showThumbnails ? 'var(--panel-tab-active)' : 'transparent',
                      color: showThumbnails ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowThumbnails(false)}
                    style={{
                      padding: '4px 10px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: !showThumbnails ? 'var(--panel-tab-active)' : 'transparent',
                      color: !showThumbnails ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                  >
                    OFF
                  </button>
                </div>
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{lang === 'en' ? 'Sidebar Position' : 'サイドバー配置'}</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setSidebarPosition('left')}
                    style={{
                      padding: '2px 10px',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      border: '1px solid var(--panel-item-border)',
                      background: sidebarPosition === 'left' ? 'var(--sb-accent)' : 'var(--panel-item-bg)',
                      color: sidebarPosition === 'left' ? '#ffffff' : 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px',
                    }}
                  >
                    {lang === 'en' ? '◀ Left' : '◀ 左側'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarPosition('right')}
                    style={{
                      padding: '2px 10px',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      border: '1px solid var(--panel-item-border)',
                      background: sidebarPosition === 'right' ? 'var(--sb-accent)' : 'var(--panel-item-bg)',
                      color: sidebarPosition === 'right' ? '#ffffff' : 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px',
                    }}
                  >
                    {lang === 'en' ? 'Right ▶' : '右側 ▶'}
                  </button>
                </div>
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.sbWidth} <span id="sb-width-val">{vals.sbWidth}px</span></div>
              <input className="setting-slider" type="range" min="180" max="800" step="10" value={vals.sbWidth} onChange={e => updateSetting('sbWidth', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.contentWidth} <span id="content-width-val">{vals.contentWidth}px</span></div>
              <input className="setting-slider" type="range" min="480" max="1400" step="20" value={vals.contentWidth} onChange={e => updateSetting('contentWidth', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{lang === 'en' ? 'Vertical Card Height' : '縦書きカードの高さ'} <span id="vert-card-height-val">{vals.vertCardHeight}px</span></div>
              <input className="setting-slider" type="range" min="300" max="1500" step="20" value={vals.vertCardHeight} onChange={e => updateSetting('vertCardHeight', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.cardPadding} <span id="card-padding-val">{vals.cardPadding}px</span></div>
              <input className="setting-slider" type="range" min="10" max="48" step="2" value={vals.cardPadding} onChange={e => updateSetting('cardPadding', e.target.value)} />
            </div>
            <div className="setting-row">
              <div className="setting-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{t.settings.cardRadius} <span id="card-radius-val">{vals.cardRadius}px</span></span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={() => updateSetting('cardRadius', '0')}
                    style={{
                      padding: '2px 8px',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      border: '1px solid var(--panel-item-border)',
                      background: vals.cardRadius === '0' ? 'var(--sb-accent)' : 'var(--panel-item-bg)',
                      color: vals.cardRadius === '0' ? '#ffffff' : 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px',
                    }}
                  >
                    ■ {lang === 'en' ? 'Square (0px)' : 'スクエア (0px)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSetting('cardRadius', '12')}
                    style={{
                      padding: '2px 8px',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      border: '1px solid var(--panel-item-border)',
                      background: vals.cardRadius !== '0' ? 'var(--sb-accent)' : 'var(--panel-item-bg)',
                      color: vals.cardRadius !== '0' ? '#ffffff' : 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px',
                    }}
                  >
                    {lang === 'en' ? 'Rounded' : '角丸'}
                  </button>
                </div>
              </div>
              <input className="setting-slider" type="range" min="0" max="32" step="2" value={vals.cardRadius} onChange={e => updateSetting('cardRadius', e.target.value)} />
              <div style={{ fontSize: '10px', opacity: 0.65, marginTop: '3px' }}>
                {lang === 'en' ? 'Applies to text reader card background only (other list cards stay square)' : 'テキスト本文の背景枠のみに適用されます（他の一覧カード等は角のまま保持）'}
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.msgGap} <span id="msg-gap-val">{vals.msgGap}px</span></div>
              <input className="setting-slider" type="range" min="4" max="40" step="2" value={vals.msgGap} onChange={e => updateSetting('msgGap', e.target.value)} />
              <div style={{ fontSize: '10px', opacity: 0.65, marginTop: '3px' }}>
                {lang === 'en' ? 'Adjusts spacing between paragraphs, message blocks, and file list rows' : '段落の空行・メッセージ・ファイル一覧行の間隔を調整'}
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-label">{t.settings.pagePad} <span id="page-pad-val">{vals.pagePad}px</span></div>
              <input className="setting-slider" type="range" min="16" max="120" step="4" value={vals.pagePad} onChange={e => updateSetting('pagePad', e.target.value)} />
            </div>
          </div>
        )}

        {tab === 'theme' && (
          <div className="tab-section active">
            {/* 1. テーマ選択グリッド（最上部） */}
            <div className="setting-row">
              <div className="setting-label" style={{marginBottom:'12px'}}>{t.settings.theme}</div>
              <div className="theme-grid">
                {Object.entries(THEMES).map(([key, t]) => (
                  <button key={key} className={`theme-btn ${vals.theme === key ? 'active' : ''}`} onClick={() => updateSetting('theme', key)}>
                    <div className="theme-preview">
                      <div className="theme-preview-sb" style={{background: key === 'peper' ? '#D95430' : t.sbBg}}></div>
                      <div className="theme-preview-main" style={{background: (vals.theme === key ? vals.mainBgWhite : getMainBgWhiteForTheme(key)) ? '#FFFFFF' : t.mainBg}}></div>
                    </div>
                    <div className="theme-preview-label">{t.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. メイン画面背景色（右カラム）の切り替え */}
            <div className="setting-row" style={{marginTop: '16px', paddingBottom: '4px'}}>
              <div className="setting-label" style={{marginBottom: '8px', fontSize: '11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <span>{lang === 'en' ? 'Main Area Background (Right Column)' : 'メイン画面背景色（右カラム）'}</span>
                <span style={{ fontSize: '10px', opacity: 0.8, textTransform: 'none', fontWeight: 'normal' }}>
                  {vals.mainBgWhite ? (lang === 'en' ? '⚪ White (#FFFFFF)' : '⚪ 白（#FFFFFF）') : (lang === 'en' ? 'Theme Default' : 'テーマ標準色')}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div
                  style={{
                    display: 'inline-flex',
                    borderRadius: '0px',
                    overflow: 'hidden',
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    flexShrink: 0,
                    fontFamily: 'var(--font-body)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => updateMainBgWhite(false)}
                    style={{
                      padding: '4px 12px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.3px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: !vals.mainBgWhite ? 'var(--panel-tab-active)' : 'transparent',
                      color: !vals.mainBgWhite ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                  >
                    {lang === 'en' ? 'Theme Default' : 'テーマ標準色'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateMainBgWhite(true)}
                    style={{
                      padding: '4px 12px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.3px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: vals.mainBgWhite ? 'var(--panel-tab-active)' : 'transparent',
                      color: vals.mainBgWhite ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                  >
                    {lang === 'en' ? '⚪ White' : '⚪ 白背景'}
                  </button>
                </div>
              </div>
            </div>

            {/* 3. コンパクト＆シンプルなリセット・一括バー */}
            <div className="setting-row" style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--panel-tab-border)' }}>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleResetCurrentTheme}
                  title={lang === 'en' ? 'Reset current theme to standard default' : '現在選択中のテーマを標準の初期色に戻します'}
                  style={{
                    padding: '4px 10px',
                    fontSize: '10px',
                    fontWeight: 700,
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    color: 'var(--panel-text)',
                    cursor: 'pointer',
                    borderRadius: '0px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s'
                  }}
                >
                  <span style={{ fontSize: '11px' }}>↺</span>
                  <span>{lang === 'en' ? 'Reset Current' : '選択テーマをリセット'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAllThemes}
                  title={lang === 'en' ? 'Reset all themes to default standard colors' : '全テーマを標準色・初期設定に戻します'}
                  style={{
                    padding: '4px 10px',
                    fontSize: '10px',
                    fontWeight: 700,
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    color: 'var(--panel-text)',
                    cursor: 'pointer',
                    borderRadius: '0px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s'
                  }}
                >
                  <span style={{ fontSize: '11px' }}>↺</span>
                  <span>{lang === 'en' ? 'Reset All Defaults' : '全テーマ初期化'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSetAllWhite}
                  title={lang === 'en' ? 'Set main background to white for all themes' : '全テーマのメイン画面背景を白に一括設定します'}
                  style={{
                    padding: '4px 10px',
                    fontSize: '10px',
                    fontWeight: 700,
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    color: 'var(--panel-text)',
                    cursor: 'pointer',
                    borderRadius: '0px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s'
                  }}
                >
                  <span style={{ fontSize: '11px' }}>⚪</span>
                  <span>{lang === 'en' ? 'All White' : '全テーマ白一括'}</span>
                </button>
              </div>
            </div>

            <div className="setting-row" style={{marginTop: '20px'}}>
              <div className="setting-label">{lang === 'en' ? 'Folder Icon Color' : 'フォルダーアイコン色'}</div>
              <div style={{display: 'flex', gap: '8px', marginTop: '8px', alignItems: 'center'}}>
                {['#E2E8F0', '#8FAFCF', '#FBBF24', '#60A5FA', '#34D399', '#F87171', '#A78BFA', '#9CA3AF', '#FFF'].map(col => (
                  <button 
                    key={col} 
                    onClick={() => updateSetting('folderColor', col)}
                    style={{
                      width: '24px', height: '24px', borderRadius: '0px', background: col,
                      border: vals.folderColor === col ? '2px solid var(--panel-text)' : '2px solid transparent',
                      cursor: 'pointer'
                    }}
                  />
                ))}
                <div style={{ width: '1px', height: '20px', background: 'var(--panel-border)', margin: '0 4px' }} />
                <input 
                  type="color" 
                  value={vals.folderColor || '#FBBF24'} 
                  onChange={e => updateSetting('folderColor', e.target.value)} 
                  style={{ width: '28px', height: '28px', padding: 0, border: '1px solid var(--panel-border)', cursor: 'pointer', background: 'transparent', borderRadius: '0px' }}
                />
              </div>
            </div>

            {/* マークアイコン色設定（全12種） */}
            <div className="setting-row" style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--panel-tab-border)' }}>
              <div className="setting-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
                <span>{lang === 'en' ? 'Mark Icon Colors' : 'マークアイコン色設定'}</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={setAllMarkColorsMono}
                    title={lang === 'en' ? 'Match all marks to theme text color' : '全マークをテーマ文字色（単色）に統一'}
                    style={{
                      padding: '2px 7px',
                      fontSize: '10px',
                      fontWeight: 700,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px',
                    }}
                  >
                    {lang === 'en' ? 'All Mono' : '全単色'}
                  </button>
                  <button
                    type="button"
                    onClick={() => resetMarkColors()}
                    title={lang === 'en' ? 'Reset all mark colors to defaults' : '全マークの色を初期値に戻す'}
                    style={{
                      padding: '2px 7px',
                      fontSize: '10px',
                      fontWeight: 700,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px',
                    }}
                  >
                    ↺ {lang === 'en' ? 'Reset' : '初期色'}
                  </button>
                </div>
              </div>
              <div className="mark-color-settings-grid">
                {FILE_MARK_DEFS.map(def => {
                  const currentColor = markColors[def.id] || def.defaultColor;
                  const isMono = currentColor === 'currentColor';
                  const isCustomized = currentColor !== DEFAULT_MARK_COLORS[def.id];
                  const pickerValue = isMono ? def.defaultColor : currentColor;
                  return (
                    <div key={def.id} className="mark-color-setting-item">
                      <div className="mark-color-setting-info">
                        <span className="mark-color-setting-preview">
                          <FileMarkIcon mark={def.id} size={17} colors={markColors} />
                        </span>
                        <span className="mark-color-setting-label">
                          {lang === 'en' ? def.labelEn : def.labelJa}
                        </span>
                      </div>
                      <div className="mark-color-setting-controls">
                        <input
                          type="color"
                          value={pickerValue}
                          onChange={e => setMarkColor(def.id, e.target.value)}
                          title={lang === 'en' ? 'Pick color' : '色を選択'}
                          className="mark-color-input"
                          style={{ opacity: isMono ? 0.45 : 1 }}
                        />
                        <button
                          type="button"
                          onClick={() => setMarkColor(def.id, isMono ? def.defaultColor : 'currentColor')}
                          className={`mark-color-mono-btn ${isMono ? 'active' : ''}`}
                          title={lang === 'en' ? 'Toggle theme monochrome color' : 'テーマ文字色（単色）に切替'}
                        >
                          M
                        </button>
                        {isCustomized && (
                          <button
                            type="button"
                            onClick={() => resetMarkColors(def.id)}
                            className="mark-color-reset-btn"
                            title={lang === 'en' ? 'Reset to default color' : '初期色に戻す'}
                          >
                            ↺
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="setting-row" style={{marginTop: '20px', paddingBottom: '4px'}}>
              <div className="setting-label" style={{marginBottom: '8px', fontSize: '11px', display: 'block'}}>
                {lang === 'en' ? 'Paper Mode' : 'ペーパーモード（用紙調ビュー）'}
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div
                  style={{
                    display: 'inline-flex',
                    borderRadius: '0px',
                    overflow: 'hidden',
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    flexShrink: 0,
                    fontFamily: 'var(--font-body)',
                  }}
                >
                  <button
                    onClick={() => setPaperMode(true)}
                    style={{
                      padding: '4px 10px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: paperMode ? 'var(--panel-tab-active)' : 'transparent',
                      color: paperMode ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                  >
                    ON
                  </button>
                  <button
                    onClick={() => setPaperMode(false)}
                    style={{
                      padding: '4px 10px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: !paperMode ? 'var(--panel-tab-active)' : 'transparent',
                      color: !paperMode ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                  >
                    OFF
                  </button>
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    borderRadius: '0px',
                    overflow: 'hidden',
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    flexShrink: 0,
                    fontFamily: 'var(--font-body)',
                  }}
                >
                  <button
                    onClick={() => setPaperColor('beige')}
                    style={{
                      padding: '4px 10px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: paperColor === 'beige' ? 'var(--panel-tab-active)' : 'transparent',
                      color: paperColor === 'beige' ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                    title="淡いベージュ紙調"
                  >
                    BEIGE
                  </button>
                  <button
                    onClick={() => setPaperColor('white')}
                    style={{
                      padding: '4px 10px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: paperColor === 'white' ? 'var(--panel-tab-active)' : 'transparent',
                      color: paperColor === 'white' ? 'var(--panel-bg)' : 'var(--panel-muted)',
                    }}
                    title="ホワイト紙調（白地＆テーブル明瞭調）"
                  >
                    WHITE
                  </button>
                </div>
              </div>
              <div style={{ fontSize: '10px', opacity: 0.65, marginTop: '5px' }}>
                {lang === 'en'
                  ? 'Paper mode (ON/OFF and color) is saved and remembered individually for each theme.'
                  : '各テーマごとにペーパーのON/OFFおよび用紙色が自動記憶・維持されます。'}
              </div>
            </div>
          </div>
        )}

        {tab === 'folder' && (
          <div className="tab-section active">
            {/* カバー表示 ON/OFF */}
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'FOLDER COVERS (AUTO-GENERATE)' : 'フォルダーカバー画像・図絵の表示'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ enabled: false })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: !visualSettings.enabled ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: !visualSettings.enabled ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: !visualSettings.enabled ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {lang === 'en' ? 'OFF (Simple Cards)' : 'OFF (通常・シンプル)'}
                </button>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ enabled: true })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: visualSettings.enabled ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: visualSettings.enabled ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: visualSettings.enabled ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {lang === 'en' ? '🖼️ ON (Show Covers)' : '🖼️ ON (カバー表示)'}
                </button>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--panel-muted)', opacity: 0.9, marginTop: '6px', lineHeight: 1.5 }}>
                {lang === 'en'
                  ? 'Automatically generates matching aesthetic illustrations or photo covers for each folder topic (AI, Music, Cinema, Games, Life, etc.).'
                  : 'フォルダー名（AI、音楽、映画・特撮、ゲーム、生活、投資、自己分析など）に合わせて最適な図絵・カバーを自動表示します。'}
              </div>
            </div>

            {/* 絵柄スタイル（テクスチャー / マットカラー / イラスト / 写真） */}
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'ARTWORK STYLE' : '絵柄・カバー表現スタイル'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ style: 'pattern' })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: visualSettings.style === 'pattern' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: visualSettings.style === 'pattern' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: visualSettings.style === 'pattern' ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  ▦ {lang === 'en' ? 'Industrial Texture' : 'テクスチャー'}
                </button>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ style: 'solid' })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: visualSettings.style === 'solid' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: visualSettings.style === 'solid' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: visualSettings.style === 'solid' ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  ■ {lang === 'en' ? 'Matte Solid Color' : 'マットカラー (無地)'}
                </button>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ style: 'illustration' })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: visualSettings.style === 'illustration' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: visualSettings.style === 'illustration' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: visualSettings.style === 'illustration' ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  🎨 {lang === 'en' ? 'Smart Illustration' : 'スマートイラスト'}
                </button>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ style: 'photo' })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: visualSettings.style === 'photo' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: visualSettings.style === 'photo' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: visualSettings.style === 'photo' ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  📸 {lang === 'en' ? 'HD Photo / Artwork' : '高精細フォト'}
                </button>
              </div>
            </div>

            {/* カラートーン（テクスチャー / マットカラー選択時・それぞれ独立保存） */}
            {(visualSettings.style === 'pattern' || visualSettings.style === 'solid') && (() => {
              const activeColor = getActiveColorConfig(visualSettings);
              const updateActiveColor = (patch: Partial<typeof activeColor>) => {
                const next = withUpdatedActiveColor(visualSettings, patch);
                setVisualSettings(next);
                saveFolderVisualSettings(next);
              };

              return (
              <div className="setting-row">
                <div className="setting-label">
                  {visualSettings.style === 'solid'
                    ? (lang === 'en' ? 'COLOR MODE & GRADIENT (MATTE SOLID · INDEPENDENT)' : 'カラー方式・グラデーション（マットカラー用／個別保持）')
                    : (lang === 'en' ? 'COLOR MODE & GRADIENT (TEXTURE · INDEPENDENT)' : 'カラー方式・グラデーション（テクスチャー用／個別保持）')}
                </div>

                {visualSettings.style === 'pattern' && (
                  <button
                    type="button"
                    onClick={() => updateActiveColor({ colorTone: 'natural' })}
                    style={{
                      width: '100%',
                      marginTop: '6px',
                      padding: '9px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      border: activeColor.colorTone === 'natural' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                      background: activeColor.colorTone === 'natural' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                      color: activeColor.colorTone === 'natural' ? 'var(--panel-bg)' : 'var(--panel-text)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '5px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{lang === 'en' ? 'Natural Color (18 Material Photos As-Is)' : '自然カラー（18種の素材写真そのまま）'}</span>
                    <span style={{ display: 'flex', gap: '3px', width: '100%' }}>
                      {['#7E8285', '#6E4C36', '#3B663D', '#A86E44', '#8F4334', '#467F99'].map((hex, idx) => (
                        <span key={idx} style={{ flex: 1, height: '6px', backgroundColor: hex, border: '1px solid rgba(128,128,128,0.25)' }} />
                      ))}
                    </span>
                  </button>
                )}

                {/* 段階グラデーション選択（単色濃淡 Tints→Shades / 2色グラデーション） */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => updateActiveColor({ colorTone: 'gradient-mono' })}
                    style={{
                      padding: '8px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      border: activeColor.colorTone === 'gradient-mono' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                      background: activeColor.colorTone === 'gradient-mono' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                      color: activeColor.colorTone === 'gradient-mono' ? 'var(--panel-bg)' : 'var(--panel-text)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '5px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{lang === 'en' ? 'Gradient: Tints → Shades' : '段階グラデーション（濃淡）'}</span>
                    <span style={{ display: 'flex', gap: '2px', width: '100%' }}>
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <span
                          key={idx}
                          style={{
                            flex: 1,
                            height: '6px',
                            backgroundColor: computeGradientStepHex(idx, 8, withUpdatedActiveColor(visualSettings, { colorTone: 'gradient-mono' }))
                          }}
                        />
                      ))}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateActiveColor({ colorTone: 'gradient-dual' })}
                    style={{
                      padding: '8px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      border: activeColor.colorTone === 'gradient-dual' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                      background: activeColor.colorTone === 'gradient-dual' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                      color: activeColor.colorTone === 'gradient-dual' ? 'var(--panel-bg)' : 'var(--panel-text)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '5px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{lang === 'en' ? 'Gradient: 2-Color A → B' : '段階グラデーション（2色）'}</span>
                    <span style={{ display: 'flex', gap: '2px', width: '100%' }}>
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <span
                          key={idx}
                          style={{
                            flex: 1,
                            height: '6px',
                            backgroundColor: computeGradientStepHex(idx, 8, withUpdatedActiveColor(visualSettings, { colorTone: 'gradient-dual' }))
                          }}
                        />
                      ))}
                    </span>
                  </button>
                </div>

                {/* 段階グラデーション設定パネル */}
                {(activeColor.colorTone === 'gradient-mono' || activeColor.colorTone === 'gradient-dual') && (
                  <div style={{ marginTop: '8px', padding: '10px', border: '1px solid var(--panel-item-border)', background: 'var(--panel-item-bg)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {activeColor.colorTone === 'gradient-mono' ? (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700 }}>
                            {lang === 'en' ? 'Base Color (Tints→Shades):' : '基準カラー（明→暗ステップ）:'}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <input
                              type="color"
                              value={activeColor.gradientBaseColor}
                              onChange={(e) => updateActiveColor({ gradientBaseColor: e.target.value })}
                              style={{ width: '32px', height: '24px', padding: '1px', border: '1px solid var(--panel-item-border)', background: 'transparent', cursor: 'pointer' }}
                            />
                            <button
                              type="button"
                              onClick={() => updateActiveColor({
                                gradientDirection: activeColor.gradientDirection === 'dark-to-light' ? 'light-to-dark' : 'dark-to-light'
                              })}
                              style={{ padding: '3px 8px', fontSize: '10.5px', fontWeight: 700, border: '1px solid var(--panel-item-border)', background: 'transparent', color: 'var(--panel-text)', cursor: 'pointer' }}
                            >
                              {activeColor.gradientDirection === 'dark-to-light' ? '暗 → 明' : '明 → 暗'}
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '5px' }}>
                          {['#B85D43', '#5B8A82', '#667994', '#748C5E', '#A68D5E', '#8C6D7B'].map(swatch => (
                            <button
                              key={swatch}
                              type="button"
                              onClick={() => updateActiveColor({ gradientBaseColor: swatch })}
                              style={{
                                height: '20px',
                                backgroundColor: swatch,
                                border: activeColor.gradientBaseColor.toUpperCase() === swatch ? '2px solid #ffffff' : '1px solid rgba(128,128,128,0.4)',
                                cursor: 'pointer'
                              }}
                            />
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700 }}>
                            {lang === 'en' ? 'Start → End Colors:' : '開始色 → 終了色:'}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <input
                              type="color"
                              value={activeColor.gradientStartColor}
                              onChange={(e) => updateActiveColor({ gradientStartColor: e.target.value })}
                              style={{ width: '30px', height: '24px', padding: '1px', border: '1px solid var(--panel-item-border)', background: 'transparent', cursor: 'pointer' }}
                            />
                            <span style={{ fontSize: '11px', opacity: 0.7 }}>→</span>
                            <input
                              type="color"
                              value={activeColor.gradientEndColor}
                              onChange={(e) => updateActiveColor({ gradientEndColor: e.target.value })}
                              style={{ width: '30px', height: '24px', padding: '1px', border: '1px solid var(--panel-item-border)', background: 'transparent', cursor: 'pointer' }}
                            />
                            <button
                              type="button"
                              onClick={() => updateActiveColor({
                                gradientStartColor: activeColor.gradientEndColor,
                                gradientEndColor: activeColor.gradientStartColor
                              })}
                              title={lang === 'en' ? 'Swap Start ↔ End colors' : '開始色と終了色（上下）を入れ替え'}
                              style={{ padding: '3px 8px', fontSize: '10.5px', fontWeight: 700, border: '1px solid var(--panel-item-border)', background: 'transparent', color: 'var(--panel-text)', cursor: 'pointer' }}
                            >
                              {lang === 'en' ? '⇅ Swap' : '⇅ 上下入替'}
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                          {[
                            { s: '#5B8A82', e: '#A86B58', label: 'ティール → テラコッタ' },
                            { s: '#667994', e: '#A68D5E', label: 'スレート → オークル' },
                            { s: '#96BEA3', e: '#4B678A', label: 'セージ → ネイビー' },
                            { s: '#C4B7AA', e: '#52525B', label: 'サンド → チャコール' },
                          ].map((p, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => updateActiveColor({ gradientStartColor: p.s, gradientEndColor: p.e })}
                              style={{
                                padding: '4px 6px',
                                fontSize: '10px',
                                fontWeight: 700,
                                border: '1px solid var(--panel-item-border)',
                                background: `linear-gradient(90deg, ${p.s} 0%, ${p.e} 100%)`,
                                color: '#ffffff',
                                textShadow: '0 1px 2px rgba(0,0,0,0.85)',
                                cursor: 'pointer'
                              }}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </>
                    )}

                    {/* 子カテゴリー継承派生オプション */}
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', marginTop: '2px' }}>
                      <input
                        type="checkbox"
                        checked={activeColor.deriveSubGradient}
                        onChange={(e) => updateActiveColor({ deriveSubGradient: e.target.checked })}
                      />
                      <span>
                        {lang === 'en'
                          ? 'Derive sub-category gradient from parent folder color'
                          : '中間の子カテゴリーを開いた時、親フォルダーの色から派生グラデーションを作る'}
                      </span>
                    </label>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                  {(Object.keys(FOLDER_COLOR_TONE_PALETTES) as Array<keyof typeof FOLDER_COLOR_TONE_PALETTES>).map(toneKey => {
                    const paletteInfo = FOLDER_COLOR_TONE_PALETTES[toneKey];
                    const isActive = activeColor.colorTone === toneKey;
                    return (
                      <button
                        key={toneKey}
                        type="button"
                        onClick={() => updateActiveColor({ colorTone: toneKey })}
                        style={{
                          padding: '8px 10px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          border: isActive ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                          background: isActive ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                          color: isActive ? 'var(--panel-bg)' : 'var(--panel-text)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: '5px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <span>{lang === 'en' ? paletteInfo.labelEn : paletteInfo.labelJa}</span>
                        <span style={{ display: 'flex', gap: '3px', width: '100%' }}>
                          {paletteInfo.colors.slice(0, 6).map((c, idx) => (
                            <span
                              key={idx}
                              style={{
                                flex: 1,
                                height: '6px',
                                backgroundColor: c.base,
                                border: '1px solid rgba(128, 128, 128, 0.25)'
                              }}
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => updateActiveColor({ colorTone: 'raw' })}
                    style={{
                      padding: '8px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      border: activeColor.colorTone === 'raw' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                      background: activeColor.colorTone === 'raw' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                      color: activeColor.colorTone === 'raw' ? 'var(--panel-bg)' : 'var(--panel-text)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '5px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{lang === 'en' ? 'Raw Monochrome' : '白黒・着色なし'}</span>
                    <span style={{ display: 'flex', gap: '3px', width: '100%' }}>
                      {['#09090B', '#27272A', '#52525B', '#71717A', '#A1A1AA', '#D4D4D8'].map((hex, idx) => (
                        <span key={idx} style={{ flex: 1, height: '6px', backgroundColor: hex, border: '1px solid rgba(128,128,128,0.25)' }} />
                      ))}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateActiveColor({ colorTone: 'custom' })}
                    style={{
                      padding: '8px 10px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      border: activeColor.colorTone === 'custom' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                      background: activeColor.colorTone === 'custom' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                      color: activeColor.colorTone === 'custom' ? 'var(--panel-bg)' : 'var(--panel-text)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '5px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span>{lang === 'en' ? 'Custom Single Color' : 'カスタム単色指定'}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
                      <span style={{ flex: 1, height: '6px', backgroundColor: activeColor.customTintColor, border: '1px solid rgba(128,128,128,0.35)' }} />
                      <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono, monospace)', opacity: 0.85 }}>
                        {activeColor.customTintColor.toUpperCase()}
                      </span>
                    </span>
                  </button>
                </div>

                {activeColor.colorTone === 'custom' && (
                  <div style={{ marginTop: '8px', padding: '10px', border: '1px solid var(--panel-item-border)', background: 'var(--panel-item-bg)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700 }}>
                        {lang === 'en' ? 'Select Tint Color:' : '重ねるフィルター色を選択:'}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <input
                          type="color"
                          value={activeColor.customTintColor}
                          onChange={(e) => updateActiveColor({ customTintColor: e.target.value })}
                          style={{ width: '32px', height: '24px', padding: '1px', border: '1px solid var(--panel-item-border)', background: 'transparent', cursor: 'pointer' }}
                        />
                        <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono, monospace)', fontWeight: 700 }}>
                          {activeColor.customTintColor.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '5px' }}>
                      {['#748C5E', '#A86B58', '#5B8A82', '#A68D5E', '#667994', '#8C6D7B', '#9BB5D4', '#7B8087'].map(swatch => (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => updateActiveColor({ customTintColor: swatch })}
                          title={swatch}
                          style={{
                            height: '20px',
                            backgroundColor: swatch,
                            border: activeColor.customTintColor.toUpperCase() === swatch.toUpperCase()
                              ? '2px solid #ffffff'
                              : '1px solid rgba(128,128,128,0.4)',
                            cursor: 'pointer'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
              );
            })()}

            {/* テクスチャー素材・柄の種類（テクスチャー選択時） */}
            {visualSettings.style === 'pattern' && (
              <div className="setting-row">
                <div className="setting-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>{lang === 'en' ? 'TEXTURE MATERIAL (3 VARIANTS EACH)' : 'テクスチャー素材（各3種バリエーション）'}</span>
                  <div style={{ display: 'inline-flex', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => updateVisualSettings({ textureMixMode: visualSettings.textureMixMode === 'single' ? 'random' : 'single' })}
                      style={{
                        padding: '2px 8px',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        border: '1px solid var(--panel-item-border)',
                        background: visualSettings.textureMixMode === 'single' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                        color: visualSettings.textureMixMode === 'single' ? 'var(--panel-bg)' : 'var(--panel-text)',
                        cursor: 'pointer'
                      }}
                    >
                      {visualSettings.textureMixMode === 'single' ? '単一素材で統一中' : 'ランダム配置中'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateVisualSettings({ shuffleSeed: (visualSettings.shuffleSeed || 0) + 1, variations: {} })}
                      style={{
                        padding: '2px 8px',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        border: '1px solid var(--panel-item-border)',
                        background: 'var(--panel-item-bg)',
                        color: 'var(--panel-text)',
                        cursor: 'pointer'
                      }}
                    >
                      ↻ シャッフル
                    </button>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px', marginTop: '6px' }}>
                  <button
                    type="button"
                    onClick={() => updateVisualSettings({ textureType: 'auto' })}
                    style={{
                      padding: '7px 6px',
                      fontSize: '11px',
                      fontWeight: 700,
                      border: (visualSettings.textureType || 'auto') === 'auto' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                      background: (visualSettings.textureType || 'auto') === 'auto' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                      color: (visualSettings.textureType || 'auto') === 'auto' ? 'var(--panel-bg)' : 'var(--panel-text)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {lang === 'en' ? 'All 18 Mix' : '全18種ランダム'}
                  </button>
                  {(Object.keys(TACTILE_MATERIALS) as TactileMaterialKey[]).map(matKey => {
                    const isActive = visualSettings.textureType === matKey;
                    const labelShortJa = TACTILE_MATERIALS[matKey].labelJa;
                    const labelShortEn = TACTILE_MATERIALS[matKey].labelEn;
                    return (
                      <button
                        key={matKey}
                        type="button"
                        onClick={() => updateVisualSettings({ textureType: matKey })}
                        style={{
                          padding: '7px 6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          border: isActive ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                          background: isActive ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                          color: isActive ? 'var(--panel-bg)' : 'var(--panel-text)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {lang === 'en' ? labelShortEn : labelShortJa}
                      </button>
                    );
                  })}
                  {([
                    { key: 'hairline', ja: 'ヘアライン', en: 'Hairline' },
                    { key: 'grid', ja: '方眼グリッド', en: 'Grid' },
                  ] as const).map(opt => {
                    const isActive = visualSettings.textureType === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => updateVisualSettings({ textureType: opt.key as FolderTextureType })}
                        style={{
                          padding: '7px 6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          border: isActive ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                          background: isActive ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                          color: isActive ? 'var(--panel-bg)' : 'var(--panel-text)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {lang === 'en' ? opt.en : opt.ja}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* レイアウト（ヘッダーバナー型 / 全面背景型） */}
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'COVER LAYOUT' : '配置レイアウト'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ layout: 'banner' })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: visualSettings.layout === 'banner' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: visualSettings.layout === 'banner' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: visualSettings.layout === 'banner' ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  🖼️ {lang === 'en' ? 'Header Banner' : '上部バナー型'}
                </button>
                <button
                  type="button"
                  onClick={() => updateVisualSettings({ layout: 'card-bg' })}
                  style={{
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: visualSettings.layout === 'card-bg' ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                    background: visualSettings.layout === 'card-bg' ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                    color: visualSettings.layout === 'card-bg' ? 'var(--panel-bg)' : 'var(--panel-text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  🔲 {lang === 'en' ? 'Full Background' : 'カード全面背景'}
                </button>
              </div>
            </div>

            {/* 画像表示の基準位置（上・中・下 ＆ スライダー微調整） */}
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'DEFAULT IMAGE POSITION' : 'カバー画像の基準位置（上・中・下・微調整）'}
                <span className="setting-val">{parsePositionPercent(visualSettings.defaultPosition)}%</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px', marginBottom: '8px' }}>
                {[
                  { val: 0, label: lang === 'en' ? '⬆ Top (0%)' : '⬆ 上部 (0%)' },
                  { val: 50, label: lang === 'en' ? '⏺ Center (50%)' : '⏺ 中央 (50%)' },
                  { val: 100, label: lang === 'en' ? '⬇ Bottom (100%)' : '⬇ 下部 (100%)' },
                ].map(p => {
                  const isCur = parsePositionPercent(visualSettings.defaultPosition) === p.val;
                  return (
                    <button
                      key={p.val}
                      type="button"
                      onClick={() => updateVisualSettings({ defaultPosition: p.val })}
                      style={{
                        padding: '8px 6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        border: isCur ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                        background: isCur ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                        color: isCur ? 'var(--panel-bg)' : 'var(--panel-text)',
                        cursor: 'pointer',
                        borderRadius: '0px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={parsePositionPercent(visualSettings.defaultPosition)}
                onChange={e => updateVisualSettings({ defaultPosition: parseInt(e.target.value, 10) })}
                style={{ width: '100%', cursor: 'pointer' }}
              />
            </div>

            {/* 透明度スライダー */}
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'COVER OPACITY' : 'カバー不透明度'}
                <span className="setting-val">{Math.round((visualSettings.opacity ?? 1.0) * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1.0"
                step="0.05"
                value={visualSettings.opacity ?? 1.0}
                onChange={e => updateVisualSettings({ opacity: parseFloat(e.target.value) })}
                style={{ width: '100%', cursor: 'pointer' }}
              />
            </div>

            {/* 明るさ・鮮やかさ（Brightness）スライダー */}
            <div className="setting-row">
              <div className="setting-label">
                {lang === 'en' ? 'COVER BRIGHTNESS' : 'カバーの明るさ（クッキリ度）'}
                <span className="setting-val">{Math.round((visualSettings.brightness ?? 1.05) * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.4"
                step="0.05"
                value={visualSettings.brightness ?? 1.05}
                onChange={e => updateVisualSettings({ brightness: parseFloat(e.target.value) })}
                style={{ width: '100%', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--panel-muted)', opacity: 0.85, marginTop: '3px' }}>
                <span>70% (落ち着いたトーン)</span>
                <span>100% (標準)</span>
                <span>140% (明るく鮮明)</span>
              </div>
            </div>

            {visualSettings.layout === 'card-bg' && (
              <>
                <div className="setting-row">
                  <div className="setting-label">
                    {lang === 'en' ? 'FULL-BG WHITE VEIL OPACITY' : '全面背景の白ベール濃度'}
                    <span className="setting-val">{Math.round((visualSettings.cardBgVeilOpacity ?? 0) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.95"
                    step="0.05"
                    value={visualSettings.cardBgVeilOpacity ?? 0}
                    onChange={e => updateVisualSettings({ cardBgVeilOpacity: parseFloat(e.target.value) })}
                    style={{ width: '100%', cursor: 'pointer' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--panel-muted)', opacity: 0.85, marginTop: '3px' }}>
                    <span>0% (背景100%そのまま)</span>
                    <span>50% (半透明ベール)</span>
                    <span>95% (白ベール強め)</span>
                  </div>
                </div>

                <div className="setting-row">
                  <div className="setting-label">
                    {lang === 'en' ? 'ICON & BUTTON BACKGROUND OPACITY' : 'アイコン・ボタンの背景不透明度'}
                    <span className="setting-val">{Math.round((visualSettings.cardBgIconOpacity ?? 0.7) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={visualSettings.cardBgIconOpacity ?? 0.7}
                    onChange={e => updateVisualSettings({ cardBgIconOpacity: parseFloat(e.target.value) })}
                    style={{ width: '100%', cursor: 'pointer' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--panel-muted)', opacity: 0.85, marginTop: '3px' }}>
                    <span>0% (透明)</span>
                    <span>50% (半透明)</span>
                    <span>100% (不透明)</span>
                  </div>
                </div>
              </>
            )}

            {/* フォルダーアイコン色 */}
            <div className="setting-row">
              <div className="setting-label">{lang === 'en' ? 'FOLDER ICON ACCENT' : 'フォルダーアイコン色'}</div>
              <div className="color-palette-grid">
                {[
                  { hex: '#FBBF24', name: 'Amber' },
                  { hex: '#60A5FA', name: 'Blue' },
                  { hex: '#34D399', name: 'Emerald' },
                  { hex: '#F472B6', name: 'Pink' },
                  { hex: '#A78BFA', name: 'Purple' },
                  { hex: '#FB923C', name: 'Orange' },
                  { hex: '#E879F9', name: 'Fuchsia' },
                  { hex: '#2DD4BF', name: 'Teal' },
                  { hex: '#94A3B8', name: 'Slate' },
                  { hex: '#E2E8F0', name: 'Light' }
                ].map(c => (
                  <button
                    key={c.hex}
                    type="button"
                    className={`palette-color-btn ${vals.folderColor === c.hex ? 'active' : ''}`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => updateSetting('folderColor', c.hex)}
                    title={c.name}
                  />
                ))}
                <input
                  type="color"
                  value={vals.folderColor.startsWith('#') ? vals.folderColor : '#FBBF24'}
                  onChange={e => updateSetting('folderColor', e.target.value)}
                  className="palette-custom-color"
                  title={lang === 'en' ? 'Custom Color' : 'カスタムカラー'}
                />
              </div>
            </div>

            {/* ショートカットデータの同期・バックアップ管理 */}
            <div className="setting-row" style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--panel-item-border)' }}>
              <div className="setting-label" style={{ marginBottom: '4px', fontWeight: 700 }}>
                {lang === 'en' ? 'FOLDER SHORTCUTS DATA SYNC' : 'ショートカットデータの同期・バックアップ'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--panel-muted)', opacity: 0.85, lineHeight: 1.5, marginBottom: '10px' }}>
                {lang === 'en'
                  ? 'Manage virtual shortcut mappings. Sync directly with _shortcuts.json in Google Drive / local directory or copy JSON between PWA and web.'
                  : 'フォルダー間のショートカット関連付けデータです。Google Driveのフォルダー直下の _shortcuts.json と手動同期したり、PWA版とWeb版の間でJSONデータをコピー＆ペーストして移行できます。'}
              </div>

              <div style={{
                padding: '8px 12px',
                background: 'var(--panel-item-bg)',
                border: '1px solid var(--panel-item-border)',
                marginBottom: '10px',
                fontSize: '11px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span>{lang === 'en' ? 'Registered Shortcuts:' : 'ショートカット登録数:'}</span>
                <span style={{ fontWeight: 800, fontFamily: 'monospace', fontSize: '12px' }}>
                  {Object.keys(fileShortcuts).length} 件
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  onClick={async () => {
                    await syncShortcutsToFolder();
                  }}
                  disabled={!dirHandle}
                  style={{
                    padding: '8px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    border: '1px solid var(--sb-accent, #3b82f6)',
                    background: dirHandle ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                    color: dirHandle ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-muted)',
                    cursor: dirHandle ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    opacity: dirHandle ? 1 : 0.5,
                    borderRadius: '0px'
                  }}
                  title={lang === 'en' ? 'Write current shortcuts to _shortcuts.json in root folder' : '現在開いているフォルダー直下の _shortcuts.json へ強制書き込み保存'}
                >
                  <span>💾</span>
                  <span>{lang === 'en' ? 'Sync to Root Folder (_shortcuts.json)' : 'フォルダー直下の _shortcuts.json へ書き込み同期'}</span>
                </button>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const json = exportShortcutsJson();
                      navigator.clipboard.writeText(json);
                      showToast(lang === 'en' ? '✓ Shortcuts JSON copied to clipboard' : '✓ ショートカットデータをクリップボードにコピーしました', 'success');
                    }}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px'
                    }}
                  >
                    📋 {lang === 'en' ? 'Copy JSON' : 'JSONコピー'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setImportJsonText('');
                      setIsImportModalOpen(true);
                    }}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px'
                    }}
                  >
                    📥 {lang === 'en' ? 'Paste / Import' : '貼り付け復元'}
                  </button>
                </div>
              </div>
            </div>

            {/* 並び順・マークデータの同期・バックアップ管理 */}
            <div className="setting-row" style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--panel-item-border)' }}>
              <div className="setting-label" style={{ marginBottom: '4px', fontWeight: 700 }}>
                {lang === 'en' ? 'ORDERS & MARKS DATA SYNC' : '並び順・マークデータの同期・バックアップ'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--panel-muted)', opacity: 0.85, lineHeight: 1.5, marginBottom: '10px' }}>
                {lang === 'en'
                  ? `Custom folder/file orders and file marks automatically sync via ${SYNC_FILENAME} in the root folder with additive overlay merge across PCs. You can also export/import JSON backups.`
                  : `カテゴリー・ファイルのカスタム並び順とマークデータです。Google Drive直下の ${SYNC_FILENAME} と自動同期し、別PCで未登録の項目は上乗せ統合されます。JSONファイル保存やコピー＆ペーストでも移行できます。`}
              </div>

              <div style={{
                padding: '8px 12px',
                background: 'var(--panel-item-bg)',
                border: '1px solid var(--panel-item-border)',
                marginBottom: '10px',
                fontSize: '11px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{lang === 'en' ? 'Folder Orders:' : 'カテゴリー並び順:'}</span>
                  <span style={{ fontWeight: 800, fontFamily: 'monospace', fontSize: '12px' }}>
                    {Object.keys(customFolderOrders).length} 件
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{lang === 'en' ? 'File Orders:' : 'ファイル並び順:'}</span>
                  <span style={{ fontWeight: 800, fontFamily: 'monospace', fontSize: '12px' }}>
                    {Object.keys(customFileOrders).length} 件
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{lang === 'en' ? 'File Marks:' : 'ファイルマーク:'}</span>
                  <span style={{ fontWeight: 800, fontFamily: 'monospace', fontSize: '12px' }}>
                    {Object.keys(fileMarks).length} 件
                  </span>
                </div>
              </div>

              <input
                ref={syncImportFileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const text = await file.text();
                    setSyncImportJsonText(text);
                    setIsSyncImportModalOpen(true);
                  } catch (err: any) {
                    showToast(err?.message || 'ファイルの読み込みに失敗しました', 'warn');
                  }
                }}
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  onClick={async () => {
                    await syncOrdersAndMarksToFolder();
                  }}
                  disabled={!dirHandle}
                  style={{
                    padding: '8px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    border: '1px solid var(--sb-accent, #3b82f6)',
                    background: dirHandle ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                    color: dirHandle ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-muted)',
                    cursor: dirHandle ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    opacity: dirHandle ? 1 : 0.5,
                    borderRadius: '0px'
                  }}
                  title={lang === 'en' ? `Write current orders and marks to ${SYNC_FILENAME} in root folder` : `現在開いているフォルダー直下の ${SYNC_FILENAME} へ強制書き込み保存`}
                >
                  <span>💾</span>
                  <span>{lang === 'en' ? `Sync to Root Folder (${SYNC_FILENAME})` : `フォルダー直下の ${SYNC_FILENAME} へ書き込み同期`}</span>
                </button>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const json = exportOrdersAndMarksJson();
                      const d = new Date();
                      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
                      downloadFileBlob(new Blob([json], { type: 'application/json' }), `logviewer_sync_${stamp}.json`);
                      showToast(lang === 'en' ? '✓ Exported sync JSON file' : '✓ 並び順・マークデータをJSONファイルに保存しました', 'success');
                    }}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px'
                    }}
                  >
                    📤 {lang === 'en' ? 'Export File' : 'JSON書き出し'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      syncImportFileInputRef.current?.click();
                    }}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px'
                    }}
                  >
                    📂 {lang === 'en' ? 'Import File' : 'JSON読み込み'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const json = exportOrdersAndMarksJson();
                      navigator.clipboard.writeText(json);
                      showToast(lang === 'en' ? '✓ Sync JSON copied to clipboard' : '✓ 並び順・マークデータをクリップボードにコピーしました', 'success');
                    }}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px'
                    }}
                  >
                    📋 {lang === 'en' ? 'Copy JSON' : 'JSONコピー'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSyncImportJsonText('');
                      setIsSyncImportModalOpen(true);
                    }}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: '1px solid var(--panel-item-border)',
                      background: 'var(--panel-item-bg)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      borderRadius: '0px'
                    }}
                  >
                    📥 {lang === 'en' ? 'Paste / Restore' : '貼り付け復元'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'audio' && (() => {
          const formatRate = (r: number) => (Math.round(r * 100) % 10 === 0 ? r.toFixed(1) : r.toFixed(2));
          const getVoiceMeta = (v?: TtsVoiceOption | null) => {
            if (v?.isLocalEdge) {
              if (v.localEdgeVoice === 'ja-JP-KeitaNeural') {
                return {
                  key: 'local_keita' as const,
                  name: 'ローカル啓太',
                  label: '★ [ローカル] Microsoft Keita (啓太 / Chrome対応)',
                  buttonLabel: '★ [ローカル] 啓太',
                  subNote: 'Chrome対応'
                };
              }
              return {
                key: 'local_nanami' as const,
                name: 'ローカル七海',
                label: '★ [ローカル] Microsoft Nanami (七海 / Chrome対応)',
                buttonLabel: '★ [ローカル] 七海',
                subNote: 'Chrome対応'
              };
            }
            const lower = ((v?.name || '') + ' ' + (v?.voiceURI || '')).toLowerCase();
            const raw = (v?.name || '') + ' ' + (v?.voiceURI || '');
            if (lower.includes('nanami') || raw.includes('七海') || raw.includes('ななみ')) {
              return { key: 'nanami' as const, name: '七海', label: '七海 (Nanami)', buttonLabel: '👩 七海', subNote: '' };
            }
            if (lower.includes('keita') || raw.includes('啓太') || raw.includes('けいた')) {
              return { key: 'keita' as const, name: '啓太', label: '啓太 (Keita)', buttonLabel: '👨 啓太', subNote: '' };
            }
            if (lower.includes('haruka') || raw.includes('遥') || raw.includes('はるか')) {
              return { key: 'haruka' as const, name: '遥', label: '遥 (Haruka)', buttonLabel: '👩 遥', subNote: '' };
            }
            return { key: 'ichiro' as const, name: '一郎', label: '一郎 (Ichiro)', buttonLabel: '👨 一郎', subNote: '' };
          };
          const currentVoice = voices.find(v => v.voiceURI === ttsSettings.voiceURI);
          const currentMeta = getVoiceMeta(currentVoice);

          return (
          <div className="tab-section active">
            <div className="setting-row" style={{ display: 'flex', gap: '10px' }}>
              <button
                className="tool-btn"
                style={{ flex: 1, justifyContent: 'center', background: 'rgba(59,130,246,0.1)', color: '#60A5FA', border: '1px solid rgba(59,130,246,0.3)' }}
                onClick={() => {
                  if (window.speechSynthesis) {
                    window.speechSynthesis.cancel();
                    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
                  }
                  stopLocalEdgeTts();
                  window.dispatchEvent(new CustomEvent('ttsStoppedExternally'));
                  const testText = `${currentMeta.name}の音声テストです。設定速度で読み上げています。`;
                  if (currentVoice?.isLocalEdge && currentVoice.localEdgeVoice) {
                    playLocalEdgeTtsQueue([testText], {
                      voice: currentVoice.localEdgeVoice,
                      rate: ttsSettings.rate,
                      pitch: ttsSettings.pitch,
                      volume: ttsSettings.volume,
                      onError: (msg) => showToast(msg, 'warn')
                    });
                    return;
                  }
                  if (window.speechSynthesis) {
                    const u = new SpeechSynthesisUtterance(testText);
                    if (currentVoice?.nativeVoice) u.voice = currentVoice.nativeVoice;
                    u.rate = ttsSettings.rate;
                    u.volume = ttsSettings.volume;
                    u.pitch = ttsSettings.pitch;
                    window.speechSynthesis.speak(u);
                  }
                }}
              >
                ▶ 再生テスト
              </button>
              <button
                className="tool-btn"
                style={{ flex: 1, justifyContent: 'center', background: 'rgba(255,255,255,0.05)', color: 'var(--panel-muted)', border: '1px solid var(--panel-item-border)' }}
                onClick={() => {
                  if (window.speechSynthesis) {
                    window.speechSynthesis.cancel();
                    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
                  }
                  stopLocalEdgeTts();
                  window.dispatchEvent(new CustomEvent('ttsStoppedExternally'));
                }}
              >
                ■ 停止
              </button>
            </div>

            {/* ローカル Edge-TTS サーバー疎通確認 */}
            <div
              className="setting-row"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '6px 8px',
                border: '1px solid var(--panel-item-border)',
                background: 'var(--panel-item-bg)',
                fontSize: '10.5px'
              }}
            >
              <span style={{ color: 'var(--panel-text)', opacity: 0.9 }}>
                ローカルEdge-TTS (127.0.0.1:5055):{' '}
                <strong style={{ color: localTtsHealth.ok ? '#4ADE80' : localTtsHealth.checking ? 'var(--panel-muted)' : '#F87171' }}>
                  {localTtsHealth.checking ? '確認中...' : (localTtsHealth.message || '未確認')}
                </strong>
              </span>
              <button
                type="button"
                onClick={runLocalTtsHealthCheck}
                style={{
                  padding: '3px 8px',
                  fontSize: '10px',
                  background: 'transparent',
                  color: 'var(--panel-text)',
                  border: '1px solid var(--panel-item-border)',
                  cursor: 'pointer',
                  borderRadius: '0px'
                }}
              >
                再確認
              </button>
            </div>

            {/* ボイス選択（先頭にローカル七海/啓太 + ブラウザ版） */}
            <div className="setting-row">
              <div className="setting-label">ボイス (VOICE)</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', marginTop: '6px' }}>
                {voices.map(v => {
                  const isSelected = v.voiceURI === ttsSettings.voiceURI;
                  const meta = getVoiceMeta(v);
                  const savedRate = voiceRates[meta.key];
                  const savedPitch = voicePitches[meta.key];
                  const savedVolume = voiceVolumes[meta.key];
                  return (
                    <button
                      key={v.voiceURI}
                      type="button"
                      onClick={() => updateTtsSettings({ voiceURI: v.voiceURI })}
                      style={{
                        padding: '9px 6px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        border: isSelected ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-item-border)',
                        background: isSelected ? 'var(--panel-tab-active)' : 'var(--panel-item-bg)',
                        color: isSelected ? 'var(--panel-bg)' : 'var(--panel-text)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '3px',
                        transition: 'all 0.15s',
                        borderRadius: '0px'
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        {meta.buttonLabel}
                        {isSelected && <span style={{ fontSize: '9px', opacity: 0.85 }}>[選択中]</span>}
                      </span>
                      <span style={{ fontSize: '9.5px', opacity: 0.8, fontWeight: 'normal' }}>
                        {formatRate(savedRate)}x / P:{savedPitch.toFixed(1)} / V:{Math.round(savedVolume * 100)}%
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* セレクトボックスも設置 */}
              <select
                style={{
                  width: '100%',
                  marginTop: '8px',
                  background: vals.theme === 'midnight' || vals.theme === 'obsidian' || vals.theme === 'black' ? 'rgba(0,0,0,0.2)' : 'var(--panel-item-bg)',
                  color: vals.theme === 'midnight' || vals.theme === 'obsidian' || vals.theme === 'black' ? '#FFF' : 'var(--panel-text)',
                  border: '1px solid var(--panel-item-border)',
                  borderRadius: '0px',
                  padding: '7px 8px',
                  fontSize: '11px',
                  outline: 'none'
                }}
                value={ttsSettings.voiceURI}
                onChange={e => updateTtsSettings({ voiceURI: e.target.value })}
              >
                {voices.map(v => {
                  const meta = getVoiceMeta(v);
                  const savedRate = voiceRates[meta.key];
                  const savedPitch = voicePitches[meta.key];
                  const savedVolume = voiceVolumes[meta.key];
                  return (
                    <option
                      key={v.voiceURI}
                      value={v.voiceURI}
                      style={{
                        background: vals.theme === 'midnight' ? '#0f172a' : vals.theme === 'obsidian' ? '#0A0A0A' : vals.theme === 'black' ? '#0B0C0D' : '#FFF',
                        color: vals.theme === 'midnight' || vals.theme === 'obsidian' || vals.theme === 'black' ? '#FFF' : '#000'
                      }}
                    >
                      {meta.label} — {formatRate(savedRate)}x / 音程:{savedPitch.toFixed(1)} / 音量:{Math.round(savedVolume * 100)}%
                    </option>
                  );
                })}
              </select>
            </div>
            
            <div className="setting-row">
              <div className="setting-label">
                <span>速度 (SPEED) — <strong>{currentMeta.name}専用</strong></span>
                <span>
                  {formatRate(ttsSettings.rate)}x
                  {currentVoice?.isLocalEdge ? ` (${formatEdgeTtsRate(ttsSettings.rate)})` : ''}
                </span>
              </div>
              <input
                className="setting-slider"
                type="range"
                min="0.5"
                max="3.0"
                step="0.05"
                value={ttsSettings.rate}
                onChange={e => updateTtsSettings({ rate: parseFloat(e.target.value) })}
              />
            </div>
            <div className="setting-row">
              <div className="setting-label">
                <span>音量 (VOL) — <strong>{currentMeta.name}専用</strong></span>
                <span>{Math.round(ttsSettings.volume * 100)}%</span>
              </div>
              <input className="setting-slider" type="range" min="0" max="1" step="0.05" value={ttsSettings.volume} onChange={e => updateTtsSettings({ volume: parseFloat(e.target.value) })} />
            </div>
            <div className="setting-row">
              <div className="setting-label">
                <span>音程 (PITCH) — <strong>{currentMeta.name}専用</strong></span>
                <span>
                  {ttsSettings.pitch.toFixed(1)}
                  {currentVoice?.isLocalEdge ? ` (${formatEdgeTtsPitch(ttsSettings.pitch)})` : ''}
                </span>
              </div>
              <input className="setting-slider" type="range" min="0" max="2" step="0.1" value={ttsSettings.pitch} onChange={e => updateTtsSettings({ pitch: parseFloat(e.target.value) })} />
            </div>
            <div className="setting-row" style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--panel-tab-border)' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    resetTtsVoiceSettings(currentMeta.key);
                    showToast(`${currentMeta.name}の音声設定を初期値に戻しました`, 'info');
                  }}
                  title={`${currentMeta.name}の速度・音量・音程を初期設定に戻します`}
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    padding: '6px 8px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    color: 'var(--panel-text)',
                    cursor: 'pointer',
                    borderRadius: '0px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    transition: 'all 0.15s'
                  }}
                >
                  <span style={{ fontSize: '11px' }}>↺</span>
                  <span>{currentMeta.name}を初期設定</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetTtsVoiceSettings();
                    showToast('全ボイスの音声設定を初期値に戻しました', 'info');
                  }}
                  title="すべてのボイス（七海・啓太・一郎・遥）の速度・音量・音程を初期設定に戻します"
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    padding: '6px 8px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    border: '1px solid var(--panel-item-border)',
                    background: 'var(--panel-item-bg)',
                    color: 'var(--panel-text)',
                    cursor: 'pointer',
                    borderRadius: '0px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    transition: 'all 0.15s'
                  }}
                >
                  <span style={{ fontSize: '11px' }}>↺</span>
                  <span>全ボイス初期設定</span>
                </button>
              </div>
            </div>
            <div style={{ textAlign: 'center', fontSize: '10px', opacity: 0.5, marginTop: '14px', lineHeight: '1.5' }}>
              ※段落をクリックで<br/>その箇所から読み上げ
            </div>
          </div>
          );
        })()}

      </div>

      {/* ショートカットJSON貼り付け・復元モーダル */}
      {isImportModalOpen && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(0, 0, 0, 0.65)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => setIsImportModalOpen(false)}
        >
          <div 
            style={{
              width: '480px',
              maxWidth: '92vw',
              background: 'var(--panel-bg, #1a1a1a)',
              border: '1px solid var(--panel-item-border, rgba(120,120,120,0.4))',
              borderRadius: '0px',
              padding: '18px',
              boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: '13px', letterSpacing: '0.5px' }}>
                {lang === 'en' ? 'IMPORT SHORTCUTS (JSON)' : 'ショートカットデータの復元・インポート'}
              </span>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--panel-muted, inherit)',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 'bold'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: '11px', color: 'var(--panel-muted, #aaa)', lineHeight: 1.5 }}>
              {lang === 'en'
                ? 'Paste shortcut JSON data exported from PWA or backup below:'
                : 'PWA版で「JSONコピー」したショートカットデータ、または保存したテキストを下記に貼り付けてください。'}
            </div>

            <textarea
              rows={8}
              value={importJsonText}
              onChange={e => setImportJsonText(e.target.value)}
              placeholder='{\n  "00_AI-SEARCH::filename.txt": ["TargetFolder"]\n}'
              style={{
                width: '100%',
                background: 'rgba(0,0,0,0.25)',
                border: '1px solid var(--panel-item-border, rgba(120,120,120,0.3))',
                borderRadius: '0px',
                color: 'var(--panel-text, #eee)',
                fontFamily: 'monospace',
                fontSize: '11px',
                padding: '8px',
                boxSizing: 'border-box',
                outline: 'none',
                resize: 'vertical'
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                style={{
                  padding: '6px 14px',
                  fontSize: '11px',
                  border: '1px solid var(--panel-item-border, rgba(120,120,120,0.4))',
                  background: 'transparent',
                  color: 'var(--panel-text, inherit)',
                  cursor: 'pointer',
                  borderRadius: '0px'
                }}
              >
                {lang === 'en' ? 'Cancel' : 'キャンセル'}
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (!importJsonText.trim()) return;
                  const res = await importShortcuts(importJsonText.trim());
                  if (res.success) {
                    setIsImportModalOpen(false);
                  } else {
                    alert(res.error || 'JSONパースに失敗しました');
                  }
                }}
                disabled={!importJsonText.trim()}
                style={{
                  padding: '6px 16px',
                  fontSize: '11px',
                  fontWeight: 700,
                  border: '1px solid var(--sb-accent, #3b82f6)',
                  background: 'var(--sb-accent, #3b82f6)',
                  color: '#ffffff',
                  cursor: importJsonText.trim() ? 'pointer' : 'not-allowed',
                  opacity: importJsonText.trim() ? 1 : 0.5,
                  borderRadius: '0px'
                }}
              >
                {lang === 'en' ? 'Apply & Restore' : '反映・復元する'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 並び順・マークJSONインポート・復元モーダル */}
      {isSyncImportModalOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(0, 0, 0, 0.65)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => setIsSyncImportModalOpen(false)}
        >
          <div
            style={{
              width: '500px',
              maxWidth: '92vw',
              background: 'var(--panel-bg, #1a1a1a)',
              border: '1px solid var(--panel-item-border, rgba(120,120,120,0.4))',
              borderRadius: '0px',
              padding: '18px',
              boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: '13px', letterSpacing: '0.5px' }}>
                {lang === 'en' ? 'IMPORT ORDERS & MARKS (JSON)' : '並び順・マークデータの復元・インポート'}
              </span>
              <button
                type="button"
                onClick={() => setIsSyncImportModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--panel-muted, inherit)',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 'bold'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: '11px', color: 'var(--panel-muted, #aaa)', lineHeight: 1.5 }}>
              {lang === 'en'
                ? 'Paste exported orders/marks JSON below, then choose whether to overlay missing items onto current PC data or overwrite completely.'
                : '書き出したJSONファイルの中身、または「JSONコピー」したテキストを貼り付けてください。「上乗せ統合」ではこのPCにしかない項目も保持したまま統合します。'}
            </div>

            <textarea
              rows={8}
              value={syncImportJsonText}
              onChange={e => setSyncImportJsonText(e.target.value)}
              placeholder='{\n  "customFolderOrders": {},\n  "customFileOrders": {},\n  "fileMarks": {}\n}'
              style={{
                width: '100%',
                background: 'rgba(0,0,0,0.25)',
                border: '1px solid var(--panel-item-border, rgba(120,120,120,0.3))',
                borderRadius: '0px',
                color: 'var(--panel-text, #eee)',
                fontFamily: 'monospace',
                fontSize: '11px',
                padding: '8px',
                boxSizing: 'border-box',
                outline: 'none',
                resize: 'vertical'
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setIsSyncImportModalOpen(false)}
                style={{
                  padding: '6px 14px',
                  fontSize: '11px',
                  border: '1px solid var(--panel-item-border, rgba(120,120,120,0.4))',
                  background: 'transparent',
                  color: 'var(--panel-text, inherit)',
                  cursor: 'pointer',
                  borderRadius: '0px'
                }}
              >
                {lang === 'en' ? 'Cancel' : 'キャンセル'}
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (!syncImportJsonText.trim()) return;
                  const res = await importOrdersAndMarks(syncImportJsonText.trim(), 'overwrite');
                  if (res.success) {
                    setIsSyncImportModalOpen(false);
                  } else {
                    showToast(res.error || 'JSONパースに失敗しました', 'warn');
                  }
                }}
                disabled={!syncImportJsonText.trim()}
                style={{
                  padding: '6px 12px',
                  fontSize: '11px',
                  fontWeight: 600,
                  border: '1px solid var(--panel-item-border, rgba(120,120,120,0.4))',
                  background: 'var(--panel-item-bg)',
                  color: 'var(--panel-text, inherit)',
                  cursor: syncImportJsonText.trim() ? 'pointer' : 'not-allowed',
                  opacity: syncImportJsonText.trim() ? 1 : 0.5,
                  borderRadius: '0px'
                }}
              >
                {lang === 'en' ? 'Overwrite PC Data' : 'このデータで上書き'}
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (!syncImportJsonText.trim()) return;
                  const res = await importOrdersAndMarks(syncImportJsonText.trim(), 'merge');
                  if (res.success) {
                    setIsSyncImportModalOpen(false);
                  } else {
                    showToast(res.error || 'JSONパースに失敗しました', 'warn');
                  }
                }}
                disabled={!syncImportJsonText.trim()}
                style={{
                  padding: '6px 16px',
                  fontSize: '11px',
                  fontWeight: 700,
                  border: '1px solid var(--sb-accent, #3b82f6)',
                  background: 'var(--sb-accent, #3b82f6)',
                  color: '#ffffff',
                  cursor: syncImportJsonText.trim() ? 'pointer' : 'not-allowed',
                  opacity: syncImportJsonText.trim() ? 1 : 0.5,
                  borderRadius: '0px'
                }}
              >
                {lang === 'en' ? 'Merge (Overlay Missing)' : '上乗せ統合して反映'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
