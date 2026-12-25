import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAppContext, TTSSettings } from '../AppContext';
import { EditIcon, SaveIcon, MoveIcon, FolderIcon, SpeakerIcon, ReadIcon, DeleteIcon, CopyIcon, ShortcutIcon, UnlinkIcon, ImageIcon, SearchIcon } from './Icons';
import { ChevronsLeft, ChevronLeft, ChevronsRight, ChevronRight } from 'lucide-react';
import { extractFirstSentence, highlightText, highlightTextSafe, linkifyUrls, escHtml, getDirectoryHandleByPath, isImageFilename, cleanChatNoise, isNoiseLine, isAudioNoise, sortFoldersHierarchically, formatFolderDisplayPath } from '../utils';
import { applySettingsToDOM } from '../settingsSync';
import { MarkdownView } from './MarkdownView';
import { FolderExplorer } from './FolderExplorer';
import { ThemeQuickToggle } from './ThemeQuickToggle';
import { ImageViewer } from './ImageViewer';
import { FileMarkIcon, MarkOutlineIcon, MarkPickerGrid, normalizeMarkId } from '../fileMarks';
import {
  TtsVoiceOption,
  playLocalEdgeTtsQueue,
  stopLocalEdgeTts,
  pauseLocalEdgeTts,
  resumeLocalEdgeTts,
  isLocalEdgeTtsPlaying,
  isLocalEdgeTtsPaused,
  getLocalEdgeTtsChunkProgress,
  subscribeLocalEdgeTtsState,
  subscribeLocalEdgeTtsPauseState,
  splitTextChunksForLocalTts
} from '../localEdgeTts';

