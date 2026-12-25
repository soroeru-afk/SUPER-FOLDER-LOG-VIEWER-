import React, { useMemo, useState, useRef, useEffect } from 'react';
import { useAppContext } from '../AppContext';
import { FileObj } from '../types';
import { highlightText, escHtml, highlightTextSafe, isImageFilename, isYearMonthFolderName, formatSubcategoryDisplayName, formatFolderDisplayPath } from '../utils';
import { ImageThumbnail } from './ImageThumbnail';
import { FolderIcon, FoldersStackIcon, MoveIcon, DeleteIcon, EditIcon, ImageIcon, SunOutlineIcon, ShuffleIcon, UploadIcon, CopyIcon, ShortcutIcon, UnlinkIcon } from './Icons';
import { 
  loadFolderVisualSettings, 
  saveFolderVisualSettings, 
  getFolderCoverData, 
  getActiveColorConfig,
  withUpdatedActiveColor,
  FolderVisualSettings, 
  FolderCoverStyle,
  FolderColorTone,
  FolderTextureType,
  FolderTextureMixMode,
  GradientDirection,
  FOLDER_COLOR_TONE_PALETTES,
  TACTILE_MATERIALS,
  TactileMaterialKey,
  FolderCoverPosition,
  computeSubCategoryCoverMap,
  resolveCategoryAnchorColor,
  getCategoryTheme, 
  shuffleFolderCover, 
  setFolderCoverPosition,
  migrateFolderVisualSettings,
  readFileAsDataUrl,
  preloadCoverImages
} from '../folderVisuals';
import { ThemeQuickToggle } from './ThemeQuickToggle';
import { FileMarkIcon, MarkOutlineIcon, MarkPickerGrid, getMarkDef } from '../fileMarks';