export const MainContent = () => {
  const {
    dirHandle, isFallbackMode, allFiles, searchQueries,
    currentFileObj, currentContent, isEditing, toggleEdit, saveFile,
    openMovePanel, deleteCurrentFile, renameCurrentFile,
    movePanelState, closeMovePanels, setMovePanelMode, physicalFolders, execBulkMove, moveToNewFolder,
    createShortcut, removeShortcut, execBulkShortcut, duplicateFile, execBulkDuplicate,
    fileShortcuts,
    renameFolder, deleteFolder, selectedFiles, selectedFileMap,
    toast, showToast,
    lang, t, speakerModeEnabled, ttsSettings, updateTtsSettings, voices, writingMode, setWritingMode,
    paperMode, paperColor, setPaperColor, setPaperMode, togglePaperMode, fileMarks, setFileMark, markColors, hasPrevFile, hasNextFile, goToPrevFile, goToNextFile,
    mainBgWhite, toggleMainBgWhite,
    showImageFiles, toggleShowImageFiles,
    isResuming, pendingResumeHandle, resumeSavedFolder, loading,
    viewMode, openExplorer,
    sidebarPosition,
    isNewFileModalOpen, newFileInitialCategory, closeNewFileDialog, createAndOpenFile, allCategories,
    createNewFolder, isNewFolderModalOpen, newFolderInitialParentPath, closeNewFolderDialog,
    moveFolder, isMoveFolderModalOpen, movingFolderPath, movingFolderPaths, openMoveFolderDialog, closeMoveFolderDialog, execBulkMoveFolders,
    sortMode, sortDirection, customFolderOrders, folderDisplayNames
  } = useAppContext();

  const sortedPhysicalFolders = useMemo(
    () => sortFoldersHierarchically(physicalFolders, sortMode, sortDirection, customFolderOrders),
    [physicalFolders, sortMode, sortDirection, customFolderOrders]
  );

  const [markPaletteOpen, setMarkPaletteOpen] = useState(false);
  const markPaletteRef = useRef<HTMLDivElement>(null);

  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameInputVal, setRenameInputVal] = useState('');
  const [titleInputVal, setTitleInputVal] = useState('');
  const [isAdvancedRenameMode, setIsAdvancedRenameMode] = useState(false);
  const modalBackdropMouseDownRef = useRef(false);

  const computeNewFilenameFromTitle = (title: string, origFilename: string) => {
    const trimmed = title.trim();
    if (!trimmed) return origFilename;
    const extMatch = origFilename.match(/(\.[^.]+)$/);
    const ext = extMatch ? extMatch[1] : '.txt';

    const prefixMatch = origFilename.match(/^(\d{4}-?\d{2}-?\d{2}_\d{2}-?\d{2}\.?_)/);
    if (prefixMatch) {
      return `${prefixMatch[1]}${trimmed}${ext}`;
    }
    return `${trimmed}${ext}`;
  };

  const openRenameModal = () => {
    if (!currentFileObj) return;
    setTitleInputVal(currentFileObj.title || '');
    setRenameInputVal(currentFileObj.filename);
    setIsAdvancedRenameMode(false);
    setIsRenameModalOpen(true);
  };

  const [folderRenameTarget, setFolderRenameTarget] = useState<{ name: string; handle: any } | null>(null);
  const [folderRenameInputVal, setFolderRenameInputVal] = useState('');

  const [newFileName, setNewFileName] = useState('');
  const [newFileCategory, setNewFileCategory] = useState('');

  const [newFolderModalName, setNewFolderModalName] = useState('');
  const [newFolderModalParent, setNewFolderModalParent] = useState('');
  const newFolderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isNewFileModalOpen) {
      setNewFileName('');
      setNewFileCategory(newFileInitialCategory || '');
    }
  }, [isNewFileModalOpen, newFileInitialCategory]);

  useEffect(() => {
    if (isNewFolderModalOpen) {
      setNewFolderModalName('');
      setNewFolderModalParent(newFolderInitialParentPath || '');
      setTimeout(() => {
        newFolderInputRef.current?.focus();
      }, 50);
    }
  }, [isNewFolderModalOpen, newFolderInitialParentPath]);

  const handleCreateFolderModalSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newFolderModalName.trim();
    if (!trimmed) return;

    let targetHandle = dirHandle;
    if (newFolderModalParent) {
      const found = physicalFolders.find(p => p.name === newFolderModalParent);
      if (found && found.handle) {
        targetHandle = found.handle;
      }
    }

    const success = await createNewFolder(targetHandle, newFolderModalParent, trimmed);
    if (success) {
      closeNewFolderDialog();
      setNewFolderModalName('');
      const fullPath = newFolderModalParent ? `${newFolderModalParent}/${trimmed}` : trimmed;
      openExplorer(fullPath);
      showToast(lang === 'en' ? `✓ Created folder 「${trimmed}」` : `✓ フォルダー「${trimmed}」を作成しました`, 'info');
    }
  };

  const [moveFolderDest, setMoveFolderDest] = useState('');
  const [moveFolderModalSearch, setMoveFolderModalSearch] = useState('');
  const [moveFolderModalExpanded, setMoveFolderModalExpanded] = useState<Record<string, boolean>>({});
  const moveFolderSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isMoveFolderModalOpen) {
      setMoveFolderDest('');
      setMoveFolderModalSearch('');
      setMoveFolderModalExpanded({});
    }
  }, [isMoveFolderModalOpen]);

  const moveFolderModalTreeData = useMemo(() => {
    const targets = movingFolderPaths && movingFolderPaths.length > 0
      ? movingFolderPaths
      : (movingFolderPath ? [movingFolderPath] : []);

    const eligibleFolders = sortedPhysicalFolders.filter(pf =>
      !targets.some(tp => pf.name === tp || pf.name.startsWith(tp + '/'))
    );

    const hasChildrenSet = new Set<string>();
    for (const cat of eligibleFolders) {
      const parts = cat.name.split('/');
      for (let i = 1; i < parts.length; i++) {
        hasChildrenSet.add(parts.slice(0, i).join('/'));
      }
    }

    const rawQuery = moveFolderModalSearch.trim().toLowerCase();
    const tokens = rawQuery ? rawQuery.split(/[\s　]+/).filter(Boolean) : [];
    const isSearching = tokens.length > 0;

    if (!isSearching) {
      const visibleFolders = eligibleFolders.filter(cat => {
        const parts = cat.name.split('/');
        for (let i = 1; i < parts.length; i++) {
          const anc = parts.slice(0, i).join('/');
          if (!moveFolderModalExpanded[anc]) return false;
        }
        return true;
      });
      return {
        eligibleFolders,
        hasChildrenSet,
        isSearching: false,
        visibleFolders,
        directMatchSet: new Set<string>(),
        autoExpandedSet: new Set<string>(),
        showRoot: true,
      };
    }

    const directMatchSet = new Set<string>();
    const visibleSet = new Set<string>();
    const autoExpandedSet = new Set<string>();

    for (const cat of eligibleFolders) {
      const lowerPath = cat.name.toLowerCase();
      if (tokens.every(tok => lowerPath.includes(tok))) {
        directMatchSet.add(cat.name);
        visibleSet.add(cat.name);
        const parts = cat.name.split('/');
        for (let i = 1; i < parts.length; i++) {
          const anc = parts.slice(0, i).join('/');
          visibleSet.add(anc);
          autoExpandedSet.add(anc);
        }
      }
    }

    const rootSearchText = 'all data ルート root 最上位階層 ルート直下';
    const showRoot = tokens.every(tok => rootSearchText.includes(tok));

    const visibleFolders = eligibleFolders.filter(cat => visibleSet.has(cat.name));
    return {
      eligibleFolders,
      hasChildrenSet,
      isSearching: true,
      visibleFolders,
      directMatchSet,
      autoExpandedSet,
      showRoot,
    };
  }, [sortedPhysicalFolders, movingFolderPath, movingFolderPaths, moveFolderModalSearch, moveFolderModalExpanded]);

  const toggleMoveFolderModalExpand = (folderPath: string) => {
    setMoveFolderModalExpanded(prev => ({
      ...prev,
      [folderPath]: !prev[folderPath],
    }));
  };

  const isAnyMoveFolderModalExpanded = useMemo(
    () => Array.from(moveFolderModalTreeData.hasChildrenSet).some(p => !!moveFolderModalExpanded[p]),
    [moveFolderModalTreeData.hasChildrenSet, moveFolderModalExpanded]
  );

  const toggleAllMoveFolderModal = () => {
    if (moveFolderModalTreeData.isSearching || moveFolderModalTreeData.hasChildrenSet.size === 0) return;
    if (isAnyMoveFolderModalExpanded) {
      setMoveFolderModalExpanded({});
    } else {
      const allOpen: Record<string, boolean> = {};
      moveFolderModalTreeData.hasChildrenSet.forEach(p => {
        allOpen[p] = true;
      });
      setMoveFolderModalExpanded(allOpen);
    }
  };

  const handleMoveFolderSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (movingFolderPaths && movingFolderPaths.length > 1) {
      const success = await execBulkMoveFolders(movingFolderPaths, moveFolderDest || null);
      if (success) {
        closeMoveFolderDialog();
      }
      return;
    }
    if (!movingFolderPath) return;
    const success = await moveFolder(movingFolderPath, moveFolderDest || null);
    if (success) {
      closeMoveFolderDialog();
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (markPaletteRef.current && !markPaletteRef.current.contains(e.target as Node)) {
        setMarkPaletteOpen(false);
      }
    };
    if (markPaletteOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [markPaletteOpen]);

  const [currentLH, setCurrentLH] = useState(() => localStorage.getItem('lv_lineHeight') || '1.8');
  const [currentFS, setCurrentFS] = useState(() => localStorage.getItem('lv_fontSize') || '15');

  useEffect(() => {
    const handleSettingsChanged = () => {
      setCurrentLH(localStorage.getItem('lv_lineHeight') || '1.8');
      setCurrentFS(localStorage.getItem('lv_fontSize') || '15');
    };
    window.addEventListener('settingsChanged', handleSettingsChanged);
    return () => window.removeEventListener('settingsChanged', handleSettingsChanged);
  }, []);

  const stepLineHeight = (delta: number) => {
    const current = parseFloat(currentLH) || 1.8;
    let nextVal = +(current + delta * 0.1).toFixed(1);
    nextVal = Math.min(3.0, Math.max(1.1, nextVal));
    const strVal = nextVal.toFixed(1);
    localStorage.setItem('lv_lineHeight', strVal);
    setCurrentLH(strVal);
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const stepFontSize = (delta: number) => {
    const current = parseInt(currentFS, 10) || 15;
    const nextVal = Math.min(32, Math.max(11, current + delta));
    const strVal = String(nextVal);
    localStorage.setItem('lv_fontSize', strVal);
    setCurrentFS(strVal);
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollAnimationFrameRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const startScrolling = (direction: 'left' | 'right') => {
    if (scrollAnimationFrameRef.current) return;
    const speed = direction === 'left' ? -7 : 7;
    const step = () => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollLeft += speed;
        scrollAnimationFrameRef.current = requestAnimationFrame(step);
      }
    };
    scrollAnimationFrameRef.current = requestAnimationFrame(step);
  };

  const stopScrolling = () => {
    if (scrollAnimationFrameRef.current) {
      cancelAnimationFrame(scrollAnimationFrameRef.current);
      scrollAnimationFrameRef.current = null;
    }
  };

  const scrollToStart = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    // 一遍にパッとジャンプ（アニメーションなし）
    el.scrollTo({ left: 0, behavior: 'auto' });
    setTimeout(() => {
      if (el.scrollLeft < 0) {
        el.scrollTo({ left: 0, behavior: 'auto' });
      }
    }, 20);
  };

  const scrollToEnd = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    // 一遍にパッとジャンプ（アニメーションなし）
    el.scrollTo({ left: -el.scrollWidth, behavior: 'auto' });
    setTimeout(() => {
      if (el.scrollLeft === 0 && el.scrollWidth > el.clientWidth) {
        el.scrollTo({ left: -(el.scrollWidth - el.clientWidth), behavior: 'auto' });
      }
    }, 20);
  };

  const stepScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    // 1クリックで進みすぎないよう、ちょっとだけ（約55px・2〜3行分）進む
    const delta = direction === 'left' ? -55 : 55;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleArrowMouseDown = (direction: 'left' | 'right') => {
    stepScroll(direction);
    longPressTimerRef.current = window.setTimeout(() => {
      startScrolling(direction);
    }, 220);
  };

  const handleArrowMouseUp = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    stopScrolling();
  };

  const renderVerticalNavArrows = () => (
    <>
      <div className="vertical-scroll-nav-group left-group">
        <button
          className="scroll-arrow-btn"
          onClick={scrollToEnd}
          title={lang === 'en' ? 'Jump to end (last page)' : '一番後ろ（末尾）へジャンプ'}
          aria-label="Jump to end"
        >
          <ChevronsLeft size={18} strokeWidth={2.4} />
        </button>
        <button
          className="scroll-arrow-btn"
          onMouseDown={() => handleArrowMouseDown('left')}
          onMouseUp={handleArrowMouseUp}
          onMouseLeave={handleArrowMouseUp}
          onTouchStart={() => handleArrowMouseDown('left')}
          onTouchEnd={handleArrowMouseUp}
          title={lang === 'en' ? 'Scroll left' : '左へスクロール'}
          aria-label="Scroll left"
        >
          <ChevronLeft size={18} strokeWidth={2.4} />
        </button>
      </div>

      <div className="vertical-scroll-nav-group right-group">
        <button
          className="scroll-arrow-btn"
          onClick={scrollToStart}
          title={lang === 'en' ? 'Jump to beginning (first page)' : '一番前（先頭）へジャンプ'}
          aria-label="Jump to start"
        >
          <ChevronsRight size={18} strokeWidth={2.4} />
        </button>
        <button
          className="scroll-arrow-btn"
          onMouseDown={() => handleArrowMouseDown('right')}
          onMouseUp={handleArrowMouseUp}
          onMouseLeave={handleArrowMouseUp}
          onTouchStart={() => handleArrowMouseDown('right')}
          onTouchEnd={handleArrowMouseUp}
          title={lang === 'en' ? 'Scroll right' : '右へスクロール'}
          aria-label="Scroll right"
        >
          <ChevronRight size={18} strokeWidth={2.4} />
        </button>
      </div>
    </>
  );

  useEffect(() => {
    return () => {
      if (scrollAnimationFrameRef.current) {
        cancelAnimationFrame(scrollAnimationFrameRef.current);
      }
    };
  }, []);

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const updateScrollNavVisibility = (el?: HTMLElement | null) => {
    if (writingMode === 'vertical' && !isEditing) {
      setShowScrollTop(false);
      setShowScrollBottom(false);
      return;
    }
    const target = el ?? document.getElementById('content-area');
    if (!target) {
      setShowScrollTop(false);
      setShowScrollBottom(false);
      return;
    }
    const maxScroll = target.scrollHeight - target.clientHeight;
    const nextShowTop = target.scrollTop > 150;
    const nextShowBottom = maxScroll > 150 && (maxScroll - target.scrollTop) > 80;
    setShowScrollTop(prev => (prev !== nextShowTop ? nextShowTop : prev));
    setShowScrollBottom(prev => (prev !== nextShowBottom ? nextShowBottom : prev));
  };

  const handleContentScroll = (e: React.UIEvent<HTMLDivElement>) => {
    updateScrollNavVisibility(e.currentTarget);
  };
  const scrollToTop = () => {
    const contentAreaEl = document.getElementById('content-area');
    if (contentAreaEl) {
      contentAreaEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  const scrollToBottom = () => {
    const contentAreaEl = document.getElementById('content-area');
    if (contentAreaEl) {
      contentAreaEl.scrollTo({ top: contentAreaEl.scrollHeight, behavior: 'smooth' });
    }
  };

  const [editValue, setEditValue] = useState("");
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);

  // プレビューモード（2分割リアルタイムプレビュー）のフラグ
  // 編集モード開始時は常に何も加工していない原稿編集画面（全画面）から開始する
  const [isSplitPreview, setIsSplitPreview] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setIsSplitPreview(false);
    }
  }, [isEditing]);

  // プレビューペイン独自の縦横表示切り替え（HORIZ / VERT）
  const [previewWritingMode, setPreviewWritingMode] = useState<'horizontal' | 'vertical'>(() => writingMode);

  useEffect(() => {
    setPreviewWritingMode(writingMode);
  }, [writingMode]);

  const splitVerticalScrollRef = useRef<HTMLDivElement>(null);
  const splitHorizontalScrollRef = useRef<HTMLDivElement>(null);

  // 二分割プレビューエリア内でのホイールスクロール時に、外側ページ（#content-area）が縦に上下動してしまうのを完全に防ぐ
  useEffect(() => {
    if (!isSplitPreview || !isEditing) return;

    if (previewWritingMode === 'vertical') {
      const el = splitVerticalScrollRef.current;
      if (!el) return;

      const handleWheel = (e: WheelEvent) => {
        // 外側の縦スクロールへの連動・伝播を完全に遮断
        e.preventDefault();
        e.stopPropagation();
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        el.scrollLeft -= delta;
      };

      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        el.removeEventListener('wheel', handleWheel);
      };
    } else {
      const el = splitHorizontalScrollRef.current;
      if (!el) return;

      const handleWheel = (e: WheelEvent) => {
        // 横書きプレビューでスクロール時に外側の縦スクロールが連動してしまうのを防止
        const isAtTop = el.scrollTop <= 0 && e.deltaY < 0;
        const isAtBottom = el.scrollHeight - el.scrollTop <= el.clientHeight + 1 && e.deltaY > 0;
        if (isAtTop || isAtBottom) {
          e.preventDefault();
          e.stopPropagation();
        }
      };

      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        el.removeEventListener('wheel', handleWheel);
      };
    }
  }, [isSplitPreview, isEditing, previewWritingMode]);

  const toggleSplitPreview = () => {
    setIsSplitPreview(prev => !prev);
  };

  const splitScrollAnimationFrameRef = useRef<number | null>(null);
  const splitLongPressTimerRef = useRef<number | null>(null);

  const startSplitScrolling = (direction: 'left' | 'right') => {
    if (splitScrollAnimationFrameRef.current) return;
    const speed = direction === 'left' ? -8 : 8;
    const step = () => {
      if (splitVerticalScrollRef.current) {
        splitVerticalScrollRef.current.scrollLeft += speed;
        splitScrollAnimationFrameRef.current = requestAnimationFrame(step);
      }
    };
    splitScrollAnimationFrameRef.current = requestAnimationFrame(step);
  };

  const stopSplitScrolling = () => {
    if (splitScrollAnimationFrameRef.current) {
      cancelAnimationFrame(splitScrollAnimationFrameRef.current);
      splitScrollAnimationFrameRef.current = null;
    }
  };

  const splitScrollToStart = () => {
    const el = splitVerticalScrollRef.current;
    if (!el) return;
    el.scrollTo({ left: 0, behavior: 'auto' });
    setTimeout(() => {
      if (el.scrollLeft < 0) {
        el.scrollTo({ left: 0, behavior: 'auto' });
      }
    }, 20);
  };

  const splitScrollToEnd = () => {
    const el = splitVerticalScrollRef.current;
    if (!el) return;
    el.scrollTo({ left: -el.scrollWidth, behavior: 'auto' });
    setTimeout(() => {
      if (el.scrollLeft === 0 && el.scrollWidth > el.clientWidth) {
        el.scrollTo({ left: -(el.scrollWidth - el.clientWidth), behavior: 'auto' });
      }
    }, 20);
  };

  const splitStepScroll = (direction: 'left' | 'right') => {
    const el = splitVerticalScrollRef.current;
    if (!el) return;
    const delta = direction === 'left' ? -70 : 70;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleSplitArrowMouseDown = (direction: 'left' | 'right') => {
    splitStepScroll(direction);
    splitLongPressTimerRef.current = window.setTimeout(() => {
      startSplitScrolling(direction);
    }, 220);
  };

  const handleSplitArrowMouseUp = () => {
    if (splitLongPressTimerRef.current) {
      clearTimeout(splitLongPressTimerRef.current);
      splitLongPressTimerRef.current = null;
    }
    stopSplitScrolling();
  };

  useEffect(() => {
    return () => {
      if (splitScrollAnimationFrameRef.current) {
        cancelAnimationFrame(splitScrollAnimationFrameRef.current);
      }
      if (splitLongPressTimerRef.current) {
        clearTimeout(splitLongPressTimerRef.current);
      }
    };
  }, []);

  const renderSplitVerticalNavArrows = () => (
    <>
      <div className="vertical-scroll-nav-group split-nav-group left-group">
        <button
          type="button"
          className="scroll-arrow-btn split-arrow-btn"
          onClick={splitScrollToEnd}
          title={lang === 'en' ? 'Jump to end (last page)' : '一番後ろ（末尾）へジャンプ'}
          aria-label="Jump to end"
        >
          <ChevronsLeft size={16} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          className="scroll-arrow-btn split-arrow-btn"
          onMouseDown={() => handleSplitArrowMouseDown('left')}
          onMouseUp={handleSplitArrowMouseUp}
          onMouseLeave={handleSplitArrowMouseUp}
          onTouchStart={() => handleSplitArrowMouseDown('left')}
          onTouchEnd={handleSplitArrowMouseUp}
          title={lang === 'en' ? 'Scroll left' : '左へスクロール'}
          aria-label="Scroll left"
        >
          <ChevronLeft size={16} strokeWidth={2.4} />
        </button>
      </div>

      <div className="vertical-scroll-nav-group split-nav-group right-group">
        <button
          type="button"
          className="scroll-arrow-btn split-arrow-btn"
          onClick={splitScrollToStart}
          title={lang === 'en' ? 'Jump to beginning (first page)' : '一番前（先頭）へジャンプ'}
          aria-label="Jump to start"
        >
          <ChevronsRight size={16} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          className="scroll-arrow-btn split-arrow-btn"
          onMouseDown={() => handleSplitArrowMouseDown('right')}
          onMouseUp={handleSplitArrowMouseUp}
          onMouseLeave={handleSplitArrowMouseUp}
          onTouchStart={() => handleSplitArrowMouseDown('right')}
          onTouchEnd={handleSplitArrowMouseUp}
          title={lang === 'en' ? 'Scroll right' : '右へスクロール'}
          aria-label="Scroll right"
        >
          <ChevronRight size={16} strokeWidth={2.4} />
        </button>
      </div>
    </>
  );

  const [splitScrollPercent, setSplitScrollPercent] = useState(0);

  // 縦書きプレビューのスクロール位置（先頭0% 〜 末尾100%）をリアルタイムに追従
  useEffect(() => {
    if (!isSplitPreview || !isEditing || previewWritingMode !== 'vertical') return;
    const el = splitVerticalScrollRef.current;
    if (!el) return;

    const updateProgress = () => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) {
        setSplitScrollPercent(0);
        return;
      }
      const cur = Math.abs(el.scrollLeft);
      const pct = Math.min(100, Math.max(0, (cur / maxScroll) * 100));
      setSplitScrollPercent(pct);
    };

    el.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
    return () => el.removeEventListener('scroll', updateProgress);
  }, [isSplitPreview, isEditing, previewWritingMode, editValue]);

  // 下部スクラバーバーのクリックによる任意位置へのスムーズジャンプ
  const handleScrubberClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = splitVerticalScrollRef.current;
    const track = e.currentTarget;
    if (!el || !track) return;

    const rect = track.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    // 右側が先頭(0%)、左側が末尾(100%)
    const pct = Math.min(1, Math.max(0, (rect.width - clickX) / rect.width));
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;

    el.scrollTo({ left: - (pct * maxScroll), behavior: 'smooth' });
    setTimeout(() => {
      if (el.scrollLeft === 0 && pct > 0) {
        el.scrollTo({ left: (1 - pct) * maxScroll, behavior: 'smooth' });
      }
    }, 20);
  };

  // 表示・読み上げ用にUIノイズ文言（クリップボードコピー失敗等の混入文）をクリーンアップしたテキスト
  const displayContent = React.useMemo(() => {
    return cleanChatNoise(currentContent || '');
  }, [currentContent]);

  const displayLines = React.useMemo(() => {
    return displayContent ? displayContent.split('\n') : [];
  }, [displayContent]);

  // 話者モードONのときのみ話者分割ループを実行＆メモ化（OFF時の無駄な全行走査を排除）
  const speakerMsgs = React.useMemo(() => {
    if (!speakerModeEnabled || !displayContent) return [];
    const msgs: { speaker: string; text: string }[] = [];
    displayLines.forEach(line => {
      const t = line.trim();
      if (!t || isNoiseLine(t)) return;
      const m = line.match(/^([^:：]{1,10})[:：]\s*(.*)$/);
      if (m) {
        const textPart = cleanChatNoise(m[2]).trim();
        if (textPart) {
          msgs.push({ speaker: m[1].trim(), text: textPart });
        }
      } else {
        const cleanedLine = cleanChatNoise(line).trim();
        if (cleanedLine) {
          if (msgs.length) msgs[msgs.length - 1].text += '\n' + cleanedLine;
          else msgs.push({ speaker: '—', text: cleanedLine });
        }
      }
    });
    return msgs;
  }, [displayContent, displayLines, speakerModeEnabled]);

  useEffect(() => {
    setEditValue(currentContent || "");
  }, [currentContent, isEditing]);

  // 編集モード開始時の初期フォーカス（DOMの高さをJavaScriptで直接書き換えないことでガタつきやスクロール跳ねを完全防止）
  useEffect(() => {
    if (isEditing && editTextareaRef.current) {
      editTextareaRef.current.focus();
    }
  }, [isEditing]);

  const playbackChunksRef = useRef<string[]>([]);
  const playbackChunkIndexRef = useRef<number>(0);
  const nativeSessionIdRef = useRef<number>(0);
  const nativeChunkCharRatioRef = useRef<number>(0);
  const nativeRestartTimerRef = useRef<number | null>(null);
  const activePlaybackVoiceURIRef = useRef<string>('');
  const isPausedAudioRef = useRef<boolean>(false);
  const pausedNativeChunkIndexRef = useRef<number | null>(null);
  const spaceHandledOnKeydownRef = useRef<boolean>(false);

  const isAnyAudioSpeaking = () =>
    Boolean(
      (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending || window.speechSynthesis.paused)) ||
      isLocalEdgeTtsPlaying() ||
      nativeRestartTimerRef.current !== null ||
      pausedNativeChunkIndexRef.current !== null ||
      (isPausedAudioRef.current && playbackChunksRef.current.length > 0)
    );

  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isPausedAudio, setIsPausedAudio] = useState(false);

  const clearNativeRestartTimer = () => {
    if (nativeRestartTimerRef.current !== null) {
      window.clearTimeout(nativeRestartTimerRef.current);
      nativeRestartTimerRef.current = null;
    }
  };

  const syncPlayingState = React.useCallback(() => {
    const speaking = isAnyAudioSpeaking();
    setIsPlayingAudio(speaking);
    const localPausedNow = isLocalEdgeTtsPaused();
    const nativePausedNow = Boolean(window.speechSynthesis?.paused);
    const paused = localPausedNow || nativePausedNow || (isPausedAudioRef.current && speaking);
    if (!speaking && isPausedAudioRef.current) {
      isPausedAudioRef.current = false;
      pausedNativeChunkIndexRef.current = null;
    }
    setIsPausedAudio(paused);
  }, []);

  useEffect(() => {
    syncPlayingState();
    const unsubLocal = subscribeLocalEdgeTtsState(syncPlayingState);
    const unsubLocalPause = subscribeLocalEdgeTtsPauseState(syncPlayingState);
    const handleExternalStop = () => {
      nativeSessionIdRef.current += 1;
      clearNativeRestartTimer();
      isPausedAudioRef.current = false;
      pausedNativeChunkIndexRef.current = null;
      setIsPausedAudio(false);
      playbackChunksRef.current = [];
      playbackChunkIndexRef.current = 0;
      nativeChunkCharRatioRef.current = 0;
      activePlaybackVoiceURIRef.current = '';
      setIsPlayingAudio(false);
    };
    window.addEventListener('ttsStoppedExternally', handleExternalStop);
    return () => {
      unsubLocal();
      unsubLocalPause();
      window.removeEventListener('ttsStoppedExternally', handleExternalStop);
    };
  }, [syncPlayingState]);

  // 音声再生・一時停止中のみ200msポーリングを行い、待機時の不要なバックグラウンド処理を削減
  useEffect(() => {
    if (!isPlayingAudio && !isPausedAudio) return;
    const handleInterval = setInterval(syncPlayingState, 200);
    return () => clearInterval(handleInterval);
  }, [isPlayingAudio, isPausedAudio, syncPlayingState]);

  const stopAudio = () => {
    nativeSessionIdRef.current += 1;
    clearNativeRestartTimer();
    isPausedAudioRef.current = false;
    pausedNativeChunkIndexRef.current = null;
    setIsPausedAudio(false);
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }
    stopLocalEdgeTts();
    playbackChunksRef.current = [];
    playbackChunkIndexRef.current = 0;
    nativeChunkCharRatioRef.current = 0;
    activePlaybackVoiceURIRef.current = '';
    setIsPlayingAudio(false);
  };

  // ファイル切替や編集モード切り替え時に音声を自動停止
  useEffect(() => {
    stopAudio();
  }, [currentFileObj, isEditing]);

  useEffect(() => {
    applySettingsToDOM();

    const contentAreaEl = document.getElementById('content-area');
    if (contentAreaEl) {
      contentAreaEl.scrollTop = 0;
      contentAreaEl.scrollLeft = 0;
    }
  }, [writingMode, currentFileObj, speakerModeEnabled]);

  useEffect(() => {
    if (viewMode !== 'reader' || !currentFileObj) {
      setShowScrollTop(false);
      setShowScrollBottom(false);
      return;
    }
    const check = () => updateScrollNavVisibility();
    const rafId = requestAnimationFrame(check);
    const timerId = window.setTimeout(check, 80);

    const el = document.getElementById('content-area');
    const innerEl = document.getElementById('content-inner');
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && (el || innerEl)) {
      observer = new ResizeObserver(check);
      if (el) observer.observe(el);
      if (innerEl) observer.observe(innerEl);
    }
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      observer?.disconnect();
    };
  }, [viewMode, currentFileObj, writingMode, isEditing, displayContent, speakerModeEnabled, currentFS, currentLH, paperMode]);

  const playChunksFromIndex = (
    chunks: string[],
    startIndex: number,
    settingsOverride?: TTSSettings
  ) => {
    const wasNativeSpeaking = Boolean(
      window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending || window.speechSynthesis.paused)
    );
    nativeSessionIdRef.current += 1;
    clearNativeRestartTimer();
    isPausedAudioRef.current = false;
    pausedNativeChunkIndexRef.current = null;
    setIsPausedAudio(false);
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }
    stopLocalEdgeTts();

    if (chunks.length === 0 || startIndex >= chunks.length) {
      playbackChunksRef.current = [];
      playbackChunkIndexRef.current = 0;
      nativeChunkCharRatioRef.current = 0;
      activePlaybackVoiceURIRef.current = '';
      setIsPlayingAudio(false);
      return;
    }

    const activeSettings = settingsOverride || ttsSettings;
    const v = voices.find(voice => voice.voiceURI === activeSettings.voiceURI);

    playbackChunksRef.current = chunks;
    playbackChunkIndexRef.current = startIndex;
    nativeChunkCharRatioRef.current = 0;
    activePlaybackVoiceURIRef.current = activeSettings.voiceURI;

    if (v?.isLocalEdge && v.localEdgeVoice) {
      const remainingChunks = chunks.slice(startIndex);
      setIsPlayingAudio(true);
      playLocalEdgeTtsQueue(remainingChunks, {
        voice: v.localEdgeVoice,
        rate: activeSettings.rate,
        pitch: activeSettings.pitch,
        volume: activeSettings.volume,
        onChunkStart: (offset) => {
          playbackChunkIndexRef.current = startIndex + offset;
        },
        onComplete: () => {
          playbackChunksRef.current = [];
          playbackChunkIndexRef.current = 0;
          activePlaybackVoiceURIRef.current = '';
        },
        onError: (msg) => {
          showToast(msg, 'warn');
          playbackChunksRef.current = [];
          playbackChunkIndexRef.current = 0;
          activePlaybackVoiceURIRef.current = '';
          setIsPlayingAudio(false);
        }
      });
      return;
    }

    if (!window.speechSynthesis) {
      playbackChunksRef.current = [];
      playbackChunkIndexRef.current = 0;
      activePlaybackVoiceURIRef.current = '';
      setIsPlayingAudio(false);
      return;
    }

    const mySessionId = nativeSessionIdRef.current;
    const speakStep = (idx: number) => {
      if (nativeSessionIdRef.current !== mySessionId) return;
      if (isPausedAudioRef.current) {
        pausedNativeChunkIndexRef.current = idx;
        return;
      }
      if (idx >= chunks.length) {
        playbackChunksRef.current = [];
        playbackChunkIndexRef.current = 0;
        nativeChunkCharRatioRef.current = 0;
        activePlaybackVoiceURIRef.current = '';
        isPausedAudioRef.current = false;
        pausedNativeChunkIndexRef.current = null;
        setIsPausedAudio(false);
        setIsPlayingAudio(false);
        return;
      }

      playbackChunkIndexRef.current = idx;
      nativeChunkCharRatioRef.current = 0;

      const chunkText = chunks[idx];
      const u = new SpeechSynthesisUtterance(chunkText);
      if (v?.nativeVoice) u.voice = v.nativeVoice;
      u.rate = activeSettings.rate;
      u.volume = activeSettings.volume;
      u.pitch = activeSettings.pitch;

      u.onboundary = (ev) => {
        if (nativeSessionIdRef.current === mySessionId && chunkText.length > 0 && typeof ev.charIndex === 'number') {
          nativeChunkCharRatioRef.current = Math.min(1, ev.charIndex / chunkText.length);
        }
      };
      u.onend = () => {
        if (nativeSessionIdRef.current !== mySessionId) return;
        speakStep(idx + 1);
      };
      u.onerror = (ev) => {
        if (nativeSessionIdRef.current !== mySessionId) return;
        if (ev.error === 'interrupted' || ev.error === 'canceled') return;
        playbackChunksRef.current = [];
        playbackChunkIndexRef.current = 0;
        nativeChunkCharRatioRef.current = 0;
        activePlaybackVoiceURIRef.current = '';
        isPausedAudioRef.current = false;
        pausedNativeChunkIndexRef.current = null;
        setIsPausedAudio(false);
        setIsPlayingAudio(false);
      };

      window.speechSynthesis.speak(u);
    };

    setIsPlayingAudio(true);
    if (wasNativeSpeaking) {
      // Chromiumでcancel()直後のspeak()が稀に無視される現象を防ぐため微小ディレイ後に再開
      nativeRestartTimerRef.current = window.setTimeout(() => {
        nativeRestartTimerRef.current = null;
        speakStep(startIndex);
      }, 40);
    } else {
      speakStep(startIndex);
    }
  };

  const pauseAudio = () => {
    if (isPausedAudioRef.current || isLocalEdgeTtsPaused() || window.speechSynthesis?.paused) return;

    if (isLocalEdgeTtsPlaying()) {
      isPausedAudioRef.current = true;
      setIsPausedAudio(true);
      void pauseLocalEdgeTts();
      return;
    }

    const hasNativeActive = Boolean(
      (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) ||
      nativeRestartTimerRef.current !== null
    );
    if (!hasNativeActive) return;

    isPausedAudioRef.current = true;
    setIsPausedAudio(true);

    if (nativeRestartTimerRef.current !== null) {
      clearNativeRestartTimer();
      pausedNativeChunkIndexRef.current = playbackChunkIndexRef.current;
      return;
    }

    if (window.speechSynthesis) {
      window.speechSynthesis.pause();
    }
  };

  const resumeAudio = () => {
    if (!isPausedAudioRef.current && !isLocalEdgeTtsPaused() && !window.speechSynthesis?.paused) return;

    isPausedAudioRef.current = false;
    setIsPausedAudio(false);

    if (isLocalEdgeTtsPlaying() || isLocalEdgeTtsPaused()) {
      void resumeLocalEdgeTts();
      return;
    }

    if (pausedNativeChunkIndexRef.current !== null) {
      const resumeIdx = pausedNativeChunkIndexRef.current;
      pausedNativeChunkIndexRef.current = null;
      if (playbackChunksRef.current.length > 0) {
        playChunksFromIndex(playbackChunksRef.current, resumeIdx);
      } else {
        setIsPlayingAudio(false);
      }
      return;
    }

    if (window.speechSynthesis) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      } else if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending && playbackChunksRef.current.length > 0) {
        playChunksFromIndex(playbackChunksRef.current, playbackChunkIndexRef.current);
      }
    }
  };

  const togglePauseAudio = () => {
    if (isPausedAudioRef.current || isLocalEdgeTtsPaused() || window.speechSynthesis?.paused) {
      resumeAudio();
    } else if (isAnyAudioSpeaking() || isPlayingAudio) {
      pauseAudio();
    }
  };

  const togglePauseAudioRef = useRef(togglePauseAudio);
  togglePauseAudioRef.current = togglePauseAudio;
  const isAnyAudioSpeakingRef = useRef(isAnyAudioSpeaking);
  isAnyAudioSpeakingRef.current = isAnyAudioSpeaking;
  const isPlayingAudioRef = useRef(isPlayingAudio);
  isPlayingAudioRef.current = isPlayingAudio;
  const isEditingRef = useRef(isEditing);
  isEditingRef.current = isEditing;

  useEffect(() => {
    const isSpaceKey = (e: KeyboardEvent) => e.code === 'Space' || e.key === ' ';
    const isEditableElement = (el: Element | null): boolean => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (el.isContentEditable) return true;
      return Boolean(el.closest('[contenteditable="true"]'));
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isSpaceKey(e)) return;
      if (e.isComposing || e.keyCode === 229) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;

      const target = e.target as Element | null;
      const activeEl = document.activeElement;
      if (isEditableElement(target) || isEditableElement(activeEl)) return;
      if (isEditingRef.current) return;

      const audioActive =
        isAnyAudioSpeakingRef.current() ||
        isPlayingAudioRef.current ||
        isPausedAudioRef.current ||
        isLocalEdgeTtsPaused() ||
        Boolean(window.speechSynthesis?.paused);

      if (!audioActive) return;

      e.preventDefault();
      e.stopPropagation();
      spaceHandledOnKeydownRef.current = true;
      if (!e.repeat) {
        togglePauseAudioRef.current();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!isSpaceKey(e)) return;
      if (spaceHandledOnKeydownRef.current) {
        spaceHandledOnKeydownRef.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
    };
  }, []);

  const playFromIndex = (texts: string[], startIndex: number) => {
    const validTexts: string[] = [];
    for (let i = startIndex; i < texts.length; i++) {
      const raw = texts[i];
      if (raw && raw.trim() && !isAudioNoise(raw)) {
        const cleaned = cleanChatNoise(raw).trim();
        if (cleaned && !isAudioNoise(cleaned)) {
          validTexts.push(cleaned);
        }
      }
    }
    if (validTexts.length === 0) {
      stopAudio();
      return;
    }

    const chunks = splitTextChunksForLocalTts(validTexts);
    if (chunks.length === 0) {
      stopAudio();
      return;
    }

    playChunksFromIndex(chunks, 0);
  };

  const switchVoiceAndContinue = (nextSettings: TTSSettings) => {
    const isSpeaking = isAnyAudioSpeaking() || isPlayingAudio;
    const chunks = playbackChunksRef.current;
    if (!isSpeaking || chunks.length === 0) return;

    const currentIdx = playbackChunkIndexRef.current;
    const progress = isLocalEdgeTtsPlaying()
      ? getLocalEdgeTtsChunkProgress()
      : nativeChunkCharRatioRef.current;
    const resumeIdx = progress >= 0.75 && currentIdx + 1 < chunks.length
      ? currentIdx + 1
      : currentIdx;

    playChunksFromIndex(chunks, resumeIdx, nextSettings);
  };

  // 設定パネル側からボイスが切り替えられた場合も再生中なら続きから切り替え
  useEffect(() => {
    if (
      activePlaybackVoiceURIRef.current &&
      activePlaybackVoiceURIRef.current !== ttsSettings.voiceURI &&
      (isAnyAudioSpeaking() || isPlayingAudio) &&
      playbackChunksRef.current.length > 0
    ) {
      switchVoiceAndContinue(ttsSettings);
    }
  }, [ttsSettings.voiceURI]);

  const getToolbarVoiceLabel = (v: TtsVoiceOption): string => {
    if (v.isLocalEdge) {
      if (v.localEdgeVoice === 'ja-JP-KeitaNeural') return '啓太 (Local)';
      return '七海 (Local)';
    }
    const lower = ((v.name || '') + ' ' + (v.voiceURI || '')).toLowerCase();
    const raw = (v.name || '') + ' ' + (v.voiceURI || '');
    if (lower.includes('nanami') || raw.includes('七海') || raw.includes('ななみ')) return '七海 (Edge)';
    if (lower.includes('keita') || raw.includes('啓太') || raw.includes('けいた')) return '啓太 (Edge)';
    if (lower.includes('haruka') || raw.includes('遥') || raw.includes('はるか')) return '遥';
    if (lower.includes('ichiro') || raw.includes('一郎')) return '一郎';
    return v.name;
  };

  const handleLinePlayOrStop = (texts: string[], startIndex: number) => {
    const isSpeaking = isAnyAudioSpeaking() || isPlayingAudio;
    if (isSpeaking) {
      stopAudio();
      return;
    }
    playFromIndex(texts, startIndex);
  };

  const handleLinePlayOrStopRef = useRef(handleLinePlayOrStop);
  handleLinePlayOrStopRef.current = handleLinePlayOrStop;
  const displayLinesRef = useRef(displayLines);
  displayLinesRef.current = displayLines;
  const toggleEditRef = useRef(toggleEdit);
  toggleEditRef.current = toggleEdit;

  const handlePlainPlayFromLine = React.useCallback((i: number) => {
    handleLinePlayOrStopRef.current(displayLinesRef.current, i);
  }, []);

  const handleStableDoubleClickToEdit = React.useCallback(() => {
    toggleEditRef.current();
  }, []);

  const renderContent = () => {
    if (!currentFileObj) return null;
    
    if (isEditing) {
      if (isSplitPreview) {
        return (
          <div className="split-editor-wrapper">
            <div className="split-editor-pane left-pane">
              <div className="split-pane-header">
                <span className="split-pane-title">
                  <EditIcon /> {lang === 'en' ? 'RAW SOURCE CODE (UNTOUCHED)' : '編集画面（原本コード：# 記号・HTMLタグそのまま）'}
                </span>
                <span className="split-pane-meta">
                  CHARS: {editValue.length.toLocaleString()} | LINES: {editValue.split('\n').length.toLocaleString()}
                </span>
              </div>
              <textarea 
                id="edit-area" 
                className="split-textarea"
                ref={editTextareaRef}
                value={editValue} 
                onChange={e => {
                  setEditValue(e.target.value);
                }}
                onKeyDown={e => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                    e.preventDefault();
                    saveFile(editValue);
                  }
                }}
                placeholder={lang === 'en' ? 'Type content here...' : 'テキスト、Markdown（#等）、HTMLを入力してください...'}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
              />
            </div>
            <div className="split-editor-pane right-pane">
              <div className="split-pane-header">
                <span className="split-pane-title">
                  <ReadIcon /> {lang === 'en' ? 'REALTIME PREVIEW' : 'リアルタイムプレビュー'}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div className="layout-toggle-group" style={{ display: 'inline-flex', gap: '2px' }}>
                    <button
                      type="button"
                      className={`tool-btn-mini ${previewWritingMode === 'horizontal' ? 'primary' : ''}`}
                      onClick={() => setPreviewWritingMode('horizontal')}
                      title={lang === 'en' ? 'Horizontal Preview' : 'プレビューを横書きに切り替え'}
                    >
                      HORIZ
                    </button>
                    <button
                      type="button"
                      className={`tool-btn-mini ${previewWritingMode === 'vertical' ? 'primary' : ''}`}
                      onClick={() => setPreviewWritingMode('vertical')}
                      title={lang === 'en' ? 'Vertical Preview' : 'プレビューを縦書きに切り替え'}
                    >
                      VERT
                    </button>
                    {previewWritingMode === 'vertical' && (
                      <div className="split-quick-jump-group" style={{ display: 'inline-flex', gap: '2px', marginLeft: '6px' }}>
                        <button
                          type="button"
                          className="tool-btn-mini"
                          onClick={splitScrollToEnd}
                          title={lang === 'en' ? 'Jump to end (last page / left)' : '一番後ろ（末尾）へジャンプ'}
                        >
                          {lang === 'en' ? '|◀ END' : '|◀ 末尾'}
                        </button>
                        <button
                          type="button"
                          className="tool-btn-mini"
                          onClick={splitScrollToStart}
                          title={lang === 'en' ? 'Jump to beginning (first page / right)' : '一番前（先頭）へジャンプ'}
                        >
                          {lang === 'en' ? '先頭 ▶|' : '先頭 ▶|'}
                        </button>
                      </div>
                    )}
                  </div>
                  <span className="split-pane-meta status-badge">
                    PREVIEW MODE: ON
                  </span>
                </div>
              </div>
              {previewWritingMode === 'vertical' ? (
                <div className="split-preview-body mode-vertical">
                  {renderSplitVerticalNavArrows()}
                  <div 
                    ref={splitVerticalScrollRef}
                    className="vertical-scroll-content split-vertical-scroll"
                  >
                    <div className="vertical-writing-text-inner" style={{ minHeight: '100%' }}>
                      <MarkdownView
                        content={editValue}
                        searchQueries={[]}
                        writingMode="vertical"
                        lang={lang}
                        isPlayingAudio={isPlayingAudio}
                        onPlayFromLine={i => {
                          handleLinePlayOrStop(editValue.split('\n'), i);
                        }}
                      />
                    </div>
                  </div>
                  {/* 下部に常時視認可能な細身のスクロールバー・スクラバー */}
                  <div className="split-preview-scrubber-container">
                    <span 
                      className="split-scrubber-label end-label"
                      onClick={splitScrollToEnd}
                      title={lang === 'en' ? 'Jump to end (last page / left)' : '一番後ろ（末尾）へジャンプ'}
                    >
                      |◀ 末尾
                    </span>
                    <div 
                      className="split-preview-scrubber-track"
                      onClick={handleScrubberClick}
                      title={lang === 'en' ? 'Click to jump in document' : 'クリックで任意位置へジャンプ'}
                    >
                      <div 
                        className="split-preview-scrubber-thumb" 
                        style={{ 
                          right: `calc(${splitScrollPercent}% - ${(splitScrollPercent / 100) * 32}px)`
                        }}
                      />
                    </div>
                    <span 
                      className="split-scrubber-label start-label"
                      onClick={splitScrollToStart}
                      title={lang === 'en' ? 'Jump to beginning (first page / right)' : '一番前（先頭）へジャンプ'}
                    >
                      先頭 ▶|
                    </span>
                  </div>
                </div>
              ) : (
                <div 
                  ref={splitHorizontalScrollRef}
                  className="split-preview-body mode-horizontal"
                >
                  <MarkdownView
                    content={editValue}
                    searchQueries={[]}
                    writingMode="horizontal"
                    lang={lang}
                    isPlayingAudio={isPlayingAudio}
                    onPlayFromLine={i => {
                      handleLinePlayOrStop(editValue.split('\n'), i);
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        );
      }

      return (
        <div className="full-editor-wrapper">
          <textarea 
            id="edit-area" 
            ref={editTextareaRef}
            value={editValue} 
            onChange={e => {
              setEditValue(e.target.value);
            }}
            onKeyDown={e => {
              if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                saveFile(editValue);
              }
            }}
            placeholder={lang === 'en' ? 'Type content here...' : 'テキストを入力してください...'}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </div>
      );
    }

    if (speakerModeEnabled && speakerMsgs.length > 0 && speakerMsgs.some(m => m.speaker !== '—')) {
      const msgs = speakerMsgs;
      const allLines = msgs.flatMap(m => m.text.split('\n'));
      let globalLineIndex = 0;

      if (writingMode === 'vertical') {
        return (
          <div className="vertical-scroll-wrapper">
            {renderVerticalNavArrows()}
            <div 
              className="vertical-scroll-content" 
              ref={scrollContainerRef}
              onWheel={e => {
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                  e.currentTarget.scrollLeft -= e.deltaY;
                }
              }}
            >
              <div 
                id="messages" 
                className="vertical-messages" 
                onDoubleClick={!isEditing ? toggleEdit : undefined}
                onClick={() => {
                  if (window.getSelection()?.toString().length) return;
                  if (isAnyAudioSpeaking() || isPlayingAudio) {
                    stopAudio();
                  }
                }}
              >
                {msgs.map((m, i) => {
                  const startLine = globalLineIndex;
                  globalLineIndex += m.text.split('\n').length;
                  return (
                    <div className="vertical-msg-block" key={i}>
                      {m.speaker !== '—' && (
                        <div className="vertical-msg-speaker">
                          <SpeakerIcon /> {escHtml(m.speaker)}
                        </div>
                      )}
                      <div className="vertical-msg-body">
                        <MarkdownView
                          content={m.text}
                          searchQueries={searchQueries}
                          writingMode="vertical"
                          isPlayingAudio={isPlayingAudio}
                          onPlayFromLine={offset => {
                            handleLinePlayOrStop(allLines, startLine + offset);
                          }}
                          onDoubleClickToEdit={toggleEdit}
                          lang={lang}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      }

      return (
        <div 
          id="messages" 
          style={{display: 'flex'}} 
          onDoubleClick={!isEditing ? toggleEdit : undefined}
          onClick={() => {
            if (window.getSelection()?.toString().length) return;
            if (isAnyAudioSpeaking() || isPlayingAudio) {
              stopAudio();
            }
          }}
        >
          {msgs.map((m, i) => {
            const startLine = globalLineIndex;
            globalLineIndex += m.text.split('\n').length;
            return (
              <div className="msg-block" key={i}>
                {m.speaker !== '—' && (
                  <div className="msg-speaker">
                    <SpeakerIcon /> {escHtml(m.speaker)}
                  </div>
                )}
                <div className="msg-body">
                  <MarkdownView
                    content={m.text}
                    searchQueries={searchQueries}
                    writingMode="horizontal"
                    isPlayingAudio={isPlayingAudio}
                    onPlayFromLine={offset => {
                      handleLinePlayOrStop(allLines, startLine + offset);
                    }}
                    onDoubleClickToEdit={toggleEdit}
                    lang={lang}
                  />
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    const lines = displayLines;
    if (writingMode === 'vertical') {
      return (
        <div className="vertical-card-fixed">
          <div className="vertical-scroll-wrapper">
            {renderVerticalNavArrows()}
            <div 
              className="vertical-scroll-content" 
              ref={scrollContainerRef} 
              onWheel={e => {
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                  e.currentTarget.scrollLeft -= e.deltaY;
                }
              }}
            >
              <div 
                className="vertical-writing-text-inner"
                onDoubleClick={!isEditing ? toggleEdit : undefined}
                onClick={() => {
                  if (window.getSelection()?.toString().length) return;
                  if (isAnyAudioSpeaking() || isPlayingAudio) {
                    stopAudio();
                  }
                }}
              >
                <MarkdownView
                  content={displayContent}
                  searchQueries={searchQueries}
                  writingMode="vertical"
                  isPlayingAudio={isPlayingAudio}
                  onPlayFromLine={handlePlainPlayFromLine}
                  onDoubleClickToEdit={handleStableDoubleClickToEdit}
                  lang={lang}
                />
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div 
        id="plain-text" 
        style={{display: 'block'}}
        onDoubleClick={!isEditing ? toggleEdit : undefined}
        onClick={() => {
          if (window.getSelection()?.toString().length) return;
          if (isAnyAudioSpeaking() || isPlayingAudio) {
            stopAudio();
          }
        }}
      >
        <MarkdownView
          content={displayContent}
          searchQueries={searchQueries}
          writingMode="horizontal"
          isPlayingAudio={isPlayingAudio}
          onPlayFromLine={handlePlainPlayFromLine}
          onDoubleClickToEdit={handleStableDoubleClickToEdit}
          lang={lang}
        />
      </div>
    );
  };

  const isCurrentImage = isImageFilename(currentFileObj?.filename);

  const getHeadingHTML = () => {
    if (!currentFileObj) return '';
    if (isCurrentImage) {
      return highlightText(currentFileObj.title || currentFileObj.filename, searchQueries);
    }

    // 優先順位:
    // 1. ファイル名に設定されたタイトル（カオルさまが「名前変更」で設定したタイトル）
    // 2. タイトルが未設定または単なる日付数値（20261112_0017等）の場合のみ、本文先頭の一文を抽出してフォールバック
    const hasMeaningfulTitle = currentFileObj.title && 
      !/^\d{4}-?\d{2}-?\d{2}(_\d{2}-?\d{2})?$/.test(currentFileObj.title.trim()) &&
      !/^\d{8}_\d{4}$/.test(currentFileObj.title.trim());

    let displayTitle = hasMeaningfulTitle ? currentFileObj.title : '';
    if (!displayTitle) {
      const firstSentence = extractFirstSentence(currentContent);
      displayTitle = (firstSentence && firstSentence.length > 2) ? firstSentence : (currentFileObj.title || currentFileObj.filename);
    }

    if (displayTitle) {
      displayTitle = displayTitle
        .replace(/^(\d+[.・)][\s　]*)?(#{1,6})[\s　]*/, '$1')
        .replace(/^(#{1,6})[\s　]*/, '')
        .replace(/^([*\-+]|\u2022|\u2013|\u2014)[\s　]*/, '')
        .trim();
    }
    return highlightText(displayTitle, searchQueries);
  };

  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParentPath, setNewFolderParentPath] = useState('');

  const [movePanelSearch, setMovePanelSearch] = useState('');
  const [movePanelExpanded, setMovePanelExpanded] = useState<Record<string, boolean>>({});
  const [movePanelSelection, setMovePanelSelection] = useState<{
    selected: boolean;
    category: string | null;
    handle: any | null;
  }>({ selected: false, category: null, handle: null });
  const movePanelSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (movePanelState?.isOpen) {
      setMovePanelSearch('');
      setMovePanelExpanded({});
      setMovePanelSelection({ selected: false, category: null, handle: null });
    }
  }, [movePanelState?.isOpen, movePanelState?.type]);

  const movePanelTreeData = useMemo(() => {
    const hasChildrenSet = new Set<string>();
    for (const cat of sortedPhysicalFolders) {
      const parts = cat.name.split('/');
      for (let i = 1; i < parts.length; i++) {
        hasChildrenSet.add(parts.slice(0, i).join('/'));
      }
    }

    const rawQuery = movePanelSearch.trim().toLowerCase();
    const tokens = rawQuery ? rawQuery.split(/[\s　]+/).filter(Boolean) : [];
    const isSearching = tokens.length > 0;

    if (!isSearching) {
      const visibleFolders = sortedPhysicalFolders.filter(cat => {
        const parts = cat.name.split('/');
        for (let i = 1; i < parts.length; i++) {
          const anc = parts.slice(0, i).join('/');
          if (!movePanelExpanded[anc]) return false;
        }
        return true;
      });
      return {
        hasChildrenSet,
        isSearching: false,
        visibleFolders,
        directMatchSet: new Set<string>(),
        autoExpandedSet: new Set<string>(),
        showRoot: true,
      };
    }

    const directMatchSet = new Set<string>();
    const visibleSet = new Set<string>();
    const autoExpandedSet = new Set<string>();

    for (const cat of sortedPhysicalFolders) {
      const lowerPath = cat.name.toLowerCase();
      if (tokens.every(tok => lowerPath.includes(tok))) {
        directMatchSet.add(cat.name);
        visibleSet.add(cat.name);
        const parts = cat.name.split('/');
        for (let i = 1; i < parts.length; i++) {
          const anc = parts.slice(0, i).join('/');
          visibleSet.add(anc);
          autoExpandedSet.add(anc);
        }
      }
    }

    const rootSearchText = 'all data ルート root 最上位';
    const showRoot = tokens.every(tok => rootSearchText.includes(tok));

    const visibleFolders = sortedPhysicalFolders.filter(cat => visibleSet.has(cat.name));
    return {
      hasChildrenSet,
      isSearching: true,
      visibleFolders,
      directMatchSet,
      autoExpandedSet,
      showRoot,
    };
  }, [sortedPhysicalFolders, movePanelSearch, movePanelExpanded]);

  const toggleMovePanelFolderExpand = (folderPath: string) => {
    setMovePanelExpanded(prev => ({
      ...prev,
      [folderPath]: !prev[folderPath],
    }));
  };

  const isAnyMovePanelExpanded = useMemo(
    () => Array.from(movePanelTreeData.hasChildrenSet).some(p => !!movePanelExpanded[p]),
    [movePanelTreeData.hasChildrenSet, movePanelExpanded]
  );

  const toggleAllMovePanelFolders = () => {
    if (movePanelTreeData.isSearching || movePanelTreeData.hasChildrenSet.size === 0) return;
    if (isAnyMovePanelExpanded) {
      setMovePanelExpanded({});
    } else {
      const allOpen: Record<string, boolean> = {};
      movePanelTreeData.hasChildrenSet.forEach(p => {
        allOpen[p] = true;
      });
      setMovePanelExpanded(allOpen);
    }
  };

  const isInitialLoading = (isResuming || loading) && allFiles.length === 0;

  return (
    <div id="main" className={writingMode === 'vertical' && !isEditing ? "vertical-mode-active" : ""} onClick={closeMovePanels}>
      
      {((!dirHandle && allFiles.length === 0) || isInitialLoading) && (
        <div id="welcome">
          <div id="welcome-big">ARCHIVE</div>
          {isResuming || loading ? (
            <div className="resume-loading-status">
              <span className="dice-spinner-mini">🎲</span>
              <span className="resume-loading-text">フォルダーを読み込み中です...</span>
            </div>
          ) : pendingResumeHandle ? (
            <div className="resume-prompt-box">
              <p>{t.main.resumeFolderDesc}</p>
              <button 
                className="tool-btn primary" 
                onClick={resumeSavedFolder} 
                style={{ marginTop: '16px', padding: '10px 24px', fontSize: '13px', display: 'inline-flex' }}
              >
                📁 {pendingResumeHandle.name} {t.app.reopenFolder}
              </button>
            </div>
          ) : (
            <p>{t.main.selectFolderDesc}</p>
          )}
        </div>
      )}

      {!isInitialLoading && (dirHandle || allFiles.length > 0) && viewMode === 'explorer' && (
        <FolderExplorer />
      )}

      {!isInitialLoading && (dirHandle || allFiles.length > 0) && viewMode === 'reader' && !currentFileObj && (
        <div id="welcome">
          <div id="welcome-big">ARCHIVE</div>
          <p style={{ marginBottom: '16px', opacity: 0.75 }}>
            {lang === 'en' ? 'Select a log file from the sidebar, or switch to Folder Explorer.' : 'サイドバーからログファイルを選択するか、展開モードを開いてください。'}
          </p>
          <button 
            className="tool-btn primary" 
            onClick={() => openExplorer(null)}
            style={{ padding: '8px 20px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            📁 {lang === 'en' ? 'Open Folder Explorer' : '展開モード（エクスプローラー）を開く'}
          </button>
        </div>
      )}

      {(dirHandle || allFiles.length > 0) && viewMode === 'reader' && currentFileObj && (
        <>
          <div id="content-area" onScroll={handleContentScroll}>
            <div id="bg-date">{currentFileObj.date ? currentFileObj.date.slice(5).replace('-','.') : ''}</div>
          <div id="content-inner">
            {/* パンくずリスト */}
            <div className="content-breadcrumb">
              <button className="content-breadcrumb-crumb" onClick={() => openExplorer(null)}>
                📁 [ ALL DATA ]
              </button>
              {currentFileObj.category && currentFileObj.category.split('/').map((part, idx, arr) => {
                const catPath = arr.slice(0, idx + 1).join('/');
                return (
                  <React.Fragment key={catPath}>
                    <span className="content-breadcrumb-sep">›</span>
                    <button className="content-breadcrumb-crumb" onClick={() => openExplorer(catPath)}>
                      {part}
                    </button>
                  </React.Fragment>
                );
              })}
              <span className="content-breadcrumb-sep">›</span>
              <span className="content-breadcrumb-current">{currentFileObj.filename}</span>
            </div>

            <div id="file-meta">{currentFileObj.filename}</div>
            <div 
              className="file-heading-container" 
              style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '20px' }}
            >
              <div 
                id="file-heading" 
                onClick={openRenameModal}
                title={lang === 'en' ? 'Click to edit title' : 'クリックしてタイトルを変更'}
                style={{ cursor: 'pointer', flex: 1, margin: 0 }}
                dangerouslySetInnerHTML={{__html: getHeadingHTML()}} 
              />
              <button
                type="button"
                className="tool-btn"
                onClick={openRenameModal}
                title={lang === 'en' ? 'Change document title' : '大見出しのタイトルを変更'}
                style={{
                  padding: '4px 9px',
                  fontSize: '11px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  marginTop: '2px',
                  borderRadius: '0px'
                }}
              >
                <EditIcon size={12} />
                <span>{lang === 'en' ? 'Edit Title' : 'タイトル変更'}</span>
              </button>
            </div>

            <div id="toolbar">
              <div className="toolbar-row">
                <button 
                  className="tool-btn" 
                  onClick={() => openExplorer(currentFileObj.category || null)}
                  title={lang === 'en' ? 'Open folder cards' : 'フォルダーカード一覧を開く'}
                >
                  <FolderIcon /> {lang === 'en' ? 'Explorer' : '一覧'}
                </button>
                {!isCurrentImage && (
                  <>
                    <button className="tool-btn primary" onClick={isEditing ? () => saveFile(editValue) : toggleEdit}>
                      {isEditing ? <><SaveIcon /> {t.main.save}</> : <><EditIcon /> {t.main.edit}</>}
                    </button>
                    {isEditing && (
                      <>
                        <button 
                          className={`tool-btn ${isSplitPreview ? 'active-split-btn' : ''}`}
                          onClick={toggleSplitPreview}
                          title={isSplitPreview ? (lang === 'en' ? 'Switch to Full Raw Editor' : '全画面の原稿編集に戻す') : (lang === 'en' ? 'Open 2-Split Realtime Preview' : '左右2分割リアルタイムプレビューを開く')}
                        >
                          {isSplitPreview 
                            ? (lang === 'en' ? '✏️ Raw Editor' : '✏️ 原稿編集（全画面）') 
                            : (lang === 'en' ? '👁️ 2-Split Preview' : '👁️ 2分割プレビュー')
                          }
                        </button>
                        <button className="tool-btn" onClick={toggleEdit}>
                          <ReadIcon /> {t.main.read}
                        </button>
                      </>
                    )}
                  </>
                )}
                {!isEditing && !isCurrentImage && (
                  <>
                    <div className="toolbar-stepper" title={lang === 'en' ? 'Font size' : '文字サイズ'}>
                      <button
                        className="stepper-btn"
                        onClick={() => stepFontSize(-1)}
                        title={lang === 'en' ? 'Decrease font size (-1px)' : '文字を小さく (-1px)'}
                      >
                        -
                      </button>
                      <span className="stepper-value">{currentFS}</span>
                      <button
                        className="stepper-btn"
                        onClick={() => stepFontSize(1)}
                        title={lang === 'en' ? 'Increase font size (+1px)' : '文字を大きく (+1px)'}
                      >
                        +
                      </button>
                    </div>
                    <div className="toolbar-stepper" title={lang === 'en' ? 'Line height' : '行間'}>
                      <span className="stepper-label">LH:</span>
                      <button
                        className="stepper-btn"
                        onClick={() => stepLineHeight(-1)}
                        title={lang === 'en' ? 'Decrease line height (-0.1)' : '行間を狭く (-0.1)'}
                      >
                        -
                      </button>
                      <span className="stepper-value">{parseFloat(currentLH).toFixed(1)}</span>
                      <button
                        className="stepper-btn"
                        onClick={() => stepLineHeight(1)}
                        title={lang === 'en' ? 'Increase line height (+0.1)' : '行間を広く (+0.1)'}
                      >
                        +
                      </button>
                    </div>

                    <div className="layout-toggle-group" style={{ display: 'inline-flex', gap: '3px' }}>
                      <button
                        className={`tool-btn ${writingMode === 'horizontal' ? 'primary' : ''}`}
                        onClick={() => setWritingMode('horizontal')}
                      >
                        HORIZ
                      </button>
                      <button
                        className={`tool-btn ${writingMode === 'vertical' ? 'primary' : ''}`}
                        onClick={() => setWritingMode('vertical')}
                      >
                        VERT
                      </button>
                    </div>
                    <div 
                      className="paper-mode-control" 
                      style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        background: 'var(--btn-bg)', 
                        border: '1px solid var(--btn-border)', 
                        borderRadius: '0px', 
                        overflow: 'hidden',
                        height: '26px',
                        boxSizing: 'border-box'
                      }}
                    >
                      <button
                        className={`tool-btn ${paperMode ? 'paper-btn-on' : ''}`}
                        onClick={togglePaperMode}
                        title={
                          paperMode 
                            ? (lang === 'en' ? 'Paper Mode: ON (Click to turn OFF)' : 'ペーパーモード: ON（クリックで通常テーマ表示に戻す）') 
                            : (lang === 'en' ? 'Paper Mode: OFF (Click to turn ON)' : 'ペーパーモード: OFF（クリックでONにする）')
                        }
                        style={{
                          height: '100%',
                          borderRadius: 0,
                          border: 'none',
                          borderRight: '1px solid var(--btn-border)',
                          padding: '0 8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: paperMode ? '#4B5563' : 'transparent',
                          color: paperMode ? '#FFFFFF' : 'var(--btn-text)',
                          transition: 'all 0.15s',
                          cursor: 'pointer'
                        }}
                      >
                        {paperMode ? 'PAPER ON' : 'PAPER OFF'}
                      </button>
                      <button
                        className={`tool-btn ${paperColor === 'beige' && paperMode ? 'paper-sub-active' : ''}`}
                        onClick={() => {
                          setPaperColor('beige');
                          if (!paperMode) setPaperMode(true);
                        }}
                        title={lang === 'en' ? 'Warm Beige Paper' : 'ベージュペーパー（淡いクラフト紙調）'}
                        style={{
                          height: '100%',
                          borderRadius: 0,
                          border: 'none',
                          borderRight: '1px solid var(--btn-border)',
                          padding: '0 7px',
                          fontSize: '10px',
                          fontWeight: 700,
                          background: (paperColor === 'beige' && paperMode) ? '#64748B' : 'transparent',
                          color: (paperColor === 'beige' && paperMode) ? '#FFFFFF' : 'var(--btn-text)',
                          opacity: paperMode ? 1 : 0.42,
                          transition: 'all 0.15s',
                          cursor: 'pointer'
                        }}
                      >
                        BEIGE
                      </button>
                      <button
                        className={`tool-btn ${paperColor === 'white' && paperMode ? 'paper-sub-active' : ''}`}
                        onClick={() => {
                          setPaperColor('white');
                          if (!paperMode) setPaperMode(true);
                        }}
                        title={lang === 'en' ? 'Clean White Paper (Neutral table)' : 'ホワイトペーパー（白地＆テーブル明瞭調）'}
                        style={{
                          height: '100%',
                          borderRadius: 0,
                          border: 'none',
                          padding: '0 7px',
                          fontSize: '10px',
                          fontWeight: 700,
                          background: (paperColor === 'white' && paperMode) ? '#64748B' : 'transparent',
                          color: (paperColor === 'white' && paperMode) ? '#FFFFFF' : 'var(--btn-text)',
                          opacity: paperMode ? 1 : 0.42,
                          transition: 'all 0.15s',
                          cursor: 'pointer'
                        }}
                      >
                        WHITE
                      </button>
                    </div>

                    <button
                      className={`tool-btn ${mainBgWhite ? 'primary' : ''}`}
                      onClick={toggleMainBgWhite}
                      title={
                        mainBgWhite 
                          ? (lang === 'en' ? 'Main Background: White (Click for theme default)' : 'メイン画面背景: 白（クリックでテーマ標準色に戻す）') 
                          : (lang === 'en' ? 'Main Background: Theme Default (Click for white)' : 'メイン画面背景: テーマ標準（クリックで白背景にする）')
                      }
                      style={{ fontSize: '11px', fontWeight: 600 }}
                    >
                      {mainBgWhite ? '⚪ 白背景 ON' : '⚪ 白背景'}
                    </button>

                    <ThemeQuickToggle />

                    <button
                      className={`tool-btn ${!hasPrevFile ? 'disabled-nav' : ''}`}
                      onClick={goToPrevFile}
                      disabled={!hasPrevFile}
                      title="前の記事 (PREV)"
                    >
                      PREV
                    </button>
                    <button
                      className={`tool-btn ${!hasNextFile ? 'disabled-nav' : ''}`}
                      onClick={goToNextFile}
                      disabled={!hasNextFile}
                      title="次の記事 (NEXT)"
                    >
                      NEXT
                    </button>

                    <div className="mark-dropdown-container" ref={markPaletteRef} style={{position: 'relative', display: 'inline-flex'}}>
                      <button
                        id="mark-btn"
                        className={`tool-btn ${currentFileObj && fileMarks[currentFileObj.filename] ? 'has-mark' : ''}`}
                        onClick={() => setMarkPaletteOpen(prev => !prev)}
                        title={lang === 'en' ? 'Set / Change Mark' : 'マークを付ける / 変更'}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {currentFileObj && fileMarks[currentFileObj.filename] ? (
                            <FileMarkIcon
                              mark={fileMarks[currentFileObj.filename]}
                              size={15}
                              colors={markColors}
                            />
                          ) : (
                            <MarkOutlineIcon size={14} />
                          )}
                          <span>{lang === 'en' ? 'Mark' : 'マーク'}</span>
                        </span>
                      </button>
                      {markPaletteOpen && currentFileObj && (
                        <MarkPickerGrid
                          activeMark={fileMarks[currentFileObj.filename]}
                          colors={markColors}
                          lang={lang}
                          className="mark-picker-align-left"
                          onSelect={(markId) => {
                            const currentNorm = normalizeMarkId(fileMarks[currentFileObj.filename]);
                            setFileMark(currentFileObj.filename, currentNorm === markId ? '' : markId);
                            setMarkPaletteOpen(false);
                          }}
                          onClear={() => {
                            setFileMark(currentFileObj.filename, '');
                            setMarkPaletteOpen(false);
                          }}
                        />
                      )}
                    </div>

                    {currentFileObj.isShortcut && (
                      <div 
                        id="shortcut-origin-badge"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '0 8px',
                          height: '26px',
                          boxSizing: 'border-box',
                          background: 'rgba(59, 130, 246, 0.12)',
                          border: '1px solid var(--sb-accent, #3b82f6)',
                          color: 'var(--sb-accent, #3b82f6)',
                          fontSize: '11px',
                          fontWeight: 700,
                          borderRadius: '0px',
                          whiteSpace: 'nowrap'
                        }}
                        title={`原本の場所: ${currentFileObj.originalCategory || 'ALL DATA (ルート)'} / ${currentFileObj.originalFilename || currentFileObj.filename}`}
                      >
                        <ShortcutIcon size={12} />
                        <span>{lang === 'en' ? 'Shortcut' : 'ショートカット'}</span>
                        <span style={{ opacity: 0.75, fontSize: '10px', fontWeight: 'normal' }}>
                          ({lang === 'en' ? 'Original: ' : '原本: '}{currentFileObj.originalCategory || (lang === 'en' ? 'Root' : 'ルート')})
                        </span>
                      </div>
                    )}

                    {!currentFileObj.isShortcut && (() => {
                      const origKey = (currentFileObj.category || '') + '::' + currentFileObj.filename;
                      const activeCats = fileShortcuts[origKey] || [];
                      if (activeCats.length === 0) return null;
                      return (
                        <div 
                          id="original-master-badge"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '0 8px',
                            height: '26px',
                            boxSizing: 'border-box',
                            background: 'rgba(16, 185, 129, 0.12)',
                            border: '1px solid #10b981',
                            color: '#059669',
                            fontSize: '11px',
                            fontWeight: 700,
                            borderRadius: '0px',
                            whiteSpace: 'nowrap',
                            cursor: 'help'
                          }}
                          title={`👑 原本ファイル (マスター)\nショートカット配置先(${activeCats.length}件):\n${activeCats.map(c => '・' + (c || 'ALL DATA (ルート)')).join('\n')}`}
                        >
                          <span style={{ fontSize: '12px' }}>👑</span>
                          <span>{lang === 'en' ? 'Original Master' : '原本ファイル'}</span>
                        </div>
                      );
                    })()}

                    {currentFileObj.isShortcut && (
                      <button
                        id="unlink-shortcut-btn"
                        className="tool-btn"
                        style={{ 
                          display: 'inline-flex', 
                          alignItems: 'center', 
                          gap: '4px', 
                          color: '#ef4444',
                          borderColor: 'rgba(239, 68, 68, 0.45)',
                          background: 'rgba(239, 68, 68, 0.08)'
                        }}
                        onClick={deleteCurrentFile}
                        title={lang === 'en' ? 'Remove this shortcut link' : 'このフォルダーからショートカットを解除（原本は残ります）'}
                      >
                        <UnlinkIcon size={12} /> {lang === 'en' ? 'Unlink' : 'ショートカット解除'}
                      </button>
                    )}

                    <button 
                      id="duplicate-file-btn" 
                      className="tool-btn"
                      style={{display:'inline-flex', alignItems:'center', gap:'4px'}} 
                      onClick={() => duplicateFile(currentFileObj)}
                      title={lang === 'en' ? 'Duplicate file in current folder' : 'このフォルダー内に複製（コピー）を作成'}
                    >
                      <CopyIcon size={12} /> {lang === 'en' ? 'Duplicate' : '複製'}
                    </button>

                    <button 
                      id="shortcut-btn" 
                      className="tool-btn"
                      style={{display:'inline-flex', alignItems:'center', gap:'4px'}} 
                      onClick={e => openMovePanel(e, 'single', 'shortcut')}
                      title={lang === 'en' ? 'Add shortcut to another folder' : '別フォルダーにショートカット（リンク）を作成'}
                    >
                      <ShortcutIcon size={12} /> {lang === 'en' ? 'Shortcut' : 'ショートカット'}
                    </button>

                    <button id="move-btn" className="tool-btn" style={{display:'inline-flex', alignItems:'center', gap:'4px'}} onClick={e => openMovePanel(e, 'single', 'move')}>
                      <MoveIcon /> {t.main.moveTo}
                    </button>
                    <button id="folder-edit-btn" className="tool-btn" style={{display:'inline-flex', alignItems:'center', gap:'4px'}} onClick={e => openMovePanel(e, 'folder')}>
                      <FolderIcon /> {t.main.folderEdit}
                    </button>

                    <button 
                      id="rename-file-btn" 
                      className="tool-btn"
                      style={{display:'inline-flex', alignItems:'center', gap:'4px'}} 
                      onClick={openRenameModal}
                    >
                      <EditIcon /> {t.main.rename}
                    </button>

                    {!currentFileObj.isShortcut && (
                      <button id="delete-file-btn" className="tool-btn" style={{display:'inline-flex', alignItems:'center', gap:'4px'}} onClick={deleteCurrentFile}>
                        <DeleteIcon /> {t.main.delete}
                      </button>
                    )}

                    {(currentFileObj.category || dirHandle) && (
                      <div id="location-badge" style={{display: 'inline-flex', height: '26px', boxSizing: 'border-box', alignItems: 'center', gap: '4px'}}>
                        <FolderIcon /> {currentFileObj.category || dirHandle?.name}
                        {!currentFileObj.category && <span style={{opacity:0.5,fontWeight:'normal',fontSize:'9px'}}> {t.main.rootPath}</span>}
                      </div>
                    )}

                    <div className="audio-toolbar-group" onClick={e => e.stopPropagation()}>
                      {(isPlayingAudio || isPausedAudio) && (
                        <button
                          id="pause-audio-btn"
                          className={isPausedAudio ? 'paused' : ''}
                          style={{ display: 'inline-flex' }}
                          onClick={() => togglePauseAudio()}
                          title={
                            isPausedAudio
                              ? (lang === 'en' ? 'Resume reading (Space)' : '読み上げ再開 (Space)')
                              : (lang === 'en' ? 'Pause reading (Space)' : '一時停止 (Space)')
                          }
                        >
                          {isPausedAudio ? (
                            lang === 'en' ? '▶ RESUME' : '▶ 再開'
                          ) : (
                            <>
                              <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
                                <rect x="1.5" y="1.5" width="2.5" height="7" fill="currentColor" />
                                <rect x="6" y="1.5" width="2.5" height="7" fill="currentColor" />
                              </svg>
                              {lang === 'en' ? 'PAUSE' : '一時停止'}
                            </>
                          )}
                        </button>
                      )}

                      <button 
                        id="play-audio-btn" 
                        className={isPlayingAudio ? 'playing' : ''}
                        style={{display:'inline-flex'}} 
                        onClick={() => {
                          const isSpeaking = isAnyAudioSpeaking() || isPlayingAudio;
                          if (isSpeaking) {
                            stopAudio();
                          } else {
                            const lines = displayContent ? displayContent.split('\n') : [];
                            playFromIndex(lines, 0);
                          }
                        }}
                        title={isPlayingAudio ? '読み上げ停止' : '音声読み上げ再生'}
                      >
                        {isPlayingAudio ? (lang === 'en' ? '■ STOP' : '■ 停止') : (lang === 'en' ? '▶ VOICE' : '▶ 音声再生')}
                      </button>

                      {voices.length > 0 && (
                        <select
                          id="voice-quick-select"
                          aria-label={lang === 'en' ? 'Select reading voice' : '読み上げボイスを選択'}
                          title={lang === 'en' ? 'Switch reading voice (works during playback)' : '読み上げボイス切替（再生中もそのまま続きを読み上げ）'}
                          value={ttsSettings.voiceURI}
                          onChange={(e) => {
                            const nextSettings = updateTtsSettings({ voiceURI: e.target.value });
                            switchVoiceAndContinue(nextSettings);
                          }}
                        >
                          {voices.map(v => (
                            <option key={v.voiceURI} value={v.voiceURI}>
                              {getToolbarVoiceLabel(v)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {isCurrentImage ? (
              <div style={{ width: '100%', marginTop: '12px', border: '1px solid var(--panel-border)', borderRadius: '0px', overflow: 'hidden' }}>
                <ImageViewer file={currentFileObj} lang={lang} />
              </div>
            ) : (
              writingMode === 'vertical' && !isEditing ? (
                <div className="vertical-content-wrapper-flex">
                  {renderContent()}
                </div>
              ) : (
                renderContent()
              )
            )}

          </div>
        </div>
        {(showScrollTop || showScrollBottom) && (
          <div
            style={{
              position: 'absolute',
              bottom: '24px',
              right: '24px',
              zIndex: 100,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            {showScrollTop && (
              <button
                type="button"
                onClick={scrollToTop}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '0px',
                  background: 'var(--btn-bg)',
                  color: 'var(--btn-text)',
                  border: '1px solid var(--btn-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  opacity: 0.9,
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                onMouseLeave={e => e.currentTarget.style.opacity = '0.9'}
                title={lang === 'en' ? 'Scroll to top' : '一番上（先頭）へ'}
                aria-label={lang === 'en' ? 'Scroll to top' : '一番上へ'}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19V5M5 12l7-7 7 7"/>
                </svg>
              </button>
            )}
            {showScrollBottom && (
              <button
                type="button"
                onClick={scrollToBottom}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '0px',
                  background: 'var(--btn-bg)',
                  color: 'var(--btn-text)',
                  border: '1px solid var(--btn-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  opacity: 0.9,
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                onMouseLeave={e => e.currentTarget.style.opacity = '0.9'}
                title={lang === 'en' ? 'Scroll to bottom' : '一番下（最後）へ'}
                aria-label={lang === 'en' ? 'Scroll to bottom' : '一番下へ'}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 5v14M19 12l-7 7-7-7"/>
                </svg>
              </button>
            )}
          </div>
        )}
        </>
      )}

      {/* Panels rendering conditionally based on movePanelState */}
      {movePanelState && movePanelState.isOpen && (() => {
        const rect = movePanelState.triggerRect;
        const isFromSidebar = rect 
          ? (sidebarPosition === 'left' ? rect.left < 340 : rect.left > window.innerWidth - 340)
          : (movePanelState.type === 'bulk');
        const isBulkFromSidebar = movePanelState.type === 'bulk' && isFromSidebar;

        let panelStyle: React.CSSProperties = {
          position: 'fixed',
          zIndex: 200,
          background: 'var(--panel-bg)',
          color: 'var(--panel-text)',
          border: '1px solid var(--panel-border)',
          borderRadius: '0px',
          padding: 0,
          boxShadow: '0 12px 48px rgba(0,0,0,0.55)',
          boxSizing: 'border-box',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        };

        if (isBulkFromSidebar) {
          const bottomPos = rect ? Math.max(16, window.innerHeight - rect.top + 6) : 64;
          panelStyle = {
            ...panelStyle,
            bottom: `${bottomPos}px`,
            top: 'auto',
            left: sidebarPosition === 'left' ? '12px' : 'auto',
            right: sidebarPosition === 'right' ? '12px' : 'auto',
            width: 'calc(var(--sb-width, 270px) - 24px)',
            maxWidth: '380px',
            maxHeight: `calc(100vh - ${bottomPos + 24}px)`,
          };
        } else {
          let top = rect ? rect.bottom + 6 : 60;
          if (top + 480 > window.innerHeight) {
            top = Math.max(16, window.innerHeight - 500);
          }
          const panelWidth = 500;
          let left = rect ? Math.max(16, Math.min(rect.left, window.innerWidth - panelWidth - 20)) : 16;
          // トリガーが右寄りにある場合、右端に合わせて揃える
          if (rect && rect.right > window.innerWidth - panelWidth) {
            left = Math.max(16, rect.right - panelWidth);
          }
          panelStyle = {
            ...panelStyle,
            top: `${top}px`,
            bottom: 'auto',
            left: `${left}px`,
            right: 'auto',
            width: `${panelWidth}px`,
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: `calc(100vh - ${top + 20}px)`,
          };
        }

        return (
          <div 
            className="open-panel"
            style={panelStyle}
            onClick={e => e.stopPropagation()}
          >
          {movePanelState.type === 'single' || movePanelState.type === 'bulk' ? (() => {
            const currentMode = movePanelState.mode || 'move';
            const isBulk = movePanelState.type === 'bulk';
            const targetFiles = (movePanelState.targetFiles && movePanelState.targetFiles.length > 0)
              ? movePanelState.targetFiles
              : (isBulk ? Array.from(selectedFileMap.values()) : (currentFileObj ? [currentFileObj] : []));

            const handleFolderAction = async (targetHandle: any | null, targetCatName: string | null) => {
              if (targetFiles.length === 0) return;
              if (currentMode === 'move') {
                await execBulkMove(targetFiles, targetHandle, targetCatName);
              } else if (currentMode === 'shortcut') {
                await execBulkShortcut(targetFiles, targetCatName);
              } else if (currentMode === 'duplicate') {
                await execBulkDuplicate(targetFiles, targetHandle, targetCatName);
              }
              closeMovePanels();
            };

            const handleCreateAndAction = async (targetFolder: string) => {
              if (!targetFolder || targetFiles.length === 0) return;
              const targetFullPath = newFolderParentPath ? `${newFolderParentPath}/${targetFolder}` : targetFolder;
              if (currentMode === 'move') {
                await moveToNewFolder(targetFullPath, isBulk);
              } else if (currentMode === 'shortcut') {
                if (dirHandle && !isFallbackMode) {
                  try {
                    const nh = await getDirectoryHandleByPath(dirHandle, targetFullPath, true);
                  } catch (e) {}
                }
                await execBulkShortcut(targetFiles, targetFullPath);
              } else if (currentMode === 'duplicate') {
                let nh = null;
                if (dirHandle && !isFallbackMode) {
                  try {
                    nh = await getDirectoryHandleByPath(dirHandle, targetFullPath, true);
                  } catch (e) {}
                }
                await execBulkDuplicate(targetFiles, nh, targetFullPath);
              }
              setNewFolderName('');
              closeMovePanels();
            };

            return (
              <>
                {/* モード選択タブ（移動 / ショートカット / 複製） */}
                <div style={{ display: 'flex', borderBottom: '1px solid var(--panel-border)', background: 'rgba(0,0,0,0.06)' }}>
                  <button
                    type="button"
                    onClick={() => setMovePanelMode('move')}
                    style={{
                      flex: 1, padding: '9px 4px', fontSize: '11.5px', fontWeight: currentMode === 'move' ? 700 : 500,
                      background: currentMode === 'move' ? 'var(--panel-bg)' : 'transparent',
                      color: currentMode === 'move' ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-text)',
                      border: 'none', borderBottom: currentMode === 'move' ? '2.5px solid var(--sb-accent, #3b82f6)' : '2.5px solid transparent',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px'
                    }}
                  >
                    <MoveIcon />
                    <span>{lang === 'en' ? 'Move' : '移動'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMovePanelMode('shortcut')}
                    style={{
                      flex: 1, padding: '9px 4px', fontSize: '11.5px', fontWeight: currentMode === 'shortcut' ? 700 : 500,
                      background: currentMode === 'shortcut' ? 'var(--panel-bg)' : 'transparent',
                      color: currentMode === 'shortcut' ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-text)',
                      border: 'none', borderBottom: currentMode === 'shortcut' ? '2.5px solid var(--sb-accent, #3b82f6)' : '2.5px solid transparent',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px'
                    }}
                  >
                    <ShortcutIcon size={13} />
                    <span>{lang === 'en' ? 'Shortcut' : 'ショートカット'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMovePanelMode('duplicate')}
                    style={{
                      flex: 1, padding: '9px 4px', fontSize: '11.5px', fontWeight: currentMode === 'duplicate' ? 700 : 500,
                      background: currentMode === 'duplicate' ? 'var(--panel-bg)' : 'transparent',
                      color: currentMode === 'duplicate' ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-text)',
                      border: 'none', borderBottom: currentMode === 'duplicate' ? '2.5px solid var(--sb-accent, #3b82f6)' : '2.5px solid transparent',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px'
                    }}
                  >
                    <CopyIcon size={13} />
                    <span>{lang === 'en' ? 'Duplicate' : '複製'}</span>
                  </button>
                </div>

                <div style={{ padding: '6px 12px', fontSize: '10.5px', color: 'var(--panel-text)', opacity: 0.78, background: 'rgba(0,0,0,0.03)', borderBottom: '1px solid var(--panel-border)' }}>
                  {currentMode === 'move' && (lang === 'en' ? 'Move file(s) to selected folder' : '原本を指定フォルダーへ移動します（元の場所からはなくなります）')}
                  {currentMode === 'shortcut' && (lang === 'en' ? 'Place shortcut in selected folder (synced with original)' : '原本は残し、指定フォルダーにもリンクを配置します（どこから編集しても原本と連動）')}
                  {currentMode === 'duplicate' && (lang === 'en' ? 'Create independent duplicate in selected folder' : '内容を複製して新しい実体ファイルを作成します')}
                </div>

                {/* 1行検索バー */}
                <div
                  style={{
                    padding: '6px 10px',
                    borderBottom: '1px solid var(--panel-border)',
                    background: 'rgba(0,0,0,0.02)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexShrink: 0,
                  }}
                  onClick={e => e.stopPropagation()}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--panel-text)', opacity: 0.65, flexShrink: 0 }}>
                    <SearchIcon />
                  </span>
                  <input
                    ref={movePanelSearchRef}
                    type="text"
                    value={movePanelSearch}
                    onChange={e => setMovePanelSearch(e.target.value)}
                    placeholder={lang === 'en' ? 'Search folders...' : 'フォルダー検索...'}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      height: '26px',
                      fontSize: '11.5px',
                      padding: '0 8px',
                      border: '1px solid var(--panel-border)',
                      borderRadius: '0px',
                      background: 'var(--panel-bg)',
                      color: 'var(--panel-text)',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  {movePanelSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setMovePanelSearch('');
                        movePanelSearchRef.current?.focus();
                      }}
                      title={lang === 'en' ? 'Clear search' : '検索をクリア'}
                      style={{
                        width: '24px',
                        height: '26px',
                        padding: 0,
                        border: '1px solid var(--panel-border)',
                        borderRadius: '0px',
                        background: 'var(--panel-item-bg, transparent)',
                        color: 'var(--panel-text)',
                        cursor: 'pointer',
                        fontSize: '12px',
                        lineHeight: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      ×
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      toggleAllMovePanelFolders();
                    }}
                    disabled={movePanelTreeData.isSearching || movePanelTreeData.hasChildrenSet.size === 0}
                    title={
                      isAnyMovePanelExpanded
                        ? (lang === 'en' ? 'Collapse all folders' : '全て折りたたむ')
                        : (lang === 'en' ? 'Expand all folders' : '全て展開')
                    }
                    style={{
                      width: '26px',
                      height: '26px',
                      padding: 0,
                      border: '1px solid var(--panel-border)',
                      borderRadius: '0px',
                      background: 'var(--panel-item-bg, transparent)',
                      color: 'var(--panel-text)',
                      cursor: (movePanelTreeData.isSearching || movePanelTreeData.hasChildrenSet.size === 0) ? 'default' : 'pointer',
                      opacity: (movePanelTreeData.isSearching || movePanelTreeData.hasChildrenSet.size === 0) ? 0.35 : 0.9,
                      fontSize: '13px',
                      fontWeight: 'bold',
                      lineHeight: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isAnyMovePanelExpanded ? '－' : '＋'}
                  </button>
                </div>

                <div className="move-panel-scroll">
                  {movePanelTreeData.showRoot && (() => {
                    const isRootSelected = movePanelSelection.selected && movePanelSelection.category === null;
                    return (
                      <div
                        role="button"
                        tabIndex={0}
                        className="move-folder-btn"
                        style={{
                          color: isRootSelected ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-text)',
                          fontSize: '12.5px',
                          opacity: 1,
                          padding: '8px 10px 8px 6px',
                          gap: '6px',
                          borderLeft: isRootSelected ? '3px solid var(--sb-accent, #3b82f6)' : '3px solid transparent',
                          background: isRootSelected ? 'rgba(59, 130, 246, 0.14)' : undefined,
                          boxSizing: 'border-box',
                        }}
                        onClick={e => {
                          e.stopPropagation();
                          setMovePanelSelection({ selected: true, category: null, handle: null });
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            setMovePanelSelection({ selected: true, category: null, handle: null });
                          }
                        }}
                      >
                        <span style={{ width: '20px', flexShrink: 0 }} />
                        <FolderIcon size={15} />
                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>
                          {t.main.moveToRoot || 'ALL DATA (ルート)'}
                        </span>
                        {isRootSelected && (
                          <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--sb-accent, #3b82f6)', flexShrink: 0 }}>✓</span>
                        )}
                      </div>
                    );
                  })()}

                  {movePanelTreeData.visibleFolders.map(cat => {
                    const parts = cat.name.split('/');
                    const depth = parts.length - 1;
                    const shortName = parts[parts.length - 1];
                    const hasChildren = movePanelTreeData.hasChildrenSet.has(cat.name);
                    const isExpanded = movePanelTreeData.isSearching
                      ? movePanelTreeData.autoExpandedSet.has(cat.name)
                      : !!movePanelExpanded[cat.name];
                    const isSelected = movePanelSelection.selected && movePanelSelection.category === cat.name;
                    const isAncestorContextOnly =
                      movePanelTreeData.isSearching && !movePanelTreeData.directMatchSet.has(cat.name);

                    return (
                      <div
                        key={cat.name}
                        role="button"
                        tabIndex={0}
                        className={`move-folder-btn ${depth > 0 ? 'is-subfolder' : ''}`}
                        style={{
                          padding: `8px 10px 8px ${Math.min(depth, 5) * 14 + 6}px`,
                          gap: '6px',
                          borderLeft: isSelected ? '3px solid var(--sb-accent, #3b82f6)' : '3px solid transparent',
                          background: isSelected ? 'rgba(59, 130, 246, 0.14)' : undefined,
                          color: isSelected ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-text)',
                          opacity: isAncestorContextOnly ? 0.65 : 1,
                          boxSizing: 'border-box',
                        }}
                        onClick={e => {
                          e.stopPropagation();
                          setMovePanelSelection({ selected: true, category: cat.name, handle: cat.handle });
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            setMovePanelSelection({ selected: true, category: cat.name, handle: cat.handle });
                          }
                        }}
                        title={cat.name}
                      >
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              if (!movePanelTreeData.isSearching) {
                                toggleMovePanelFolderExpand(cat.name);
                              }
                            }}
                            title={isExpanded ? (lang === 'en' ? 'Collapse' : '折りたたむ') : (lang === 'en' ? 'Expand' : '展開する')}
                            aria-expanded={isExpanded}
                            style={{
                              width: '20px',
                              height: '20px',
                              padding: 0,
                              border: 'none',
                              borderRadius: '0px',
                              background: 'transparent',
                              color: 'var(--panel-muted)',
                              fontSize: '9px',
                              lineHeight: 1,
                              cursor: movePanelTreeData.isSearching ? 'default' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {isExpanded ? '▼' : '▶'}
                          </button>
                        ) : (
                          <span style={{ width: '20px', flexShrink: 0 }} />
                        )}
                        <FolderIcon size={15} />
                        <span
                          style={{
                            flex: 1,
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            fontWeight: depth > 0 ? 500 : 700,
                          }}
                        >
                          {shortName}
                        </span>
                        {isSelected && (
                          <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--sb-accent, #3b82f6)', flexShrink: 0 }}>✓</span>
                        )}
                      </div>
                    );
                  })}
                  {sortedPhysicalFolders.length === 0 && (
                    <div style={{padding:'12px',opacity:0.5,fontSize:'12px'}}>{t.main.noDestFolder}</div>
                  )}
                  {sortedPhysicalFolders.length > 0 && movePanelTreeData.isSearching && movePanelTreeData.visibleFolders.length === 0 && !movePanelTreeData.showRoot && (
                    <div style={{padding:'12px',opacity:0.55,fontSize:'11.5px'}}>
                      {lang === 'en' ? 'No matching folders found.' : '一致するフォルダーがありません'}
                    </div>
                  )}
                </div>

                {/* 選択中フォルダーへの実行確定ボタン */}
                {(() => {
                  const selectedTargetLabel = !movePanelSelection.selected
                    ? ''
                    : movePanelSelection.category === null
                      ? (t.main.moveToRoot || 'ALL DATA (ルート)')
                      : (movePanelSelection.category.split('/').pop() || movePanelSelection.category);

                  return (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderTop: '1px solid var(--panel-border)',
                        background: 'rgba(0,0,0,0.04)',
                        flexShrink: 0,
                      }}
                    >
                      <button
                        type="button"
                        disabled={!movePanelSelection.selected}
                        onClick={async e => {
                          e.stopPropagation();
                          if (!movePanelSelection.selected) return;
                          await handleFolderAction(movePanelSelection.handle, movePanelSelection.category);
                        }}
                        style={{
                          width: '100%',
                          height: '34px',
                          padding: '0 10px',
                          borderRadius: '0px',
                          border: movePanelSelection.selected
                            ? '1px solid var(--sb-accent, #3b82f6)'
                            : '1px solid var(--panel-border)',
                          background: movePanelSelection.selected
                            ? 'var(--sb-accent, #3b82f6)'
                            : 'rgba(128, 128, 128, 0.08)',
                          color: movePanelSelection.selected ? '#ffffff' : 'var(--panel-muted)',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          cursor: movePanelSelection.selected ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          boxSizing: 'border-box',
                          transition: 'background 0.12s, border-color 0.12s',
                        }}
                        title={
                          movePanelSelection.selected
                            ? (movePanelSelection.category || (t.main.moveToRoot || 'ALL DATA (ルート)'))
                            : undefined
                        }
                      >
                        {movePanelSelection.selected ? (
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {currentMode === 'move' && (lang === 'en' ? `Move to "${selectedTargetLabel}"` : `「${selectedTargetLabel}」へ移動する`)}
                            {currentMode === 'shortcut' && (lang === 'en' ? `Link in "${selectedTargetLabel}"` : `「${selectedTargetLabel}」へショートカット配置`)}
                            {currentMode === 'duplicate' && (lang === 'en' ? `Duplicate to "${selectedTargetLabel}"` : `「${selectedTargetLabel}」へ複製する`)}
                          </span>
                        ) : (
                          <span>
                            {currentMode === 'move' && (lang === 'en' ? 'Select destination folder above' : '上のリストから移動先を選択してください')}
                            {currentMode === 'shortcut' && (lang === 'en' ? 'Select destination folder above' : '上のリストから配置先を選択してください')}
                            {currentMode === 'duplicate' && (lang === 'en' ? 'Select destination folder above' : '上のリストから複製先を選択してください')}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })()}
                
                {/* 新規フォルダー作成欄（親フォルダー選択対応） */}
                <div style={{ padding: '8px 10px', background: 'rgba(0,0,0,0.03)', color: 'var(--panel-text)', borderTop: '1px solid var(--panel-border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px' }}>
                    <label style={{ fontWeight: 700, opacity: 0.85, whiteSpace: 'nowrap', color: 'var(--panel-text)' }}>
                      {lang === 'en' ? 'Parent:' : '作成先:'}
                    </label>
                    <select
                      value={newFolderParentPath}
                      onChange={e => setNewFolderParentPath(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '3px 6px',
                        fontSize: '11px',
                        borderRadius: '0px',
                        border: '1px solid var(--panel-border)',
                        background: 'var(--panel-bg)',
                        color: 'var(--panel-text)',
                        outline: 'none',
                        height: '26px'
                      }}
                    >
                      <option value="">🏠 {lang === 'en' ? 'Root Folder (Top level)' : 'ルートフォルダー (最上位)'}</option>
                      {sortedPhysicalFolders.map(pf => (
                        <option key={pf.name} value={pf.name}>
                          📁 {pf.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (newFolderName.startsWith('00_')) {
                          setNewFolderName(newFolderName.slice(3));
                        } else {
                          setNewFolderName('00_' + newFolderName);
                        }
                      }}
                      style={{
                        padding: '0 6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        fontFamily: 'monospace',
                        height: '28px',
                        border: newFolderName.startsWith('00_') ? '1px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-border, rgba(120, 120, 120, 0.4))',
                        background: newFolderName.startsWith('00_') ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-item-bg, transparent)',
                        color: newFolderName.startsWith('00_') ? '#ffffff' : 'var(--panel-text)',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                      title={newFolderName.startsWith('00_') ? '先頭の「00_」を取り除く' : '先頭に「00_」を付与'}
                    >
                      {newFolderName.startsWith('00_') ? '00_✓' : '+00_'}
                    </button>
                    <input 
                      type="text" 
                      placeholder={newFolderParentPath ? `${newFolderParentPath}/ に新規作成...` : (t.main.newFolderName || '新しいフォルダー名...')} 
                      value={newFolderName} 
                      onChange={e => setNewFolderName(e.target.value)} 
                      style={{
                        flex: 1,
                        height: '28px',
                        fontSize: '11.5px',
                        padding: '0 8px',
                        border: '1px solid var(--panel-border)',
                        background: 'var(--panel-bg)',
                        color: 'var(--panel-text)',
                        boxSizing: 'border-box'
                      }}
                      onKeyDown={async e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.stopPropagation();
                          const targetFolder = newFolderName.trim();
                          if (!targetFolder) return;
                          await handleCreateAndAction(targetFolder);
                        }
                      }}
                    />
                    <button 
                      style={{
                        padding: '0 10px',
                        height: '28px',
                        fontSize: '11px',
                        fontWeight: 600,
                        background: 'var(--sb-accent, #3b82f6)',
                        color: '#ffffff',
                        border: 'none',
                        cursor: 'pointer',
                        flexShrink: 0,
                        whiteSpace: 'nowrap'
                      }}
                      onClick={async e => { 
                        e.stopPropagation();
                        const targetFolder = newFolderName.trim();
                        if (!targetFolder) return;
                        await handleCreateAndAction(targetFolder);
                      }}
                    >
                      {currentMode === 'move' ? (t.main.createAndMove || '作成して移動') : (currentMode === 'shortcut' ? (lang === 'en' ? 'Create & Link' : '作成してショートカット配置') : (lang === 'en' ? 'Create & Copy' : '作成して複製'))}
                    </button>
                  </div>
                </div>
                <button className="move-panel-close" onClick={closeMovePanels}>{t.main.cancel}</button>
              </>
            );
          })() : (
            <>
              <div className="move-panel-title">{t.main.folderEditTitle}</div>
              {/* 1行検索バー */}
              <div
                style={{
                  padding: '6px 10px',
                  borderBottom: '1px solid var(--panel-border)',
                  background: 'rgba(0,0,0,0.02)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                }}
                onClick={e => e.stopPropagation()}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--panel-text)', opacity: 0.65, flexShrink: 0 }}>
                  <SearchIcon />
                </span>
                <input
                  ref={movePanelSearchRef}
                  type="text"
                  value={movePanelSearch}
                  onChange={e => setMovePanelSearch(e.target.value)}
                  placeholder={lang === 'en' ? 'Search folders...' : 'フォルダー検索...'}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: '26px',
                    fontSize: '11.5px',
                    padding: '0 8px',
                    border: '1px solid var(--panel-border)',
                    borderRadius: '0px',
                    background: 'var(--panel-bg)',
                    color: 'var(--panel-text)',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {movePanelSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMovePanelSearch('');
                      movePanelSearchRef.current?.focus();
                    }}
                    title={lang === 'en' ? 'Clear search' : '検索をクリア'}
                    style={{
                      width: '24px',
                      height: '26px',
                      padding: 0,
                      border: '1px solid var(--panel-border)',
                      borderRadius: '0px',
                      background: 'var(--panel-item-bg, transparent)',
                      color: 'var(--panel-text)',
                      cursor: 'pointer',
                      fontSize: '12px',
                      lineHeight: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    ×
                  </button>
                )}
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    toggleAllMovePanelFolders();
                  }}
                  disabled={movePanelTreeData.isSearching || movePanelTreeData.hasChildrenSet.size === 0}
                  title={
                    isAnyMovePanelExpanded
                      ? (lang === 'en' ? 'Collapse all folders' : '全て折りたたむ')
                      : (lang === 'en' ? 'Expand all folders' : '全て展開')
                  }
                  style={{
                    width: '26px',
                    height: '26px',
                    padding: 0,
                    border: '1px solid var(--panel-border)',
                    borderRadius: '0px',
                    background: 'var(--panel-item-bg, transparent)',
                    color: 'var(--panel-text)',
                    cursor: (movePanelTreeData.isSearching || movePanelTreeData.hasChildrenSet.size === 0) ? 'default' : 'pointer',
                    opacity: (movePanelTreeData.isSearching || movePanelTreeData.hasChildrenSet.size === 0) ? 0.35 : 0.9,
                    fontSize: '13px',
                    fontWeight: 'bold',
                    lineHeight: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {isAnyMovePanelExpanded ? '－' : '＋'}
                </button>
              </div>
              <div className="move-panel-scroll">
                {sortedPhysicalFolders.length === 0 ? (
                  <div className="folder-edit-empty">{t.main.noFolders}</div>
                ) : movePanelTreeData.isSearching && movePanelTreeData.visibleFolders.length === 0 ? (
                  <div className="folder-edit-empty">
                    {lang === 'en' ? 'No matching folders found.' : '一致するフォルダーがありません'}
                  </div>
                ) : (
                  movePanelTreeData.visibleFolders.map(cat => {
                    const parts = cat.name.split('/');
                    const depth = parts.length - 1;
                    const shortName = parts[parts.length - 1];
                    const hasChildren = movePanelTreeData.hasChildrenSet.has(cat.name);
                    const isExpanded = movePanelTreeData.isSearching
                      ? movePanelTreeData.autoExpandedSet.has(cat.name)
                      : !!movePanelExpanded[cat.name];
                    const isAncestorContextOnly =
                      movePanelTreeData.isSearching && !movePanelTreeData.directMatchSet.has(cat.name);

                    return (
                      <div
                        className="folder-edit-row"
                        key={cat.name}
                        style={{
                          paddingLeft: `${Math.min(depth, 5) * 14 + 6}px`,
                          opacity: isAncestorContextOnly ? 0.65 : 1,
                        }}
                      >
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              if (!movePanelTreeData.isSearching) {
                                toggleMovePanelFolderExpand(cat.name);
                              }
                            }}
                            title={isExpanded ? (lang === 'en' ? 'Collapse' : '折りたたむ') : (lang === 'en' ? 'Expand' : '展開する')}
                            aria-expanded={isExpanded}
                            style={{
                              width: '20px',
                              height: '20px',
                              padding: 0,
                              border: 'none',
                              borderRadius: '0px',
                              background: 'transparent',
                              color: 'var(--panel-muted)',
                              fontSize: '9px',
                              lineHeight: 1,
                              cursor: movePanelTreeData.isSearching ? 'default' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {isExpanded ? '▼' : '▶'}
                          </button>
                        ) : (
                          <span style={{ width: '20px', flexShrink: 0 }} />
                        )}
                        <div
                          className="folder-edit-name"
                          title={cat.name}
                          style={{
                            padding: '9px 8px 9px 4px',
                            gap: '6px',
                            fontSize: depth > 0 ? '12px' : '13px',
                            cursor: hasChildren && !movePanelTreeData.isSearching ? 'pointer' : 'default',
                          }}
                          onClick={e => {
                            if (hasChildren && !movePanelTreeData.isSearching) {
                              e.stopPropagation();
                              toggleMovePanelFolderExpand(cat.name);
                            }
                          }}
                        >
                          <FolderIcon size={15} />
                          <span
                            style={{
                              fontWeight: depth > 0 ? 500 : 700,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {depth > 0 ? (folderDisplayNames.get(cat.name) || shortName) : shortName}
                          </span>
                        </div>
                        <div className="folder-edit-actions">
                          {depth === 0 && (
                            <button 
                              className="folder-edit-action" 
                              title={cat.name.split('/').pop()?.startsWith('00_') ? '先頭の「00_」を外す' : '先頭に「00_」を付与'} 
                              style={{ fontFamily: 'monospace', fontWeight: 'bold', fontSize: '11px', width: 'auto', padding: '0 5px' }}
                              onClick={async e => {
                                e.stopPropagation();
                                const p = cat.name.split('/');
                                const short = p[p.length - 1];
                                const newShort = short.startsWith('00_') ? short.slice(3) : ('00_' + short);
                                if (newShort.trim()) {
                                  await renameFolder(cat.name, cat.handle, newShort.trim());
                                }
                              }}
                            >
                              {cat.name.split('/').pop()?.startsWith('00_') ? '00_✓' : '+00_'}
                            </button>
                          )}
                          <button 
                            className="folder-edit-action" 
                            title={t.main.rename} 
                            onClick={e => {
                              e.stopPropagation();
                              setFolderRenameTarget({ name: cat.name, handle: cat.handle });
                              setFolderRenameInputVal(cat.name);
                            }}
                          >
                            ✏️
                          </button>
                          <button 
                            className="folder-edit-action" 
                            title={t.main.delete} 
                            onClick={e => {
                              e.stopPropagation();
                              deleteFolder(cat.name, cat.handle);
                            }}
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <button className="move-panel-close" onClick={closeMovePanels}>{t.main.close}</button>
            </>
          )}
        </div>
        );
      })()}

      {/* ファイル名前・タイトル変更モーダル */}
      {isRenameModalOpen && currentFileObj && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            modalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = modalBackdropMouseDownRef.current;
            modalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              setIsRenameModalOpen(false);
            }
          }}
        >
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <EditIcon />
              <span>{lang === 'en' ? 'Rename Document / Title' : 'タイトル・名前の変更'}</span>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {!isAdvancedRenameMode ? (
                <>
                  <div>
                    <label className="modal-label" style={{ marginBottom: '4px' }}>
                      {lang === 'en' ? 'Document / Article Title:' : 'タイトル（記事・大見出しの名称）:'}
                    </label>
                    <input
                      type="text"
                      className="modal-input"
                      value={titleInputVal}
                      onChange={e => setTitleInputVal(e.target.value)}
                      placeholder="タイトルを入力..."
                      autoFocus
                      onKeyDown={async e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const finalName = computeNewFilenameFromTitle(titleInputVal, currentFileObj.filename);
                          if (finalName && finalName !== currentFileObj.filename) {
                            await renameCurrentFile(finalName);
                          }
                          setIsRenameModalOpen(false);
                        } else if (e.key === 'Escape') {
                          setIsRenameModalOpen(false);
                        }
                      }}
                    />
                  </div>

                  <div style={{
                    padding: '8px 10px',
                    background: 'var(--panel-item-bg, rgba(0,0,0,0.04))',
                    border: '1px solid var(--panel-item-border, rgba(0,0,0,0.1))',
                    fontSize: '11px',
                    color: 'var(--panel-text)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px'
                  }}>
                    <span style={{ opacity: 0.72, fontSize: '10px', color: 'var(--panel-text)' }}>📁 {lang === 'en' ? 'Saved Filename Preview:' : '保存ファイル名の反映プレビュー:'}</span>
                    <span style={{ fontWeight: 700, fontFamily: 'monospace', wordBreak: 'break-all', color: 'var(--panel-text)' }}>
                      {computeNewFilenameFromTitle(titleInputVal, currentFileObj.filename)}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => setIsAdvancedRenameMode(true)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--sb-accent, #3b82f6)',
                        fontSize: '11px',
                        cursor: 'pointer',
                        padding: '2px 0',
                        textDecoration: 'underline'
                      }}
                    >
                      {lang === 'en' ? 'Edit full raw filename (with date/ext) ➔' : '拡張子・日時を含むファイル名全体を直接編集 ➔'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="modal-label" style={{ marginBottom: '4px' }}>
                      {lang === 'en' ? 'Full Filename (with extension):' : 'ファイル名全体（拡張子・プレフィックス含む）:'}
                    </label>
                    <input
                      type="text"
                      className="modal-input"
                      value={renameInputVal}
                      onChange={e => setRenameInputVal(e.target.value)}
                      autoFocus
                      onKeyDown={async e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const trimmed = renameInputVal.trim();
                          if (trimmed && trimmed !== currentFileObj.filename) {
                            await renameCurrentFile(trimmed);
                          }
                          setIsRenameModalOpen(false);
                        } else if (e.key === 'Escape') {
                          setIsRenameModalOpen(false);
                        }
                      }}
                    />
                  </div>

                  <div className="modal-hint">
                    {currentFileObj.filename}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAdvancedRenameMode(false);
                        setTitleInputVal(currentFileObj.title || '');
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--sb-accent, #3b82f6)',
                        fontSize: '11px',
                        cursor: 'pointer',
                        padding: '2px 0',
                        textDecoration: 'underline'
                      }}
                    >
                      {lang === 'en' ? '↩ Back to Title editing' : '↩ タイトルのみの編集に戻る'}
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="modal-footer">
              <button className="modal-btn-cancel" onClick={() => setIsRenameModalOpen(false)}>
                {t.main.cancel}
              </button>
              <button
                className="modal-btn-primary"
                disabled={
                  isAdvancedRenameMode 
                    ? (!renameInputVal.trim() || renameInputVal.trim() === currentFileObj.filename)
                    : (!titleInputVal.trim() || computeNewFilenameFromTitle(titleInputVal, currentFileObj.filename) === currentFileObj.filename)
                }
                onClick={async () => {
                  const finalName = isAdvancedRenameMode 
                    ? renameInputVal.trim() 
                    : computeNewFilenameFromTitle(titleInputVal, currentFileObj.filename);
                  if (finalName && finalName !== currentFileObj.filename) {
                    await renameCurrentFile(finalName);
                  }
                  setIsRenameModalOpen(false);
                }}
              >
                {t.main.save || '変更'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* フォルダー名前変更モーダル */}
      {folderRenameTarget && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            modalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = modalBackdropMouseDownRef.current;
            modalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              setFolderRenameTarget(null);
            }
          }}
        >
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <FolderIcon />
              <span>{t.main.rename}</span>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <label className="modal-label" style={{ margin: 0 }}>{t.main.renameFolderPrompt} {folderRenameTarget.name}</label>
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
                    padding: '2px 8px',
                    fontSize: '11px',
                    fontWeight: 700,
                    fontFamily: 'monospace',
                    border: folderRenameInputVal.startsWith('00_') ? '1px solid var(--sb-accent, #3b82f6)' : '1px solid var(--panel-border, rgba(120, 120, 120, 0.4))',
                    background: folderRenameInputVal.startsWith('00_') ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-item-bg, transparent)',
                    color: folderRenameInputVal.startsWith('00_') ? '#ffffff' : 'var(--panel-text, inherit)',
                    cursor: 'pointer'
                  }}
                >
                  {folderRenameInputVal.startsWith('00_') ? '✓ 00_解除' : '＋「00_」付与'}
                </button>
              </div>
              <input
                type="text"
                className="modal-input"
                value={folderRenameInputVal}
                onChange={e => setFolderRenameInputVal(e.target.value)}
                autoFocus
                onKeyDown={async e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const trimmed = folderRenameInputVal.trim();
                    if (trimmed && trimmed !== folderRenameTarget.name) {
                      await renameFolder(folderRenameTarget.name, folderRenameTarget.handle, trimmed);
                    }
                    setFolderRenameTarget(null);
                  } else if (e.key === 'Escape') {
                    setFolderRenameTarget(null);
                  }
                }}
              />
            </div>
            <div className="modal-footer">
              <button className="modal-btn-cancel" onClick={() => setFolderRenameTarget(null)}>
                {t.main.cancel}
              </button>
              <button
                className="modal-btn-primary"
                disabled={!folderRenameInputVal.trim() || folderRenameInputVal.trim() === folderRenameTarget.name}
                onClick={async () => {
                  const trimmed = folderRenameInputVal.trim();
                  if (trimmed && trimmed !== folderRenameTarget.name) {
                    await renameFolder(folderRenameTarget.name, folderRenameTarget.handle, trimmed);
                  }
                  setFolderRenameTarget(null);
                }}
              >
                {t.main.save || '変更'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 新規ファイル作成モーダル（カテゴリー選択・即時編集起動対応） */}
      {isNewFileModalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            modalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = modalBackdropMouseDownRef.current;
            modalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              closeNewFileDialog();
            }
          }}
        >
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <span style={{ fontSize: '15px' }}>📄＋</span>
              <span>{lang === 'en' ? 'Create New File' : '新規ファイル作成'}</span>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label className="modal-label" style={{ marginBottom: '6px' }}>
                  {lang === 'en' ? 'Save Location (Folder / Category):' : '保存先フォルダー（カテゴリー）:'}
                </label>
                <select
                  className="modal-input"
                  value={newFileCategory}
                  onChange={e => setNewFileCategory(e.target.value)}
                  style={{ cursor: 'pointer' }}
                >
                  <option value="">🏠 {lang === 'en' ? 'Root (ALL DATA / Timeline)' : '最上位（ALL DATA / 時系列）'}</option>
                  {allCategories.map(cat => (
                    <option key={cat.name} value={cat.name}>
                      📁 {formatFolderDisplayPath(cat.name, folderDisplayNames)}
                    </option>
                  ))}
                </select>
                <div className="modal-hint">
                  {newFileCategory ? `「${formatFolderDisplayPath(newFileCategory, folderDisplayNames)}」の中に保存されます` : 'どのフォルダーにも属さない最上位（ALL DATA）に保存されます'}
                </div>
              </div>

              <div>
                <label className="modal-label" style={{ marginBottom: '6px' }}>
                  {lang === 'en' ? 'File Name (Number or Title):' : 'ファイル名（番号またはタイトル）:'}
                </label>
                <input
                  type="text"
                  className="modal-input"
                  placeholder="例: 0001 または 記録"
                  value={newFileName}
                  onChange={e => setNewFileName(e.target.value)}
                  autoFocus
                  onKeyDown={async e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newFileName.trim()) {
                        await createAndOpenFile(newFileName.trim(), newFileCategory || null);
                      }
                    } else if (e.key === 'Escape') {
                      closeNewFileDialog();
                    }
                  }}
                />
                {(() => {
                  const raw = newFileName.trim();
                  let ext = '.txt';
                  if (raw.endsWith('.md')) ext = '';
                  else if (raw.endsWith('.txt')) ext = '';

                  const now = new Date();
                  const yyyy = now.getFullYear();
                  const mm = String(now.getMonth() + 1).padStart(2, '0');
                  const dd = String(now.getDate()).padStart(2, '0');
                  const hh = String(now.getHours()).padStart(2, '0');
                  const min = String(now.getMinutes()).padStart(2, '0');
                  const datePrefix = `${yyyy}${mm}${dd}_${hh}${min}_`;

                  let previewName = (raw || '0001') + ext;
                  if (!/^\d{4}-?\d{2}-?\d{2}_\d{2}-?\d{2}\.?_/.test(previewName)) {
                    previewName = datePrefix + previewName;
                  }

                  return (
                    <div style={{ marginTop: '7px', fontSize: '11px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ color: 'var(--sb-accent, #3b82f6)', fontWeight: 700, fontFamily: 'monospace' }}>
                        📄 {lang === 'en' ? 'File to create: ' : '作成されるファイル名: '}
                        <span style={{ textDecoration: 'underline' }}>{previewName}</span>
                      </div>
                      <div className="modal-hint" style={{ margin: 0 }}>
                        {lang === 'en' 
                          ? '※ Standard text file (.txt) formatted with current date & number. Opens directly in EDIT mode.'
                          : '※ 他のファイルと同じ「日付＋番号」形式（.txt）で作成され、すぐに編集モードで開かれます'}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
            <div className="modal-footer">
              <button className="modal-btn-cancel" onClick={closeNewFileDialog}>
                {t.main.cancel}
              </button>
              <button
                className="modal-btn-primary"
                disabled={!newFileName.trim()}
                onClick={async () => {
                  if (newFileName.trim()) {
                    await createAndOpenFile(newFileName.trim(), newFileCategory || null);
                  }
                }}
              >
                {lang === 'en' ? 'Create & Edit ➔' : '作成して編集を開始 ➔'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 新規フォルダー作成モーダル（親フォルダー選択・00_付与ボタン対応） */}
      {isNewFolderModalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            modalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = modalBackdropMouseDownRef.current;
            modalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              closeNewFolderDialog();
            }
          }}
        >
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <span style={{ fontSize: '15px' }}>📁＋</span>
              <span>{lang === 'en' ? 'Create New Folder' : '新規フォルダー作成'}</span>
            </div>
            <form onSubmit={handleCreateFolderModalSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label className="modal-label" style={{ marginBottom: '6px' }}>
                    {lang === 'en' ? 'Destination Folder (Location):' : '作成先の場所（親フォルダー）:'}
                  </label>
                  <select
                    className="modal-input"
                    value={newFolderModalParent}
                    onChange={e => setNewFolderModalParent(e.target.value)}
                    style={{ cursor: 'pointer' }}
                  >
                    <option value="">🏠 {lang === 'en' ? 'Root Folder (Top level)' : 'ルートフォルダー (最上位)'} ({allFiles.length} {lang === 'en' ? 'files' : '件'})</option>
                    {sortedPhysicalFolders.map(cat => (
                      <option key={cat.name} value={cat.name}>
                        📁 {formatFolderDisplayPath(cat.name, folderDisplayNames)}
                      </option>
                    ))}
                  </select>
                  <div className="modal-hint">
                    {newFolderModalParent
                      ? (lang === 'en'
                          ? `Created at the top (01_) inside "${formatFolderDisplayPath(newFolderModalParent, folderDisplayNames)}". Numbers update automatically when reordered.`
                          : `「${formatFolderDisplayPath(newFolderModalParent, folderDisplayNames)}」の先頭（01_）に作成され、上下の並び替えで自動連番されます`)
                      : (lang === 'en' ? 'Created at the root (top level)' : '最上位（ルート）に作成されます')}
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <label className="modal-label" style={{ margin: 0 }}>
                      {lang === 'en' ? 'New Folder Name:' : '新しいフォルダー名:'}
                    </label>
                    {!newFolderModalParent && (
                      <button
                        type="button"
                        onClick={() => {
                          if (newFolderModalName.startsWith('00_')) {
                            setNewFolderModalName(newFolderModalName.slice(3));
                          } else {
                            setNewFolderModalName('00_' + newFolderModalName);
                          }
                          newFolderInputRef.current?.focus();
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          fontFamily: 'monospace',
                          borderRadius: '0px',
                          border: newFolderModalName.startsWith('00_') ? '1px solid #3b82f6' : '1px solid var(--panel-border, rgba(120, 120, 120, 0.4))',
                          background: newFolderModalName.startsWith('00_') ? '#3b82f6' : 'var(--panel-item-bg, transparent)',
                          color: newFolderModalName.startsWith('00_') ? '#ffffff' : 'var(--panel-text, inherit)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                        title={newFolderModalName.startsWith('00_') ? '先頭の「00_」を取り除く' : '先頭に「00_」をワンクリックで付与'}
                      >
                        {newFolderModalName.startsWith('00_') ? '✓ 先頭に 00_ 付き (解除)' : '＋「00_」を付ける'}
                      </button>
                    )}
                  </div>
                  <input
                    ref={newFolderInputRef}
                    type="text"
                    className="modal-input"
                    autoFocus
                    placeholder={
                      newFolderModalParent
                        ? (lang === 'en' ? 'Enter subcategory name (no number needed)...' : '番号なしでカテゴリー名のみ入力（例: 手続きメモ）')
                        : (lang === 'en' ? 'Enter folder name...' : '例: 進行用_2026, 会議録 など')
                    }
                    value={newFolderModalName}
                    onChange={e => setNewFolderModalName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Escape') closeNewFolderDialog();
                    }}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="modal-btn-cancel" onClick={closeNewFolderDialog}>
                  {t.main.cancel}
                </button>
                <button
                  type="submit"
                  className="modal-btn-primary"
                  disabled={!newFolderModalName.trim()}
                >
                  📁 {lang === 'en' ? 'Create Folder ➔' : 'フォルダーを作成 ➔'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* フォルダー移動モーダル（単一 & 一括対応） */}
      {isMoveFolderModalOpen && (movingFolderPath || (movingFolderPaths && movingFolderPaths.length > 0)) && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            modalBackdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={e => {
            const startedOnBackdrop = modalBackdropMouseDownRef.current;
            modalBackdropMouseDownRef.current = false;
            if (startedOnBackdrop && e.target === e.currentTarget) {
              closeMoveFolderDialog();
            }
          }}
        >
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <span style={{ fontSize: '15px' }}>📦</span>
              <span>
                {movingFolderPaths && movingFolderPaths.length > 1
                  ? (lang === 'en' ? `Bulk Move Folders (${movingFolderPaths.length})` : `複数フォルダーの一括階層移動 (${movingFolderPaths.length}件)`)
                  : (lang === 'en' ? 'Move Folder' : 'フォルダーの階層移動')}
              </span>
            </div>
            <form onSubmit={handleMoveFolderSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label className="modal-label" style={{ marginBottom: '4px' }}>
                    {movingFolderPaths && movingFolderPaths.length > 1
                      ? (lang === 'en' ? `Folders to Move (${movingFolderPaths.length}):` : `移動するフォルダー（${movingFolderPaths.length}件）:`)
                      : (lang === 'en' ? 'Target Folder to Move:' : '移動するフォルダー:')}
                  </label>
                  {movingFolderPaths && movingFolderPaths.length > 1 ? (
                    <div style={{
                      maxHeight: '120px',
                      overflowY: 'auto',
                      padding: '8px 10px',
                      background: 'var(--panel-item-bg, rgba(0,0,0,0.04))',
                      border: '1px solid var(--panel-item-border, rgba(0,0,0,0.1))',
                      color: 'var(--panel-text)',
                      fontSize: '11px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}>
                      {movingFolderPaths.map(p => (
                        <div key={p} style={{ fontWeight: 600, fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--panel-text)' }}>
                          <span>📁</span>
                          <span>{p}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{
                      padding: '8px 10px',
                      background: 'var(--panel-item-bg, rgba(0,0,0,0.04))',
                      border: '1px solid var(--panel-item-border, rgba(0,0,0,0.1))',
                      color: 'var(--panel-text)',
                      fontSize: '12px',
                      fontWeight: 700,
                      wordBreak: 'break-all'
                    }}>
                      📁 {movingFolderPath}
                    </div>
                  )}
                </div>

                <div>
                  <label className="modal-label" style={{ marginBottom: '6px' }}>
                    {lang === 'en' ? 'Select New Destination (Parent):' : '新しい移動先（親フォルダー）を選択:'}
                  </label>
                  <div
                    style={{
                      border: '1px solid var(--panel-border, rgba(120, 120, 120, 0.35))',
                      borderRadius: '0px',
                      background: 'var(--panel-bg)',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    {/* 1行検索バー */}
                    <div
                      style={{
                        padding: '6px 8px',
                        borderBottom: '1px solid var(--panel-border, rgba(120, 120, 120, 0.25))',
                        background: 'rgba(0,0,0,0.03)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--panel-text)', opacity: 0.65, flexShrink: 0 }}>
                        <SearchIcon />
                      </span>
                      <input
                        ref={moveFolderSearchRef}
                        type="text"
                        value={moveFolderModalSearch}
                        onChange={e => setMoveFolderModalSearch(e.target.value)}
                        placeholder={lang === 'en' ? 'Search folders...' : 'フォルダー検索...'}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          height: '26px',
                          fontSize: '11.5px',
                          padding: '0 8px',
                          border: '1px solid var(--panel-border, rgba(120, 120, 120, 0.35))',
                          borderRadius: '0px',
                          background: 'var(--panel-bg)',
                          color: 'var(--panel-text)',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                      {moveFolderModalSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setMoveFolderModalSearch('');
                            moveFolderSearchRef.current?.focus();
                          }}
                          title={lang === 'en' ? 'Clear search' : '検索をクリア'}
                          style={{
                            width: '24px',
                            height: '26px',
                            padding: 0,
                            border: '1px solid var(--panel-border, rgba(120, 120, 120, 0.35))',
                            borderRadius: '0px',
                            background: 'var(--panel-item-bg, transparent)',
                            color: 'var(--panel-text)',
                            cursor: 'pointer',
                            fontSize: '12px',
                            lineHeight: 1,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          ×
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          toggleAllMoveFolderModal();
                        }}
                        disabled={moveFolderModalTreeData.isSearching || moveFolderModalTreeData.hasChildrenSet.size === 0}
                        title={
                          isAnyMoveFolderModalExpanded
                            ? (lang === 'en' ? 'Collapse all folders' : '全て折りたたむ')
                            : (lang === 'en' ? 'Expand all folders' : '全て展開')
                        }
                        style={{
                          width: '26px',
                          height: '26px',
                          padding: 0,
                          border: '1px solid var(--panel-border, rgba(120, 120, 120, 0.35))',
                          borderRadius: '0px',
                          background: 'var(--panel-item-bg, transparent)',
                          color: 'var(--panel-text)',
                          cursor: (moveFolderModalTreeData.isSearching || moveFolderModalTreeData.hasChildrenSet.size === 0) ? 'default' : 'pointer',
                          opacity: (moveFolderModalTreeData.isSearching || moveFolderModalTreeData.hasChildrenSet.size === 0) ? 0.35 : 0.9,
                          fontSize: '13px',
                          fontWeight: 'bold',
                          lineHeight: 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {isAnyMoveFolderModalExpanded ? '－' : '＋'}
                      </button>
                    </div>

                    {/* 折りたたみ式フォルダーツリー */}
                    <div
                      style={{
                        maxHeight: '260px',
                        overflowY: 'auto',
                        overscrollBehavior: 'contain',
                      }}
                    >
                      {moveFolderModalTreeData.showRoot && (() => {
                        const isRootSelected = moveFolderDest === '';
                        return (
                          <div
                            role="button"
                            tabIndex={0}
                            className="move-folder-btn"
                            style={{
                              color: isRootSelected ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-text)',
                              fontSize: '12.5px',
                              padding: '8px 10px 8px 6px',
                              gap: '6px',
                              borderLeft: isRootSelected ? '3px solid var(--sb-accent, #3b82f6)' : '3px solid transparent',
                              background: isRootSelected ? 'rgba(59, 130, 246, 0.14)' : undefined,
                              boxSizing: 'border-box',
                            }}
                            onClick={() => setMoveFolderDest('')}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setMoveFolderDest('');
                              }
                            }}
                          >
                            <span style={{ width: '20px', flexShrink: 0 }} />
                            <FolderIcon size={15} />
                            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>
                              {lang === 'en' ? 'Root Folder (Top level / ALL DATA)' : '最上位階層（ALL DATA / ルート直下）'}
                            </span>
                            {isRootSelected && (
                              <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--sb-accent, #3b82f6)', flexShrink: 0 }}>✓</span>
                            )}
                          </div>
                        );
                      })()}

                      {moveFolderModalTreeData.visibleFolders.map(cat => {
                        const parts = cat.name.split('/');
                        const depth = parts.length - 1;
                        const shortName = parts[parts.length - 1];
                        const hasChildren = moveFolderModalTreeData.hasChildrenSet.has(cat.name);
                        const isExpanded = moveFolderModalTreeData.isSearching
                          ? moveFolderModalTreeData.autoExpandedSet.has(cat.name)
                          : !!moveFolderModalExpanded[cat.name];
                        const isSelected = moveFolderDest === cat.name;
                        const isAncestorContextOnly =
                          moveFolderModalTreeData.isSearching && !moveFolderModalTreeData.directMatchSet.has(cat.name);

                        return (
                          <div
                            key={cat.name}
                            role="button"
                            tabIndex={0}
                            className={`move-folder-btn ${depth > 0 ? 'is-subfolder' : ''}`}
                            style={{
                              padding: `8px 10px 8px ${Math.min(depth, 5) * 14 + 6}px`,
                              gap: '6px',
                              borderLeft: isSelected ? '3px solid var(--sb-accent, #3b82f6)' : '3px solid transparent',
                              background: isSelected ? 'rgba(59, 130, 246, 0.14)' : undefined,
                              color: isSelected ? 'var(--sb-accent, #3b82f6)' : 'var(--panel-text)',
                              opacity: isAncestorContextOnly ? 0.65 : 1,
                              boxSizing: 'border-box',
                            }}
                            onClick={() => setMoveFolderDest(cat.name)}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setMoveFolderDest(cat.name);
                              }
                            }}
                            title={cat.name}
                          >
                            {hasChildren ? (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  if (!moveFolderModalTreeData.isSearching) {
                                    toggleMoveFolderModalExpand(cat.name);
                                  }
                                }}
                                title={isExpanded ? (lang === 'en' ? 'Collapse' : '折りたたむ') : (lang === 'en' ? 'Expand' : '展開する')}
                                aria-expanded={isExpanded}
                                style={{
                                  width: '20px',
                                  height: '20px',
                                  padding: 0,
                                  border: 'none',
                                  borderRadius: '0px',
                                  background: 'transparent',
                                  color: 'var(--panel-muted)',
                                  fontSize: '9px',
                                  lineHeight: 1,
                                  cursor: moveFolderModalTreeData.isSearching ? 'default' : 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {isExpanded ? '▼' : '▶'}
                              </button>
                            ) : (
                              <span style={{ width: '20px', flexShrink: 0 }} />
                            )}
                            <FolderIcon size={15} />
                            <span
                              style={{
                                flex: 1,
                                minWidth: 0,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                fontWeight: depth > 0 ? 500 : 700,
                              }}
                            >
                              {shortName}
                            </span>
                            {isSelected && (
                              <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--sb-accent, #3b82f6)', flexShrink: 0 }}>✓</span>
                            )}
                          </div>
                        );
                      })}

                      {moveFolderModalTreeData.isSearching && moveFolderModalTreeData.visibleFolders.length === 0 && !moveFolderModalTreeData.showRoot && (
                        <div style={{ padding: '12px', opacity: 0.55, fontSize: '11.5px' }}>
                          {lang === 'en' ? 'No matching folders found.' : '一致するフォルダーがありません'}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="modal-hint">
                    {moveFolderDest ? `「${moveFolderDest}」の中に移動配置されます` : '最上位（ルート直下）に移動配置されます'}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="modal-btn-cancel" onClick={closeMoveFolderDialog}>
                  {t.main.cancel}
                </button>
                <button
                  type="submit"
                  className="modal-btn-primary"
                >
                  📦 {movingFolderPaths && movingFolderPaths.length > 1
                    ? (lang === 'en' ? `Move ${movingFolderPaths.length} Folders ➔` : `${movingFolderPaths.length}件のフォルダーを一括移動 ➔`)
                    : (lang === 'en' ? 'Move Folder ➔' : 'フォルダーを移動 ➔')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {currentFileObj && (
        <div id="footer" style={{display: 'flex'}}>
          <span id="footer-left">{dirHandle ? dirHandle.name + ' / ' + allFiles.length + ' files' : ''}</span>
          <span id="footer-right">{(currentFileObj.date||'') + (currentFileObj.time?' '+currentFileObj.time:'')}</span>
        </div>
      )}

      {/* 操作完了トースト通知（複製・移動・ショートカット等） */}
      {toast && (
        <div
          key={toast.id}
          className="app-toast"
          style={{
            position: 'fixed',
            bottom: '28px',
            right: '28px',
            zIndex: 9999,
            background: toast.type === 'warn' ? '#d97706' : toast.type === 'info' ? '#2563eb' : '#059669',
            color: '#ffffff',
            padding: '10px 18px',
            borderRadius: '0px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            fontSize: '13px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            animation: 'fadeInUp 0.2s ease-out forwards',
            pointerEvents: 'none',
            letterSpacing: '0.3px',
            border: '1px solid rgba(255,255,255,0.2)'
          }}
        >
          <span>{toast.message}</span>
        </div>
      )}

    </div>
  );
};