export const FolderExplorer: React.FC = () => {
  const {
    allFiles,
    allCategories,
    explorerCategory,
    openExplorer,
    selectFile,
    sortMode,
    sortDirection,
    setSortMode,
    setSortDirection,
    customFileOrders,
    saveFolderCustomOrder,
    resetFolderCustomOrder,
    customFolderOrders,
    saveFolderCustomFolderOrder,
    resetFolderCustomFolderOrder,
    folderDisplayNames,
    fileMarks,
    setBulkFileMarks,
    markColors,
    t,
    lang,
    createNewFile,
    openNewFileDialog,
    openNewFolderDialog,
    openMoveFolderDialog,
    execBulkMoveFolders,
    execBulkDeleteFolders,
    createNewFolder,
    renameFolder,
    deleteFolder,
    importExistingFiles,
    dirHandle,
    physicalFolders,
    currentFileObj,
    loading,
    isResuming,
    selectedFiles,
    selectedFileMap,
    toggleFileSelection,
    selectFileRange,
    selectAllFiles,
    deselectAllFiles,
    clearFileSelection,
    bulkDeleteFiles,
    openMovePanel,
    createShortcut,
    removeShortcut,
    execBulkShortcut,
    duplicateFile,
    execBulkDuplicate,
    fileShortcuts,
    mainBgWhite,
    toggleMainBgWhite,
    showThumbnails,
    toggleShowThumbnails,
    showImageFiles,
    toggleShowImageFiles
  } = useAppContext();

  const [isExplorerSelectMode, setIsExplorerSelectMode] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [searchScope, setSearchScope] = useState<'all' | 'recursive' | 'current'>('recursive');
  const [groupMode, setGroupMode] = useState<'standard' | 'by-category'>(() => {
    return (localStorage.getItem('sf_explorer_group_mode') as 'standard' | 'by-category') || 'standard';
  });

  const handleSetGroupMode = (mode: 'standard' | 'by-category') => {
    setGroupMode(mode);
    try {
      localStorage.setItem('sf_explorer_group_mode', mode);
    } catch {}
  };

  // 検索クエリの抽出 (AND検索用)
  const searchQueries = useMemo(() => {
    const q = filterText.trim();
    return q ? q.split(/[\s　]+/).filter(Boolean) : [];
  }, [filterText]);

  const handleRemoveSearchTag = (query: string) => {
    const remaining = searchQueries.filter(q => q !== query).join(' ');
    setFilterText(remaining);
  };

  const [layoutMode, setLayoutMode] = useState<'card' | 'list'>(() => {
    return (localStorage.getItem('sf_explorer_layout') as 'card' | 'list') || 'card';
  });
  const [listDensity, setListDensity] = useState<'compact' | 'standard' | 'spacious'>(() => {
    return (localStorage.getItem('sf_explorer_density') as 'compact' | 'standard' | 'spacious') || 'standard';
  });

  // フォルダー名編集（リネーム）用ステート
  const [isRenameFolderModalOpen, setIsRenameFolderModalOpen] = useState(false);
  const [folderRenameTarget, setFolderRenameTarget] = useState<{ name: string; shortName: string; handle?: any } | null>(null);
  const [folderRenameInputVal, setFolderRenameInputVal] = useState('');
  const explorerModalBackdropMouseDownRef = useRef(false);

  const [visualSettings, setVisualSettings] = useState<FolderVisualSettings>(loadFolderVisualSettings);
  const [coverModalTarget, setCoverModalTarget] = useState<{ path: string; name: string } | null>(null);
  const [coverInputUrl, setCoverInputUrl] = useState('');
  const [isDraggingModalFile, setIsDraggingModalFile] = useState(false);
  const [draggingCardPath, setDraggingCardPath] = useState<string | null>(null);

  // サブディレクトリ群の表示形式（card / mini / list）を記憶
  const [subDirsLayoutMode, setSubDirsLayoutMode] = useState<'card' | 'mini' | 'list'>(() => {
    try {
      const saved = localStorage.getItem('sf_subdirs_layout');
      if (saved === 'card' || saved === 'mini' || saved === 'list') return saved;
      return 'list';
    } catch {
      return 'list';
    }
  });

  const handleSetSubDirsLayoutMode = (mode: 'card' | 'mini' | 'list') => {
    setSubDirsLayoutMode(mode);
    try {
      localStorage.setItem('sf_subdirs_layout', mode);
    } catch {}
  };

  // サブディレクトリ リスト表示の列数（1列 / 2列 / 3列）を記憶
  const [subDirsListCols, setSubDirsListCols] = useState<1 | 2 | 3>(() => {
    try {
      const saved = Number(localStorage.getItem('sf_subdirs_list_cols'));
      if (saved === 1 || saved === 2 || saved === 3) return saved;
      return 1;
    } catch {
      return 1;
    }
  });

  const handleSetSubDirsListCols = (cols: 1 | 2 | 3) => {
    setSubDirsListCols(cols);
    try {
      localStorage.setItem('sf_subdirs_list_cols', String(cols));
    } catch {}
  };

  // サブディレクトリ群（フォルダーカード）の折りたたみ状態（localStorageに記憶）
  const [isSubDirsCollapsed, setIsSubDirsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sf_subdirs_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleSubDirsCollapsed = () => {
    setIsSubDirsCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('sf_subdirs_collapsed', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  // サブディレクトリ群のカスタム上下幅（初期値は450px、nullの場合は全表示）
  const [subDirsCustomHeight, setSubDirsCustomHeight] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('sf_subdirs_custom_height');
      if (saved === 'full') return null;
      if (saved && !isNaN(Number(saved)) && Number(saved) >= 100) {
        return Number(saved);
      }
      return 450; // デフォルトは450pxの枠固定表示
    } catch {
      return 450;
    }
  });

  const [isResizingSubDirs, setIsResizingSubDirs] = useState(false);
  const subDirsAccordionRef = useRef<HTMLDivElement | null>(null);
  const resizeStartYRef = useRef<number>(0);
  const resizeStartHeightRef = useRef<number>(0);

  const handleStartResizeSubDirs = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    resizeStartYRef.current = clientY;
    const currentHeight = subDirsAccordionRef.current ? subDirsAccordionRef.current.getBoundingClientRect().height : (subDirsCustomHeight || 450);
    resizeStartHeightRef.current = subDirsCustomHeight === null ? Math.min(600, Math.round(currentHeight)) : Math.round(currentHeight);
    if (subDirsCustomHeight === null && scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
    setIsResizingSubDirs(true);

    const onMove = (moveEvent: MouseEvent | TouchEvent) => {
      const currentY = 'touches' in moveEvent ? moveEvent.touches[0].clientY : moveEvent.clientY;
      const deltaY = currentY - resizeStartYRef.current;
      const newHeight = Math.max(100, Math.min(900, Math.round(resizeStartHeightRef.current + deltaY)));
      setSubDirsCustomHeight(newHeight);
    };

    const onEnd = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      setIsResizingSubDirs(false);
      setSubDirsCustomHeight(prev => {
        try {
          if (prev) localStorage.setItem('sf_subdirs_custom_height', String(prev));
        } catch {}
        return prev;
      });
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onEnd);
  };

  const handleResetSubDirsFullHeight = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSubDirsCustomHeight(null);
    try {
      localStorage.setItem('sf_subdirs_custom_height', 'full');
    } catch {}
  };

  const handleToggleSubDirsCompact = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (subDirsCustomHeight !== null) {
      handleResetSubDirsFullHeight();
    } else {
      setSubDirsCustomHeight(450);
      try {
        localStorage.setItem('sf_subdirs_custom_height', '450');
      } catch {}
    }
  };

  // スクロールに応じた段階的読み込み（インフィニットスクロール / 表示件数制御）
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [groupExpandedLimits, setGroupExpandedLimits] = useState<Record<string, number>>({});
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const isLoadingMoreRef = useRef<boolean>(false);

  // フォルダー変更や検索条件・並び替え変更時に表示件数をリセット
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setGroupExpandedLimits({});
    isLoadingMoreRef.current = false;
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [explorerCategory, searchQueries, sortMode, sortDirection, searchScope, groupMode, layoutMode]);

  // IntersectionObserver によるスクロール到達時の自動ロード
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    const rootEl = scrollAreaRef.current;
    if (!sentinel || !rootEl) return;

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0] && entries[0].isIntersecting && !isLoadingMoreRef.current) {
          // 実際にスクロールが行われている場合のみ次のページを追加
          if (rootEl.scrollTop > 20) {
            isLoadingMoreRef.current = true;
            setVisibleCount(prev => prev + PAGE_SIZE);
            setTimeout(() => {
              isLoadingMoreRef.current = false;
            }, 300);
          }
        }
      },
      { root: rootEl, rootMargin: '100px' }
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [visibleCount, subDirsCustomHeight, isSubDirsCollapsed, explorerCategory]);

  // スクロール領域での直接イベント監視（スムーズなフォールバック）
  const handleScrollArea = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    if (isLoadingMoreRef.current) return;
    const distanceToBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
    if (target.scrollTop > 20 && distanceToBottom < 180) {
      if (visibleCount < activeDisplayedFiles.length) {
        isLoadingMoreRef.current = true;
        setVisibleCount(prev => Math.min(prev + PAGE_SIZE, activeDisplayedFiles.length));
        setTimeout(() => {
          isLoadingMoreRef.current = false;
        }, 300);
      }
    }
  };

  const handleExpandGroup = (catKey: string, step = 30) => {
    setGroupExpandedLimits(prev => ({
      ...prev,
      [catKey]: (prev[catKey] || 30) + step
    }));
  };

  const handleExpandGroupAll = (catKey: string, total: number) => {
    setGroupExpandedLimits(prev => ({
      ...prev,
      [catKey]: total
    }));
  };

  useEffect(() => {
    const handleVisualChanged = () => {
      setVisualSettings(loadFolderVisualSettings());
    };
    window.addEventListener('folderVisualSettingsChanged', handleVisualChanged);
    return () => window.removeEventListener('folderVisualSettingsChanged', handleVisualChanged);
  }, []);

  const [bulkMarkOpen, setBulkMarkOpen] = useState(false);
  const bulkMarkRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (bulkMarkRef.current && !bulkMarkRef.current.contains(e.target as Node)) {
        setBulkMarkOpen(false);
      }
    };
    if (bulkMarkOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [bulkMarkOpen]);

  const handleSetLayoutMode = (mode: 'card' | 'list') => {
    setLayoutMode(mode);
    try {
      localStorage.setItem('sf_explorer_layout', mode);
    } catch {
      // ignore
    }
  };

  const handleSetListDensity = (density: 'compact' | 'standard' | 'spacious') => {
    setListDensity(density);
    try {
      localStorage.setItem('sf_explorer_density', density);
    } catch {
      // ignore
    }
  };

  const handleOpenNewFolderModal = () => {
    openNewFolderDialog(explorerCategory || null);
  };

  // フォルダー名変更モーダルを開く
  const handleOpenRenameFolderModal = (catName: string, catHandle?: any) => {
    const parts = catName.split('/');
    const shortName = parts[parts.length - 1];
    setFolderRenameTarget({ name: catName, shortName, handle: catHandle });
    setFolderRenameInputVal(shortName);
    setIsRenameFolderModalOpen(true);
  };

  // 既存フォルダーに素早く「00_」を付与 / 解除（トグル）
  const handleTogglePrefix00 = async (catName: string, catHandle?: any) => {
    const parts = catName.split('/');
    const shortName = parts[parts.length - 1];
    let newShortName = '';
    if (shortName.startsWith('00_')) {
      newShortName = shortName.slice(3);
    } else {
      newShortName = '00_' + shortName;
    }
    if (!newShortName.trim()) return;
    await renameFolder(catName, catHandle, newShortName.trim());
  };

  // フォルダー名変更を実行
  const handleRenameFolderSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!folderRenameTarget) return;
    const trimmed = folderRenameInputVal.trim();
    if (!trimmed || trimmed === folderRenameTarget.shortName) {
      setIsRenameFolderModalOpen(false);
      return;
    }
    const success = await renameFolder(folderRenameTarget.name, folderRenameTarget.handle, trimmed);
    if (success) {
      setIsRenameFolderModalOpen(false);
      setFolderRenameTarget(null);
      setFolderRenameInputVal('');
    }
  };

  // 全フォルダーの直接ファイル・配下総数・子フォルダー数を1パスでO(F+C)集計（多重ループ排除）
  const folderStatsIndex = useMemo(() => {
    const rawRecursiveCount = new Map<string, number>();
    const visibleRecursiveCount = new Map<string, number>();
    const visibleDirectMap = new Map<string, FileObj[]>();
    const directChildFolderCounts = new Map<string, number>();

    const incrementAncestors = (map: Map<string, number>, catPath: string) => {
      let pos = 0;
      while (true) {
        const nextSlash = catPath.indexOf('/', pos);
        const key = nextSlash === -1 ? catPath : catPath.slice(0, nextSlash);
        map.set(key, (map.get(key) || 0) + 1);
        if (nextSlash === -1) break;
        pos = nextSlash + 1;
      }
    };

    for (let i = 0; i < allFiles.length; i++) {
      const f = allFiles[i];
      const cat = f.category || '';
      if (cat) {
        incrementAncestors(rawRecursiveCount, cat);
      }
      if (!showImageFiles && isImageFilename(f.filename)) continue;
      let directList = visibleDirectMap.get(cat);
      if (!directList) {
        directList = [];
        visibleDirectMap.set(cat, directList);
      }
      directList.push(f);
      if (cat) {
        incrementAncestors(visibleRecursiveCount, cat);
      }
    }

    for (let i = 0; i < allCategories.length; i++) {
      const name = allCategories[i].name;
      const lastSlash = name.lastIndexOf('/');
      const parent = lastSlash >= 0 ? name.slice(0, lastSlash) : '';
      directChildFolderCounts.set(parent, (directChildFolderCounts.get(parent) || 0) + 1);
    }

    return {
      rawRecursiveCount,
      visibleRecursiveCount,
      visibleDirectMap,
      directChildFolderCounts
    };
  }, [allFiles, allCategories, showImageFiles]);

  // 全カテゴリー（フォルダー）配下のファイル総数を算出するマップ（自身および配下サブフォルダ含む）
  const categoryFileCounts = folderStatsIndex.rawRecursiveCount;

  // 本文ダイジェスト（プレビュー）の生成用ヘルパー（長文全体を正規表現にかけず先頭だけ切り出して高速化）
  const getDigestSnippet = (content: string, maxLen = 130) => {
    if (!content) return '';
    const sample = content.length > maxLen * 3 + 120 ? content.slice(0, maxLen * 3 + 120) : content;
    const clean = sample
      .replace(/<[^>]*>/g, '')
      .replace(/#{1,6}\s+/g, '')
      .replace(/\*\*|__/g, '')
      .replace(/`{1,3}[^`]*`{1,3}/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[-*+]\s+/g, '')
      .replace(/\r?\n+/g, ' ')
      .trim();
    return clean.slice(0, maxLen) + (clean.length > maxLen || content.length > sample.length ? '...' : '');
  };

  // 検索キーワードマッチ箇所のハイライトスニペット生成
  const getSnippetWithHighlight = (content: string, queries: string[], maxLen = 140) => {
    if (!content) return '';
    if (queries.length === 0) return getDigestSnippet(content, maxLen);
    
    const lowerContent = content.toLowerCase();
    let bestIdx = -1;
    for (const q of queries) {
      const idx = lowerContent.indexOf(q.toLowerCase());
      if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
        bestIdx = idx;
      }
    }
    
    if (bestIdx === -1) return getDigestSnippet(content, maxLen);
    
    const start = Math.max(0, bestIdx - 35);
    const end = Math.min(content.length, bestIdx + 105);
    let snippet = content.substring(start, end).replace(/\r?\n+/g, ' ');
    if (start > 0) snippet = '...' + snippet;
    if (end < content.length) snippet += '...';
    return snippet;
  };

  // 1. パンくずリストの階層分解
  const breadcrumbs = useMemo(() => {
    if (!explorerCategory) return [];
    return explorerCategory.split('/');
  }, [explorerCategory]);

  // 2. 現在のフォルダの直下にあるサブフォルダ（カテゴリー）を抽出
  const subCategories = useMemo(() => {
    const currentPrefix = explorerCategory ? explorerCategory + '/' : '';
    const currentDepth = explorerCategory ? explorerCategory.split('/').length : 0;

    // 現在のディレクトリ直下のサブフォルダを見つける
    const directSubs = allCategories.filter(cat => {
      if (explorerCategory) {
        return cat.name.startsWith(currentPrefix) && cat.name.split('/').length === currentDepth + 1;
      } else {
        return !cat.name.includes('/');
      }
    });

    // インデックスからO(1)で配下ファイル総数・子フォルダー数を取得
    const subsWithCount = directSubs.map(sub => {
      const shortName = sub.name.split('/').pop() || sub.name;
      return {
        ...sub,
        shortName,
        totalCount: folderStatsIndex.visibleRecursiveCount.get(sub.name) || 0,
        childFolderCount: folderStatsIndex.directChildFolderCounts.get(sub.name) || 0
      };
    });

    // ソート処理
    const isYearMonth = (name: string) => isYearMonthFolderName(name);

    // 1. トップページ（ALL DATA 直下）の場合:
    if (!explorerCategory) {
      if (sortMode === 'custom') {
        const orderList = customFolderOrders['__root__'] || [];
        if (orderList.length > 0) {
          subsWithCount.sort((a, b) => {
            const idxA = orderList.indexOf(a.name);
            const idxB = orderList.indexOf(b.name);
            const posA = idxA >= 0 ? idxA : 999999;
            const posB = idxB >= 0 ? idxB : 999999;
            if (posA !== posB) return posA - posB;
            return a.shortName.localeCompare(b.shortName, 'ja', { numeric: true });
          });
        }
      } else if (sortMode === 'name') {
        subsWithCount.sort((a, b) => {
          return sortDirection === 'asc'
            ? a.shortName.localeCompare(b.shortName, 'ja', { numeric: true })
            : b.shortName.localeCompare(a.shortName, 'ja', { numeric: true });
        });
      } else {
        const catOrderMap = new Map<string, number>();
        allCategories.forEach((c, idx) => catOrderMap.set(c.name, idx));
        subsWithCount.sort((a, b) => {
          const idxA = catOrderMap.get(a.name) ?? 0;
          const idxB = catOrderMap.get(b.name) ?? 0;
          return idxA - idxB;
        });
      }
      return subsWithCount.map(sub => ({
        ...sub,
        displayShortName: sub.shortName
      }));
    }

    // 2. サブフォルダー配下の場合: customFolderOrders があればソートモードに関わらず常に固定順を維持
    const subOrderList = customFolderOrders[explorerCategory] || [];
    if (subOrderList.length > 0) {
      subsWithCount.sort((a, b) => {
        const idxA = subOrderList.indexOf(a.name);
        const idxB = subOrderList.indexOf(b.name);
        const posA = idxA >= 0 ? idxA : 999999;
        const posB = idxB >= 0 ? idxB : 999999;
        if (posA !== posB) return posA - posB;
        const isDateA = isYearMonth(a.shortName);
        const isDateB = isYearMonth(b.shortName);
        if (isDateA && isDateB) return b.shortName.localeCompare(a.shortName, undefined, { numeric: true });
        if (isDateA && !isDateB) return -1;
        if (!isDateA && isDateB) return 1;
        return a.shortName.localeCompare(b.shortName, 'ja', { numeric: true });
      });
    } else {
      subsWithCount.sort((a, b) => {
        const isDateA = isYearMonth(a.shortName);
        const isDateB = isYearMonth(b.shortName);

        if (isDateA && isDateB) {
          if (sortMode === 'date') {
            return sortDirection === 'desc'
              ? b.shortName.localeCompare(a.shortName, undefined, { numeric: true })
              : a.shortName.localeCompare(b.shortName, undefined, { numeric: true });
          }
          return b.shortName.localeCompare(a.shortName, undefined, { numeric: true });
        }
        if (isDateA && !isDateB) return -1;
        if (!isDateA && isDateB) return 1;

        return a.shortName.localeCompare(b.shortName, 'ja', { numeric: true });
      });
    }

    let seq = 0;
    return subsWithCount.map(sub => {
      if (isYearMonth(sub.shortName)) {
        return { ...sub, displayShortName: sub.shortName };
      }
      seq += 1;
      return {
        ...sub,
        displayShortName: folderDisplayNames.get(sub.name) || formatSubcategoryDisplayName(sub.shortName, seq)
      };
    });
  }, [allCategories, folderStatsIndex, explorerCategory, sortMode, sortDirection, customFolderOrders, folderDisplayNames]);

  const shouldPinSubDirs = subDirsCustomHeight !== null || isSubDirsCollapsed || subCategories.length === 0;

  // 親カテゴリーの基準色（グラデーション選択時の派生サブグラデーション用）
  const parentAnchorHex = useMemo(() => {
    if (!visualSettings.enabled || !explorerCategory) return undefined;
    return resolveCategoryAnchorColor(explorerCategory, (parentPath) => {
      const prefix = parentPath ? parentPath + '/' : '';
      const list = allCategories.filter(c => {
        if (!parentPath) return !c.name.includes('/');
        return c.name.startsWith(prefix) && !c.name.slice(prefix.length).includes('/');
      });
      const orderList = parentPath
        ? (customFolderOrders[parentPath] || [])
        : (sortMode === 'custom' ? (customFolderOrders['__root__'] || []) : []);
      if (orderList.length > 0) {
        list.sort((a, b) => {
          const ia = orderList.indexOf(a.name);
          const ib = orderList.indexOf(b.name);
          const pa = ia >= 0 ? ia : 999999;
          const pb = ib >= 0 ? ib : 999999;
          if (pa !== pb) return pa - pb;
          return a.name.localeCompare(b.name, 'ja', { numeric: true });
        });
      } else if (!parentPath && sortMode === 'name') {
        list.sort((a, b) => sortDirection === 'asc'
          ? a.name.localeCompare(b.name, 'ja', { numeric: true })
          : b.name.localeCompare(a.name, 'ja', { numeric: true }));
      }
      return list.map(c => c.name);
    }, visualSettings);
  }, [visualSettings, explorerCategory, allCategories, customFolderOrders, sortMode, sortDirection]);

  // 互い違い・隣り合わせ被りを防いだサブディレクトリのカバー一括計算
  const subCategoryCoverMap = useMemo(() => {
    return computeSubCategoryCoverMap(subCategories, visualSettings, parentAnchorHex);
  }, [subCategories, visualSettings, parentAnchorHex]);

  // テクスチャー写真（モノクロ化含む）とカラーフィルターを分離合成する共通レイヤー描画
  const renderCoverMediaLayers = (
    bgUrl: string,
    fallbackUrl: string,
    bgPos: string,
    desaturate?: boolean,
    tintColor?: string,
    blendMode?: 'multiply' | 'overlay' | 'normal',
    isCustomOverride?: boolean
  ) => (
    <>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: (fallbackUrl && bgUrl !== fallbackUrl)
            ? `url("${bgUrl}"), url("${fallbackUrl}")`
            : `url("${bgUrl}")`,
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: bgPos || 'center center',
          filter: (!isCustomOverride && desaturate) ? 'grayscale(1) contrast(1.12)' : undefined,
          pointerEvents: 'none'
        }}
      />
      {!isCustomOverride && tintColor && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: tintColor,
            mixBlendMode: blendMode || 'multiply',
            pointerEvents: 'none'
          }}
        />
      )}
    </>
  );

  // 高精細フォト設定時に、表示されるフォルダーカバー画像を先行メモリプリロード
  // 既に算出済みの subCategoryCoverMap から URL を再利用し二重計算を回避
  useEffect(() => {
    if (visualSettings.enabled && visualSettings.style === 'photo') {
      const urls = Object.values(subCategoryCoverMap)
        .map(c => c?.backgroundUrl)
        .filter(Boolean) as string[];
      if (urls.length > 0) {
        preloadCoverImages(urls);
      }
    }
  }, [subCategoryCoverMap, visualSettings.enabled, visualSettings.style]);

  // サブフォルダーの複数選択＆一括操作ステート
  const [selectedFolderPaths, setSelectedFolderPaths] = useState<Set<string>>(new Set());
  const [isFolderSelectMode, setIsFolderSelectMode] = useState(false);

  // フォルダー階層移動時は選択状態を自動リセット
  useEffect(() => {
    setSelectedFolderPaths(new Set());
    setIsFolderSelectMode(false);
  }, [explorerCategory]);

  const toggleFolderSelection = (folderPath: string) => {
    setSelectedFolderPaths(prev => {
      const next = new Set(prev);
      if (next.has(folderPath)) {
        next.delete(folderPath);
      } else {
        next.add(folderPath);
      }
      if (next.size > 0 && !isFolderSelectMode) {
        setIsFolderSelectMode(true);
      }
      return next;
    });
  };

  const handleSelectAllFolders = () => {
    const allPaths = new Set(subCategories.map(c => c.name));
    setSelectedFolderPaths(allPaths);
    setIsFolderSelectMode(true);
  };

  const handleClearFolderSelection = () => {
    setSelectedFolderPaths(new Set());
  };

  const handleToggleFolderSelectMode = () => {
    if (isFolderSelectMode) {
      setIsFolderSelectMode(false);
      setSelectedFolderPaths(new Set());
    } else {
      setIsFolderSelectMode(true);
    }
  };

  const handleBulkMoveSelectedFolders = () => {
    if (selectedFolderPaths.size === 0) return;
    openMoveFolderDialog(Array.from(selectedFolderPaths));
  };

  const handleBulkDeleteSelectedFolders = async () => {
    if (selectedFolderPaths.size === 0) return;
    await execBulkDeleteFolders(Array.from(selectedFolderPaths));
    setSelectedFolderPaths(new Set());
    setIsFolderSelectMode(false);
  };

  const handleBulkTogglePrefix00 = async () => {
    if (selectedFolderPaths.size === 0) return;
    const targets = subCategories.filter(c => selectedFolderPaths.has(c.name));
    for (const cat of targets) {
      await handleTogglePrefix00(cat.name, cat.handle);
    }
    setSelectedFolderPaths(new Set());
  };

  // ファイルリストソートヘルパー（customFileOrders を Map 化して比較コスト O(1) に短縮）
  const sortFileList = (files: FileObj[], catKeyForCustom?: string) => {
    let customOrderMap: Map<string, number> | null = null;
    const customOrderMapsByCat = new Map<string, Map<string, number>>();
    if (sortMode === 'custom') {
      const getOrderMap = (key: string) => {
        let m = customOrderMapsByCat.get(key);
        if (!m) {
          m = new Map<string, number>();
          const arr = customFileOrders[key] || [];
          for (let i = 0; i < arr.length; i++) m.set(arr[i], i);
          customOrderMapsByCat.set(key, m);
        }
        return m;
      };
      if (catKeyForCustom) {
        customOrderMap = getOrderMap(catKeyForCustom);
      }
      return [...files].sort((a, b) => {
        const mapA = customOrderMap || getOrderMap(a.category || '__root__');
        const mapB = customOrderMap || getOrderMap(b.category || '__root__');
        const posA = mapA.get(a.filename) ?? 999999;
        const posB = mapB.get(b.filename) ?? 999999;
        if (posA !== posB) return posA - posB;
        const dA = (a.date || '') + (a.time || '');
        const dB = (b.date || '') + (b.time || '');
        return dB.localeCompare(dA);
      });
    }

    return [...files].sort((a, b) => {
      if (sortMode === 'date') {
        const dA = (a.date || '') + (a.time || '');
        const dB = (b.date || '') + (b.time || '');
        if (dA !== dB) {
          return sortDirection === 'desc' ? dB.localeCompare(dA) : dA.localeCompare(dB);
        }
        return sortDirection === 'desc' ? b.filename.localeCompare(a.filename) : a.filename.localeCompare(b.filename);
      }
      return sortDirection === 'asc'
        ? (a.title || a.filename).localeCompare(b.title || b.filename, 'ja')
        : (b.title || b.filename).localeCompare(a.title || a.filename, 'ja');
    });
  };

  // 3. 現在のフォルダの直下にあるファイル群（非検索時・インデックスからO(1)取得）
  const filesInCurrentFolder = useMemo(() => {
    const files = folderStatsIndex.visibleDirectMap.get(explorerCategory || '') || [];
    return sortFileList(files, explorerCategory || '__root__');
  }, [folderStatsIndex, explorerCategory, sortMode, sortDirection, customFileOrders]);

  // 検索時の一致するサブカテゴリー
  const matchingSubCategories = useMemo(() => {
    if (searchQueries.length === 0) return [];
    const lowerQueries = searchQueries.map(q => q.toLowerCase());
    return allCategories.filter(cat => {
      if (searchScope === 'current' && explorerCategory) {
        const prefix = explorerCategory + '/';
        const depth = explorerCategory.split('/').length + 1;
        if (!(cat.name.startsWith(prefix) && cat.name.split('/').length === depth)) return false;
      } else if (searchScope === 'recursive' && explorerCategory) {
        const prefix = explorerCategory + '/';
        if (!cat.name.startsWith(prefix)) return false;
      }
      const lowerName = cat.name.toLowerCase();
      return lowerQueries.some(lq => lowerName.includes(lq));
    }).map(cat => {
      const shortName = cat.name.split('/').pop() || cat.name;
      return {
        ...cat,
        shortName,
        totalCount: folderStatsIndex.visibleRecursiveCount.get(cat.name) || 0,
        childFolderCount: folderStatsIndex.directChildFolderCounts.get(cat.name) || 0
      };
    });
  }, [allCategories, folderStatsIndex, searchQueries, searchScope, explorerCategory]);

  // 検索ヒットファイル一覧（巨大文字列の連結を廃止し短絡評価で高速検索）
  const matchingFiles = useMemo(() => {
    if (searchQueries.length === 0) return [];
    const lowerQueries = searchQueries.map(q => q.toLowerCase());

    let scopePool: FileObj[] = [];
    if (searchScope === 'all') {
      scopePool = showImageFiles ? allFiles : allFiles.filter(f => !isImageFilename(f.filename));
    } else if (searchScope === 'current') {
      scopePool = folderStatsIndex.visibleDirectMap.get(explorerCategory || '') || [];
    } else {
      if (!explorerCategory) {
        scopePool = showImageFiles ? allFiles : allFiles.filter(f => !isImageFilename(f.filename));
      } else {
        const prefix = explorerCategory + '/';
        scopePool = allFiles.filter(f =>
          (showImageFiles || !isImageFilename(f.filename)) &&
          (f.category === explorerCategory || (f.category && f.category.startsWith(prefix)))
        );
      }
    }

    const filtered = scopePool.filter(f => {
      const tLower = f.title ? f.title.toLowerCase() : '';
      const fnLower = f.filename.toLowerCase();
      const catLower = f.category ? f.category.toLowerCase() : '';
      const dateStr = f.date || '';
      let contentLower: string | null = null;
      return lowerQueries.every(lq => {
        if (tLower.includes(lq) || fnLower.includes(lq) || catLower.includes(lq) || dateStr.includes(lq)) {
          return true;
        }
        if (contentLower === null) {
          contentLower = f.content ? f.content.toLowerCase() : '';
        }
        return contentLower.includes(lq);
      });
    });

    return sortFileList(filtered);
  }, [allFiles, folderStatsIndex, explorerCategory, searchScope, searchQueries, sortMode, sortDirection, customFileOrders, showImageFiles]);

  // 検索結果をカテゴリー別にグループ化
  const matchingFilesByCategory = useMemo(() => {
    if (searchQueries.length === 0) return [];
    const groups: { category: string | null; label: string; files: FileObj[] }[] = [];
    const map = new Map<string | null, FileObj[]>();
    
    matchingFiles.forEach(f => {
      const cat = f.category || null;
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(f);
    });

    const currentCatKey = explorerCategory || null;
    if (map.has(currentCatKey)) {
      groups.push({
        category: currentCatKey,
        label: currentCatKey ? (currentCatKey.split('/').pop() || currentCatKey) : (lang === 'en' ? 'Direct Files (Root)' : 'このフォルダー直下のファイル'),
        files: map.get(currentCatKey)!
      });
    }

    Array.from(map.entries()).forEach(([cat, list]) => {
      if (cat === currentCatKey) return;
      groups.push({
        category: cat,
        label: cat ? cat.replace(/\//g, ' > ') : (lang === 'en' ? 'Root (No folder)' : 'ALL DATA (ルート)'),
        files: list
      });
    });

    return groups;
  }, [matchingFiles, searchQueries, explorerCategory, lang]);

  // サブカテゴリー別のファイル展開（グループ表示モードON＆非検索時のみ計算）
  const subCategoryFileGroups = useMemo(() => {
    if (groupMode !== 'by-category' || searchQueries.length > 0) return [];
    const groups: { category: string; label: string; shortName: string; files: FileObj[]; totalCount: number }[] = [];
    const currentPrefix = explorerCategory ? explorerCategory + '/' : '';
    
    const matchingCats = explorerCategory
      ? allCategories.filter(cat => cat.name.startsWith(currentPrefix))
      : allCategories;

    matchingCats.forEach(cat => {
      const totalCount = folderStatsIndex.visibleRecursiveCount.get(cat.name) || 0;
      if (totalCount > 0) {
        const catFiles = folderStatsIndex.visibleDirectMap.get(cat.name) || [];
        const displayPath = formatFolderDisplayPath(cat.name, folderDisplayNames);
        groups.push({
          category: cat.name,
          label: displayPath.replace(/\//g, ' > '),
          shortName: folderDisplayNames.get(cat.name) || (cat.name.split('/').pop() || cat.name),
          files: sortFileList(catFiles, cat.name),
          totalCount
        });
      }
    });

    return groups;
  }, [groupMode, searchQueries.length, allCategories, folderStatsIndex, explorerCategory, sortMode, sortDirection, customFileOrders, folderDisplayNames]);

  // 画面に表示するアクティブなファイル群（一括選択・並び替え用）
  const activeDisplayedFiles = useMemo(() => {
    if (searchQueries.length > 0) return matchingFiles;
    return filesInCurrentFolder;
  }, [searchQueries.length, matchingFiles, filesInCurrentFolder]);

  // 現在表示中のファイルの選択判定
  const selectedInCurrentFolder = useMemo(() => {
    return activeDisplayedFiles.filter(f => selectedFiles.has((f.category || '') + '::' + f.filename));
  }, [activeDisplayedFiles, selectedFiles]);

  const isAllFolderSelected = activeDisplayedFiles.length > 0 && selectedInCurrentFolder.length === activeDisplayedFiles.length;
  const isSomeFolderSelected = selectedInCurrentFolder.length > 0 && !isAllFolderSelected;
  const totalSelectedCount = selectedFiles.size;
  const isSelecting = isExplorerSelectMode || totalSelectedCount > 0;

  // 複数選択項目の並び順移動処理（最上・上へ・下へ・最下）
  const handleReorderFiles = (direction: 'top' | 'up' | 'down' | 'bottom') => {
    if (selectedInCurrentFolder.length === 0) return;

    const currentCatKey = explorerCategory || '__root__';

    // 対象フォルダ内の全ファイルを現在の表示順（sortMode）に合わせて取得
    const allFolderFiles = explorerCategory 
      ? allFiles.filter(f => f.category === explorerCategory) 
      : allFiles.filter(f => !f.category);

    const sortedAll = [...allFolderFiles].sort((a, b) => {
      if (sortMode === 'custom') {
        const list = customFileOrders[currentCatKey] || [];
        const idxA = list.indexOf(a.filename);
        const idxB = list.indexOf(b.filename);
        const posA = idxA >= 0 ? idxA : 999999;
        const posB = idxB >= 0 ? idxB : 999999;
        if (posA !== posB) return posA - posB;
        const dA = (a.date || '') + (a.time || '');
        const dB = (b.date || '') + (b.time || '');
        return dB.localeCompare(dA);
      } else if (sortMode === 'date') {
        const dA = (a.date || '') + (a.time || '');
        const dB = (b.date || '') + (b.time || '');
        if (dA !== dB) return sortDirection === 'desc' ? dB.localeCompare(dA) : dA.localeCompare(dB);
        return sortDirection === 'desc' ? b.filename.localeCompare(a.filename) : a.filename.localeCompare(b.filename);
      } else {
        return sortDirection === 'asc'
          ? (a.title || a.filename).localeCompare(b.title || b.filename, 'ja')
          : (b.title || b.filename).localeCompare(a.title || a.filename, 'ja');
      }
    });

    const selectedFilenames = new Set(selectedInCurrentFolder.map(f => f.filename));

    let reordered: FileObj[] = [];

    if (direction === 'top') {
      const sel = sortedAll.filter(f => selectedFilenames.has(f.filename));
      const unsel = sortedAll.filter(f => !selectedFilenames.has(f.filename));
      reordered = [...sel, ...unsel];
    } else if (direction === 'bottom') {
      const sel = sortedAll.filter(f => selectedFilenames.has(f.filename));
      const unsel = sortedAll.filter(f => !selectedFilenames.has(f.filename));
      reordered = [...unsel, ...sel];
    } else if (direction === 'up') {
      reordered = [...sortedAll];
      for (let i = 1; i < reordered.length; i++) {
        if (selectedFilenames.has(reordered[i].filename) && !selectedFilenames.has(reordered[i - 1].filename)) {
          const temp = reordered[i];
          reordered[i] = reordered[i - 1];
          reordered[i - 1] = temp;
        }
      }
    } else if (direction === 'down') {
      reordered = [...sortedAll];
      for (let i = reordered.length - 2; i >= 0; i--) {
        if (selectedFilenames.has(reordered[i].filename) && !selectedFilenames.has(reordered[i + 1].filename)) {
          const temp = reordered[i];
          reordered[i] = reordered[i + 1];
          reordered[i + 1] = temp;
        }
      }
    }

    const newOrder = reordered.map(f => f.filename);
    saveFolderCustomOrder(currentCatKey, newOrder);
    if (sortMode !== 'custom') {
      setSortMode('custom');
    }
  };

  // リセット確認モーダルの開閉状態
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // 複数選択フォルダーの一括並び順移動処理（最上・上へ・下へ・最下）
  const handleReorderFolders = (direction: 'top' | 'up' | 'down' | 'bottom') => {
    if (selectedFolderPaths.size === 0) return;

    const parentKey = explorerCategory || '__root__';
    const currentList = [...subCategories];
    let reordered = [...currentList];

    if (direction === 'top') {
      const sel = currentList.filter(c => selectedFolderPaths.has(c.name));
      const unsel = currentList.filter(c => !selectedFolderPaths.has(c.name));
      reordered = [...sel, ...unsel];
    } else if (direction === 'bottom') {
      const sel = currentList.filter(c => selectedFolderPaths.has(c.name));
      const unsel = currentList.filter(c => !selectedFolderPaths.has(c.name));
      reordered = [...unsel, ...sel];
    } else if (direction === 'up') {
      for (let i = 1; i < reordered.length; i++) {
        if (selectedFolderPaths.has(reordered[i].name) && !selectedFolderPaths.has(reordered[i - 1].name)) {
          const temp = reordered[i];
          reordered[i] = reordered[i - 1];
          reordered[i - 1] = temp;
        }
      }
    } else if (direction === 'down') {
      for (let i = reordered.length - 2; i >= 0; i--) {
        if (selectedFolderPaths.has(reordered[i].name) && !selectedFolderPaths.has(reordered[i + 1].name)) {
          const temp = reordered[i];
          reordered[i] = reordered[i + 1];
          reordered[i + 1] = temp;
        }
      }
    }

    const newOrder = reordered.map(c => c.name);
    saveFolderCustomFolderOrder(parentKey, newOrder);
    if (!explorerCategory && sortMode !== 'custom') {
      setSortMode('custom');
    }
  };

  // フォルダーのドラッグ＆ドロップ並び替え
  const [draggedFolder, setDraggedFolder] = useState<string | null>(null);
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [dragOverPosition, setDragOverPosition] = useState<'before' | 'after' | null>(null);

  const handleFolderDrop = (targetFolderName: string, position: 'before' | 'after' | null = null) => {
    if (!draggedFolder || draggedFolder === targetFolderName) {
      setDraggedFolder(null);
      setDragOverFolder(null);
      setDragOverPosition(null);
      return;
    }

    const parentKey = explorerCategory || '__root__';
    const currentList = [...subCategories];
    const fromIndex = currentList.findIndex(c => c.name === draggedFolder);
    const toIndex = currentList.findIndex(c => c.name === targetFolderName);

    if (fromIndex >= 0 && toIndex >= 0) {
      const updated = [...currentList];
      const [removed] = updated.splice(fromIndex, 1);
      if (position === 'before' || position === 'after') {
        const newTargetIndex = updated.findIndex(c => c.name === targetFolderName);
        if (newTargetIndex >= 0) {
          const insertIndex = position === 'after' ? newTargetIndex + 1 : newTargetIndex;
          updated.splice(insertIndex, 0, removed);
        } else {
          updated.splice(toIndex, 0, removed);
        }
      } else {
        updated.splice(toIndex, 0, removed);
      }

      const newOrder = updated.map(c => c.name);
      saveFolderCustomFolderOrder(parentKey, newOrder);
      if (!explorerCategory && sortMode !== 'custom') {
        setSortMode('custom');
      }
    }

    setDraggedFolder(null);
    setDragOverFolder(null);
    setDragOverPosition(null);
  };

  const handleToggleExplorerSelect = () => {
    if (isExplorerSelectMode) {
      setIsExplorerSelectMode(false);
      clearFileSelection();
    } else {
      setIsExplorerSelectMode(true);
    }
  };

  const handleToggleSelectAll = () => {
    if (isAllFolderSelected) {
      deselectAllFiles(filesInCurrentFolder);
    } else {
      setIsExplorerSelectMode(true);
      selectAllFiles(filesInCurrentFolder);
    }
  };

  const handleApplyBulkMark = (markSymbol: string | null) => {
    if (totalSelectedCount === 0) {
      alert(lang === 'en' ? 'Please select files using checkboxes first.' : 'マークを付けるファイルをチェックマークで選択してください。');
      return;
    }
    const names = (Array.from(selectedFileMap.values()) as FileObj[]).map(f => f.filename);
    setBulkFileMarks(names, markSymbol || '');
    setBulkMarkOpen(false);
  };

  const handleBulkDelete = () => {
    if (totalSelectedCount === 0) {
      alert(lang === 'en' ? 'Please select files using checkboxes first.' : '削除するファイルをチェックマークで選択してください。');
      return;
    }
    bulkDeleteFiles();
  };

  const handleOpenBulkMove = (e: React.MouseEvent) => {
    if (totalSelectedCount === 0) {
      alert(lang === 'en' ? 'Please select files using checkboxes first.' : '移動するファイルをチェックマークで選択してください。');
      return;
    }
    openMovePanel(e, 'bulk', 'move');
  };

  const handleOpenBulkShortcut = (e: React.MouseEvent) => {
    if (totalSelectedCount === 0) {
      alert(lang === 'en' ? 'Please select files using checkboxes first.' : 'ショートカットを作成するファイルをチェックマークで選択してください。');
      return;
    }
    openMovePanel(e, 'bulk', 'shortcut');
  };

  const handleOpenBulkDuplicate = (e: React.MouseEvent) => {
    if (totalSelectedCount === 0) {
      alert(lang === 'en' ? 'Please select files using checkboxes first.' : '複製するファイルをチェックマークで選択してください。');
      return;
    }
    openMovePanel(e, 'bulk', 'duplicate');
  };



  // 上の階層へ戻るパスを算出
  const handleGoUp = () => {
    if (!explorerCategory) return;
    const parts = explorerCategory.split('/');
    if (parts.length <= 1) {
      openExplorer(null);
    } else {
      parts.pop();
      openExplorer(parts.join('/'));
    }
  };

  const currentFolderHandle = useMemo(() => {
    if (!explorerCategory) return null;
    const cat = physicalFolders.find(c => c.name === explorerCategory);
    return cat ? cat.handle : null;
  }, [physicalFolders, explorerCategory]);

  // カード型アイテム描画関数
  const renderArticleCard = (f: FileObj, showCategoryBadge = true) => {
    const mark = fileMarks[f.filename];
    const digest = searchQueries.length > 0 ? getSnippetWithHighlight(f.content, searchQueries) : getDigestSnippet(f.content);
    const charCount = f.content ? f.content.length : 0;
    const fileKey = (f.category || '') + '::' + f.filename;
    const isSelected = selectedFiles.has(fileKey);

    return (
      <div 
        key={fileKey}
        className={`article-card ${isSelected ? 'selected' : ''}`}
        onClick={(e) => {
          if (isSelecting) {
            if (e.shiftKey) {
              selectFileRange(f, activeDisplayedFiles);
            } else {
              toggleFileSelection(f);
            }
          } else {
            if (e.shiftKey) {
              setIsExplorerSelectMode(true);
              selectFileRange(f, activeDisplayedFiles, true);
            } else {
              selectFile(f);
            }
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={e => { 
          if (e.key === 'Enter') {
            if (isSelecting) toggleFileSelection(f);
            else selectFile(f);
          }
        }}
      >
        {/* カードヘッダー: チェックボックス & ファイル名 & カテゴリ & 日付 & マーク */}
        <div className="article-card-header">
          {(isSelecting || isSelected) ? (
            <div 
              className={`article-card-checkbox ${isSelected ? 'checked' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                if (e.shiftKey) {
                  selectFileRange(f, activeDisplayedFiles);
                } else {
                  toggleFileSelection(f);
                }
              }}
              role="checkbox"
              aria-checked={isSelected}
              title={isSelected ? (lang === 'en' ? 'Deselect' : '選択解除') : (lang === 'en' ? 'Select' : '選択')}
            >
              {isSelected && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="article-check-svg">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </div>
          ) : (
            <div 
              className="article-card-checkbox hover-reveal"
              onClick={(e) => {
                e.stopPropagation();
                setIsExplorerSelectMode(true);
                if (e.shiftKey) {
                  selectFileRange(f, activeDisplayedFiles, true);
                } else {
                  toggleFileSelection(f);
                }
              }}
              role="checkbox"
              aria-checked={false}
              title={lang === 'en' ? 'Select' : '選択'}
            />
          )}

          <div 
            className="article-card-filename" 
            title={f.filename}
            dangerouslySetInnerHTML={{
              __html: searchQueries.length > 0 ? highlightText(f.filename, searchQueries) : escHtml(f.filename)
            }}
          />

          <div className="article-card-tags">
            {showCategoryBadge && f.category && (
              <button
                type="button"
                className="article-category-badge"
                title={`フォルダー「${f.category}」を開く`}
                onClick={(e) => {
                  e.stopPropagation();
                  openExplorer(f.category);
                }}
              >
                📁 {f.category.replace(/\//g, ' > ')}
              </button>
            )}
            {f.isShortcut && (
              <span 
                className="article-shortcut-badge" 
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  padding: '1px 5px',
                  fontSize: '9.5px',
                  fontWeight: 700,
                  background: 'rgba(59, 130, 246, 0.15)',
                  border: '1px solid var(--sb-accent, #3b82f6)',
                  color: 'var(--sb-accent, #3b82f6)',
                  borderRadius: '0px'
                }}
                title={`ショートカット (原本: ${f.originalCategory || 'ALL DATA (ルート)'} / ${f.originalFilename || f.filename})`}
              >
                🔗 {lang === 'en' ? 'Shortcut' : 'ショートカット'}
              </span>
            )}
            {!f.isShortcut && (() => {
              const origKey = (f.category || '') + '::' + f.filename;
              const activeCats = fileShortcuts[origKey] || [];
              if (activeCats.length === 0) return null;
              return (
                <span 
                  className="article-original-badge" 
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '1px 6px',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid #10b981',
                    color: '#059669',
                    borderRadius: '0px'
                  }}
                  title={`👑 原本ファイル (マスター)\nこの原本のショートカット配置先(${activeCats.length}件):\n${activeCats.map(c => '・' + (c || 'ALL DATA (ルート)')).join('\n')}`}
                >
                  👑 {lang === 'en' ? `Original (📤 ${activeCats.length})` : `原本 📤 ${activeCats.length}ヶ所に配信`}
                </span>
              );
            })()}
            {mark && (() => {
              const def = getMarkDef(mark);
              const label = def ? (lang === 'en' ? def.labelEn : def.labelJa) : mark;
              return (
                <span className="article-mark-badge" title={`${lang === 'en' ? 'Mark' : 'マーク'}: ${label}`}>
                  <FileMarkIcon mark={mark} size={15} colors={markColors} />
                </span>
              );
            })()}
            {f.date && (
              <span className="article-date-badge">
                {f.date}
              </span>
            )}
          </div>
        </div>

        {/* カードタイトル */}
        <div className="article-card-title">
          {isImageFilename(f.filename) && (
            <span style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle', marginRight: '5px' }}>
              <ImageIcon size={14} />
            </span>
          )}
          <span dangerouslySetInnerHTML={{
            __html: searchQueries.length > 0 ? highlightText(f.title || f.filename, searchQueries) : escHtml(f.title || f.filename)
          }} />
        </div>

        {/* ダイジェスト本文 または 画像サムネイルプレビュー */}
        {isImageFilename(f.filename) ? (
          showThumbnails ? (
            <div 
              style={{ 
                width: '100%', 
                height: '96px', 
                margin: '4px 0 10px', 
                borderRadius: '0px', 
                overflow: 'hidden', 
                background: 'rgba(0,0,0,0.03)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <ImageThumbnail file={f} height="96px" width="100%" fit="contain" />
            </div>
          ) : (
            <div 
              className="article-card-digest"
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: '8px', 
                height: '96px', 
                margin: '4px 0 10px', 
                background: 'rgba(0,0,0,0.03)',
                border: '1px dashed var(--card-border, rgba(120,120,120,0.25))',
                borderRadius: '0px',
                flexShrink: 0,
                opacity: 0.75,
                fontSize: '11.5px',
                userSelect: 'none'
              }}
              title={lang === 'en' ? 'Image thumbnail hidden' : '画像サムネイル非表示中'}
            >
              <ImageIcon size={20} />
              <span>{lang === 'en' ? 'Image File' : '画像ファイル'}</span>
            </div>
          )
        ) : (
          <div 
            className="article-card-digest"
            dangerouslySetInnerHTML={{
              __html: searchQueries.length > 0 ? highlightText(digest, searchQueries) : escHtml(digest || (lang === 'en' ? '(Empty file)' : '（本文なし）'))
            }}
          />
        )}

        {/* カードフッター */}
        <div className="article-card-footer">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              className="article-quick-btn"
              title={lang === 'en' ? 'Duplicate file' : 'このファイルを複製'}
              onClick={(e) => {
                e.stopPropagation();
                duplicateFile(f);
              }}
              style={{
                background: 'transparent',
                border: '1px solid var(--card-border, rgba(120,120,120,0.3))',
                padding: '2px 5px',
                fontSize: '10px',
                color: 'var(--btn-text, inherit)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px'
              }}
            >
              <CopyIcon size={11} />
            </button>
            <button
              type="button"
              className="article-quick-btn"
              title={lang === 'en' ? 'Add shortcut to another folder' : '別フォルダーにショートカット作成'}
              onClick={(e) => {
                e.stopPropagation();
                openMovePanel(e, 'single', 'shortcut', [f]);
              }}
              style={{
                background: 'transparent',
                border: '1px solid var(--card-border, rgba(120,120,120,0.3))',
                padding: '2px 5px',
                fontSize: '10px',
                color: 'var(--btn-text, inherit)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px'
              }}
            >
              <ShortcutIcon size={11} />
            </button>
            <span className="article-char-count">
              {charCount.toLocaleString()} {lang === 'en' ? 'chars' : '文字'}
            </span>
          </div>
          <span className="article-open-label">
            {lang === 'en' ? 'Open ➔' : '開く ➔'}
          </span>
        </div>
      </div>
    );
  };

  // リスト型アイテム描画関数
  const renderArticleListRow = (f: FileObj, showCategoryBadge = true) => {
    const mark = fileMarks[f.filename];
    const digest = searchQueries.length > 0 ? getSnippetWithHighlight(f.content, searchQueries, 110) : getDigestSnippet(f.content, 90);
    const charCount = f.content ? f.content.length : 0;
    const fileKey = (f.category || '') + '::' + f.filename;
    const isSelected = selectedFiles.has(fileKey);

    return (
      <div 
        key={fileKey}
        className={`article-list-row ${isSelected ? 'selected' : ''}`}
        onClick={(e) => {
          if (isSelecting) {
            if (e.shiftKey) {
              selectFileRange(f, activeDisplayedFiles);
            } else {
              toggleFileSelection(f);
            }
          } else {
            if (e.shiftKey) {
              setIsExplorerSelectMode(true);
              selectFileRange(f, activeDisplayedFiles, true);
            } else {
              selectFile(f);
            }
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={e => { 
          if (e.key === 'Enter') {
            if (isSelecting) toggleFileSelection(f);
            else selectFile(f);
          }
        }}
      >
        <div className="article-list-left">
          {(isSelecting || isSelected) ? (
            <div 
              className={`article-list-checkbox ${isSelected ? 'checked' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                if (e.shiftKey) {
                  selectFileRange(f, activeDisplayedFiles);
                } else {
                  toggleFileSelection(f);
                }
              }}
              role="checkbox"
              aria-checked={isSelected}
              title={isSelected ? (lang === 'en' ? 'Deselect' : '選択解除') : (lang === 'en' ? 'Select' : '選択')}
            >
              {isSelected && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="article-check-svg">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </div>
          ) : (
            <div 
              className="article-list-checkbox hover-reveal"
              onClick={(e) => {
                e.stopPropagation();
                setIsExplorerSelectMode(true);
                if (e.shiftKey) {
                  selectFileRange(f, activeDisplayedFiles, true);
                } else {
                  toggleFileSelection(f);
                }
              }}
              role="checkbox"
              aria-checked={false}
              title={lang === 'en' ? 'Select' : '選択'}
            />
          )}
          <div className="article-list-icon-box" style={{ width: '32px', height: '32px', minWidth: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {isImageFilename(f.filename) && showThumbnails ? (
              <ImageThumbnail file={f} size={32} fit="cover" />
            ) : isImageFilename(f.filename) ? (
              <span className="article-list-doc-icon" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} title={lang === 'en' ? 'Image File' : '画像ファイル'}>
                <ImageIcon size={18} />
              </span>
            ) : (
              <span className="article-list-doc-icon">{f.isShortcut ? '🔗' : '📄'}</span>
            )}
          </div>
          <div className="article-list-content">
            <div className="article-list-title-line">
              {showCategoryBadge && f.category && (
                <button
                  type="button"
                  className="article-category-badge"
                  style={{ marginRight: '6px' }}
                  title={`フォルダー「${f.category}」を開く`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openExplorer(f.category);
                  }}
                >
                  📁 {f.category.replace(/\//g, ' > ')}
                </button>
              )}
              {f.isShortcut && (
                <span 
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                    padding: '0 4px',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    background: 'rgba(59, 130, 246, 0.15)',
                    border: '1px solid var(--sb-accent, #3b82f6)',
                    color: 'var(--sb-accent, #3b82f6)',
                    marginRight: '6px',
                    borderRadius: '0px'
                  }}
                  title={`ショートカット (原本: ${f.originalCategory || 'ALL DATA'} / ${f.originalFilename || f.filename})`}
                >
                  🔗
                </span>
              )}
              {!f.isShortcut && (() => {
                const origKey = (f.category || '') + '::' + f.filename;
                const activeCats = fileShortcuts[origKey] || [];
                if (activeCats.length === 0) return null;
                return (
                  <span 
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      padding: '0 5px',
                      fontSize: '9px',
                      fontWeight: 700,
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid #10b981',
                      color: '#059669',
                      marginRight: '6px',
                      borderRadius: '0px'
                    }}
                    title={`👑 原本ファイル (ショートカット配信先 ${activeCats.length}件):\n${activeCats.map(c => '・' + (c || 'ALL DATA (ルート)')).join('\n')}`}
                  >
                    👑原本 📤{activeCats.length}
                  </span>
                );
              })()}
              {mark && (() => {
                const def = getMarkDef(mark);
                const label = def ? (lang === 'en' ? def.labelEn : def.labelJa) : mark;
                return (
                  <span className="article-mark-badge" style={{ marginRight: '6px' }} title={`${lang === 'en' ? 'Mark' : 'マーク'}: ${label}`}>
                    <FileMarkIcon mark={mark} size={15} colors={markColors} />
                  </span>
                );
              })()}
              <span className="article-list-title" title={f.title || f.filename}>
                {isImageFilename(f.filename) && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle', marginRight: '5px' }}>
                    <ImageIcon size={13} />
                  </span>
                )}
                <span dangerouslySetInnerHTML={{
                  __html: searchQueries.length > 0 ? highlightText(f.title || f.filename, searchQueries) : escHtml(f.title || f.filename)
                }} />
              </span>
            </div>
            <div className="article-list-sub-line">
              <span 
                className="article-list-filename" 
                title={f.filename}
                dangerouslySetInnerHTML={{
                  __html: searchQueries.length > 0 ? highlightText(f.filename, searchQueries) : escHtml(f.filename)
                }}
              />
              {digest && (
                <>
                  <span className="article-list-dot">•</span>
                  <span 
                    className="article-list-snippet"
                    dangerouslySetInnerHTML={{
                      __html: searchQueries.length > 0 ? highlightText(digest, searchQueries) : escHtml(digest)
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        <div className="article-list-right">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', marginRight: '4px' }}>
            <button
              type="button"
              title={lang === 'en' ? 'Duplicate file' : 'このファイルを複製'}
              onClick={(e) => {
                e.stopPropagation();
                duplicateFile(f);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                padding: '2px 4px',
                color: 'var(--sub-text, inherit)',
                cursor: 'pointer',
                opacity: 0.6
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '1'}
              onMouseLeave={e => e.currentTarget.style.opacity = '0.6'}
            >
              <CopyIcon size={12} />
            </button>
            <button
              type="button"
              title={lang === 'en' ? 'Add shortcut to another folder' : '別フォルダーにショートカット作成'}
              onClick={(e) => {
                e.stopPropagation();
                openMovePanel(e, 'single', 'shortcut', [f]);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                padding: '2px 4px',
                color: 'var(--sub-text, inherit)',
                cursor: 'pointer',
                opacity: 0.6
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '1'}
              onMouseLeave={e => e.currentTarget.style.opacity = '0.6'}
            >
              <ShortcutIcon size={12} />
            </button>
          </div>

          {f.date && (
            <span className="article-list-date" title="日付">
              {f.date}
            </span>
          )}
          <span className="article-list-chars" title="文字数">
            {charCount.toLocaleString()} {lang === 'en' ? 'chars' : '文字'}
          </span>
          <span className="article-list-open-arrow">➔</span>
        </div>
      </div>
    );
  };

  // ファイル操作・選択・並び替え等の常時固定メニューバー
  const renderFileOperationsBar = () => (
    <div 
      className="explorer-section-title explorer-files-sticky-bar" 
      style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        flexWrap: 'wrap', 
        gap: '8px' 
      }}
    >
      {/* 左側: 見出しタイトルと件数 & グループ表示切り替え */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span className="section-icon">{searchQueries.length > 0 ? '🔍' : '📄'}</span>
          <span>
            {searchQueries.length > 0 
              ? (lang === 'en' ? `SEARCH RESULTS (${matchingFiles.length})` : `検索結果 (${matchingFiles.length}件)`)
              : groupMode === 'by-category'
              ? (!explorerCategory
                  ? (lang === 'en' ? `ALL FOLDERS EXPANDED (${allFiles.length})` : `全フォルダー展開 (${allFiles.length}件)`)
                  : (lang === 'en' ? `ALL SUB-FOLDERS EXPANDED (${categoryFileCounts.get(explorerCategory) || filesInCurrentFolder.length})` : `配下サブフォルダー展開 (${categoryFileCounts.get(explorerCategory) || filesInCurrentFolder.length}件)`))
              : (!explorerCategory
                  ? (lang === 'en' ? `ROOT DIRECT FILES (${filesInCurrentFolder.length})` : `ルート直下のファイル (${filesInCurrentFolder.length}件)`)
                  : (lang === 'en' ? `LOGS / ARTICLES (${filesInCurrentFolder.length})` : `ログファイル・記事一覧 (${filesInCurrentFolder.length}件)`))}
          </span>
          {searchQueries.length > 0 && (
            <button
              type="button"
              onClick={() => setFilterText('')}
              className="explorer-btn"
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                borderColor: 'rgba(239, 68, 68, 0.3)',
                color: 'var(--danger-color, #ef4444)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                padding: '2px 8px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="検索を解除して通常の一覧に戻る"
            >
              <span>✕</span>
              <span>{lang === 'en' ? 'Clear' : '検索解除'}</span>
            </button>
          )}
          {sortMode === 'custom' && searchQueries.length === 0 && (
            <span 
              style={{ 
                fontSize: '9.5px', 
                padding: '1px 6px', 
                background: 'rgba(59, 130, 246, 0.12)', 
                color: 'var(--sb-accent, #3b82f6)', 
                border: '1px solid rgba(59, 130, 246, 0.3)', 
                borderRadius: '0px', 
                fontWeight: 700,
                letterSpacing: '0.4px'
              }}
              title={lang === 'en' ? 'Custom ordering is active' : '手動で設定したカスタム並び順が適用されています'}
            >
              {lang === 'en' ? 'CUSTOM ORDER' : 'カスタム順'}
            </span>
          )}
        </div>

        {/* サブカテゴリー別グループ表示 vs 直下/フラット切り替えピル */}
        <div className="explorer-layout-group" style={{ marginLeft: '4px' }}>
          <button
            type="button"
            className={`explorer-layout-btn ${groupMode === 'standard' ? 'active' : ''}`}
            onClick={() => handleSetGroupMode('standard')}
            title={
              searchQueries.length > 0
                ? (lang === 'en' ? 'Flat search result list' : '全検索結果をフラットに一覧表示')
                : (lang === 'en' ? 'Show only direct files in this folder' : 'このフォルダー直下のファイルのみ表示')
            }
            style={{ fontSize: '10.5px', padding: '2px 8px' }}
          >
            <span>📄</span>
            <span>{searchQueries.length > 0 ? (lang === 'en' ? 'Flat List' : '全件一覧') : (lang === 'en' ? 'Direct Files' : '直下のみ')}</span>
          </button>
          <button
            type="button"
            className={`explorer-layout-btn ${groupMode === 'by-category' ? 'active' : ''}`}
            onClick={() => handleSetGroupMode('by-category')}
            title={
              searchQueries.length > 0
                ? (lang === 'en' ? 'Group search results by folder' : '検索結果をフォルダー（カテゴリー）別に整理して表示')
                : (lang === 'en' ? 'Expand all sub-categories and their files' : 'サブカテゴリー別にフォルダーと配下ファイルを展開表示')
            }
            style={{ fontSize: '10.5px', padding: '2px 8px' }}
          >
            <span>📁</span>
            <span>{lang === 'en' ? 'Group by Folder' : 'フォルダー別に整理'}</span>
          </button>
        </div>
      </div>

      {/* 右側: ツールバー + 表示形式ピルを一番右寄りにまとめて配置 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', flexWrap: 'wrap' }}>
        {/* 一括操作バー（選択モード・全選択・マーク・削除・移動） */}
        <div className="explorer-bulk-toolbar">
          {/* 選択モード切り替えボタン */}
          <button
            type="button"
            className={`explorer-bulk-tool-btn select-mode ${isExplorerSelectMode ? 'active' : ''}`}
            onClick={handleToggleExplorerSelect}
            title={isExplorerSelectMode ? (lang === 'en' ? 'Exit selection mode' : '選択モードを終了') : (lang === 'en' ? 'Enter selection mode' : '選択モードを開始')}
          >
            <span style={{ fontSize: '11px', fontWeight: 'bold' }}>{isExplorerSelectMode ? '✕' : '☑'}</span>
            <span>{isExplorerSelectMode ? (lang === 'en' ? 'Exit' : '終了') : (lang === 'en' ? 'Select' : '選択')}</span>
          </button>

          {/* 全選択 / 全解除 */}
          <button
            type="button"
            className={`explorer-bulk-tool-btn select-all ${isAllFolderSelected ? 'active' : ''}`}
            onClick={handleToggleSelectAll}
            disabled={activeDisplayedFiles.length === 0}
            title={isAllFolderSelected ? (lang === 'en' ? 'Deselect all' : '全選択解除') : (lang === 'en' ? 'Select all' : 'すべて選択')}
          >
            <div className={`explorer-mini-checkbox ${isAllFolderSelected ? 'checked' : (isSomeFolderSelected ? 'indeterminate' : '')}`}>
              {isAllFolderSelected && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="mini-check-svg">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              {isSomeFolderSelected && <div className="mini-indeterminate-bar" />}
            </div>
            <span>{isAllFolderSelected ? (lang === 'en' ? 'Deselect All' : '全解除') : (lang === 'en' ? 'Select All' : '全選択')}</span>
          </button>

          {/* 選択件数カウンター */}
          <span className={`explorer-bulk-count-badge ${totalSelectedCount > 0 ? 'highlight' : ''}`} title="選択中のファイル数">
            {totalSelectedCount} {lang === 'en' ? 'selected' : '件選択中'}
          </span>

          {/* 並び順移動ボタン群（最上・上へ・下へ・最下）- ゲートエスケーパー連動方式 */}
          <div className="explorer-reorder-group" title={lang === 'en' ? 'Reorder selected items' : '選択した項目の並び順を移動'}>
            <button
              type="button"
              className="explorer-reorder-btn"
              disabled={selectedInCurrentFolder.length === 0}
              onClick={() => handleReorderFiles('top')}
              title={
                selectedInCurrentFolder.length > 0
                  ? (lang === 'en' ? 'Move selected to top' : '選択した項目を一番上（最上部）へ移動')
                  : (lang === 'en' ? 'Select files to reorder' : '並び替える項目を選択してください')
              }
            >
              <span style={{ fontSize: '12px', lineHeight: 1 }}>⤒</span>
              <span>{lang === 'en' ? 'Top' : '最上'}</span>
            </button>
            <button
              type="button"
              className="explorer-reorder-btn"
              disabled={selectedInCurrentFolder.length === 0}
              onClick={() => handleReorderFiles('up')}
              title={
                selectedInCurrentFolder.length > 0
                  ? (lang === 'en' ? 'Move selected up' : '選択した項目を上へ移動')
                  : (lang === 'en' ? 'Select files to reorder' : '並び替える項目を選択してください')
              }
            >
              <span style={{ fontSize: '12px', lineHeight: 1 }}>↑</span>
              <span>{lang === 'en' ? 'Up' : '上へ'}</span>
            </button>
            <button
              type="button"
              className="explorer-reorder-btn"
              disabled={selectedInCurrentFolder.length === 0}
              onClick={() => handleReorderFiles('down')}
              title={
                selectedInCurrentFolder.length > 0
                  ? (lang === 'en' ? 'Move selected down' : '選択した項目を下へ移動')
                  : (lang === 'en' ? 'Select files to reorder' : '並び替える項目を選択してください')
              }
            >
              <span style={{ fontSize: '12px', lineHeight: 1 }}>↓</span>
              <span>{lang === 'en' ? 'Down' : '下へ'}</span>
            </button>
            <button
              type="button"
              className="explorer-reorder-btn"
              disabled={selectedInCurrentFolder.length === 0}
              onClick={() => handleReorderFiles('bottom')}
              title={
                selectedInCurrentFolder.length > 0
                  ? (lang === 'en' ? 'Move selected to bottom' : '選択した項目を一番下（最下部）へ移動')
                  : (lang === 'en' ? 'Select files to reorder' : '並び替える項目を選択してください')
              }
            >
              <span style={{ fontSize: '12px', lineHeight: 1 }}>⤓</span>
              <span>{lang === 'en' ? 'Bottom' : '最下'}</span>
            </button>
          </div>

          {/* マーク ドロップダウン */}
          <div style={{ position: 'relative', zIndex: 100 }} ref={bulkMarkRef}>
            <button
              type="button"
              className="explorer-bulk-tool-btn mark"
              onClick={() => setBulkMarkOpen(!bulkMarkOpen)}
              title={lang === 'en' ? 'Set mark for selected files' : '選択したファイルにマークをつける'}
            >
              <MarkOutlineIcon size={12} />
              <span>{lang === 'en' ? 'Mark' : 'マーク'}</span>
              <span style={{ fontSize: '9px', opacity: 0.8 }}>▼</span>
            </button>

            {bulkMarkOpen && (
              <MarkPickerGrid
                colors={markColors}
                lang={lang}
                title={lang === 'en' ? 'Mark selected files' : '選択ファイルにマーク'}
                className="mark-picker-align-right"
                onSelect={(markId) => handleApplyBulkMark(markId)}
                onClear={() => handleApplyBulkMark(null)}
              />
            )}
          </div>

          {/* ショートカット作成... ボタン */}
          <button
            type="button"
            className="explorer-bulk-tool-btn shortcut"
            onClick={handleOpenBulkShortcut}
            title={lang === 'en' ? 'Create shortcut for selected files in another folder' : '選択したファイルのショートカットを別フォルダーに作成'}
          >
            <ShortcutIcon size={12} />
            <span>{lang === 'en' ? 'Shortcut...' : 'ショートカット...'}</span>
          </button>

          {/* 複製... ボタン */}
          <button
            type="button"
            className="explorer-bulk-tool-btn copy"
            onClick={handleOpenBulkDuplicate}
            title={lang === 'en' ? 'Duplicate selected files' : '選択したファイルを複製（コピー）'}
          >
            <CopyIcon size={12} />
            <span>{lang === 'en' ? 'Duplicate...' : '複製...'}</span>
          </button>

          {/* 移動先... ボタン */}
          <button
            type="button"
            className="explorer-bulk-tool-btn move"
            onClick={handleOpenBulkMove}
            title={lang === 'en' ? 'Move selected files' : '選択したファイルを別のフォルダーへ移動'}
          >
            <MoveIcon />
            <span>{t.main.moveTo || '移動先...'}</span>
          </button>

          {/* 削除ボタン */}
          <button
            type="button"
            className="explorer-bulk-tool-btn delete"
            onClick={handleBulkDelete}
            title={lang === 'en' ? 'Delete selected files (or unlink shortcuts)' : '選択したファイルを削除（ショートカットの場合は解除）'}
          >
            <DeleteIcon />
            <span>{t.main.delete || '削除'}</span>
          </button>
        </div>

        {/* リスト表示時の行間隔調整ピル (カード/リストボタンの左隣に配置) */}
        {layoutMode === 'list' && (
          <div className="explorer-layout-group" title={lang === 'en' ? 'List spacing density' : 'リストの行間隔（密度）'}>
            <button
              className={`explorer-layout-btn ${listDensity === 'compact' ? 'active' : ''}`}
              onClick={() => handleSetListDensity('compact')}
              title="狭 (8px)"
              style={{ fontSize: '10px', padding: '0 7px' }}
            >
              狭
            </button>
            <button
              className={`explorer-layout-btn ${listDensity === 'standard' ? 'active' : ''}`}
              onClick={() => handleSetListDensity('standard')}
              title="標準 (14px)"
              style={{ fontSize: '10px', padding: '0 7px' }}
            >
              標準
            </button>
            <button
              className={`explorer-layout-btn ${listDensity === 'spacious' ? 'active' : ''}`}
              onClick={() => handleSetListDensity('spacious')}
              title="広 (22px)"
              style={{ fontSize: '10px', padding: '0 7px' }}
            >
              広
            </button>
          </div>
        )}

        {/* カード型 / リスト型 切り替えピル (一番端っこに固定配置) */}
        <div className="explorer-layout-group">
          <button 
            className={`explorer-layout-btn ${layoutMode === 'card' ? 'active' : ''}`}
            onClick={() => handleSetLayoutMode('card')}
            title={lang === 'en' ? 'Card / Grid view' : 'カード型グリッド表示'}
          >
            <span>⊞</span> {lang === 'en' ? 'Card' : 'カード'}
          </button>
          <button 
            className={`explorer-layout-btn ${layoutMode === 'list' ? 'active' : ''}`}
            onClick={() => handleSetLayoutMode('list')}
            title={lang === 'en' ? 'List / Slim view' : 'リスト型表示'}
          >
            <span>☰</span> {lang === 'en' ? 'List' : 'リスト'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div id="explorer-view" className="explorer-container">
      {/* 01. 上部コントロール・パンくずナビゲーション */}
      <div className="explorer-header">
        <div className="explorer-breadcrumb-row">
          <div className="explorer-breadcrumbs">
            <button 
              className={`explorer-crumb ${!explorerCategory ? 'active' : ''}`}
              onClick={() => openExplorer(null)}
              title="ルートディレクトリ（ALL DATA）"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <FoldersStackIcon size={14} />
              <span>ALL DATA</span>
            </button>
            {breadcrumbs.map((crumb, idx) => {
              const fullPath = breadcrumbs.slice(0, idx + 1).join('/');
              const isLast = idx === breadcrumbs.length - 1;
              const displayCrumb = folderDisplayNames.get(fullPath) || crumb;
              return (
                <React.Fragment key={fullPath}>
                  <span className="explorer-crumb-sep">›</span>
                  <button 
                    className={`explorer-crumb ${isLast ? 'active' : ''}`}
                    onClick={() => openExplorer(fullPath)}
                    disabled={isLast}
                  >
                    {displayCrumb}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div className="explorer-actions">
            {explorerCategory && (
              <button className="explorer-btn" onClick={handleGoUp} title="1つ上のフォルダーへ">
                ⬆ {lang === 'en' ? 'Up' : '上の階層'}
              </button>
            )}
            {/* 現在開いているフォルダーの名前変更ボタン */}
            {explorerCategory && (
              <>
                <button 
                  className="explorer-btn" 
                  onClick={() => {
                    const found = physicalFolders.find(p => p.name === explorerCategory);
                    handleOpenRenameFolderModal(explorerCategory, found?.handle);
                  }} 
                  title={lang === 'en' ? 'Rename current folder' : '現在開いているフォルダー名を変更'}
                >
                  ✏️ {lang === 'en' ? 'Rename' : '名前変更'}
                </button>
                <button 
                  className="explorer-btn" 
                  onClick={() => openMoveFolderDialog(explorerCategory)}
                  title={lang === 'en' ? 'Move current folder to another parent or root' : '現在開いているフォルダーを別の場所へ階層移動'}
                >
                  📦 {lang === 'en' ? 'Move Folder' : 'フォルダー移動'}
                </button>
                <button 
                  className="explorer-btn" 
                  onClick={() => {
                    const found = physicalFolders.find(p => p.name === explorerCategory);
                    deleteFolder(explorerCategory, found?.handle);
                  }} 
                  title={lang === 'en' ? 'Delete current folder' : '現在開いているフォルダーを削除'}
                >
                  🗑️ {lang === 'en' ? 'Delete' : 'フォルダー削除'}
                </button>
              </>
            )}
            {/* 新規フォルダー作成ボタン（作成先フォルダー選択モーダルを開く） */}
            <button 
              className="explorer-btn" 
              onClick={handleOpenNewFolderModal}
              title={lang === 'en' ? 'Create new folder with location selection' : '作成先を選んで新規フォルダーを作成'}
            >
              📁＋ {lang === 'en' ? 'New Folder' : '新規フォルダー'}
            </button>
            {/* 既存テキストファイル取り込みボタン（主要操作） */}
            {(currentFolderHandle || dirHandle) && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <button 
                  className="explorer-btn primary" 
                  onClick={() => importExistingFiles(currentFolderHandle || dirHandle, explorerCategory)}
                  title={lang === 'en' ? 'Select and import existing text files (.txt, .md, .log, etc.)' : '既存のテキストファイル（.txt, .md, チャットログ等）を選んで追加'}
                >
                  📥 {lang === 'en' ? 'Add File' : 'ファイル追加'}
                </button>
                <button 
                  className="explorer-btn" 
                  onClick={() => openNewFileDialog(explorerCategory)}
                  title={lang === 'en' ? 'Create a blank new file' : '空の新規ファイルを作成'}
                  style={{ padding: '5px 8px' }}
                >
                  ＋
                </button>
              </div>
            )}

            {/* テーマQuick切り替えボタン */}
            <ThemeQuickToggle />
          </div>
        </div>

        {/* 02. サブツールバー（検索・ソート切り替え・集計） */}
        <div className="explorer-toolbar" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div className="explorer-search-area-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: '1 1 340px', minWidth: '260px', maxWidth: '620px' }}>
            <div className="explorer-search-box" style={{ width: '100%', position: 'relative' }}>
              <span className="explorer-search-icon">🔍</span>
              <input 
                type="text" 
                placeholder={
                  searchScope === 'all' 
                    ? (lang === 'en' ? 'Search all folders (ALL DATA)...' : '全フォルダー (ALL DATA) を検索...') 
                    : searchScope === 'recursive'
                    ? (lang === 'en' ? 'Search this folder & sub-folders...' : 'このフォルダー配下全体を検索...')
                    : (lang === 'en' ? 'Search this folder direct only...' : 'このフォルダー直下のみを検索...')
                }
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
                className="explorer-search-input"
              />
              {filterText && (
                <button className="explorer-clear-btn" onClick={() => setFilterText('')} title="検索文字をクリア">✕</button>
              )}
            </div>

            {/* 検索スコープ切り替えピル & 検索キーワードタグ */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
              <div className="explorer-search-scope-bar">
                <span className="explorer-scope-label">
                  {lang === 'en' ? 'SCOPE:' : '検索範囲:'}
                </span>
                <button
                  type="button"
                  className={`explorer-scope-pill ${searchScope === 'all' ? 'active' : ''}`}
                  onClick={() => setSearchScope('all')}
                  title={lang === 'en' ? 'Search all files in all folders' : '全フォルダー（ALL DATA）から全件検索'}
                >
                  🌐 {lang === 'en' ? 'All Folders' : 'ALL DATA (全階層)'}
                </button>
                {explorerCategory && (
                  <button
                    type="button"
                    className={`explorer-scope-pill ${searchScope === 'recursive' ? 'active' : ''}`}
                    onClick={() => setSearchScope('recursive')}
                    title={lang === 'en' ? 'Search within current folder and all its subfolders' : '現在開いているフォルダーとその配下のサブフォルダーすべて'}
                  >
                    📁 {lang === 'en' ? 'This & Sub-folders' : '配下全体 (サブ含む)'}
                  </button>
                )}
                <button
                  type="button"
                  className={`explorer-scope-pill ${searchScope === 'current' ? 'active' : ''}`}
                  onClick={() => setSearchScope('current')}
                  title={lang === 'en' ? 'Search only direct files in this current folder' : 'このフォルダー直下のファイルのみ'}
                >
                  📂 {lang === 'en' ? 'Direct Only' : '直下のみ'}
                </button>
              </div>

              {searchQueries.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  {searchQueries.map(q => (
                    <span
                      key={q}
                      className="search-breadcrumb-tag"
                    >
                      <span>🔍 {q}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSearchTag(q)}
                        className="search-breadcrumb-tag-remove"
                        title={`キーワード「${q}」を外す`}
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFilterText('')}
                    className="explorer-btn"
                    style={{
                      background: 'rgba(239, 68, 68, 0.1)',
                      borderColor: 'rgba(239, 68, 68, 0.3)',
                      color: 'var(--danger-color, #ef4444)',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '2px 8px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    title="検索を解除して通常の一覧に戻る"
                  >
                    <span>✕</span>
                    <span>{lang === 'en' ? 'Clear search' : '検索解除'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="explorer-meta-info" style={{ marginLeft: 'auto' }}>
            <span className="explorer-stat-badge">
              {lang === 'en' ? `SUB-DIRS: ${subCategories.length}` : `サブフォルダ: ${subCategories.length}`}
            </span>
            <span className="explorer-stat-badge">
              {!explorerCategory
                ? (lang === 'en' ? `FILES: ${filesInCurrentFolder.length} (ALL: ${allFiles.length})` : `ファイル: ${filesInCurrentFolder.length} (全階層: ${allFiles.length})`)
                : (lang === 'en' ? `FILES: ${filesInCurrentFolder.length}` : `ファイル: ${filesInCurrentFolder.length}`)}
            </span>

            {/* ソート順切り替え */}
            <div className="explorer-sort-group">
              <button 
                className={`explorer-sort-btn ${sortMode === 'date' ? 'active' : ''}`}
                onClick={() => {
                  if (sortMode === 'date') setSortDirection(sortDirection === 'desc' ? 'asc' : 'desc');
                  else { setSortMode('date'); setSortDirection('desc'); }
                }}
              >
                {t.sidebar.sortDate} {sortMode === 'date' ? (sortDirection === 'desc' ? '▼' : '▲') : ''}
              </button>
              <button 
                className={`explorer-sort-btn ${sortMode === 'name' ? 'active' : ''}`}
                onClick={() => {
                  if (sortMode === 'name') setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
                  else { setSortMode('name'); setSortDirection('asc'); }
                }}
              >
                {t.sidebar.sortName} {sortMode === 'name' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
              </button>
              <button 
                className={`explorer-sort-btn ${sortMode === 'custom' ? 'active' : ''}`}
                onClick={() => {
                  setSortMode('custom');
                }}
                title={lang === 'en' ? 'Custom manual order (use Top / Up / Down / Bottom to reorder)' : 'カスタム順（最上・上へ・下へ・最下ボタンで自由並び替え）'}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
              >
                <span>↕</span>
                <span>{t.sidebar.sortCustom || 'カスタム'}</span>
              </button>

              <button
                type="button"
                className={`explorer-sort-btn reset-btn ${sortMode === 'custom' ? 'active-reset' : ''}`}
                onClick={() => setIsResetModalOpen(true)}
                title={lang === 'en' ? 'Reset custom order for this folder and return to Date order' : 'カスタム並び順を初期化し、日付順に戻す'}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
              >
                <span>↺</span>
                <span>{lang === 'en' ? 'Reset' : 'リセット'}</span>
              </button>
            </div>

            {/* メイン白背景切り替えボタン */}
            <button 
              className={`explorer-sort-btn ${mainBgWhite ? 'active' : ''}`}
              onClick={toggleMainBgWhite}
              title={
                mainBgWhite 
                  ? (lang === 'en' ? 'Main Background: White (Click for theme default)' : 'メイン画面背景: 白（クリックでテーマ標準色に戻す）') 
                  : (lang === 'en' ? 'Main Background: Theme Default (Click for white)' : 'メイン画面背景: テーマ標準（クリックで白背景にする）')
              }
              style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <SunOutlineIcon size={13} />
              <span>{mainBgWhite ? '白背景 ON' : '白背景'}</span>
            </button>

            {/* フォルダーカバー表示切り替えボタン */}
            <button 
              className={`explorer-sort-btn ${visualSettings.enabled ? 'active' : ''}`}
              onClick={() => {
                const next = { ...visualSettings, enabled: !visualSettings.enabled };
                setVisualSettings(next);
                saveFolderVisualSettings(next);
              }}
              title={
                visualSettings.enabled 
                  ? (lang === 'en' ? 'Folder Covers: Enabled (Click to hide)' : 'フォルダーカバー表示中（クリックで通常表示に戻す）') 
                  : (lang === 'en' ? 'Folder Covers: Disabled (Click to show)' : 'フォルダーカバー表示（クリックで図絵・画像カバーを表示）')
              }
              style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <ImageIcon size={13} />
              <span>{visualSettings.enabled ? 'カバー ON' : 'カバー'}</span>
            </button>

            {/* カバーON時は下の専用コントロールバー（.explorer-cover-dock）に表示 */}
          </div>
        </div>

        {/* 02b. カバーON時の専用コントロールバー（固定スロット配置によりスタイル切替で全体がズレない） */}
        {visualSettings.enabled && (() => {
          const activeColor = getActiveColorConfig(visualSettings);
          const activeTone: FolderColorTone = activeColor.colorTone;
          const isPaletteTone =
            activeTone === 'dark-earth' ||
            activeTone === 'smoky-pastel' ||
            activeTone === 'monochrome' ||
            activeTone === 'slate-navy';

          return (
            <div className="explorer-cover-dock">
              {/* スロット1: スタイル（常に左端固定・幅116px） */}
              <div className="explorer-cover-dock-group">
                <select
                  className="explorer-sort-btn"
                  value={visualSettings.style}
                  onChange={(e) => {
                    const nextStyle = e.target.value as FolderCoverStyle;
                    const next = { ...visualSettings, style: nextStyle };
                    setVisualSettings(next);
                    saveFolderVisualSettings(next);
                  }}
                  title={lang === 'en' ? 'Cover Artwork Style' : 'カバーのスタイルを切り替え'}
                  style={{ width: '116px', fontWeight: 600, cursor: 'pointer' }}
                >
                  <option value="pattern" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                    {lang === 'en' ? 'Texture' : 'テクスチャー'}
                  </option>
                  <option value="solid" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                    {lang === 'en' ? 'Matte Color' : 'マットカラー'}
                  </option>
                  <option value="illustration" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                    {lang === 'en' ? 'Illustration' : 'イラスト'}
                  </option>
                  <option value="photo" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                    {lang === 'en' ? 'HD Photo' : 'フォト'}
                  </option>
                </select>
              </div>

              {(visualSettings.style === 'pattern' || visualSettings.style === 'solid') ? (
                <>
                  <span className="explorer-cover-dock-sep" aria-hidden="true" />

                  {/* スロット2: カラー方式（幅184px）＋ 固定幅58pxカラー見本/ピッカー枠 */}
                  <div className="explorer-cover-dock-group">
                    <select
                      className="explorer-sort-btn"
                      value={activeTone}
                      onChange={(e) => {
                        const next = withUpdatedActiveColor(visualSettings, { colorTone: e.target.value as FolderColorTone });
                        setVisualSettings(next);
                        saveFolderVisualSettings(next);
                      }}
                      title={lang === 'en' ? 'Color Tone / Gradient Mode' : 'カラー方式・グラデーションを切り替え'}
                      style={{ width: '184px', fontWeight: 600, cursor: 'pointer' }}
                    >
                      {visualSettings.style === 'pattern' && (
                        <option value="natural" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                          {lang === 'en' ? 'Natural Color (As-Is)' : '自然カラー（そのまま）'}
                        </option>
                      )}
                      <option value="gradient-mono" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                        {lang === 'en' ? 'Gradient (Tints → Shades)' : '段階グラデーション（濃淡）'}
                      </option>
                      <option value="gradient-dual" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                        {lang === 'en' ? 'Gradient (2-Color A → B)' : '段階グラデーション（2色）'}
                      </option>
                      {(Object.keys(FOLDER_COLOR_TONE_PALETTES) as Array<keyof typeof FOLDER_COLOR_TONE_PALETTES>).map(toneKey => (
                        <option
                          key={toneKey}
                          value={toneKey}
                          style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}
                        >
                          {lang === 'en' ? FOLDER_COLOR_TONE_PALETTES[toneKey].labelEn : FOLDER_COLOR_TONE_PALETTES[toneKey].labelJa}
                        </option>
                      ))}
                      <option value="raw" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                        {lang === 'en' ? 'Raw Monochrome' : '白黒・着色なし'}
                      </option>
                      <option value="custom" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                        {lang === 'en' ? 'Custom Single Color' : 'カスタム単色'}
                      </option>
                    </select>

                    {/* 90px固定幅のカラースロット（どのモードでも左右の部品がズレない） */}
                    <div className="explorer-cover-color-slot">
                      {activeTone === 'gradient-mono' && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', width: '90px' }}>
                          <input
                            type="color"
                            className="explorer-cover-color-input"
                            style={{ flex: 1 }}
                            value={activeColor.gradientBaseColor}
                            onChange={(e) => {
                              const next = withUpdatedActiveColor(visualSettings, { gradientBaseColor: e.target.value });
                              setVisualSettings(next);
                              saveFolderVisualSettings(next);
                            }}
                            title={lang === 'en' ? 'Base color for Tints→Shades gradient' : '段階グラデーションの基準色'}
                          />
                          <button
                            type="button"
                            className="explorer-sort-btn"
                            onClick={() => {
                              const nextDir: GradientDirection = activeColor.gradientDirection === 'dark-to-light' ? 'light-to-dark' : 'dark-to-light';
                              const next = withUpdatedActiveColor(visualSettings, { gradientDirection: nextDir });
                              setVisualSettings(next);
                              saveFolderVisualSettings(next);
                            }}
                            title={activeColor.gradientDirection === 'dark-to-light'
                              ? (lang === 'en' ? 'Direction: Dark → Light (Click to flip)' : 'グラデーション向き: 暗→明（クリックで上下入替）')
                              : (lang === 'en' ? 'Direction: Light → Dark (Click to flip)' : 'グラデーション向き: 明→暗（クリックで上下入替）')}
                            style={{ width: '28px', padding: 0, fontWeight: 700, flexShrink: 0 }}
                          >
                            {activeColor.gradientDirection === 'dark-to-light' ? '↑' : '↓'}
                          </button>
                        </div>
                      )}

                      {activeTone === 'gradient-dual' && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', width: '90px', justifyContent: 'space-between' }}>
                          <input
                            type="color"
                            className="explorer-cover-color-input"
                            style={{ width: '22px', flexShrink: 0 }}
                            value={activeColor.gradientStartColor}
                            onChange={(e) => {
                              const next = withUpdatedActiveColor(visualSettings, { gradientStartColor: e.target.value });
                              setVisualSettings(next);
                              saveFolderVisualSettings(next);
                            }}
                            title={lang === 'en' ? 'Gradient Start Color (Top)' : 'グラデーション開始色（上・先頭）'}
                          />
                          <span style={{ fontSize: '10px', opacity: 0.65, lineHeight: 1 }}>→</span>
                          <input
                            type="color"
                            className="explorer-cover-color-input"
                            style={{ width: '22px', flexShrink: 0 }}
                            value={activeColor.gradientEndColor}
                            onChange={(e) => {
                              const next = withUpdatedActiveColor(visualSettings, { gradientEndColor: e.target.value });
                              setVisualSettings(next);
                              saveFolderVisualSettings(next);
                            }}
                            title={lang === 'en' ? 'Gradient End Color (Bottom)' : 'グラデーション終了色（下・末尾）'}
                          />
                          <button
                            type="button"
                            className="explorer-sort-btn"
                            onClick={() => {
                              const next = withUpdatedActiveColor(visualSettings, {
                                gradientStartColor: activeColor.gradientEndColor,
                                gradientEndColor: activeColor.gradientStartColor
                              });
                              setVisualSettings(next);
                              saveFolderVisualSettings(next);
                            }}
                            title={lang === 'en' ? 'Swap Start ↔ End colors (top/bottom flip)' : '開始色と終了色（上下）をワンクリックで入替'}
                            style={{ width: '28px', padding: 0, fontWeight: 700, flexShrink: 0 }}
                          >
                            ⇅
                          </button>
                        </div>
                      )}

                      {activeTone === 'custom' && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-start', width: '90px' }}>
                          <input
                            type="color"
                            className="explorer-cover-color-input"
                            style={{ width: '90px' }}
                            value={activeColor.customTintColor}
                            onChange={(e) => {
                              const next = withUpdatedActiveColor(visualSettings, { customTintColor: e.target.value });
                              setVisualSettings(next);
                              saveFolderVisualSettings(next);
                            }}
                            title={lang === 'en' ? 'Pick custom tint color' : '適用する単色を選択'}
                          />
                        </div>
                      )}

                      {isPaletteTone && (
                        <div
                          className="explorer-cover-palette-preview"
                          title={lang === 'en' ? FOLDER_COLOR_TONE_PALETTES[activeTone].labelEn : FOLDER_COLOR_TONE_PALETTES[activeTone].labelJa}
                        >
                          {FOLDER_COLOR_TONE_PALETTES[activeTone].colors.slice(0, 4).map((entry, i) => (
                            <span key={i} className="explorer-cover-palette-chip" style={{ backgroundColor: entry.base }} />
                          ))}
                        </div>
                      )}

                      {activeTone === 'raw' && (
                        <div
                          className="explorer-cover-palette-preview"
                          title={lang === 'en' ? 'Raw Monochrome' : '白黒・着色なし'}
                        >
                          {['#D4D4D4', '#949494', '#525252', '#222222'].map((hex, i) => (
                            <span key={i} className="explorer-cover-palette-chip" style={{ backgroundColor: hex }} />
                          ))}
                        </div>
                      )}

                      {activeTone === 'natural' && (
                        <div
                          className="explorer-cover-palette-preview"
                          style={{ alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, opacity: 0.72 }}
                          title={lang === 'en' ? 'Natural photo colors' : '素材写真そのままの色'}
                        >
                          {lang === 'en' ? 'RAW' : '原色'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* スロット3: 素材ジャンル＆配置（テクスチャー時のみ・すべて高さ26px統一） */}
                  {visualSettings.style === 'pattern' && (
                    <>
                      <span className="explorer-cover-dock-sep" aria-hidden="true" />
                      <div className="explorer-cover-dock-group">
                        <select
                          className="explorer-sort-btn"
                          value={visualSettings.textureType || 'auto'}
                          onChange={(e) => {
                            const next = { ...visualSettings, textureType: e.target.value as FolderTextureType };
                            setVisualSettings(next);
                            saveFolderVisualSettings(next);
                          }}
                          title={lang === 'en' ? 'Texture Material / Pattern' : 'テクスチャー素材・ジャンルを選択'}
                          style={{ width: '164px', fontWeight: 600, cursor: 'pointer' }}
                        >
                          <option value="auto" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                            {lang === 'en' ? 'Material: All 18 Mix' : '素材: 全18種ランダム'}
                          </option>
                          {(Object.keys(TACTILE_MATERIALS) as TactileMaterialKey[]).map(matKey => (
                            <option
                              key={matKey}
                              value={matKey}
                              style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}
                            >
                              {lang === 'en' ? TACTILE_MATERIALS[matKey].labelEn : TACTILE_MATERIALS[matKey].labelJa}
                            </option>
                          ))}
                          <option value="hairline" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                            {lang === 'en' ? 'Hairline' : 'ヘアライン'}
                          </option>
                          <option value="grid" style={{ background: 'var(--card-bg, #1e293b)', color: 'var(--main-text, #f8fafc)' }}>
                            {lang === 'en' ? 'Grid' : '方眼グリッド'}
                          </option>
                        </select>

                        <button
                          type="button"
                          className={`explorer-sort-btn ${visualSettings.textureMixMode === 'single' ? 'active' : ''}`}
                          onClick={() => {
                            const nextMode: FolderTextureMixMode = visualSettings.textureMixMode === 'single' ? 'random' : 'single';
                            const next = { ...visualSettings, textureMixMode: nextMode };
                            setVisualSettings(next);
                            saveFolderVisualSettings(next);
                          }}
                          title={visualSettings.textureMixMode === 'single'
                            ? (lang === 'en' ? 'Single fixed texture across all folders (click for random)' : '同一素材固定中（クリックでランダム配置に切替）')
                            : (lang === 'en' ? 'Random non-repeating distribution (click for single fixed texture)' : 'ランダム分散配置中（クリックで同一素材1種に固定）')}
                          style={{ width: '74px', padding: 0, fontWeight: 700 }}
                        >
                          {visualSettings.textureMixMode === 'single'
                            ? (lang === 'en' ? 'Fixed' : '単一固定')
                            : (lang === 'en' ? 'Random' : 'ランダム')}
                        </button>

                        <button
                          type="button"
                          className="explorer-sort-btn"
                          onClick={() => {
                            const next = {
                              ...visualSettings,
                              shuffleSeed: (visualSettings.shuffleSeed || 0) + 1,
                              variations: {}
                            };
                            setVisualSettings(next);
                            saveFolderVisualSettings(next);
                          }}
                          title={lang === 'en' ? 'Reshuffle texture & color arrangement' : 'テクスチャー・色分けの配置をシャッフル'}
                          style={{ width: '28px', padding: 0, fontWeight: 700 }}
                        >
                          ↻
                        </button>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="explorer-cover-dock-sep" aria-hidden="true" />
                  <span className="explorer-cover-dock-note">
                    {visualSettings.style === 'illustration'
                      ? (lang === 'en'
                          ? 'Auto SVG artwork matched to folder names (customize per folder via card buttons)'
                          : 'カテゴリー名に応じたSVGイラストを自動表示（各カード右上から個別切替可）')
                      : (lang === 'en'
                          ? 'Auto HD photos matched to folder names (customize per folder via card buttons)'
                          : 'カテゴリー名に応じた高精細フォトを自動表示（各カード右上から個別切替可）')}
                  </span>
                </>
              )}

              {visualSettings.layout === 'card-bg' && (
                <>
                  <span className="explorer-cover-dock-sep" aria-hidden="true" />
                  <div
                    className="explorer-cover-dock-group"
                    title={lang === 'en'
                      ? 'White veil opacity over Full Card Background (0% = vivid 100% image, higher = whiter veil)'
                      : 'カード全体の白ベール濃度（0%: 背景そのまま100% / 上げるほど白ベールが濃くなります）'}
                    style={{ gap: '6px' }}
                  >
                    <span style={{ fontSize: '10.5px', fontWeight: 700, opacity: 0.8, whiteSpace: 'nowrap' }}>
                      {lang === 'en' ? 'Veil' : '白ベール'}
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="0.95"
                      step="0.05"
                      value={visualSettings.cardBgVeilOpacity ?? 0}
                      onChange={(e) => {
                        const next = { ...visualSettings, cardBgVeilOpacity: parseFloat(e.target.value) };
                        setVisualSettings(next);
                        saveFolderVisualSettings(next);
                      }}
                      style={{ width: '70px', cursor: 'pointer', accentColor: 'var(--sb-accent, #3b82f6)' }}
                    />
                    <span style={{ fontSize: '10.5px', fontWeight: 700, fontFamily: 'var(--font-mono, monospace)', minWidth: '30px', textAlign: 'right' }}>
                      {Math.round((visualSettings.cardBgVeilOpacity ?? 0) * 100)}%
                    </span>
                  </div>
                  <span className="explorer-cover-dock-sep" aria-hidden="true" />
                  <div
                    className="explorer-cover-dock-group"
                    title={lang === 'en'
                      ? 'Icon & button background opacity (0% = transparent, 100% = solid opaque)'
                      : 'アイコン・件数・ボタンの背景不透明度（0%: 透明 / 100%: 不透明）'}
                    style={{ gap: '6px' }}
                  >
                    <span style={{ fontSize: '10.5px', fontWeight: 700, opacity: 0.8, whiteSpace: 'nowrap' }}>
                      {lang === 'en' ? 'Icon BG' : 'アイコン背景'}
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={visualSettings.cardBgIconOpacity ?? 0.7}
                      onChange={(e) => {
                        const next = { ...visualSettings, cardBgIconOpacity: parseFloat(e.target.value) };
                        setVisualSettings(next);
                        saveFolderVisualSettings(next);
                      }}
                      style={{ width: '70px', cursor: 'pointer', accentColor: 'var(--sb-accent, #3b82f6)' }}
                    />
                    <span style={{ fontSize: '10.5px', fontWeight: 700, fontFamily: 'var(--font-mono, monospace)', minWidth: '34px', textAlign: 'right' }}>
                      {Math.round((visualSettings.cardBgIconOpacity ?? 0.7) * 100)}%
                    </span>
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </div>

      {/* 03+04. 枠固定(280px等)時は2ペイン独立スクロール、全表示時は統合スクロール */}
      <div
        className={shouldPinSubDirs ? 'explorer-split-body' : 'explorer-scroll-area is-unified-scroll'}
        ref={shouldPinSubDirs ? undefined : scrollAreaRef}
        onScroll={shouldPinSubDirs ? undefined : handleScrollArea}
      >
        {/* 03. コントロールブロック（サブディレクトリバー ＆ ファイル一覧操作メニューバー） */}
        <div className={shouldPinSubDirs ? 'explorer-pinned-control-header' : 'explorer-unpinned-control-header'}>
          {/* サブディレクトリ群の固定バー ＆ 展開時アコーディオン */}
          {subCategories.length > 0 && (
          <div className={`explorer-subdirs-pinned-bar ${isSubDirsCollapsed ? 'is-collapsed' : 'is-expanded'}`}>
            <div 
              className="explorer-section-title explorer-subdirs-header"
              onClick={toggleSubDirsCollapsed}
              role="button"
              tabIndex={0}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSubDirsCollapsed(); } }}
              title={isSubDirsCollapsed ? (lang === 'en' ? 'Click to expand folders' : 'クリックしてフォルダーを展開') : (lang === 'en' ? 'Click to collapse folders' : 'クリックしてフォルダーを折りたたむ')}
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', userSelect: 'none' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="section-icon">📁</span>
                <span>SUB-DIRECTORIES ({subCategories.length})</span>
                {sortMode === 'custom' && (
                  <span 
                    style={{ 
                      fontSize: '9.5px', 
                      padding: '1px 6px', 
                      background: 'rgba(59, 130, 246, 0.12)', 
                      color: 'var(--sb-accent, #3b82f6)', 
                      border: '1px solid rgba(59, 130, 246, 0.3)', 
                      borderRadius: '0px', 
                      fontWeight: 700,
                      letterSpacing: '0.4px'
                    }}
                    title={lang === 'en' ? 'Custom ordering is active' : '手動で設定したカスタム並び順が適用されています'}
                  >
                    {lang === 'en' ? 'CUSTOM ORDER' : 'カスタム順'}
                  </span>
                )}
                {parentAnchorHex && getActiveColorConfig(visualSettings).deriveSubGradient && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '9.5px',
                      padding: '1px 6px',
                      border: '1px solid var(--card-border, rgba(120, 120, 120, 0.35))',
                      fontWeight: 700
                    }}
                    title={lang === 'en' ? `Derived gradient anchored on parent color ${parentAnchorHex}` : `親カテゴリーの色 (${parentAnchorHex}) から派生したグラデーションを適用中`}
                  >
                    <span style={{ width: '8px', height: '8px', backgroundColor: parentAnchorHex, display: 'inline-block', border: '1px solid rgba(255,255,255,0.4)' }} />
                    <span>{lang === 'en' ? 'DERIVED' : '派生グラデーション'}</span>
                  </span>
                )}
              </div>

              {/* 右側: 表示切替(カード/リスト) ＆ 選択モード ＆ 上下幅調整 ＆ 折りたたみトグルボタン */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {!isSubDirsCollapsed && (
                  <>
                    {subDirsLayoutMode === 'list' && (
                      <div
                        className="explorer-layout-group explorer-subdirs-cols-group"
                        onClick={(e) => e.stopPropagation()}
                        title={lang === 'en' ? 'List columns (1 / 2 / 3)' : 'リスト列数の切り替え（1列 / 2列 / 3列）'}
                        style={{ height: '22px' }}
                      >
                        {([1, 2, 3] as const).map(cols => (
                          <button
                            key={cols}
                            type="button"
                            className={`explorer-layout-btn ${subDirsListCols === cols ? 'active' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSetSubDirsListCols(cols);
                            }}
                            title={lang === 'en' ? `${cols} column${cols > 1 ? 's' : ''}` : `${cols}列表示`}
                            style={{ fontSize: '10px', padding: '0 6px' }}
                          >
                            <span>{lang === 'en' ? `${cols}C` : `${cols}列`}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {visualSettings.enabled && (
                      <div
                        className="explorer-layout-group explorer-subdirs-cover-layout-group"
                        onClick={(e) => e.stopPropagation()}
                        title={lang === 'en' ? 'Switch cover placement (Top Banner / Full Card Background)' : 'カバー表示形式を切り替え（上部バナー型 / カード全面背景）'}
                        style={{ height: '22px' }}
                      >
                        <button
                          type="button"
                          className={`explorer-layout-btn ${visualSettings.layout === 'banner' ? 'active' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = { ...visualSettings, layout: 'banner' as const };
                            setVisualSettings(next);
                            saveFolderVisualSettings(next);
                          }}
                          title={lang === 'en' ? 'Top Banner (Mini view uses left strip)' : '上部バナー型（ミニ時は左帯カバー）'}
                          style={{ fontSize: '10.5px', padding: '0 7px' }}
                        >
                          <span>▬</span>
                          <span>{lang === 'en' ? 'Banner' : 'バナー型'}</span>
                        </button>
                        <button
                          type="button"
                          className={`explorer-layout-btn ${visualSettings.layout === 'card-bg' ? 'active' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = { ...visualSettings, layout: 'card-bg' as const };
                            setVisualSettings(next);
                            saveFolderVisualSettings(next);
                          }}
                          title={lang === 'en' ? 'Full Card Background' : 'カード全面背景'}
                          style={{ fontSize: '10.5px', padding: '0 7px' }}
                        >
                          <span>▣</span>
                          <span>{lang === 'en' ? 'Full BG' : '全面背景'}</span>
                        </button>
                      </div>
                    )}

                    <div
                      className="explorer-layout-group explorer-subdirs-layout-group"
                      onClick={(e) => e.stopPropagation()}
                      title={lang === 'en' ? 'Switch folder layout (Card / Mini / List)' : 'フォルダー表示形式を切り替え（カード / ミニ / リスト）'}
                      style={{ height: '22px' }}
                    >
                      <button
                        type="button"
                        className={`explorer-layout-btn ${subDirsLayoutMode === 'card' ? 'active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetSubDirsLayoutMode('card');
                        }}
                        title={lang === 'en' ? 'Card grid view' : 'カード型グリッド表示'}
                        style={{ fontSize: '10.5px', padding: '0 7px' }}
                      >
                        <span>⊞</span>
                        <span>{lang === 'en' ? 'Card' : 'カード'}</span>
                      </button>
                      <button
                        type="button"
                        className={`explorer-layout-btn ${subDirsLayoutMode === 'mini' ? 'active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetSubDirsLayoutMode('mini');
                        }}
                        title={lang === 'en' ? 'Mini compact card view' : 'ミニカード表示（省スペース・多列）'}
                        style={{ fontSize: '10.5px', padding: '0 7px' }}
                      >
                        <span>◧</span>
                        <span>{lang === 'en' ? 'Mini' : 'ミニ'}</span>
                      </button>
                      <button
                        type="button"
                        className={`explorer-layout-btn ${subDirsLayoutMode === 'list' ? 'active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetSubDirsLayoutMode('list');
                        }}
                        title={lang === 'en' ? 'List view (1-3 columns)' : 'リスト表示（1〜3列切替対応）'}
                        style={{ fontSize: '10.5px', padding: '0 7px' }}
                      >
                        <span>☰</span>
                        <span>{lang === 'en' ? 'List' : 'リスト'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFolderSelectMode();
                      }}
                      title={isFolderSelectMode ? (lang === 'en' ? 'Exit folder selection mode' : 'フォルダー選択モードを終了') : (lang === 'en' ? 'Select multiple folders for bulk moving or actions' : '複数のフォルダーを選択して一括移動・操作')}
                      style={{
                        background: isFolderSelectMode ? 'var(--sb-accent, #3b82f6)' : (selectedFolderPaths.size > 0 ? 'rgba(59, 130, 246, 0.15)' : 'transparent'),
                        border: isFolderSelectMode ? '1px solid var(--sb-accent, #3b82f6)' : '1px solid var(--card-border, rgba(120, 120, 120, 0.3))',
                        color: isFolderSelectMode ? '#ffffff' : 'inherit',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '0px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        userSelect: 'none',
                        lineHeight: '16px'
                      }}
                    >
                      <span style={{ fontSize: '11px', fontWeight: 'bold' }}>{isFolderSelectMode ? '✕' : '☑'}</span>
                      <span>{isFolderSelectMode ? (lang === 'en' ? 'Exit' : '終了') : (lang === 'en' ? 'Select' : '選択')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleSubDirsCompact}
                      title={
                        subDirsCustomHeight !== null
                          ? (lang === 'en' ? 'Currently constrained. Click to show all folders without scroll' : '現在枠固定中。クリックで全フォルダーをそのまま全表示')
                          : (lang === 'en' ? 'Currently full view. Click to constrain height (compact)' : '現在全表示中。クリックで枠固定（コンパクト表示）')
                      }
                      style={{
                        background: subDirsCustomHeight !== null ? 'rgba(217, 84, 48, 0.12)' : 'transparent',
                        border: subDirsCustomHeight !== null ? '1px solid #D95430' : '1px solid var(--card-border, rgba(120, 120, 120, 0.3))',
                        color: subDirsCustomHeight !== null ? '#D95430' : 'inherit',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '0px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        userSelect: 'none',
                        lineHeight: '16px'
                      }}
                    >
                      <span>↕</span>
                      <span>{subDirsCustomHeight !== null ? (lang === 'en' ? `${subDirsCustomHeight}px` : `${subDirsCustomHeight}px`) : (lang === 'en' ? 'FULL' : '全表示')}</span>
                    </button>
                  </>
                )}

                <span 
                  className="explorer-subdirs-toggle-badge"
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '0px',
                    letterSpacing: '0.4px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.12s ease'
                  }}
                >
                  <span style={{ fontSize: '10px' }}>{isSubDirsCollapsed ? '▼' : '▲'}</span>
                  <span>{isSubDirsCollapsed ? (lang === 'en' ? 'Expand Folders' : 'フォルダー展開') : (lang === 'en' ? 'Collapse' : '折りたたむ')}</span>
                </span>
              </div>
            </div>

            {!isSubDirsCollapsed && (
              <>
                {/* 複数フォルダー一括操作バー */}
                {(isFolderSelectMode || selectedFolderPaths.size > 0) && (
                  <div 
                    className="explorer-subdirs-bulk-bar"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 14px',
                      background: 'var(--card-bg, #ffffff)',
                      borderBottom: '1px solid var(--card-border, rgba(120, 120, 120, 0.2))',
                      borderTop: '1px solid var(--card-border, rgba(120, 120, 120, 0.15))',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div className="explorer-bulk-toolbar" style={{ margin: 0 }}>
                      {/* 選択モード終了 */}
                      <button
                        type="button"
                        className="explorer-bulk-tool-btn select-mode active"
                        onClick={handleToggleFolderSelectMode}
                        title={lang === 'en' ? 'Exit folder selection' : 'フォルダー選択モードを終了'}
                      >
                        <span style={{ fontSize: '11px', fontWeight: 'bold' }}>✕</span>
                        <span>{lang === 'en' ? 'Exit' : '終了'}</span>
                      </button>

                      {/* 全選択 / 全解除 */}
                      <button
                        type="button"
                        className={`explorer-bulk-tool-btn select-all ${selectedFolderPaths.size === subCategories.length && subCategories.length > 0 ? 'active' : ''}`}
                        onClick={selectedFolderPaths.size === subCategories.length ? handleClearFolderSelection : handleSelectAllFolders}
                        title={selectedFolderPaths.size === subCategories.length ? (lang === 'en' ? 'Deselect all folders' : 'フォルダー全解除') : (lang === 'en' ? 'Select all folders' : 'すべてのフォルダーを選択')}
                      >
                        <div className={`explorer-mini-checkbox ${selectedFolderPaths.size === subCategories.length ? 'checked' : (selectedFolderPaths.size > 0 ? 'indeterminate' : '')}`}>
                          {selectedFolderPaths.size === subCategories.length && subCategories.length > 0 && (
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="mini-check-svg">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                          {selectedFolderPaths.size > 0 && selectedFolderPaths.size < subCategories.length && <div className="mini-indeterminate-bar" />}
                        </div>
                        <span>{selectedFolderPaths.size === subCategories.length ? (lang === 'en' ? 'Deselect All' : '全解除') : (lang === 'en' ? 'Select All' : '全選択')}</span>
                      </button>

                      {/* 選択件数カウンター */}
                      <span className={`explorer-bulk-count-badge ${selectedFolderPaths.size > 0 ? 'highlight' : ''}`}>
                        {selectedFolderPaths.size} {lang === 'en' ? 'selected' : '件選択中'}
                      </span>

                      {/* 複数選択フォルダー並び順移動ボタン群（最上・上へ・下へ・最下） */}
                      <div className="explorer-reorder-group" title={lang === 'en' ? 'Reorder selected folders' : '選択したフォルダーの並び順を移動'}>
                        <button
                          type="button"
                          className="explorer-reorder-btn"
                          disabled={selectedFolderPaths.size === 0}
                          onClick={() => handleReorderFolders('top')}
                          title={
                            selectedFolderPaths.size > 0
                              ? (lang === 'en' ? 'Move selected folders to top' : '選択したフォルダーを一番上（先頭）へ移動')
                              : (lang === 'en' ? 'Select folders to reorder' : '並び替えるフォルダーを選択してください')
                          }
                        >
                          <span style={{ fontSize: '12px', lineHeight: 1 }}>⤒</span>
                          <span>{lang === 'en' ? 'Top' : '最上'}</span>
                        </button>
                        <button
                          type="button"
                          className="explorer-reorder-btn"
                          disabled={selectedFolderPaths.size === 0}
                          onClick={() => handleReorderFolders('up')}
                          title={
                            selectedFolderPaths.size > 0
                              ? (lang === 'en' ? 'Move selected folders up' : '選択したフォルダーを1つ上（前）へ移動')
                              : (lang === 'en' ? 'Select folders to reorder' : '並び替えるフォルダーを選択してください')
                          }
                        >
                          <span style={{ fontSize: '12px', lineHeight: 1 }}>↑</span>
                          <span>{lang === 'en' ? 'Up' : '上へ'}</span>
                        </button>
                        <button
                          type="button"
                          className="explorer-reorder-btn"
                          disabled={selectedFolderPaths.size === 0}
                          onClick={() => handleReorderFolders('down')}
                          title={
                            selectedFolderPaths.size > 0
                              ? (lang === 'en' ? 'Move selected folders down' : '選択したフォルダーを1つ下（後）へ移動')
                              : (lang === 'en' ? 'Select folders to reorder' : '並び替えるフォルダーを選択してください')
                          }
                        >
                          <span style={{ fontSize: '12px', lineHeight: 1 }}>↓</span>
                          <span>{lang === 'en' ? 'Down' : '下へ'}</span>
                        </button>
                        <button
                          type="button"
                          className="explorer-reorder-btn"
                          disabled={selectedFolderPaths.size === 0}
                          onClick={() => handleReorderFolders('bottom')}
                          title={
                            selectedFolderPaths.size > 0
                              ? (lang === 'en' ? 'Move selected folders to bottom' : '選択したフォルダーを一番下（末尾）へ移動')
                              : (lang === 'en' ? 'Select folders to reorder' : '並び替えるフォルダーを選択してください')
                          }
                        >
                          <span style={{ fontSize: '12px', lineHeight: 1 }}>⤓</span>
                          <span>{lang === 'en' ? 'Bottom' : '最下'}</span>
                        </button>
                      </div>

                      {/* 一括移動ボタン（複数フォルダーの階層移動モーダルを開く） */}
                      <button
                        type="button"
                        className={`explorer-bulk-tool-btn move ${selectedFolderPaths.size > 0 ? 'has-selection' : ''}`}
                        disabled={selectedFolderPaths.size === 0}
                        onClick={handleBulkMoveSelectedFolders}
                        title={lang === 'en' ? 'Move selected folders to another parent or root' : '選択したフォルダーを別の親フォルダーまたはルートへ一括階層移動'}
                        style={selectedFolderPaths.size > 0 ? { background: '#2563eb', color: '#ffffff', borderColor: '#1d4ed8' } : undefined}
                      >
                        <MoveIcon />
                        <span>{lang === 'en' ? 'Move Selected...' : '一括移動...'}</span>
                      </button>

                      {/* 00_ 一括切替（最上位階層のみ） */}
                      {!explorerCategory && (
                        <button
                          type="button"
                          className="explorer-bulk-tool-btn"
                          disabled={selectedFolderPaths.size === 0}
                          onClick={handleBulkTogglePrefix00}
                          title={lang === 'en' ? 'Toggle "00_" prefix on selected folders' : '選択したフォルダーの先頭「00_」を一括付与/解除'}
                        >
                          <span>00_ 一括切替</span>
                        </button>
                      )}

                      {/* 一括削除ボタン */}
                      <button
                        type="button"
                        className="explorer-bulk-tool-btn delete"
                        disabled={selectedFolderPaths.size === 0}
                        onClick={handleBulkDeleteSelectedFolders}
                        title={lang === 'en' ? 'Delete selected folders' : '選択したフォルダーを一括削除'}
                      >
                        <DeleteIcon />
                        <span>{lang === 'en' ? 'Delete Folders' : '一括削除'}</span>
                      </button>
                    </div>
                  </div>
                )}
                <div 
                  ref={subDirsAccordionRef}
                  className={`explorer-subdirs-accordion-scroll ${subDirsCustomHeight !== null ? 'is-custom-height' : ''}`}
                  style={subDirsCustomHeight !== null ? { maxHeight: `${subDirsCustomHeight}px` } : undefined}
                >
                {subDirsLayoutMode === 'list' ? (
                  <div className={`explorer-folders-list cols-${subDirsListCols}`}>
                    {subCategories.map((cat, catIdx) => {
                      const isCoverOn = visualSettings.enabled;
                      const coverData = isCoverOn ? (subCategoryCoverMap[cat.name] || getFolderCoverData(cat.shortName, cat.name, visualSettings, catIdx)) : null;
                      const isCardDragging = draggingCardPath === cat.name;
                      const isFolderDropTarget = dragOverFolder === cat.name;
                      const isBeingDragged = draggedFolder === cat.name;
                      const dropPosClass = isFolderDropTarget
                        ? (dragOverPosition === 'before'
                            ? 'folder-drag-over-before'
                            : dragOverPosition === 'after'
                            ? 'folder-drag-over-after'
                            : 'folder-drag-over')
                        : '';

                      return (
                        <div
                          key={cat.name}
                          className={`folder-list-row ${dropPosClass} ${isBeingDragged ? 'folder-dragging' : ''} ${selectedFolderPaths.has(cat.name) ? 'folder-selected' : ''}`}
                          onClick={() => {
                            if (isFolderSelectMode) {
                              toggleFolderSelection(cat.name);
                            } else {
                              openExplorer(cat.name);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              if (isFolderSelectMode) {
                                toggleFolderSelection(cat.name);
                              } else {
                                openExplorer(cat.name);
                              }
                            }
                          }}
                          draggable={true}
                          onDragStart={(e) => {
                            setDraggedFolder(cat.name);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/folder-name', cat.name);
                          }}
                          onDragEnd={() => {
                            setDraggedFolder(null);
                            setDragOverFolder(null);
                            setDragOverPosition(null);
                          }}
                          onDragOver={(e) => {
                            if (draggedFolder && draggedFolder !== cat.name) {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              const rect = e.currentTarget.getBoundingClientRect();
                              const pos: 'before' | 'after' = subDirsListCols > 1
                                ? (e.clientX > rect.left + rect.width / 2 ? 'after' : 'before')
                                : (e.clientY > rect.top + rect.height / 2 ? 'after' : 'before');
                              if (dragOverFolder !== cat.name) setDragOverFolder(cat.name);
                              if (dragOverPosition !== pos) setDragOverPosition(pos);
                            } else if (e.dataTransfer.types.includes('Files')) {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingCardPath(cat.name);
                            }
                          }}
                          onDragEnter={(e) => {
                            if (draggedFolder && draggedFolder !== cat.name) {
                              e.preventDefault();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const pos: 'before' | 'after' = subDirsListCols > 1
                                ? (e.clientX > rect.left + rect.width / 2 ? 'after' : 'before')
                                : (e.clientY > rect.top + rect.height / 2 ? 'after' : 'before');
                              setDragOverFolder(cat.name);
                              setDragOverPosition(pos);
                            } else if (e.dataTransfer.types.includes('Files')) {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingCardPath(cat.name);
                            }
                          }}
                          onDragLeave={(e) => {
                            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                            if (dragOverFolder === cat.name) {
                              setDragOverFolder(null);
                              setDragOverPosition(null);
                            }
                            if (draggingCardPath === cat.name) {
                              setDraggingCardPath(null);
                            }
                          }}
                          onDrop={async (e) => {
                            if (draggedFolder) {
                              e.preventDefault();
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const pos: 'before' | 'after' = subDirsListCols > 1
                                ? (e.clientX > rect.left + rect.width / 2 ? 'after' : 'before')
                                : (e.clientY > rect.top + rect.height / 2 ? 'after' : 'before');
                              handleFolderDrop(cat.name, pos);
                              return;
                            }
                            e.preventDefault();
                            e.stopPropagation();
                            setDraggingCardPath(null);
                            const file = e.dataTransfer.files?.[0];
                            if (file) {
                              try {
                                const dataUri = await readFileAsDataUrl(file);
                                const nextCovers = { ...(visualSettings.customCovers || {}) };
                                nextCovers[cat.name] = dataUri;
                                nextCovers[cat.shortName] = dataUri;
                                const nextVariations = { ...(visualSettings.variations || {}) };
                                nextVariations[cat.name] = 0;
                                nextVariations[cat.shortName] = 0;
                                const nextSettings = { ...visualSettings, customCovers: nextCovers, variations: nextVariations };
                                setVisualSettings(nextSettings);
                                saveFolderVisualSettings(nextSettings);
                              } catch (err) {
                                console.error('Folder row drop failed:', err);
                              }
                            }
                          }}
                          style={isCardDragging ? { outline: '2px dashed var(--sb-accent, #3b82f6)', outlineOffset: '-2px' } : undefined}
                        >
                          <div className="folder-list-left">
                            <div
                              className="folder-card-checkbox-wrap"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFolderSelection(cat.name);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                userSelect: 'none'
                              }}
                              title={selectedFolderPaths.has(cat.name) ? (lang === 'en' ? 'Deselect folder' : 'フォルダーの選択を解除') : (lang === 'en' ? 'Select folder' : 'フォルダーを選択')}
                            >
                              <input
                                type="checkbox"
                                checked={selectedFolderPaths.has(cat.name)}
                                onChange={() => {}}
                                style={{
                                  cursor: 'pointer',
                                  width: '13px',
                                  height: '13px',
                                  margin: 0,
                                  accentColor: 'var(--sb-accent, #3b82f6)'
                                }}
                              />
                            </div>

                            <div
                              className="folder-grip-handle folder-list-grip"
                              draggable={true}
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDraggedFolder(cat.name);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/folder-name', cat.name);
                              }}
                              title={lang === 'en' ? 'Drag to reorder folder' : 'ドラッグしてフォルダーの並び順を入れ替え'}
                            >
                              ⠿
                            </div>

                            {isCoverOn && coverData ? (
                              <div
                                className="folder-list-cover-thumb"
                                style={{
                                  isolation: 'isolate',
                                  backgroundColor: '#18181b'
                                }}
                              >
                                {renderCoverMediaLayers(
                                  coverData.backgroundUrl,
                                  coverData.fallbackSvgDataUri,
                                  coverData.backgroundPosition,
                                  coverData.desaturate,
                                  coverData.tintColor,
                                  coverData.blendMode,
                                  coverData.isCustom
                                )}
                              </div>
                            ) : (
                              <div className="folder-list-icon-wrap">
                                <FolderIcon size={17} />
                              </div>
                            )}

                            <div className="folder-list-name" title={cat.displayShortName}>
                              {cat.displayShortName}
                            </div>
                          </div>

                          <div className="folder-list-right">
                            <span className="folder-list-subinfo">
                              {cat.childFolderCount > 0
                                ? (lang === 'en' ? `📁 ${cat.childFolderCount} sub` : `📁 ${cat.childFolderCount} サブ`)
                                : (lang === 'en' ? '📁 Direct' : '📁 単一階層')}
                            </span>

                            <div className="folder-card-count folder-list-count" title={`${cat.totalCount} files`}>
                              {cat.totalCount}
                            </div>

                            <div className="folder-card-actions">
                              {isCoverOn && (
                                <button
                                  type="button"
                                  className="folder-card-rename-btn"
                                  title={lang === 'en' ? 'Customize cover' : 'カバー画像・図絵を設定'}
                                  style={{ width: 'auto', padding: '0 5px', fontSize: '10px' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCoverModalTarget({ path: cat.name, name: cat.shortName });
                                    setCoverInputUrl(visualSettings.customCovers?.[cat.name] || visualSettings.customCovers?.[cat.shortName] || '');
                                  }}
                                >
                                  🖼️
                                </button>
                              )}

                              {!explorerCategory && (
                                <button
                                  type="button"
                                  className="folder-card-prefix-btn folder-prefix-00-btn"
                                  title={
                                    cat.shortName.startsWith('00_')
                                      ? (lang === 'en' ? 'Remove "00_" prefix' : '「00_」を解除')
                                      : (lang === 'en' ? 'Add "00_" prefix' : '「00_」を先頭に付与')
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTogglePrefix00(cat.name, cat.handle);
                                  }}
                                >
                                  {cat.shortName.startsWith('00_') ? '00_✓' : '+00_'}
                                </button>
                              )}
                              <button
                                type="button"
                                className="folder-card-rename-btn"
                                title={lang === 'en' ? 'Rename this folder' : 'フォルダー名を変更'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenRenameFolderModal(cat.name, cat.handle);
                                }}
                              >
                                <EditIcon />
                              </button>
                              <button
                                type="button"
                                className="folder-card-rename-btn"
                                title={lang === 'en' ? 'Move this folder to another location' : 'このフォルダーを別の場所へ移動'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openMoveFolderDialog(cat.name);
                                }}
                              >
                                <MoveIcon />
                              </button>
                              <button
                                type="button"
                                className="folder-card-delete-btn"
                                title={lang === 'en' ? 'Delete this folder' : 'フォルダーを削除'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteFolder(cat.name, cat.handle);
                                }}
                              >
                                <DeleteIcon />
                              </button>
                              <span
                                className="folder-card-open-arrow"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openExplorer(cat.name);
                                }}
                              >
                                {lang === 'en' ? 'Open ➔' : '開く ➔'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : subDirsLayoutMode === 'mini' ? (
                  <div
                    className="explorer-folders-grid is-mini"
                    style={visualSettings.enabled && visualSettings.layout === 'card-bg'
                      ? ({
                          '--card-bg-veil': String(visualSettings.cardBgVeilOpacity ?? 0),
                          '--card-bg-icon-opacity': String(visualSettings.cardBgIconOpacity ?? 0.7)
                        } as React.CSSProperties)
                      : undefined}
                  >
                    {subCategories.map((cat, catIdx) => {
                      const isCoverOn = visualSettings.enabled;
                      const isCardBg = isCoverOn && visualSettings.layout === 'card-bg';
                      const isStripCover = isCoverOn && !isCardBg;
                      const coverData = isCoverOn ? (subCategoryCoverMap[cat.name] || getFolderCoverData(cat.shortName, cat.name, visualSettings, catIdx)) : null;
                      const isCardDragging = draggingCardPath === cat.name;
                      const isFolderDropTarget = dragOverFolder === cat.name;
                      const isBeingDragged = draggedFolder === cat.name;

                      return (
                        <div
                          key={cat.name}
                          className={`folder-card is-mini ${isStripCover ? 'with-mini-cover' : ''} ${isCardBg ? 'with-cover-bg' : ''} ${isFolderDropTarget ? 'folder-drag-over' : ''} ${isBeingDragged ? 'folder-dragging' : ''} ${selectedFolderPaths.has(cat.name) ? 'folder-selected' : ''}`}
                          onClick={() => {
                            if (isFolderSelectMode) {
                              toggleFolderSelection(cat.name);
                            } else {
                              openExplorer(cat.name);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              if (isFolderSelectMode) {
                                toggleFolderSelection(cat.name);
                              } else {
                                openExplorer(cat.name);
                              }
                            }
                          }}
                          draggable={true}
                          onDragStart={(e) => {
                            setDraggedFolder(cat.name);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/folder-name', cat.name);
                          }}
                          onDragEnd={() => {
                            setDraggedFolder(null);
                            setDragOverFolder(null);
                          }}
                          onDragOver={(e) => {
                            if (draggedFolder && draggedFolder !== cat.name) {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              setDragOverFolder(cat.name);
                            } else if (e.dataTransfer.types.includes('Files')) {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingCardPath(cat.name);
                            }
                          }}
                          onDragEnter={(e) => {
                            if (draggedFolder && draggedFolder !== cat.name) {
                              e.preventDefault();
                              setDragOverFolder(cat.name);
                            } else if (e.dataTransfer.types.includes('Files')) {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingCardPath(cat.name);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverFolder === cat.name) {
                              setDragOverFolder(null);
                            }
                            if (draggingCardPath === cat.name) {
                              setDraggingCardPath(null);
                            }
                          }}
                          onDrop={async (e) => {
                            if (draggedFolder) {
                              e.preventDefault();
                              e.stopPropagation();
                              handleFolderDrop(cat.name);
                              return;
                            }
                            e.preventDefault();
                            e.stopPropagation();
                            setDraggingCardPath(null);
                            const file = e.dataTransfer.files?.[0];
                            if (file) {
                              try {
                                const dataUri = await readFileAsDataUrl(file);
                                const nextCovers = { ...(visualSettings.customCovers || {}) };
                                nextCovers[cat.name] = dataUri;
                                nextCovers[cat.shortName] = dataUri;
                                const nextVariations = { ...(visualSettings.variations || {}) };
                                nextVariations[cat.name] = 0;
                                nextVariations[cat.shortName] = 0;
                                const nextSettings = { ...visualSettings, customCovers: nextCovers, variations: nextVariations };
                                setVisualSettings(nextSettings);
                                saveFolderVisualSettings(nextSettings);
                              } catch (err) {
                                console.error('Folder mini card drop failed:', err);
                              }
                            }
                          }}
                          style={isCardDragging ? { outline: '2px dashed var(--sb-accent, #3b82f6)', outlineOffset: '-2px' } : undefined}
                        >
                          {/* 全面背景型カバー */}
                          {isCardBg && coverData && (
                            <>
                              <div
                                className="folder-card-full-bg-layer"
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  zIndex: 0,
                                  isolation: 'isolate',
                                  overflow: 'hidden',
                                  backgroundColor: '#18181b',
                                  opacity: visualSettings.opacity ?? 1.0,
                                  filter: `brightness(${visualSettings.brightness ?? 1.05}) contrast(1.06)`
                                }}
                              >
                                {renderCoverMediaLayers(
                                  coverData.backgroundUrl,
                                  coverData.fallbackSvgDataUri,
                                  coverData.backgroundPosition,
                                  coverData.desaturate,
                                  coverData.tintColor,
                                  coverData.blendMode,
                                  coverData.isCustom
                                )}
                              </div>
                              <div className="folder-card-full-bg-overlay" />
                            </>
                          )}

                          {/* 左端スリムカバー帯（上部バナー型の省スペース版） */}
                          {isStripCover && coverData && (
                            <div
                              className="folder-mini-cover-strip"
                              style={{
                                isolation: 'isolate',
                                overflow: 'hidden',
                                backgroundColor: '#18181b',
                                opacity: visualSettings.opacity ?? 1.0,
                                filter: `brightness(${visualSettings.brightness ?? 1.05}) contrast(1.06)`
                              }}
                            >
                              {renderCoverMediaLayers(
                                coverData.backgroundUrl,
                                coverData.fallbackSvgDataUri,
                                coverData.backgroundPosition,
                                coverData.desaturate,
                                coverData.tintColor,
                                coverData.blendMode,
                                coverData.isCustom
                              )}
                            </div>
                          )}

                          <div className="folder-mini-main">
                            <div
                              className="folder-card-checkbox-wrap"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFolderSelection(cat.name);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                userSelect: 'none',
                                flexShrink: 0
                              }}
                              title={selectedFolderPaths.has(cat.name) ? (lang === 'en' ? 'Deselect folder' : 'フォルダーの選択を解除') : (lang === 'en' ? 'Select folder' : 'フォルダーを選択')}
                            >
                              <input
                                type="checkbox"
                                checked={selectedFolderPaths.has(cat.name)}
                                onChange={() => {}}
                                style={{
                                  cursor: 'pointer',
                                  width: '12px',
                                  height: '12px',
                                  margin: 0,
                                  accentColor: 'var(--sb-accent, #3b82f6)'
                                }}
                              />
                            </div>

                            <div
                              className="folder-grip-handle folder-mini-grip"
                              draggable={true}
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDraggedFolder(cat.name);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/folder-name', cat.name);
                              }}
                              title={lang === 'en' ? 'Drag to reorder folder' : 'ドラッグしてフォルダーの並び順を入れ替え'}
                            >
                              ⠿
                            </div>

                            {!isStripCover && (
                              <div className="folder-mini-icon-wrap">
                                <FolderIcon size={15} />
                              </div>
                            )}

                            <div className="folder-mini-text">
                              <div className="folder-mini-name" title={cat.displayShortName}>
                                {cat.displayShortName}
                              </div>
                              <div className="folder-mini-subinfo">
                                {cat.childFolderCount > 0
                                  ? (lang === 'en' ? `${cat.childFolderCount} sub` : `${cat.childFolderCount} サブ`)
                                  : (lang === 'en' ? 'Direct' : '単一階層')}
                              </div>
                            </div>

                            <div className="folder-card-count folder-mini-count" title={`${cat.totalCount} files`}>
                              {cat.totalCount}
                            </div>
                          </div>

                          {/* ホバー時操作バー（省スペース維持のためホバーで出現） */}
                          <div className="folder-mini-actions" onClick={(e) => e.stopPropagation()}>
                            {isCoverOn && (
                              <>
                                <button
                                  type="button"
                                  className="folder-card-rename-btn"
                                  title={lang === 'en' ? 'Next cover candidate' : 'カバー画像を順送り'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const next = shuffleFolderCover(cat.name, cat.shortName, visualSettings);
                                    setVisualSettings(next);
                                  }}
                                >
                                  <ShuffleIcon size={11} />
                                </button>
                                <button
                                  type="button"
                                  className="folder-card-rename-btn"
                                  title={lang === 'en' ? 'Customize cover' : 'カバー画像・図絵を設定'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCoverModalTarget({ path: cat.name, name: cat.shortName });
                                    setCoverInputUrl(visualSettings.customCovers?.[cat.name] || visualSettings.customCovers?.[cat.shortName] || '');
                                  }}
                                >
                                  <UploadIcon size={11} />
                                </button>
                              </>
                            )}
                            {!explorerCategory && (
                              <button
                                type="button"
                                className="folder-card-prefix-btn"
                                title={
                                  cat.shortName.startsWith('00_')
                                    ? (lang === 'en' ? 'Remove "00_" prefix' : '「00_」を解除')
                                    : (lang === 'en' ? 'Add "00_" prefix' : '「00_」を先頭に付与')
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTogglePrefix00(cat.name, cat.handle);
                                }}
                              >
                                {cat.shortName.startsWith('00_') ? '00_✓' : '+00_'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="folder-card-rename-btn"
                              title={lang === 'en' ? 'Rename this folder' : 'フォルダー名を変更'}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenRenameFolderModal(cat.name, cat.handle);
                              }}
                            >
                              <EditIcon />
                            </button>
                            <button
                              type="button"
                              className="folder-card-rename-btn"
                              title={lang === 'en' ? 'Move this folder to another location' : 'このフォルダーを別の場所へ移動'}
                              onClick={(e) => {
                                e.stopPropagation();
                                openMoveFolderDialog(cat.name);
                              }}
                            >
                              <MoveIcon />
                            </button>
                            <button
                              type="button"
                              className="folder-card-delete-btn"
                              title={lang === 'en' ? 'Delete this folder' : 'フォルダーを削除'}
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteFolder(cat.name, cat.handle);
                              }}
                            >
                              <DeleteIcon />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                <div
                  className="explorer-folders-grid"
                  style={visualSettings.enabled && visualSettings.layout === 'card-bg'
                    ? ({
                        '--card-bg-veil': String(visualSettings.cardBgVeilOpacity ?? 0),
                        '--card-bg-icon-opacity': String(visualSettings.cardBgIconOpacity ?? 0.7)
                      } as React.CSSProperties)
                    : undefined}
                >
                {subCategories.map((cat, catIdx) => {
                const isCoverOn = visualSettings.enabled;
                const isBanner = isCoverOn && visualSettings.layout === 'banner';
                const isCardBg = isCoverOn && visualSettings.layout === 'card-bg';
                const coverData = isCoverOn ? (subCategoryCoverMap[cat.name] || getFolderCoverData(cat.shortName, cat.name, visualSettings, catIdx)) : null;
                const isCardDragging = draggingCardPath === cat.name;
                const isFolderDropTarget = dragOverFolder === cat.name;
                const isBeingDragged = draggedFolder === cat.name;

                return (
                  <div 
                    key={cat.name} 
                    className={`folder-card ${isBanner ? 'with-cover-banner' : ''} ${isCardBg ? 'with-cover-bg' : ''} ${isFolderDropTarget ? 'folder-drag-over' : ''} ${isBeingDragged ? 'folder-dragging' : ''} ${selectedFolderPaths.has(cat.name) ? 'folder-selected' : ''}`}
                    onClick={() => {
                      if (isFolderSelectMode) {
                        toggleFolderSelection(cat.name);
                      } else {
                        openExplorer(cat.name);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => { 
                      if (e.key === 'Enter') {
                        if (isFolderSelectMode) {
                          toggleFolderSelection(cat.name);
                        } else {
                          openExplorer(cat.name);
                        }
                      }
                    }}
                    draggable={true}
                    onDragStart={(e) => {
                      setDraggedFolder(cat.name);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/folder-name', cat.name);
                    }}
                    onDragEnd={() => {
                      setDraggedFolder(null);
                      setDragOverFolder(null);
                    }}
                    onDragOver={(e) => {
                      if (draggedFolder && draggedFolder !== cat.name) {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        setDragOverFolder(cat.name);
                      } else if (e.dataTransfer.types.includes('Files')) {
                        e.preventDefault();
                        e.stopPropagation();
                        setDraggingCardPath(cat.name);
                      }
                    }}
                    onDragEnter={(e) => {
                      if (draggedFolder && draggedFolder !== cat.name) {
                        e.preventDefault();
                        setDragOverFolder(cat.name);
                      } else if (e.dataTransfer.types.includes('Files')) {
                        e.preventDefault();
                        e.stopPropagation();
                        setDraggingCardPath(cat.name);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverFolder === cat.name) {
                        setDragOverFolder(null);
                      }
                      if (draggingCardPath === cat.name) {
                        setDraggingCardPath(null);
                      }
                    }}
                    onDrop={async (e) => {
                      if (draggedFolder) {
                        e.preventDefault();
                        e.stopPropagation();
                        handleFolderDrop(cat.name);
                        return;
                      }
                      e.preventDefault();
                      e.stopPropagation();
                      setDraggingCardPath(null);
                      const file = e.dataTransfer.files?.[0];
                      if (file) {
                        try {
                          const dataUri = await readFileAsDataUrl(file);
                          const nextCovers = { ...(visualSettings.customCovers || {}) };
                          nextCovers[cat.name] = dataUri;
                          nextCovers[cat.shortName] = dataUri;
                          const nextVariations = { ...(visualSettings.variations || {}) };
                          nextVariations[cat.name] = 0;
                          nextVariations[cat.shortName] = 0;
                          const nextSettings = { ...visualSettings, customCovers: nextCovers, variations: nextVariations };
                          setVisualSettings(nextSettings);
                          saveFolderVisualSettings(nextSettings);
                        } catch (err) {
                          console.error('Folder card drop failed:', err);
                        }
                      }
                    }}
                    style={isCardDragging ? { outline: '2.5px dashed var(--sb-accent, #3b82f6)', outlineOffset: '-2px', transform: 'scale(1.02)' } : undefined}
                  >
                    {/* カード全面背景レイヤー */}
                    {isCardBg && coverData && (
                      <>
                        <div 
                          className="folder-card-full-bg-layer"
                          style={{
                            position: 'absolute',
                            inset: 0,
                            zIndex: 0,
                            isolation: 'isolate',
                            overflow: 'hidden',
                            backgroundColor: '#18181b',
                            opacity: visualSettings.opacity ?? 1.0,
                            filter: `brightness(${visualSettings.brightness ?? 1.05}) contrast(1.06)`
                          }}
                        >
                          {renderCoverMediaLayers(
                            coverData.backgroundUrl,
                            coverData.fallbackSvgDataUri,
                            coverData.backgroundPosition,
                            coverData.desaturate,
                            coverData.tintColor,
                            coverData.blendMode,
                            coverData.isCustom
                          )}
                        </div>
                        <div className="folder-card-full-bg-overlay" />
                      </>
                    )}

                    {/* 上部ヘッダーバナー */}
                    {isBanner && coverData && (
                      <div className="folder-cover-banner">
                        <div 
                          className="folder-cover-bg-image"
                          style={{
                            isolation: 'isolate',
                            overflow: 'hidden',
                            backgroundColor: '#18181b',
                            opacity: visualSettings.opacity ?? 1.0,
                            filter: `brightness(${visualSettings.brightness ?? 1.05}) contrast(1.06)`
                          }}
                        >
                          {renderCoverMediaLayers(
                            coverData.backgroundUrl,
                            coverData.fallbackSvgDataUri,
                            coverData.backgroundPosition,
                            coverData.desaturate,
                            coverData.tintColor,
                            coverData.blendMode,
                            coverData.isCustom
                          )}
                        </div>
                        <div className="folder-cover-overlay" />
                        
                        <span className="folder-cover-badge">
                          {coverData.badge}
                        </span>

                        <div className="folder-cover-actions">
                          <button
                            type="button"
                            className="folder-cover-btn-icon"
                            title={lang === 'en' ? 'Next cover candidate in rotation (includes custom image)' : 'カバー画像を順送り（独自登録画像も候補に含まれます）'}
                            onClick={(e) => {
                              e.stopPropagation();
                              const next = shuffleFolderCover(cat.name, cat.shortName, visualSettings);
                              setVisualSettings(next);
                            }}
                          >
                            <ShuffleIcon size={13} />
                          </button>
                          <button
                            type="button"
                            className="folder-cover-btn-icon"
                            title={lang === 'en' ? 'Select custom cover from folder / upload' : 'フォルダーから画像を選択・独自設定'}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCoverModalTarget({ path: cat.name, name: cat.shortName });
                              setCoverInputUrl(visualSettings.customCovers?.[cat.name] || visualSettings.customCovers?.[cat.shortName] || '');
                            }}
                          >
                            <UploadIcon size={13} />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className={isBanner ? 'folder-card-body-wrap' : ''} style={isBanner ? { display: 'flex', flexDirection: 'column', flex: 1, gap: '8px', padding: '10px 14px 12px 14px' } : undefined}>
                      <div className="folder-card-top">
                        {/* 複数選択チェックボックス */}
                        <div 
                          className="folder-card-checkbox-wrap"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFolderSelection(cat.name);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: '3px',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          title={selectedFolderPaths.has(cat.name) ? (lang === 'en' ? 'Deselect folder' : 'フォルダーの選択を解除') : (lang === 'en' ? 'Select folder' : 'フォルダーを選択')}
                        >
                          <input
                            type="checkbox"
                            checked={selectedFolderPaths.has(cat.name)}
                            onChange={() => {}}
                            style={{
                              cursor: 'pointer',
                              width: '13px',
                              height: '13px',
                              margin: 0,
                              accentColor: 'var(--sb-accent, #3b82f6)'
                            }}
                          />
                        </div>

                        <div 
                          className="folder-grip-handle" 
                          draggable={true}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDraggedFolder(cat.name);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/folder-name', cat.name);
                          }}
                          title={lang === 'en' ? 'Drag to reorder folder' : 'ドラッグしてフォルダーの並び順を入れ替え'}
                          style={{
                            cursor: 'grab',
                            opacity: 0.65,
                            padding: '0 3px',
                            marginRight: '2px',
                            userSelect: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            fontSize: '13px',
                            lineHeight: 1
                          }}
                        >
                          ⠿
                        </div>
                        <div className="folder-card-icon-wrap">
                          <FolderIcon size={20} />
                        </div>
                        <div className="folder-card-name" title={cat.displayShortName}>
                          {cat.displayShortName}
                        </div>
                        <div className="folder-card-count" title={`${cat.totalCount} files`}>
                          {cat.totalCount}
                        </div>
                      </div>

                      <div className="folder-card-substats">
                        <span className="folder-card-subinfo">
                          {cat.childFolderCount > 0 
                            ? (lang === 'en' ? `📁 ${cat.childFolderCount} sub-folders` : `📁 ${cat.childFolderCount} サブフォルダ`) 
                            : (lang === 'en' ? '📁 Direct' : '📁 単一階層')}
                        </span>
                        <div className="folder-card-actions">
                          {isCardBg && (
                            <button
                              type="button"
                              className="folder-card-rename-btn"
                              title={lang === 'en' ? 'Customize cover' : 'カバー画像・図絵を設定'}
                              style={{ width: 'auto', padding: '0 5px', fontSize: '10px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setCoverModalTarget({ path: cat.name, name: cat.shortName });
                                setCoverInputUrl(visualSettings.customCovers?.[cat.name] || visualSettings.customCovers?.[cat.shortName] || '');
                              }}
                            >
                              🖼️
                            </button>
                          )}
                          {!explorerCategory && (
                            <button
                              type="button"
                              className="folder-card-prefix-btn folder-prefix-00-btn"
                              title={
                                cat.shortName.startsWith('00_')
                                  ? (lang === 'en' ? 'Remove "00_" prefix' : '「00_」を解除')
                                  : (lang === 'en' ? 'Add "00_" prefix' : '「00_」を先頭に付与')
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                handleTogglePrefix00(cat.name, cat.handle);
                              }}
                            >
                              {cat.shortName.startsWith('00_') ? '00_✓' : '+00_'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="folder-card-rename-btn"
                            title={lang === 'en' ? 'Rename this folder' : 'フォルダー名を変更'}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenRenameFolderModal(cat.name, cat.handle);
                            }}
                          >
                            <EditIcon />
                          </button>
                          <button
                            type="button"
                            className="folder-card-rename-btn"
                            title={lang === 'en' ? 'Move this folder to another location' : 'このフォルダーを別の場所へ移動'}
                            onClick={(e) => {
                              e.stopPropagation();
                              openMoveFolderDialog(cat.name);
                            }}
                          >
                            <MoveIcon />
                          </button>
                          <button
                            type="button"
                            className="folder-card-delete-btn"
                            title={lang === 'en' ? 'Delete this folder' : 'フォルダーを削除'}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteFolder(cat.name, cat.handle);
                            }}
                          >
                            <DeleteIcon />
                          </button>
                          <span 
                            className="folder-card-open-arrow"
                            onClick={(e) => {
                              e.stopPropagation();
                              openExplorer(cat.name);
                            }}
                          >
                            {lang === 'en' ? 'Open ➔' : '開く ➔'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
                </div>
                )}
              </div>
                {/* 工業デザイン調・上下の幅を伸縮できるリサイズハンドル */}
                <div 
                  className={`explorer-subdirs-resize-handle ${isResizingSubDirs ? 'is-active-dragging' : ''}`}
                  onMouseDown={handleStartResizeSubDirs}
                  onTouchStart={handleStartResizeSubDirs}
                  onDoubleClick={handleResetSubDirsFullHeight}
                  title={lang === 'en' ? 'Drag up/down to adjust folder height, double-click for full view' : 'ドラッグして上下の幅を自由に調整（ダブルクリックで全表示に戻す）'}
                >
                  <div className="explorer-subdirs-resize-grip" />
                </div>
              </>
            )}
          </div>
        )}

        {/* ファイル操作・一括アクション固定メニューバー */}
        {renderFileOperationsBar()}
      </div>

      {/* 04. スクロール領域（ファイルカード / リスト一覧） */}
      <div
        className={shouldPinSubDirs ? 'explorer-scroll-area' : 'explorer-unified-scroll-content'}
        ref={shouldPinSubDirs ? scrollAreaRef : undefined}
        onScroll={shouldPinSubDirs ? handleScrollArea : undefined}
      >
        {/* 04-A. 検索時にフォルダー名がマッチしたサブカテゴリー一覧 */}
        {searchQueries.length > 0 && matchingSubCategories.length > 0 && (
          <section className="explorer-section">
            <div className="explorer-section-title">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="section-icon">📁</span>
                <span>{lang === 'en' ? `MATCHING FOLDERS (${matchingSubCategories.length})` : `一致したフォルダー・サブカテゴリー (${matchingSubCategories.length})`}</span>
              </div>
            </div>
            <div className="explorer-folders-grid">
              {matchingSubCategories.map(cat => {
                return (
                  <div 
                    key={cat.name} 
                    className="folder-card"
                    onClick={() => openExplorer(cat.name)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => { if (e.key === 'Enter') openExplorer(cat.name); }}
                  >
                    <div className="folder-card-top">
                      <div className="folder-card-icon-wrap">
                        <FolderIcon size={20} />
                      </div>
                      <div 
                        className="folder-card-name" 
                        title={cat.name}
                        dangerouslySetInnerHTML={{
                          __html: highlightText(cat.name.replace(/\//g, ' > '), searchQueries)
                        }}
                      />
                      <div className="folder-card-count" title={`${cat.totalCount} files`}>
                        {cat.totalCount}
                      </div>
                    </div>
                    <div className="folder-card-substats">
                      <span className="folder-card-subinfo">
                        📁 {cat.name.replace(/\//g, ' > ')}
                      </span>
                      <div className="folder-card-actions">
                        <span className="folder-card-open-arrow">
                          {lang === 'en' ? 'Open ➔' : '開く ➔'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 04. ログファイル・テキストの一覧（検索時 / 通常表示時 / サブカテゴリー展開） */}
        <section className={`explorer-section ${isSelecting ? 'select-mode-active' : ''}`} style={{ position: 'relative' }}>
          {/* 検索時のレンダリング */}
          {searchQueries.length > 0 ? (
            matchingFiles.length === 0 ? (
              <div className="explorer-empty-box" style={{ padding: '36px 20px', textAlign: 'center' }}>
                <p style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>
                  {lang === 'en' 
                    ? `No files found matching "${searchQueries.join(' ')}"` 
                    : `「${searchQueries.join(' ')}」に一致するファイルは見つかりませんでした`}
                </p>
                {searchScope !== 'all' && (
                  <div style={{ marginTop: '12px' }}>
                    <button
                      type="button"
                      className="explorer-btn primary"
                      onClick={() => setSearchScope('all')}
                      style={{ padding: '6px 14px', fontSize: '12px' }}
                    >
                      🌐 {lang === 'en' ? 'Search All Folders (ALL DATA)' : '検索範囲を全フォルダー（ALL DATA）に広げる'}
                    </button>
                  </div>
                )}
              </div>
            ) : groupMode === 'by-category' ? (
              /* 検索結果: フォルダー（カテゴリー）別グループ表示 */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {matchingFilesByCategory.map(group => {
                  const catKey = group.category || '__root__';
                  const limit = groupExpandedLimits[catKey] || 30;
                  const displayedFiles = group.files.slice(0, limit);
                  const hasMore = group.files.length > limit;

                  return (
                    <div key={catKey} className="explorer-category-group-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div className="explorer-category-group-header">
                        <div className="group-title">
                          <span style={{ fontSize: '14px' }}>📁</span>
                          <span 
                            dangerouslySetInnerHTML={{
                              __html: highlightText(group.label, searchQueries)
                            }}
                          />
                          <span className="group-count">
                            {group.files.length} {lang === 'en' ? 'matches' : '件一致'}
                          </span>
                        </div>
                        {group.category && (
                          <button
                            type="button"
                            className="group-open-btn"
                            onClick={() => openExplorer(group.category)}
                            title={`フォルダー「${group.label}」を開く`}
                          >
                            {lang === 'en' ? 'Open folder ➔' : 'フォルダーを開く ➔'}
                          </button>
                        )}
                      </div>

                      {layoutMode === 'card' ? (
                        <div className="explorer-files-grid">
                          {displayedFiles.map(f => renderArticleCard(f, false))}
                        </div>
                      ) : (
                        <div className={`explorer-files-list density-${listDensity}`}>
                          {displayedFiles.map(f => renderArticleListRow(f, false))}
                        </div>
                      )}

                      {/* グループ内の追加読み込みボタン */}
                      {hasMore && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', background: 'var(--btn-hover, rgba(120, 120, 120, 0.06))', border: '1px solid var(--card-border, rgba(120, 120, 120, 0.15))', borderRadius: '0px', marginTop: '2px' }}>
                          <span style={{ fontSize: '11px', color: 'var(--main-text, inherit)', opacity: 0.75 }}>
                            {lang === 'en' ? `Showing ${displayedFiles.length} of ${group.files.length} files` : `表示中: ${displayedFiles.length} / ${group.files.length} 件`}
                          </span>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className="explorer-btn"
                              onClick={() => handleExpandGroup(catKey, 30)}
                              style={{ fontSize: '10.5px', padding: '2px 8px' }}
                            >
                              ＋30件を表示
                            </button>
                            <button
                              type="button"
                              className="explorer-btn"
                              onClick={() => handleExpandGroupAll(catKey, group.files.length)}
                              style={{ fontSize: '10.5px', padding: '2px 8px' }}
                            >
                              全{group.files.length}件を表示
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* 検索結果: 全件フラット表示 */
              <div>
                {layoutMode === 'card' ? (
                  <div className="explorer-files-grid">
                    {matchingFiles.slice(0, visibleCount).map(f => renderArticleCard(f, true))}
                  </div>
                ) : (
                  <div className={`explorer-files-list density-${listDensity}`}>
                    {matchingFiles.slice(0, visibleCount).map(f => renderArticleListRow(f, true))}
                  </div>
                )}

                {/* スクロール追加読み込みバー / 完了通知 */}
                {matchingFiles.length > visibleCount && (
                  <div className="explorer-load-more-bar" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '24px 0 16px 0' }}>
                    <div ref={loadMoreSentinelRef} style={{ height: '4px', width: '100%' }} />
                    <span style={{ fontSize: '12px', color: 'var(--main-text, inherit)', opacity: 0.8, fontWeight: 600 }}>
                      {lang === 'en'
                        ? `Showing ${Math.min(visibleCount, matchingFiles.length)} of ${matchingFiles.length} files (scroll down or click below)`
                        : `表示中: ${Math.min(visibleCount, matchingFiles.length)} / ${matchingFiles.length} 件（スクロールで自動追加）`}
                    </span>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <button 
                        type="button" 
                        className="explorer-btn primary" 
                        onClick={() => setVisibleCount(prev => Math.min(prev + PAGE_SIZE, matchingFiles.length))}
                        style={{ fontSize: '11px', padding: '5px 16px' }}
                      >
                        {lang === 'en' ? `＋ Show more (+${PAGE_SIZE})` : `＋ さらに表示（+${PAGE_SIZE}件）`}
                      </button>
                      <button 
                        type="button" 
                        className="explorer-btn" 
                        onClick={() => setVisibleCount(matchingFiles.length)}
                        style={{ fontSize: '11px', padding: '5px 16px' }}
                      >
                        {lang === 'en' ? `Load All (${matchingFiles.length - visibleCount} remaining)` : `全件を一括表示（残り ${matchingFiles.length - visibleCount} 件）`}
                      </button>
                    </div>
                  </div>
                )}
                {matchingFiles.length > PAGE_SIZE && visibleCount >= matchingFiles.length && (
                  <div style={{ textAlign: 'center', padding: '16px 0', fontSize: '11.5px', color: 'var(--main-text, inherit)', opacity: 0.55 }}>
                    {lang === 'en' ? `All ${matchingFiles.length} files loaded` : `✓ 全 ${matchingFiles.length} 件のファイルをすべて読み込みました`}
                  </div>
                )}
              </div>
            )
          ) : groupMode === 'by-category' && subCategoryFileGroups.length > 0 ? (
            /* 通常時: サブカテゴリー別展開表示 */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {/* 直下のファイル（存在する場合） */}
              {filesInCurrentFolder.length > 0 && (
                <div className="explorer-category-group-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="explorer-category-group-header">
                    <div className="group-title">
                      <span style={{ fontSize: '14px' }}>📂</span>
                      <span>
                        {explorerCategory ? `${explorerCategory.split('/').pop()} (直下のファイル)` : 'ALL DATA (ルート直下のファイル)'}
                      </span>
                      <span className="group-count">
                        {filesInCurrentFolder.length} {lang === 'en' ? 'files' : '件'}
                      </span>
                    </div>
                  </div>
                  {(() => {
                    const catKey = explorerCategory || '__root__';
                    const limit = groupExpandedLimits[catKey] || 30;
                    const displayed = filesInCurrentFolder.slice(0, limit);
                    const hasMore = filesInCurrentFolder.length > limit;

                    return (
                      <>
                        {layoutMode === 'card' ? (
                          <div className="explorer-files-grid">
                            {displayed.map(f => renderArticleCard(f, false))}
                          </div>
                        ) : (
                          <div className={`explorer-files-list density-${listDensity}`}>
                            {displayed.map(f => renderArticleListRow(f, false))}
                          </div>
                        )}

                        {hasMore && (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', background: 'var(--btn-hover, rgba(120, 120, 120, 0.06))', border: '1px solid var(--card-border, rgba(120, 120, 120, 0.15))', borderRadius: '0px', marginTop: '2px' }}>
                            <span style={{ fontSize: '11px', color: 'var(--main-text, inherit)', opacity: 0.75 }}>
                              {lang === 'en' ? `Showing ${displayed.length} of ${filesInCurrentFolder.length} files` : `表示中: ${displayed.length} / ${filesInCurrentFolder.length} 件`}
                            </span>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                type="button"
                                className="explorer-btn"
                                onClick={() => handleExpandGroup(catKey, 30)}
                                style={{ fontSize: '10.5px', padding: '2px 8px' }}
                              >
                                ＋30件を表示
                              </button>
                              <button
                                type="button"
                                className="explorer-btn"
                                onClick={() => handleExpandGroupAll(catKey, filesInCurrentFolder.length)}
                                style={{ fontSize: '10.5px', padding: '2px 8px' }}
                              >
                                全{filesInCurrentFolder.length}件を表示
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* 各サブフォルダーの展開 */}
              {subCategoryFileGroups.map(group => {
                const catKey = group.category;
                const limit = groupExpandedLimits[catKey] || 30;
                const displayed = group.files.slice(0, limit);
                const hasMore = group.files.length > limit;

                return (
                  <div key={group.category} className="explorer-category-group-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div className="explorer-category-group-header">
                      <div className="group-title">
                        <span style={{ fontSize: '14px' }}>📁</span>
                        <span>
                          {group.label}
                        </span>
                        <span className="group-count">
                          {group.totalCount} {lang === 'en' ? 'files' : '件'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="group-open-btn"
                        onClick={() => openExplorer(group.category)}
                        title={`フォルダー「${group.label}」を開く`}
                      >
                        {lang === 'en' ? 'Open folder ➔' : 'フォルダーを開く ➔'}
                      </button>
                    </div>

                    {group.files.length > 0 ? (
                      <>
                        {layoutMode === 'card' ? (
                          <div className="explorer-files-grid">
                            {displayed.map(f => renderArticleCard(f, false))}
                          </div>
                        ) : (
                          <div className={`explorer-files-list density-${listDensity}`}>
                            {displayed.map(f => renderArticleListRow(f, false))}
                          </div>
                        )}

                        {hasMore && (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', background: 'var(--btn-hover, rgba(120, 120, 120, 0.06))', border: '1px solid var(--card-border, rgba(120, 120, 120, 0.15))', borderRadius: '0px', marginTop: '2px' }}>
                            <span style={{ fontSize: '11px', color: 'var(--main-text, inherit)', opacity: 0.75 }}>
                              {lang === 'en' ? `Showing ${displayed.length} of ${group.files.length} files` : `表示中: ${displayed.length} / ${group.files.length} 件`}
                            </span>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                type="button"
                                className="explorer-btn"
                                onClick={() => handleExpandGroup(catKey, 30)}
                                style={{ fontSize: '10.5px', padding: '2px 8px' }}
                              >
                                ＋30件を表示
                              </button>
                              <button
                                type="button"
                                className="explorer-btn"
                                onClick={() => handleExpandGroupAll(catKey, group.files.length)}
                                style={{ fontSize: '10.5px', padding: '2px 8px' }}
                              >
                                全{group.files.length}件を表示
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ fontSize: '11.5px', opacity: 0.6, padding: '8px 12px', fontStyle: 'italic' }}>
                        {lang === 'en' ? '(No direct files in this folder, contains sub-folders)' : '（直下にファイルはなく、サブフォルダーが存在します）'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* 通常時: 直下のファイルのみ表示 */
            filesInCurrentFolder.length === 0 ? (
              <div className="explorer-empty-box">
                {loading || isResuming ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '24px 0' }}>
                    <span className="dice-spinner-mini" style={{ fontSize: '24px' }}>🎲</span>
                    <span style={{ fontSize: '13px', opacity: 0.85 }}>
                      {lang === 'en' ? 'Loading folder logs...' : 'フォルダーを読み込み中です...'}
                    </span>
                  </div>
                ) : (
                  <p>{lang === 'en' ? 'No files in this directory' : 'このフォルダーにはファイルがありません'}</p>
                )}
              </div>
            ) : (
              <div>
                {layoutMode === 'card' ? (
                  <div className="explorer-files-grid">
                    {filesInCurrentFolder.slice(0, visibleCount).map(f => renderArticleCard(f, false))}
                  </div>
                ) : (
                  <div className={`explorer-files-list density-${listDensity}`}>
                    {filesInCurrentFolder.slice(0, visibleCount).map(f => renderArticleListRow(f, false))}
                  </div>
                )}

                {/* スクロール追加読み込みバー / 完了通知 */}
                {filesInCurrentFolder.length > visibleCount && (
                  <div className="explorer-load-more-bar" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '24px 0 16px 0' }}>
                    <div ref={loadMoreSentinelRef} style={{ height: '4px', width: '100%' }} />
                    <span style={{ fontSize: '12px', color: 'var(--main-text, inherit)', opacity: 0.8, fontWeight: 600 }}>
                      {lang === 'en'
                        ? `Showing ${Math.min(visibleCount, filesInCurrentFolder.length)} of ${filesInCurrentFolder.length} files (scroll down or click below)`
                        : `表示中: ${Math.min(visibleCount, filesInCurrentFolder.length)} / ${filesInCurrentFolder.length} 件（スクロールで自動追加）`}
                    </span>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <button 
                        type="button" 
                        className="explorer-btn primary" 
                        onClick={() => setVisibleCount(prev => Math.min(prev + PAGE_SIZE, filesInCurrentFolder.length))}
                        style={{ fontSize: '11px', padding: '5px 16px' }}
                      >
                        {lang === 'en' ? `＋ Show more (+${PAGE_SIZE})` : `＋ さらに表示（+${PAGE_SIZE}件）`}
                      </button>
                      <button 
                        type="button" 
                        className="explorer-btn" 
                        onClick={() => setVisibleCount(filesInCurrentFolder.length)}
                        style={{ fontSize: '11px', padding: '5px 16px' }}
                      >
                        {lang === 'en' ? `Load All (${filesInCurrentFolder.length - visibleCount} remaining)` : `全件を一括表示（残り ${filesInCurrentFolder.length - visibleCount} 件）`}
                      </button>
                    </div>
                  </div>
                )}
                {filesInCurrentFolder.length > PAGE_SIZE && visibleCount >= filesInCurrentFolder.length && (
                  <div style={{ textAlign: 'center', padding: '16px 0', fontSize: '11.5px', color: 'var(--main-text, inherit)', opacity: 0.55 }}>
                    {lang === 'en' ? `All ${filesInCurrentFolder.length} files loaded` : `✓ 全 ${filesInCurrentFolder.length} 件のファイルをすべて読み込みました`}
                  </div>
                )}
              </div>
            )
          )}
        </section>
      </div>
      </div>

      {/* 06. フォルダー名編集モーダル */}
      {isRenameFolderModalOpen && folderRenameTarget && (
        <div 
          className="explorer-modal-overlay"
          onMouseDown={e => {
            explorerModalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = explorerModalBackdropMouseDownRef.current;
            explorerModalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              setIsRenameFolderModalOpen(false);
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.65)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            backdropFilter: 'blur(2px)'
          }}
        >
          <div 
            className="explorer-modal-card"
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              background: 'var(--card-bg, #ffffff)',
              border: '1.5px solid var(--card-border, rgba(120, 120, 120, 0.4))',
              borderRadius: '0px',
              boxShadow: '0 12px 36px rgba(0,0,0,0.5)',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              color: 'var(--main-text, #1e293b)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '15px' }}>
                <span style={{ color: 'var(--sb-accent, #8FAFCF)' }}>✏️</span>
                <span>{lang === 'en' ? 'Rename Folder' : 'フォルダー名の変更'}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsRenameFolderModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'inherit',
                  cursor: 'pointer',
                  opacity: 0.6,
                  fontSize: '16px',
                  padding: '4px 8px',
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRenameFolderSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '6px', opacity: 0.85, textTransform: 'uppercase' }}>
                  {lang === 'en' ? 'Target Folder:' : '変更対象のフォルダー:'}
                </label>
                <div style={{
                  padding: '8px 10px',
                  fontSize: '12px',
                  background: 'var(--card-bg, rgba(255, 255, 255, 0.05))',
                  border: '1px solid var(--card-border, rgba(120, 120, 120, 0.25))',
                  opacity: 0.85,
                  wordBreak: 'break-all'
                }}>
                  📁 {folderRenameTarget.name}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ fontSize: '11px', fontWeight: 700, opacity: 0.85, textTransform: 'uppercase' }}>
                    {lang === 'en' ? 'New Folder Name:' : '新しいフォルダー名:'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (folderRenameInputVal.startsWith('00_')) {
                        setFolderRenameInputVal(folderRenameInputVal.slice(3));
                      } else {
                        setFolderRenameInputVal('00_' + folderRenameInputVal);
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      fontFamily: 'var(--font-mono, monospace)',
                      borderRadius: '0px',
                      border: folderRenameInputVal.startsWith('00_') ? '1px solid #3b82f6' : '1px solid var(--card-border, #CBD5E1)',
                      background: folderRenameInputVal.startsWith('00_') ? '#3b82f6' : 'var(--btn-bg, #F1F5F9)',
                      color: folderRenameInputVal.startsWith('00_') ? '#ffffff' : 'var(--main-text, #0F172A)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    title={folderRenameInputVal.startsWith('00_') ? '先頭の「00_」を取り除く' : '先頭に「00_」をワンクリックで付与'}
                  >
                    {folderRenameInputVal.startsWith('00_') ? '✓ 先頭に 00_ 付き (解除)' : '＋「00_」を付ける'}
                  </button>
                </div>
                <input
                  type="text"
                  autoFocus
                  placeholder={lang === 'en' ? 'Enter new folder name...' : '新しいフォルダー名を入力...'}
                  value={folderRenameInputVal}
                  onChange={e => setFolderRenameInputVal(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    fontSize: '13px',
                    borderRadius: '0px',
                    border: '1px solid var(--card-border, rgba(120, 120, 120, 0.35))',
                    background: 'var(--card-bg, #ffffff)',
                    color: 'var(--main-text, #1e293b)',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsRenameFolderModalOpen(false)}
                  style={{
                    padding: '6px 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    borderRadius: '0px',
                    border: '1px solid var(--card-border, rgba(120, 120, 120, 0.3))',
                    background: 'transparent',
                    color: 'var(--main-text, inherit)',
                    cursor: 'pointer',
                  }}
                >
                  {lang === 'en' ? 'Cancel' : 'キャンセル'}
                </button>
                <button
                  type="submit"
                  disabled={!folderRenameInputVal.trim() || folderRenameInputVal.trim() === folderRenameTarget.shortName}
                  style={{
                    padding: '6px 16px',
                    fontSize: '12px',
                    fontWeight: 700,
                    borderRadius: '0px',
                    border: '1px solid var(--sb-accent, #3b82f6)',
                    background: 'var(--sb-accent, #3b82f6)',
                    color: '#ffffff',
                    cursor: (!folderRenameInputVal.trim() || folderRenameInputVal.trim() === folderRenameTarget.shortName) ? 'not-allowed' : 'pointer',
                    opacity: (!folderRenameInputVal.trim() || folderRenameInputVal.trim() === folderRenameTarget.shortName) ? 0.5 : 1,
                  }}
                >
                  ✏️ {lang === 'en' ? 'Save Changes' : '変更する'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 07. フォルダーカバー画像・カスタム設定モーダル */}
      {coverModalTarget && (
        <div 
          className="folder-rename-modal-backdrop"
          onMouseDown={e => {
            explorerModalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = explorerModalBackdropMouseDownRef.current;
            explorerModalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              setCoverModalTarget(null);
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div 
            className="folder-rename-modal-card"
            onClick={e => e.stopPropagation()}
            style={{
              width: '90%',
              maxWidth: '440px',
              background: 'var(--card-bg, #ffffff)',
              border: '1.5px solid var(--sb-accent, #3b82f6)',
              borderRadius: '0px',
              padding: '20px 22px',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--card-border, rgba(120,120,120,0.2))', paddingBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 800, color: 'var(--main-text, inherit)' }}>
                <span>🖼️</span>
                <span>{lang === 'en' ? 'Folder Cover Settings' : 'フォルダーカバー設定'}</span>
              </div>
              <button
                type="button"
                onClick={() => setCoverModalTarget(null)}
                style={{ background: 'transparent', border: 'none', fontSize: '15px', color: 'var(--main-text, inherit)', cursor: 'pointer', opacity: 0.7 }}
              >
                ✕
              </button>
            </div>

            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--main-text, inherit)', marginBottom: '4px' }}>
                {lang === 'en' ? 'Target Folder:' : '対象フォルダー:'}
              </div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--sb-accent, #3b82f6)' }}>
                📁 {coverModalTarget.name}
              </div>
            </div>

            {/* 現在のプレビュー */}
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, opacity: 0.7, marginBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{lang === 'en' ? 'Cover Preview:' : '現在のカバー表示:'}</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = shuffleFolderCover(coverModalTarget.path, coverModalTarget.name, visualSettings);
                    setVisualSettings(next);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: 'transparent',
                    border: '1px solid var(--card-border, rgba(120,120,120,0.3))',
                    color: 'var(--main-text, inherit)',
                    cursor: 'pointer'
                  }}
                  title={lang === 'en' ? 'Next cover in rotation (includes custom image)' : '別の候補に順送り（独自画像も候補に含まれます）'}
                >
                  <ShuffleIcon size={11} />
                  <span>{lang === 'en' ? 'Next in Rotation' : '候補を順送り'}</span>
                </button>
              </div>
              {(() => {
                const modalCoverData = subCategoryCoverMap[coverModalTarget.path] || getFolderCoverData(coverModalTarget.name, coverModalTarget.path, visualSettings);
                const hasStaged = !!coverInputUrl.trim();
                const currentBg = hasStaged ? coverInputUrl.trim() : modalCoverData.backgroundUrl;
                const fallbackBg = modalCoverData.fallbackSvgDataUri;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div 
                      style={{
                        width: '100%',
                        height: '84px',
                        borderRadius: '0px',
                        border: '1px solid var(--card-border, rgba(120, 120, 120, 0.3))',
                        backgroundColor: '#18181b',
                        isolation: 'isolate',
                        position: 'relative',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        boxSizing: 'border-box',
                        filter: `brightness(${visualSettings.brightness ?? 1.05})`,
                        transition: 'background-position 0.2s ease'
                      }}
                    >
                      {renderCoverMediaLayers(
                        currentBg,
                        fallbackBg,
                        modalCoverData.backgroundPosition,
                        modalCoverData.desaturate,
                        modalCoverData.tintColor,
                        modalCoverData.blendMode,
                        hasStaged || modalCoverData.isCustom
                      )}
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.02) 0%, rgba(0,0,0,0.2) 100%)', zIndex: 1 }} />
                      <span style={{ position: 'relative', zIndex: 2, fontSize: '10px', fontWeight: 800, padding: '2px 8px', background: 'rgba(0,0,0,0.85)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.5)', textShadow: '0 1px 2px rgba(0,0,0,0.9)' }}>
                        {hasStaged ? '✨ 独自画像 (適用中)' : `${modalCoverData.badge} (${modalCoverData.currentIndex}/${modalCoverData.totalCandidates})`}
                      </span>
                      <span style={{ position: 'relative', zIndex: 2, fontSize: '10px', fontWeight: 700, padding: '2px 6px', background: 'rgba(0,0,0,0.7)', color: '#93c5fd', border: '1px solid rgba(147,197,253,0.4)' }}>
                        位置: {modalCoverData.position === 'top' ? '⬆ 上' : modalCoverData.position === 'bottom' ? '⬇ 下' : '⏺ 中央'}
                      </span>
                    </div>

                    {/* 画像の表示位置（上 / 中央 / 下 ＆ スライダー微調整） */}
                    <div style={{ background: 'var(--card-bg, rgba(255,255,255,0.03))', border: '1px solid var(--card-border, rgba(120,120,120,0.25))', padding: '10px 12px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, opacity: 0.9, marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span>🖼️ {lang === 'en' ? 'Image Vertical Position (Crop Alignment):' : '画像の位置・微調整（トリミング位置）:'}</span>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sb-accent, #3b82f6)', background: 'rgba(59,130,246,0.1)', padding: '1px 6px', border: '1px solid rgba(59,130,246,0.3)' }}>
                          {modalCoverData.positionPercent}% {modalCoverData.positionPercent === 0 ? '(上端)' : modalCoverData.positionPercent === 50 ? '(中央)' : modalCoverData.positionPercent === 100 ? '(下端)' : ''}
                        </span>
                      </div>

                      {/* クイックプリセットボタン */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px', marginBottom: '10px' }}>
                        {[
                          { val: 0, label: lang === 'en' ? '⬆ Top (0%)' : '⬆ 上部 (0%)', desc: '上側を重視' },
                          { val: 50, label: lang === 'en' ? '⏺ Center (50%)' : '⏺ 中央 (50%)', desc: '真ん中' },
                          { val: 100, label: lang === 'en' ? '⬇ Bottom (100%)' : '⬇ 下部 (100%)', desc: '下側を重視' },
                        ].map(posOpt => {
                          const isSelected = modalCoverData.positionPercent === posOpt.val;
                          return (
                            <button
                              key={posOpt.val}
                              type="button"
                              onClick={() => {
                                const next = setFolderCoverPosition(coverModalTarget.path, coverModalTarget.name, posOpt.val, visualSettings);
                                setVisualSettings(next);
                              }}
                              title={posOpt.desc}
                              style={{
                                padding: '5px 6px',
                                fontSize: '11px',
                                fontWeight: isSelected ? 800 : 600,
                                border: isSelected ? '1.5px solid var(--sb-accent, #3b82f6)' : '1px solid var(--card-border, rgba(120, 120, 120, 0.3))',
                                background: isSelected ? 'var(--sb-accent, #3b82f6)' : 'transparent',
                                color: isSelected ? '#ffffff' : 'var(--main-text, inherit)',
                                cursor: 'pointer',
                                borderRadius: '0px',
                                transition: 'all 0.15s ease',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px'
                              }}
                            >
                              {posOpt.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* スライダーと ±5% 微調整ボタン */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            const newPercent = Math.max(0, modalCoverData.positionPercent - 5);
                            const next = setFolderCoverPosition(coverModalTarget.path, coverModalTarget.name, newPercent, visualSettings);
                            setVisualSettings(next);
                          }}
                          style={{
                            padding: '3px 7px',
                            fontSize: '11px',
                            fontWeight: 700,
                            border: '1px solid var(--card-border, rgba(120,120,120,0.3))',
                            background: 'transparent',
                            color: 'var(--main-text, inherit)',
                            cursor: 'pointer',
                            borderRadius: '0px'
                          }}
                          title="上へ5%移動"
                        >
                          ▲ -5%
                        </button>

                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={modalCoverData.positionPercent}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            const next = setFolderCoverPosition(coverModalTarget.path, coverModalTarget.name, val, visualSettings);
                            setVisualSettings(next);
                          }}
                          style={{
                            flex: 1,
                            accentColor: 'var(--sb-accent, #3b82f6)',
                            cursor: 'pointer'
                          }}
                        />

                        <button
                          type="button"
                          onClick={() => {
                            const newPercent = Math.min(100, modalCoverData.positionPercent + 5);
                            const next = setFolderCoverPosition(coverModalTarget.path, coverModalTarget.name, newPercent, visualSettings);
                            setVisualSettings(next);
                          }}
                          style={{
                            padding: '3px 7px',
                            fontSize: '11px',
                            fontWeight: 700,
                            border: '1px solid var(--card-border, rgba(120,120,120,0.3))',
                            background: 'transparent',
                            color: 'var(--main-text, inherit)',
                            cursor: 'pointer',
                            borderRadius: '0px'
                          }}
                          title="下へ5%移動"
                        >
                          ▼ +5%
                        </button>
                      </div>
                      <div style={{ fontSize: '10px', opacity: 0.65, marginTop: '5px', textAlign: 'center' }}>
                        {lang === 'en' ? 'Drag slider to adjust crop focus for vertical/panoramic images' : '💡 縦長の画像でも、スライダーを動かして好きな位置にぴったり合わせられます'}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* 01. フォルダー・ローカル画像ファイルから選択 */}
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, opacity: 0.85, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <UploadIcon size={13} />
                <span>{lang === 'en' ? 'Select Image from Folder / PC:' : '自分の画像フォルダー・PCから選ぶ:'}</span>
              </div>
              <label 
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingModalFile(true);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingModalFile(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingModalFile(false);
                }}
                onDrop={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingModalFile(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) {
                    try {
                      const dataUri = await readFileAsDataUrl(file);
                      setCoverInputUrl(dataUri);
                      const nextCovers = { ...(visualSettings.customCovers || {}) };
                      nextCovers[coverModalTarget.path] = dataUri;
                      nextCovers[coverModalTarget.name] = dataUri;
                      const nextVariations = { ...(visualSettings.variations || {}) };
                      nextVariations[coverModalTarget.path] = 0;
                      nextVariations[coverModalTarget.name] = 0;
                      const nextSettings = { ...visualSettings, customCovers: nextCovers, variations: nextVariations };
                      setVisualSettings(nextSettings);
                      saveFolderVisualSettings(nextSettings);
                    } catch (err) {
                      console.error('File drop failed:', err);
                    }
                  }
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '16px 10px',
                  border: isDraggingModalFile ? '2px dashed #2563eb' : '1.5px dashed var(--sb-accent, #3b82f6)',
                  background: isDraggingModalFile ? 'rgba(37, 99, 235, 0.15)' : 'rgba(59, 130, 246, 0.05)',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.15s ease',
                  transform: isDraggingModalFile ? 'scale(1.02)' : 'none'
                }}
              >
                <UploadIcon size={24} style={{ color: isDraggingModalFile ? '#2563eb' : 'var(--sb-accent, #3b82f6)' }} />
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--main-text, inherit)' }}>
                  {isDraggingModalFile 
                    ? (lang === 'en' ? 'Drop image here now!' : 'ここに画像をドロップ！') 
                    : (lang === 'en' ? 'Click or drop your image here (JPEG / PNG / WEBP)' : 'クリックして画像ファイルを選択（またはドラッグ＆ドロップ）')}
                </span>
                <span style={{ fontSize: '10px', opacity: 0.7 }}>
                  JPG, PNG, WEBP, GIF, SVG に対応（ドロップで即座に保存・反映）
                </span>
                <input
                  type="file"
                  accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.svg"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      try {
                        const dataUri = await readFileAsDataUrl(file);
                        setCoverInputUrl(dataUri);
                        const nextCovers = { ...(visualSettings.customCovers || {}) };
                        nextCovers[coverModalTarget.path] = dataUri;
                        nextCovers[coverModalTarget.name] = dataUri;
                        const nextVariations = { ...(visualSettings.variations || {}) };
                        nextVariations[coverModalTarget.path] = 0;
                        nextVariations[coverModalTarget.name] = 0;
                        const nextSettings = { ...visualSettings, customCovers: nextCovers, variations: nextVariations };
                        setVisualSettings(nextSettings);
                        saveFolderVisualSettings(nextSettings);
                      } catch (err) {
                        console.error('File reading failed:', err);
                      }
                    }
                  }}
                />
              </label>
            </div>

            {/* 02. カスタム画像URL入力（任意） */}
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, opacity: 0.8, marginBottom: '4px' }}>
                {lang === 'en' ? 'Or paste Image URL (optional):' : 'または画像URLを直接指定（任意）:'}
              </div>
              <input
                type="text"
                placeholder={lang === 'en' ? 'https://...' : 'https://...'}
                value={coverInputUrl.startsWith('data:') ? '(ローカル画像ファイル選択中)' : coverInputUrl}
                onChange={e => setCoverInputUrl(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  fontSize: '12px',
                  borderRadius: '0px',
                  border: '1px solid var(--card-border, rgba(120, 120, 120, 0.35))',
                  background: 'var(--card-bg, #ffffff)',
                  color: 'var(--main-text, #1e293b)',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* ボタンアクション群 */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', gap: '8px' }}>
              {(() => {
                const hasCustomCover = !!(visualSettings.customCovers?.[coverModalTarget.path] || visualSettings.customCovers?.[coverModalTarget.name] || coverInputUrl.trim());
                return (
                  <button
                    type="button"
                    disabled={!hasCustomCover}
                    onClick={() => {
                      const nextCovers = { ...(visualSettings.customCovers || {}) };
                      delete nextCovers[coverModalTarget.path];
                      delete nextCovers[coverModalTarget.name];
                      const nextVariations = { ...(visualSettings.variations || {}) };
                      nextVariations[coverModalTarget.path] = 0;
                      nextVariations[coverModalTarget.name] = 0;
                      const nextSettings = { ...visualSettings, customCovers: nextCovers, variations: nextVariations };
                      setVisualSettings(nextSettings);
                      saveFolderVisualSettings(nextSettings);
                      setCoverInputUrl('');
                      // モーダルは閉じずに、解除されて自動テーマに戻った状態をプレビューで確認可能にします
                    }}
                    style={{
                      padding: '6px 10px',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderRadius: '0px',
                      border: '1px solid var(--card-border, rgba(120, 120, 120, 0.3))',
                      background: hasCustomCover ? 'rgba(239, 68, 68, 0.08)' : 'transparent',
                      color: hasCustomCover ? 'var(--sb-danger, #ef4444)' : 'var(--main-text, inherit)',
                      cursor: hasCustomCover ? 'pointer' : 'default',
                      opacity: hasCustomCover ? 1 : 0.4
                    }}
                    title={hasCustomCover ? '独自画像を解除して自動テーマ（イラスト/写真）に戻します' : '独自画像は設定されていません'}
                  >
                    🔄 {lang === 'en' ? 'Reset to Auto Theme' : '独自画像を解除（自動テーマに戻す）'}
                  </button>
                );
              })()}

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setCoverModalTarget(null)}
                  style={{
                    padding: '6px 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    borderRadius: '0px',
                    border: '1px solid var(--card-border, rgba(120, 120, 120, 0.3))',
                    background: 'transparent',
                    color: 'var(--main-text, inherit)',
                    cursor: 'pointer',
                  }}
                >
                  {lang === 'en' ? 'Close' : '閉じる'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = coverInputUrl.trim();
                    const nextCovers = { ...(visualSettings.customCovers || {}) };
                    const nextVariations = { ...(visualSettings.variations || {}) };
                    if (trimmed && !trimmed.includes('(ローカル画像ファイル選択中)')) {
                      nextCovers[coverModalTarget.path] = trimmed;
                      nextCovers[coverModalTarget.name] = trimmed;
                      nextVariations[coverModalTarget.path] = 0;
                      nextVariations[coverModalTarget.name] = 0;
                    } else if (!trimmed && !visualSettings.customCovers?.[coverModalTarget.path]) {
                      delete nextCovers[coverModalTarget.path];
                      delete nextCovers[coverModalTarget.name];
                    }
                    const nextSettings = { ...visualSettings, customCovers: nextCovers, variations: nextVariations };
                    setVisualSettings(nextSettings);
                    saveFolderVisualSettings(nextSettings);
                    setCoverModalTarget(null);
                  }}
                  style={{
                    padding: '6px 16px',
                    fontSize: '12px',
                    fontWeight: 700,
                    borderRadius: '0px',
                    border: '1px solid var(--sb-accent, #3b82f6)',
                    background: 'var(--sb-accent, #3b82f6)',
                    color: '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  ✓ {lang === 'en' ? 'Done' : '完了'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 08. 並び順リセット確認モーダル */}
      {isResetModalOpen && (
        <div 
          className="explorer-modal-overlay"
          onMouseDown={e => {
            explorerModalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = explorerModalBackdropMouseDownRef.current;
            explorerModalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              setIsResetModalOpen(false);
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.65)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            backdropFilter: 'blur(2px)'
          }}
        >
          <div 
            className="explorer-modal-card"
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '440px',
              background: 'var(--card-bg, #ffffff)',
              border: '1.5px solid var(--card-border, rgba(120, 120, 120, 0.4))',
              borderRadius: '0px',
              boxShadow: '0 12px 36px rgba(0,0,0,0.5)',
              padding: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              color: 'var(--main-text, #1e293b)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '15px' }}>
                <span style={{ fontSize: '16px', color: 'var(--sb-accent, #3b82f6)' }}>↺</span>
                <span>{lang === 'en' ? 'Reset Sort Order' : '並び順のリセット'}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'inherit',
                  cursor: 'pointer',
                  opacity: 0.6,
                  fontSize: '16px',
                  padding: '4px 8px',
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: '13px', lineHeight: 1.6, opacity: 0.9 }}>
              <p style={{ margin: '0 0 8px 0' }}>
                {lang === 'en'
                  ? 'Do you want to reset the custom sequence of this folder to default date order?'
                  : 'この階層で手動設定したカスタム並び順（ファイルおよびフォルダーの並び順）を初期化し、標準の「日付順」に戻しますか？'}
              </p>
              <p style={{ margin: 0, fontSize: '11px', color: 'var(--sub-text, #666)' }}>
                {lang === 'en'
                  ? 'All manual positioning will be cleared for this directory level.'
                  : '※このフォルダー内の手動並び順データがクリアされ、登録日・更新日順に自動再配置されます。'}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '0px',
                  border: '1px solid var(--btn-border, rgba(120,120,120,0.4))',
                  background: 'transparent',
                  color: 'var(--main-text)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 600
                }}
              >
                {lang === 'en' ? 'Cancel' : 'キャンセル'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const currentKey = explorerCategory || '__root__';
                  resetFolderCustomOrder(currentKey);
                  resetFolderCustomFolderOrder(currentKey);
                  setSortMode('date');
                  setSortDirection('desc');
                  setIsResetModalOpen(false);
                }}
                style={{
                  padding: '6px 14px',
                  borderRadius: '0px',
                  border: '1px solid var(--sb-accent, #2563eb)',
                  background: 'var(--sb-accent, #2563eb)',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 700
                }}
              >
                {lang === 'en' ? 'Reset to Date Order' : 'リセットして日付順に戻す'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
