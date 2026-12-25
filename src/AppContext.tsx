import React, { createContext, useContext, useState, useEffect, useRef, useMemo, ReactNode } from 'react';
import { FileObj, PhysicalFolder, CategoryObj } from './types';
import { loadFolderHandle, saveFolderHandle, saveFallbackData, loadFallbackData, parseFilename, loadFileMetaCache, saveFileMetaCache, loadRecentFileContents, saveRecentFileContent, makeFileContentCacheKey, CachedFileMeta, isImageFilename, isSupportedFilename, downloadFileBlob, sortFoldersHierarchically, computeFolderDisplayNames, isYearMonthFolderName } from './utils';
import { THEMES, getPaperSettingsForTheme, setPaperModeForTheme, setPaperColorForTheme, getMainBgWhiteForTheme, setMainBgWhiteForTheme } from './theme';
import { applySettingsToDOM } from './settingsSync';
import { migrateFolderVisualSettings } from './folderVisuals';
import { FileMarkId, FILE_MARK_DEFS, DEFAULT_MARK_COLORS, loadMarkColors, saveMarkColors } from './fileMarks';
import { TtsVoiceOption, LOCAL_EDGE_VOICE_OPTIONS, LOCAL_NANAMI_URI, LOCAL_KEITA_URI, updateLocalEdgeTtsVolume } from './localEdgeTts';
import {
  SYNC_FILENAME,
  SyncMetadata,
  LogViewerSyncPayload,
  loadSyncMetadata,
  saveSyncMetadata,
  buildSyncPayload,
  parseSyncPayload,
  mergeOrdersAndMarks
} from './syncData';

export type TtsVoiceKey = 'local_nanami' | 'local_keita' | 'ichiro' | 'haruka' | 'nanami' | 'keita';

export const DEFAULT_TTS_VOICE_PRESETS: Record<TtsVoiceKey, { rate: number; pitch: number; volume: number }> = {
  local_nanami: { rate: 1.25, pitch: 1.2, volume: 0.8 },
  local_keita: { rate: 1.15, pitch: 0.5, volume: 1.0 },
  ichiro: { rate: 2.0, pitch: 1.3, volume: 1.0 },
  haruka: { rate: 1.6, pitch: 1.4, volume: 1.0 },
  nanami: { rate: 1.2, pitch: 1.1, volume: 1.0 },
  keita: { rate: 1.2, pitch: 0.5, volume: 1.0 }
};

export interface ToastMessage {
  id: string;
  message: string;
  type?: 'success' | 'info' | 'warn';
}

export interface AppState {
  dirHandle: any | null;
  isFallbackMode: boolean;
  allFiles: FileObj[];
  allCategories: CategoryObj[];
  physicalFolders: PhysicalFolder[];
  searchQueries: string[];
  currentFileObj: FileObj | null;
  currentContent: string;
  isEditing: boolean;
  selectedFiles: Set<string>;
  selectedFileMap: Map<string, FileObj>;
  isSelectMode: boolean;
  settingsOpen: boolean;
  isHighlightOff: boolean;
  categoryOpenState: Record<string, boolean>;
  movePanelState: { isOpen: boolean, type: 'single'|'bulk'|'folder', mode?: 'move'|'shortcut'|'duplicate', triggerRect?: any, targetFiles?: FileObj[] } | null;
  setMovePanelMode: (mode: 'move'|'shortcut'|'duplicate') => void;
  loading: boolean;
  refreshing: boolean;
  sortMode: 'date' | 'name' | 'custom';
  sortDirection: 'asc' | 'desc';
  viewMode: 'reader' | 'explorer';
  setViewMode: (mode: 'reader' | 'explorer') => void;
  explorerCategory: string | null;
  setExplorerCategory: (cat: string | null) => void;
  openExplorer: (catName?: string | null) => void;
  canGoBack: boolean;
  canGoForward: boolean;
  goBack: () => void;
  goForward: () => void;
  goBackExplorer: () => void;
  goForwardExplorer: () => void;

  setSortMode: (mode: 'date' | 'name' | 'custom') => void;
  setSortDirection: (dir: 'asc' | 'desc') => void;
  customFileOrders: Record<string, string[]>;
  saveFolderCustomOrder: (folderKey: string, filenames: string[]) => void;
  resetFolderCustomOrder: (folderKey: string) => void;
  customFolderOrders: Record<string, string[]>;
  saveFolderCustomFolderOrder: (parentKey: string, folderNames: string[]) => void;
  resetFolderCustomFolderOrder: (parentKey: string) => void;
  moveFolderOrder: (folderPath: string, direction: 'up' | 'down' | 'top' | 'bottom') => void;
  folderDisplayNames: Map<string, string>;
  openFolder: () => Promise<void>;
  reopenFolder: () => Promise<void>;
  refreshFolder: () => Promise<void>;
  setSearchQuery: (query: string) => void;
  clearSearch: () => void;
  removeSearchQuery: (query: string) => void;
  selectFile: (f: FileObj, fromNav?: boolean, startEditing?: boolean) => void;
  toggleEdit: () => void;
  saveFile: (content: string) => Promise<void>;
  toggleSelectMode: () => void;
  toggleFileSelection: (f: FileObj) => void;
  selectFileRange: (targetFile: FileObj, orderedFiles: FileObj[], forceSelect?: boolean) => void;
  selectAllFiles: (files: FileObj[]) => void;
  deselectAllFiles: (files: FileObj[]) => void;
  clearFileSelection: () => void;
  toggleHighlight: () => void;
  toggleSettings: () => void;
  setCategoryOpen: (key: string, open: boolean) => void;
  expandAllGroups: () => void;
  collapseAllGroups: () => void;
  
  openMovePanel: (e: React.MouseEvent, type: 'single'|'bulk'|'folder', defaultMode?: 'move'|'shortcut'|'duplicate', targetFiles?: FileObj[]) => void;
  closeMovePanels: () => void;
  execBulkMove: (files: FileObj[], destHandle: any | null, destCatName: string | null) => Promise<void>;
  moveToNewFolder: (folderName: string, isBulk: boolean) => Promise<void>;
  createShortcut: (file: FileObj, targetCatName: string | null) => Promise<void>;
  removeShortcut: (file: FileObj) => Promise<void>;
  execBulkShortcut: (files: FileObj[], destCatName: string | null) => Promise<void>;
  duplicateFile: (file: FileObj, destCatName?: string | null) => Promise<void>;
  execBulkDuplicate: (files: FileObj[], destHandle: any | null, destCatName: string | null) => Promise<void>;
  fileShortcuts: Record<string, string[]>;
  exportShortcutsJson: () => string;
  importShortcuts: (jsonStr: string) => Promise<{ success: boolean; count: number; error?: string }>;
  syncShortcutsToFolder: () => Promise<boolean>;
  toast: ToastMessage | null;
  showToast: (message: string, type?: 'success' | 'info' | 'warn') => void;
  bulkDeleteFiles: () => Promise<void>;
  deleteCurrentFile: () => Promise<void>;
  renameCurrentFile: (newName: string) => Promise<void>;
  renameFolder: (oldName: string, folderHandle?: any, explicitNewName?: string) => Promise<boolean>;
  deleteFolder: (name: string, folderHandle: any) => Promise<void>;
  moveFolder: (oldCategoryPath: string, newParentPath: string | null, silent?: boolean) => Promise<boolean>;
  execBulkMoveFolders: (folderPaths: string[], newParentPath: string | null) => Promise<boolean>;
  execBulkDeleteFolders: (folderPaths: string[]) => Promise<void>;
  isMoveFolderModalOpen: boolean;
  movingFolderPath: string | null;
  movingFolderPaths: string[];
  openMoveFolderDialog: (folderPaths: string | string[]) => void;
  closeMoveFolderDialog: () => void;
  createNewFolder: (parentFolderHandle?: any, parentPath?: string | null, explicitFolderName?: string) => Promise<boolean>;
  isNewFolderModalOpen: boolean;
  newFolderInitialParentPath: string | null;
  openNewFolderDialog: (initialParentPath?: string | null) => void;
  closeNewFolderDialog: () => void;
  createNewFile: (folderHandle?: any) => Promise<void>;
  isNewFileModalOpen: boolean;
  newFileInitialCategory: string | null;
  openNewFileDialog: (initialCategory?: string | null) => void;
  closeNewFileDialog: () => void;
  createAndOpenFile: (filename: string, targetCategory: string | null) => Promise<void>;
  importExistingFiles: (targetFolderHandle: any, targetCategory?: string) => Promise<void>;
  lang: 'en' | 'ja';
  setLang: (lang: 'en' | 'ja') => void;
  t: any;
  speakerModeEnabled: boolean;
  setSpeakerMode: (val: boolean) => void;
  ttsSettings: TTSSettings;
  updateTtsSettings: (updates: Partial<TTSSettings>) => TTSSettings;
  resetTtsVoiceSettings: (targetKey?: TtsVoiceKey) => void;
  voiceRates: Record<TtsVoiceKey, number>;
  voicePitches: Record<TtsVoiceKey, number>;
  voiceVolumes: Record<TtsVoiceKey, number>;
  voices: TtsVoiceOption[];
  writingMode: 'horizontal' | 'vertical';
  setWritingMode: (mode: 'horizontal' | 'vertical') => void;
  currentTheme: string;
  setTheme: (themeKey: string) => void;
  cycleTheme: () => void;
  paperMode: boolean;
  paperColor: 'beige' | 'white';
  setPaperColor: (color: 'beige' | 'white') => void;
  setPaperMode: (val: boolean) => void;
  togglePaperMode: () => void;
  loadPaperForTheme: (themeKey: string) => void;
  mainBgWhite: boolean;
  setMainBgWhite: (val: boolean) => void;
  toggleMainBgWhite: () => void;
  sidebarPosition: 'left' | 'right';
  setSidebarPosition: (pos: 'left' | 'right') => void;
  toggleSidebarPosition: () => void;
  fileMarks: Record<string, string>;
  setFileMark: (filename: string, mark: string) => void;
  setBulkFileMarks: (filenames: string[], mark: string) => void;
  exportOrdersAndMarksJson: () => string;
  importOrdersAndMarks: (jsonStr: string, mode?: 'merge' | 'overwrite') => Promise<{ success: boolean; folderOrderCount: number; fileOrderCount: number; markCount: number; error?: string }>;
  syncOrdersAndMarksToFolder: () => Promise<boolean>;
  markColors: Record<FileMarkId, string>;
  setMarkColor: (markId: FileMarkId, color: string) => void;
  resetMarkColors: (markId?: FileMarkId) => void;
  setAllMarkColorsMono: () => void;
  hasPrevFile: boolean;
  hasNextFile: boolean;
  goToPrevFile: () => void;
  goToNextFile: () => void;
  isResuming: boolean;
  pendingResumeHandle: any;
  resumeSavedFolder: () => Promise<void>;
  isBackgroundLoading: boolean;
  backgroundProgress: { loaded: number; total: number };
  showThumbnails: boolean;
  setShowThumbnails: (show: boolean) => void;
  toggleShowThumbnails: () => void;
  showImageFiles: boolean;
  setShowImageFiles: (show: boolean) => void;
  toggleShowImageFiles: () => void;
}

export interface TTSSettings {
  rate: number;
  volume: number;
  pitch: number;
  voiceURI: string;
}

const AppContext = createContext<AppState | null>(null);

export const useAppContext = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
};

import { translations, Language } from './i18n';

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [dirHandle, setDirHandle] = useState<any | null>(null);
  const dirHandleRef = useRef<any | null>(null);
  useEffect(() => {
    dirHandleRef.current = dirHandle;
  }, [dirHandle]);
  const [rawFiles, setRawFilesState] = useState<FileObj[]>([]);
  const rawFilesRef = useRef<FileObj[]>([]);
  const setRawFiles = (updater: FileObj[] | ((prev: FileObj[]) => FileObj[])) => {
    setRawFilesState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      rawFilesRef.current = next;
      return next;
    });
  };

  const [physicalFolders, setPhysicalFoldersState] = useState<PhysicalFolder[]>([]);
  const physicalFoldersRef = useRef<PhysicalFolder[]>([]);
  const setPhysicalFolders = (updater: PhysicalFolder[] | ((prev: PhysicalFolder[]) => PhysicalFolder[])) => {
    setPhysicalFoldersState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      physicalFoldersRef.current = next;
      return next;
    });
  };

  const [fileShortcuts, setFileShortcutsState] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('lv_file_shortcuts');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });
  const fileShortcutsRef = useRef<Record<string, string[]>>(fileShortcuts);
  const setFileShortcuts = (updater: Record<string, string[]> | ((prev: Record<string, string[]>) => Record<string, string[]>)) => {
    setFileShortcutsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      fileShortcutsRef.current = next;
      return next;
    });
  };

  const buildAllFiles = (physical: FileObj[], shortcuts: Record<string, string[]>, pFolders: PhysicalFolder[]): FileObj[] => {
    const pFolderMap = new Map<string, any>();
    pFolders.forEach(pf => pFolderMap.set(pf.name, pf.handle));

    const virtualShortcuts: FileObj[] = [];

    physical.forEach(rf => {
      const origCat = rf.category || '';
      const key1 = origCat + '::' + rf.filename;
      const key2 = rf.filename;
      const key3 = origCat ? `${origCat}/${rf.filename}` : rf.filename;
      const key4 = origCat ? `${origCat}::${rf.filename}` : `__root__::${rf.filename}`;

      // 各種フォーマット互換のショートカット先を抽出
      const targets1 = shortcuts[key1] || [];
      const targets4 = shortcuts[key4] || [];
      const targets2 = (origCat === '' && shortcuts[key2]) ? shortcuts[key2] : [];
      const targets3 = shortcuts[key3] || [];
      const combinedTargets = Array.from(new Set([...targets1, ...targets4, ...targets2, ...targets3]));

      combinedTargets.forEach(targetCat => {
        if (targetCat === origCat) return;
        virtualShortcuts.push({
          filename: rf.filename,
          handle: rf.handle,
          category: targetCat || null,
          folderHandle: targetCat ? (pFolderMap.get(targetCat) || null) : null,
          date: rf.date,
          time: rf.time,
          title: rf.title,
          dateSource: rf.dateSource,
          content: rf.content,
          isPartialContent: rf.isPartialContent,
          isShortcut: true,
          originalCategory: rf.category,
          originalFilename: rf.filename,
          isImage: rf.isImage,
          imageUrl: rf.imageUrl
        });
      });
    });

    return [...physical, ...virtualShortcuts];
  };

  const [allFiles, setAllFiles] = useState<FileObj[]>([]);
  const [allCategories, setAllCategories] = useState<CategoryObj[]>([]);
  const [searchQueries, setSearchQueries] = useState<string[]>([]);
  
  const [currentFileObj, setCurrentFileObjState] = useState<FileObj | null>(null);
  const currentFileObjRef = useRef<FileObj | null>(null);
  const setCurrentFileObj = (updater: FileObj | null | ((prev: FileObj | null) => FileObj | null)) => {
    setCurrentFileObjState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      currentFileObjRef.current = next;
      return next;
    });
  };
  const [currentContent, setCurrentContent] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [selectedFileMap, setSelectedFileMap] = useState<Map<string, FileObj>>(new Map());
  const [isSelectMode, setIsSelectMode] = useState(false);
  
  const [isFallbackMode, setIsFallbackMode] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isHighlightOff, setIsHighlightOff] = useState(() => localStorage.getItem('lv_highlightOff') === '1');
  const [speakerModeEnabled, setSpeakerModeEnabled] = useState(() => localStorage.getItem('lv_speakerMode') === '1');
  
  const [showThumbnails, setShowThumbnailsState] = useState<boolean>(() => {
    return localStorage.getItem('sf_show_thumbnails') !== '0';
  });

  const setShowThumbnails = (show: boolean) => {
    setShowThumbnailsState(show);
    localStorage.setItem('sf_show_thumbnails', show ? '1' : '0');
  };

  const toggleShowThumbnails = () => {
    setShowThumbnailsState(prev => {
      const next = !prev;
      localStorage.setItem('sf_show_thumbnails', next ? '1' : '0');
      return next;
    });
  };

  // 通常は画像ファイル自体が見えない状態（デフォルト: false / 非表示）
  const [showImageFiles, setShowImageFilesState] = useState<boolean>(() => {
    return localStorage.getItem('sf_show_image_files') === '1';
  });

  const setShowImageFiles = (show: boolean) => {
    setShowImageFilesState(show);
    localStorage.setItem('sf_show_image_files', show ? '1' : '0');
  };

  const toggleShowImageFiles = () => {
    setShowImageFilesState(prev => {
      const next = !prev;
      localStorage.setItem('sf_show_image_files', next ? '1' : '0');
      return next;
    });
  };
  
  const [voices, setVoices] = useState<TtsVoiceOption[]>(() => [...LOCAL_EDGE_VOICE_OPTIONS]);
  const voicesRef = useRef<TtsVoiceOption[]>(voices);
  voicesRef.current = voices;
  
  const [sortMode, setSortModeState] = useState<'date' | 'name' | 'custom'>(
    () => (localStorage.getItem('lv_sortMode') as 'date' | 'name' | 'custom') || 'date'
  );
  const [sortDirection, setSortDirectionState] = useState<'asc' | 'desc'>(
    () => (localStorage.getItem('lv_sortDirection') as 'asc' | 'desc') || 'desc'
  );

  const [customFileOrders, setCustomFileOrdersState] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('lv_custom_file_orders');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });
  const customFileOrdersRef = useRef<Record<string, string[]>>(customFileOrders);
  const setCustomFileOrders = (updater: Record<string, string[]> | ((prev: Record<string, string[]>) => Record<string, string[]>)) => {
    const next = typeof updater === 'function' ? updater(customFileOrdersRef.current) : updater;
    customFileOrdersRef.current = next;
    setCustomFileOrdersState(next);
  };

  const [customFolderOrders, setCustomFolderOrdersState] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('lv_custom_folder_orders');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });
  const customFolderOrdersRef = useRef<Record<string, string[]>>(customFolderOrders);
  const setCustomFolderOrders = (updater: Record<string, string[]> | ((prev: Record<string, string[]>) => Record<string, string[]>)) => {
    const next = typeof updater === 'function' ? updater(customFolderOrdersRef.current) : updater;
    customFolderOrdersRef.current = next;
    setCustomFolderOrdersState(next);
  };

  const syncMetaRef = useRef<SyncMetadata>(loadSyncMetadata());
  const syncWriteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncWriteQueueRef = useRef<Promise<void>>(Promise.resolve());

  const persistSyncStateRefs = (
    nextFolderOrders: Record<string, string[]>,
    nextFileOrders: Record<string, string[]>,
    nextFileMarks: Record<string, string>,
    nextMeta: SyncMetadata
  ) => {
    customFolderOrdersRef.current = nextFolderOrders;
    customFileOrdersRef.current = nextFileOrders;
    fileMarksRef.current = nextFileMarks;
    syncMetaRef.current = nextMeta;
    setCustomFolderOrdersState(nextFolderOrders);
    setCustomFileOrdersState(nextFileOrders);
    setFileMarksState(nextFileMarks);
    try {
      localStorage.setItem('lv_custom_folder_orders', JSON.stringify(nextFolderOrders));
      localStorage.setItem('lv_custom_file_orders', JSON.stringify(nextFileOrders));
      localStorage.setItem('lv_file_marks', JSON.stringify(nextFileMarks));
    } catch {
      // ignore
    }
    saveSyncMetadata(nextMeta);
  };

  const writeSyncPayloadToDisk = async (payload: LogViewerSyncPayload, targetDirHandle?: any): Promise<boolean> => {
    const dh = targetDirHandle || dirHandleRef.current;
    if (!dh || dh.isFallback) return false;
    try {
      const fileHandle = await dh.getFileHandle(SYNC_FILENAME, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(JSON.stringify(payload, null, 2));
      await writable.close();
      return true;
    } catch (e) {
      console.warn(`Could not sync ${SYNC_FILENAME} to disk`, e);
      return false;
    }
  };

  const syncOrdersAndMarksToDiskNow = async (targetDirHandle?: any): Promise<boolean> => {
    const dh = targetDirHandle || dirHandleRef.current;
    if (!dh || dh.isFallback) return false;
    const payload = buildSyncPayload(
      customFolderOrdersRef.current,
      customFileOrdersRef.current,
      fileMarksRef.current,
      syncMetaRef.current
    );
    let ok = false;
    syncWriteQueueRef.current = syncWriteQueueRef.current.then(async () => {
      ok = await writeSyncPayloadToDisk(payload, dh);
    });
    await syncWriteQueueRef.current;
    return ok;
  };

  const scheduleSyncOrdersAndMarksToDisk = () => {
    const dh = dirHandleRef.current;
    if (!dh || dh.isFallback) return;
    if (syncWriteTimerRef.current) {
      clearTimeout(syncWriteTimerRef.current);
    }
    syncWriteTimerRef.current = setTimeout(() => {
      syncWriteTimerRef.current = null;
      void syncOrdersAndMarksToDiskNow();
    }, 180);
  };

  const saveFolderCustomOrder = (folderKey: string, filenames: string[]) => {
    const key = folderKey || '__root__';
    const now = Date.now();
    const next = { ...customFileOrdersRef.current, [key]: filenames };
    customFileOrdersRef.current = next;
    setCustomFileOrdersState(next);
    localStorage.setItem('lv_custom_file_orders', JSON.stringify(next));

    const nextMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      fileOrderUpdatedAt: { ...syncMetaRef.current.fileOrderUpdatedAt, [key]: now },
      deletedFileOrders: { ...syncMetaRef.current.deletedFileOrders }
    };
    delete nextMeta.deletedFileOrders[key];
    syncMetaRef.current = nextMeta;
    saveSyncMetadata(nextMeta);
    scheduleSyncOrdersAndMarksToDisk();
  };

  const resetFolderCustomOrder = (folderKey: string) => {
    const key = folderKey || '__root__';
    const now = Date.now();
    const nextFile = { ...customFileOrdersRef.current };
    delete nextFile[key];
    customFileOrdersRef.current = nextFile;
    setCustomFileOrdersState(nextFile);
    localStorage.setItem('lv_custom_file_orders', JSON.stringify(nextFile));

    const nextFolder = { ...customFolderOrdersRef.current };
    delete nextFolder[key];
    customFolderOrdersRef.current = nextFolder;
    setCustomFolderOrdersState(nextFolder);
    localStorage.setItem('lv_custom_folder_orders', JSON.stringify(nextFolder));

    const nextMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      fileOrderUpdatedAt: { ...syncMetaRef.current.fileOrderUpdatedAt },
      folderOrderUpdatedAt: { ...syncMetaRef.current.folderOrderUpdatedAt },
      deletedFileOrders: { ...syncMetaRef.current.deletedFileOrders, [key]: now },
      deletedFolderOrders: { ...syncMetaRef.current.deletedFolderOrders, [key]: now }
    };
    delete nextMeta.fileOrderUpdatedAt[key];
    delete nextMeta.folderOrderUpdatedAt[key];
    syncMetaRef.current = nextMeta;
    saveSyncMetadata(nextMeta);
    scheduleSyncOrdersAndMarksToDisk();
  };

  const saveFolderCustomFolderOrder = (parentKey: string, folderNames: string[]) => {
    const key = parentKey || '__root__';
    const now = Date.now();
    const next = { ...customFolderOrdersRef.current, [key]: folderNames };
    customFolderOrdersRef.current = next;
    setCustomFolderOrdersState(next);
    localStorage.setItem('lv_custom_folder_orders', JSON.stringify(next));

    const nextMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      folderOrderUpdatedAt: { ...syncMetaRef.current.folderOrderUpdatedAt, [key]: now },
      deletedFolderOrders: { ...syncMetaRef.current.deletedFolderOrders }
    };
    delete nextMeta.deletedFolderOrders[key];
    syncMetaRef.current = nextMeta;
    saveSyncMetadata(nextMeta);
    scheduleSyncOrdersAndMarksToDisk();
  };

  const resetFolderCustomFolderOrder = (parentKey: string) => {
    const key = parentKey || '__root__';
    const now = Date.now();
    const next = { ...customFolderOrdersRef.current };
    delete next[key];
    customFolderOrdersRef.current = next;
    setCustomFolderOrdersState(next);
    localStorage.setItem('lv_custom_folder_orders', JSON.stringify(next));

    const nextMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      folderOrderUpdatedAt: { ...syncMetaRef.current.folderOrderUpdatedAt },
      deletedFolderOrders: { ...syncMetaRef.current.deletedFolderOrders, [key]: now }
    };
    delete nextMeta.folderOrderUpdatedAt[key];
    syncMetaRef.current = nextMeta;
    saveSyncMetadata(nextMeta);
    scheduleSyncOrdersAndMarksToDisk();
  };

  const prependSubcategoryOrder = (parentPath: string | null, fullPath: string) => {
    if (!parentPath || !fullPath) return;
    const shortName = fullPath.split('/').pop() || fullPath;
    if (isYearMonthFolderName(shortName)) return;

    const existingSiblings = sortFoldersHierarchically(
      physicalFoldersRef.current.filter(pf => {
        const pfParts = pf.name.split('/');
        const pfParent = pfParts.length > 1 ? pfParts.slice(0, -1).join('/') : '';
        return pfParent === parentPath;
      }),
      sortMode,
      sortDirection,
      customFolderOrdersRef.current
    ).map(pf => pf.name);

    const dateSiblings = existingSiblings.filter(n => isYearMonthFolderName(n.split('/').pop() || n));
    const regularSiblings = existingSiblings.filter(n => !isYearMonthFolderName(n.split('/').pop() || n) && n !== fullPath);
    const nextOrder = [...dateSiblings, fullPath, ...regularSiblings];
    saveFolderCustomFolderOrder(parentPath, nextOrder);
  };

  const moveFolderOrder = (folderPath: string, direction: 'up' | 'down' | 'top' | 'bottom') => {
    if (!folderPath) return;
    const parts = folderPath.split('/');
    const parentPath = parts.length > 1 ? parts.slice(0, -1).join('/') : '';
    const parentKey = parentPath || '__root__';
    const shortName = parts[parts.length - 1];
    if (parentPath && isYearMonthFolderName(shortName)) return;

    const directSiblings = sortFoldersHierarchically(
      physicalFoldersRef.current.filter(pf => {
        const pfParts = pf.name.split('/');
        const pfParent = pfParts.length > 1 ? pfParts.slice(0, -1).join('/') : '';
        return pfParent === parentPath;
      }),
      sortMode,
      sortDirection,
      customFolderOrdersRef.current
    );

    const dateSiblings = parentPath
      ? directSiblings.filter(s => isYearMonthFolderName(s.name.split('/').pop() || s.name))
      : [];
    const movableSiblings = parentPath
      ? directSiblings.filter(s => !isYearMonthFolderName(s.name.split('/').pop() || s.name))
      : directSiblings;

    const idx = movableSiblings.findIndex(s => s.name === folderPath);
    if (idx < 0) return;

    const reordered = [...movableSiblings];
    if (direction === 'up' && idx > 0) {
      const tmp = reordered[idx - 1];
      reordered[idx - 1] = reordered[idx];
      reordered[idx] = tmp;
    } else if (direction === 'down' && idx < reordered.length - 1) {
      const tmp = reordered[idx + 1];
      reordered[idx + 1] = reordered[idx];
      reordered[idx] = tmp;
    } else if (direction === 'top' && idx > 0) {
      const [item] = reordered.splice(idx, 1);
      reordered.unshift(item);
    } else if (direction === 'bottom' && idx < reordered.length - 1) {
      const [item] = reordered.splice(idx, 1);
      reordered.push(item);
    } else {
      return;
    }

    const nextOrder = [...dateSiblings.map(s => s.name), ...reordered.map(s => s.name)];
    saveFolderCustomFolderOrder(parentKey, nextOrder);
    if (!parentPath && sortMode !== 'custom') {
      setSortMode('custom');
    }
  };

  const [viewMode, setViewMode] = useState<'reader' | 'explorer'>('explorer');
  const [explorerCategory, setExplorerCategory] = useState<string | null>(null);

  // フォルダー階層＆ファイル閲覧の統合移動履歴（Undo / Redo / Back / Next）
  type NavItem = 
    | { type: 'explorer'; category: string | null }
    | { type: 'file'; filename: string; category: string | null; fileObj?: FileObj };

  const isSameNavItem = (a: NavItem | undefined, b: NavItem): boolean => {
    if (!a) return false;
    if (a.type !== b.type) return false;
    if (a.type === 'explorer' && b.type === 'explorer') {
      return a.category === b.category;
    }
    if (a.type === 'file' && b.type === 'file') {
      return a.filename === b.filename && a.category === b.category;
    }
    return false;
  };

  const [navState, setNavState] = useState<{ history: NavItem[]; index: number }>({
    history: [{ type: 'explorer', category: null }],
    index: 0
  });

  const pushNav = (item: NavItem) => {
    setNavState(prev => {
      const current = prev.history[prev.index];
      if (isSameNavItem(current, item)) {
        return prev;
      }
      const newHistory = prev.history.slice(0, prev.index + 1);
      newHistory.push(item);
      return {
        history: newHistory,
        index: newHistory.length - 1
      };
    });
  };

  const openExplorer = (catName: string | null = null, fromNav = false) => {
    setExplorerCategory(catName);
    setViewMode('explorer');
    try {
      localStorage.setItem('lv_lastLocation', JSON.stringify({ type: 'explorer', category: catName || null }));
    } catch (e) {}
    if (!fromNav) {
      pushNav({ type: 'explorer', category: catName });
    }
  };

  const applyNavItem = (item: NavItem) => {
    if (item.type === 'explorer') {
      setExplorerCategory(item.category);
      setViewMode('explorer');
      try {
        localStorage.setItem('lv_lastLocation', JSON.stringify({ type: 'explorer', category: item.category || null }));
      } catch (e) {}
    } else if (item.type === 'file') {
      const target = allFiles.find(
        f => f.filename === item.filename && (item.category ? f.category === item.category : true)
      ) || item.fileObj;
      if (target) {
        void selectFile(target, true);
      } else {
        setExplorerCategory(item.category);
        setViewMode('explorer');
        try {
          localStorage.setItem('lv_lastLocation', JSON.stringify({ type: 'explorer', category: item.category || null }));
        } catch (e) {}
      }
    }
  };

  const canGoBack = navState.index > 0;
  const canGoForward = navState.index < navState.history.length - 1;

  const goBack = () => {
    if (navState.index > 0) {
      const newIndex = navState.index - 1;
      const target = navState.history[newIndex];
      setNavState(prev => ({ ...prev, index: newIndex }));
      applyNavItem(target);
    }
  };

  const goForward = () => {
    if (navState.index < navState.history.length - 1) {
      const newIndex = navState.index + 1;
      const target = navState.history[newIndex];
      setNavState(prev => ({ ...prev, index: newIndex }));
      applyNavItem(target);
    }
  };

  const goBackExplorer = goBack;
  const goForwardExplorer = goForward;

  const restoreLastLocation = (files: FileObj[], pFolders: PhysicalFolder[]) => {
    try {
      const lastLocRaw = localStorage.getItem('lv_lastLocation');
      if (lastLocRaw) {
        const lastLoc = JSON.parse(lastLocRaw);
        if (lastLoc.type === 'explorer') {
          const cat = lastLoc.category;
          if (!cat) {
            openExplorer(null, true);
            return;
          }
          const catExists = pFolders.some(pf => pf.name === cat) || files.some(f => f.category === cat);
          if (catExists) {
            openExplorer(cat, true);
            return;
          } else {
            openExplorer(null, true);
            return;
          }
        } else if (lastLoc.type === 'file') {
          const target = files.find(
            f => f.filename === lastLoc.filename && (lastLoc.category ? f.category === lastLoc.category : true)
          );
          if (target) {
            selectFile(target, true);
            return;
          } else if (lastLoc.category) {
            openExplorer(lastLoc.category, true);
            return;
          }
        }
      }

      // 従来の lv_lastFile フォールバック
      const lastFileRaw = localStorage.getItem('lv_lastFile');
      if (lastFileRaw) {
        const lastFileInfo = JSON.parse(lastFileRaw);
        const target = files.find(
          f => f.filename === lastFileInfo.filename && (lastFileInfo.category ? f.category === lastFileInfo.category : true)
        );
        if (target) {
          selectFile(target, true);
          return;
        }
      }

      // デフォルト: ALL DATA エクスプローラー
      openExplorer(null, true);
    } catch (e) {
      console.warn('Failed to restore last location:', e);
      openExplorer(null, true);
    }
  };

  // キーボードショートカット（Alt+←で戻る、Alt+→で進む、Ctrl+Sで保存）
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+S / Cmd+S で保存
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('requestSaveCurrentFile'));
        return;
      }

      // Escape でパネルや選択モードの解除
      if (e.key === 'Escape') {
        closeMovePanels();
        setIsNewFileModalOpen(false);
        setIsNewFolderModalOpen(false);
      }

      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if ((e.altKey && e.key === 'ArrowLeft') || ((e.metaKey || e.ctrlKey) && e.key === '[')) {
        if (canGoBack) {
          e.preventDefault();
          goBack();
        }
      } else if ((e.altKey && e.key === 'ArrowRight') || ((e.metaKey || e.ctrlKey) && e.key === ']')) {
        if (canGoForward) {
          e.preventDefault();
          goForward();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canGoBack, canGoForward, navState, allFiles]);

  const [writingMode, setWritingModeState] = useState<'horizontal' | 'vertical'>(
    () => (localStorage.getItem('lv_writingMode') as 'horizontal' | 'vertical') || 'horizontal'
  );

  const setWritingMode = (mode: 'horizontal' | 'vertical') => {
    setWritingModeState(mode);
    localStorage.setItem('lv_writingMode', mode);
  };

  const getActiveThemeKey = () => {
    let t = localStorage.getItem('lv_theme');
    if (t === 'ocean' || t === 'dark') t = 'black';
    if (t === 'sepia' || t === 'paper') {
      t = 'peper';
      localStorage.setItem('lv_theme', 'peper');
    }
    if (t === 'rose') {
      t = 'gray';
      localStorage.setItem('lv_theme', 'gray');
    }
    return t || 'mono';
  };

  const [paperMode, setPaperModeState] = useState<boolean>(() => {
    let theme = (localStorage.getItem('lv_theme') === 'ocean' || localStorage.getItem('lv_theme') === 'dark' ? 'black' : localStorage.getItem('lv_theme')) || 'mono';
    if (theme === 'sepia' || theme === 'paper') theme = 'peper';
    if (theme === 'rose') theme = 'gray';
    return getPaperSettingsForTheme(theme).mode;
  });

  const [paperColor, setPaperColorState] = useState<'beige' | 'white'>(() => {
    let theme = (localStorage.getItem('lv_theme') === 'ocean' || localStorage.getItem('lv_theme') === 'dark' ? 'black' : localStorage.getItem('lv_theme')) || 'mono';
    if (theme === 'sepia' || theme === 'paper') theme = 'peper';
    if (theme === 'rose') theme = 'gray';
    return getPaperSettingsForTheme(theme).color;
  });

  const setPaperColor = (color: 'beige' | 'white') => {
    setPaperColorState(color);
    const theme = getActiveThemeKey();
    setPaperColorForTheme(theme, color);
  };

  const setPaperMode = (val: boolean) => {
    setPaperModeState(val);
    const theme = getActiveThemeKey();
    setPaperModeForTheme(theme, val);
  };

  const togglePaperMode = () => {
    setPaperModeState(prev => {
      const next = !prev;
      const theme = getActiveThemeKey();
      setPaperModeForTheme(theme, next);
      return next;
    });
  };

  const loadPaperForTheme = (themeKey: string) => {
    const ps = getPaperSettingsForTheme(themeKey);
    setPaperModeState(ps.mode);
    setPaperColorState(ps.color);
  };

  const [mainBgWhite, setMainBgWhiteState] = useState<boolean>(() => {
    let theme = (localStorage.getItem('lv_theme') === 'ocean' || localStorage.getItem('lv_theme') === 'dark' ? 'black' : localStorage.getItem('lv_theme')) || 'mono';
    if (theme === 'sepia' || theme === 'paper') theme = 'peper';
    if (theme === 'rose') theme = 'gray';
    return getMainBgWhiteForTheme(theme);
  });

  const setMainBgWhite = (val: boolean) => {
    setMainBgWhiteState(val);
    const theme = getActiveThemeKey();
    setMainBgWhiteForTheme(theme, val);
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const toggleMainBgWhite = () => {
    const theme = getActiveThemeKey();
    const next = !getMainBgWhiteForTheme(theme);
    setMainBgWhiteState(next);
    setMainBgWhiteForTheme(theme, next);
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const [currentTheme, setCurrentThemeState] = useState<string>(() => getActiveThemeKey());

  const setTheme = (themeKey: string) => {
    let finalKey = (themeKey === 'ocean' || themeKey === 'dark' ? 'black' : themeKey) || 'mono';
    if (finalKey === 'sepia' || finalKey === 'paper') finalKey = 'peper';
    if (finalKey === 'rose') finalKey = 'gray';
    localStorage.setItem('lv_theme', finalKey);
    setCurrentThemeState(finalKey);
    const ps = getPaperSettingsForTheme(finalKey);
    setPaperModeState(ps.mode);
    setPaperColorState(ps.color);
    setMainBgWhiteState(getMainBgWhiteForTheme(finalKey));
    applySettingsToDOM();
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const cycleTheme = () => {
    const themeKeys = Object.keys(THEMES);
    const cur = getActiveThemeKey();
    const curIdx = themeKeys.indexOf(cur);
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % themeKeys.length : 0;
    setTheme(themeKeys[nextIdx]);
  };

  // テーマ切り替え時に、そのテーマ専用の設定（ペーパー設定、メイン白背景）へ自動切り替え
  useEffect(() => {
    const syncThemeSettings = () => {
      const theme = getActiveThemeKey();
      setCurrentThemeState(theme);
      const ps = getPaperSettingsForTheme(theme);
      setPaperModeState(ps.mode);
      setPaperColorState(ps.color);
      setMainBgWhiteState(getMainBgWhiteForTheme(theme));
    };
    window.addEventListener('settingsChanged', syncThemeSettings);
    return () => window.removeEventListener('settingsChanged', syncThemeSettings);
  }, []);

  useEffect(() => {
    document.body.classList.remove('paper-mode', 'paper-mode-beige', 'paper-mode-white');
    if (paperMode) {
      document.body.classList.add('paper-mode');
      if (paperColor === 'white') {
        document.body.classList.add('paper-mode-white');
      } else {
        document.body.classList.add('paper-mode-beige');
      }
    }
  }, [paperMode, paperColor]);

  const [fileMarks, setFileMarksState] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('lv_file_marks');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const fileMarksRef = useRef<Record<string, string>>(fileMarks);
  const setFileMarks = (updater: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>)) => {
    const next = typeof updater === 'function' ? updater(fileMarksRef.current) : updater;
    fileMarksRef.current = next;
    setFileMarksState(next);
  };

  const setFileMark = (filename: string, mark: string) => {
    const now = Date.now();
    const next = { ...fileMarksRef.current };
    const nextMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      fileMarkUpdatedAt: { ...syncMetaRef.current.fileMarkUpdatedAt },
      deletedFileMarks: { ...syncMetaRef.current.deletedFileMarks }
    };

    if (!mark) {
      delete next[filename];
      delete nextMeta.fileMarkUpdatedAt[filename];
      nextMeta.deletedFileMarks[filename] = now;
    } else {
      next[filename] = mark;
      nextMeta.fileMarkUpdatedAt[filename] = now;
      delete nextMeta.deletedFileMarks[filename];
    }

    fileMarksRef.current = next;
    setFileMarksState(next);
    localStorage.setItem('lv_file_marks', JSON.stringify(next));
    syncMetaRef.current = nextMeta;
    saveSyncMetadata(nextMeta);
    scheduleSyncOrdersAndMarksToDisk();
  };

  const setBulkFileMarks = (filenames: string[], mark: string) => {
    const now = Date.now();
    const next = { ...fileMarksRef.current };
    const nextMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      fileMarkUpdatedAt: { ...syncMetaRef.current.fileMarkUpdatedAt },
      deletedFileMarks: { ...syncMetaRef.current.deletedFileMarks }
    };

    filenames.forEach(fn => {
      if (!mark) {
        delete next[fn];
        delete nextMeta.fileMarkUpdatedAt[fn];
        nextMeta.deletedFileMarks[fn] = now;
      } else {
        next[fn] = mark;
        nextMeta.fileMarkUpdatedAt[fn] = now;
        delete nextMeta.deletedFileMarks[fn];
      }
    });

    fileMarksRef.current = next;
    setFileMarksState(next);
    localStorage.setItem('lv_file_marks', JSON.stringify(next));
    syncMetaRef.current = nextMeta;
    saveSyncMetadata(nextMeta);
    scheduleSyncOrdersAndMarksToDisk();
  };

  const [markColors, setMarkColorsState] = useState<Record<FileMarkId, string>>(() => loadMarkColors());

  const setMarkColor = (markId: FileMarkId, color: string) => {
    setMarkColorsState(prev => {
      const next = { ...prev, [markId]: color };
      saveMarkColors(next);
      return next;
    });
  };

  const resetMarkColors = (markId?: FileMarkId) => {
    setMarkColorsState(prev => {
      const next = markId
        ? { ...prev, [markId]: DEFAULT_MARK_COLORS[markId] }
        : { ...DEFAULT_MARK_COLORS };
      saveMarkColors(next);
      return next;
    });
  };

  const setAllMarkColorsMono = () => {
    const mono: Record<FileMarkId, string> = { ...DEFAULT_MARK_COLORS };
    FILE_MARK_DEFS.forEach(def => {
      mono[def.id] = 'currentColor';
    });
    setMarkColorsState(mono);
    saveMarkColors(mono);
  };

  const setSortMode = (mode: 'date' | 'name' | 'custom') => {
    setSortModeState(mode);
    localStorage.setItem('lv_sortMode', mode);
  };

  const setSortDirection = (dir: 'asc' | 'desc') => {
    setSortDirectionState(dir);
    localStorage.setItem('lv_sortDirection', dir);
  };
  
  const detectVoiceKey = (nameOrUri: string): TtsVoiceKey => {
    const lower = (nameOrUri || '').toLowerCase();
    if (
      lower === LOCAL_NANAMI_URI.toLowerCase() ||
      lower.includes('local-edge-tts:ja-jp-nanami') ||
      lower.includes('ja-jp-nanamineural') ||
      ((lower.includes('[ローカル]') || lower.includes('local')) && (lower.includes('nanami') || lower.includes('七海')))
    ) {
      return 'local_nanami';
    }
    if (
      lower === LOCAL_KEITA_URI.toLowerCase() ||
      lower.includes('local-edge-tts:ja-jp-keita') ||
      lower.includes('ja-jp-keitaneural') ||
      ((lower.includes('[ローカル]') || lower.includes('local')) && (lower.includes('keita') || lower.includes('啓太')))
    ) {
      return 'local_keita';
    }
    if (lower.includes('nanami') || lower.includes('七海') || lower.includes('ななみ')) {
      return 'nanami';
    }
    if (lower.includes('keita') || lower.includes('啓太') || lower.includes('けいた')) {
      return 'keita';
    }
    if (lower.includes('haruka') || lower.includes('遥') || lower.includes('はるか')) {
      return 'haruka';
    }
    return 'ichiro';
  };

  // 各ボイスの初期プリセット（未適用時のみ1回反映し、以降はユーザーの保存値を優先）
  const ensureDefaultTtsPresets = () => {
    if (!localStorage.getItem('lv_tts_nk_preset_v1')) {
      localStorage.setItem('lv_ttsRate_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.rate.toString());
      localStorage.setItem('lv_ttsPitch_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.pitch.toString());
      localStorage.setItem('lv_ttsVolume_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.volume.toString());
      localStorage.setItem('lv_ttsRate_keita', DEFAULT_TTS_VOICE_PRESETS.keita.rate.toString());
      localStorage.setItem('lv_ttsPitch_keita', DEFAULT_TTS_VOICE_PRESETS.keita.pitch.toString());
      localStorage.setItem('lv_ttsVolume_keita', DEFAULT_TTS_VOICE_PRESETS.keita.volume.toString());
      localStorage.setItem('lv_tts_nk_preset_v1', '1');
    }
    if (!localStorage.getItem('lv_tts_local_edge_preset_v1')) {
      localStorage.setItem('lv_ttsRate_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.rate.toString());
      localStorage.setItem('lv_ttsPitch_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.pitch.toString());
      localStorage.setItem('lv_ttsVolume_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.volume.toString());
      localStorage.setItem('lv_ttsRate_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.rate.toString());
      localStorage.setItem('lv_ttsPitch_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.pitch.toString());
      localStorage.setItem('lv_ttsVolume_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.volume.toString());
      localStorage.setItem('lv_tts_local_edge_preset_v1', '1');
    }
    if (!localStorage.getItem('lv_tts_ih_preset_v1')) {
      localStorage.setItem('lv_ttsRate_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.rate.toString());
      localStorage.setItem('lv_ttsPitch_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.pitch.toString());
      localStorage.setItem('lv_ttsVolume_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.volume.toString());
      localStorage.setItem('lv_ttsRate_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.rate.toString());
      localStorage.setItem('lv_ttsPitch_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.pitch.toString());
      localStorage.setItem('lv_ttsVolume_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.volume.toString());
      localStorage.setItem('lv_tts_ih_preset_v1', '1');
    }
  };

  const readSavedFloat = (key: string, fallback: number): number => {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') return fallback;
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const [voiceRates, setVoiceRates] = useState<Record<TtsVoiceKey, number>>(() => {
    ensureDefaultTtsPresets();
    return {
      local_nanami: readSavedFloat('lv_ttsRate_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.rate),
      local_keita: readSavedFloat('lv_ttsRate_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.rate),
      ichiro: readSavedFloat('lv_ttsRate_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.rate),
      haruka: readSavedFloat('lv_ttsRate_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.rate),
      nanami: readSavedFloat('lv_ttsRate_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.rate),
      keita: readSavedFloat('lv_ttsRate_keita', DEFAULT_TTS_VOICE_PRESETS.keita.rate)
    };
  });

  const [voicePitches, setVoicePitches] = useState<Record<TtsVoiceKey, number>>(() => {
    ensureDefaultTtsPresets();
    return {
      local_nanami: readSavedFloat('lv_ttsPitch_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.pitch),
      local_keita: readSavedFloat('lv_ttsPitch_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.pitch),
      ichiro: readSavedFloat('lv_ttsPitch_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.pitch),
      haruka: readSavedFloat('lv_ttsPitch_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.pitch),
      nanami: readSavedFloat('lv_ttsPitch_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.pitch),
      keita: readSavedFloat('lv_ttsPitch_keita', DEFAULT_TTS_VOICE_PRESETS.keita.pitch)
    };
  });

  const [voiceVolumes, setVoiceVolumes] = useState<Record<TtsVoiceKey, number>>(() => {
    ensureDefaultTtsPresets();
    return {
      local_nanami: readSavedFloat('lv_ttsVolume_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.volume),
      local_keita: readSavedFloat('lv_ttsVolume_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.volume),
      ichiro: readSavedFloat('lv_ttsVolume_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.volume),
      haruka: readSavedFloat('lv_ttsVolume_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.volume),
      nanami: readSavedFloat('lv_ttsVolume_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.volume),
      keita: readSavedFloat('lv_ttsVolume_keita', DEFAULT_TTS_VOICE_PRESETS.keita.volume)
    };
  });

  const voiceRatesRef = useRef(voiceRates);
  voiceRatesRef.current = voiceRates;
  const voicePitchesRef = useRef(voicePitches);
  voicePitchesRef.current = voicePitches;
  const voiceVolumesRef = useRef(voiceVolumes);
  voiceVolumesRef.current = voiceVolumes;

  const [ttsSettings, setTtsSettings] = useState<TTSSettings>(() => {
    ensureDefaultTtsPresets();
    const savedVoiceURI = localStorage.getItem('lv_ttsVoiceURI') || LOCAL_NANAMI_URI;
    const vKey = detectVoiceKey(savedVoiceURI);
    const rateMap: Record<TtsVoiceKey, number> = {
      local_nanami: readSavedFloat('lv_ttsRate_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.rate),
      local_keita: readSavedFloat('lv_ttsRate_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.rate),
      ichiro: readSavedFloat('lv_ttsRate_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.rate),
      haruka: readSavedFloat('lv_ttsRate_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.rate),
      nanami: readSavedFloat('lv_ttsRate_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.rate),
      keita: readSavedFloat('lv_ttsRate_keita', DEFAULT_TTS_VOICE_PRESETS.keita.rate)
    };
    const pitchMap: Record<TtsVoiceKey, number> = {
      local_nanami: readSavedFloat('lv_ttsPitch_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.pitch),
      local_keita: readSavedFloat('lv_ttsPitch_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.pitch),
      ichiro: readSavedFloat('lv_ttsPitch_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.pitch),
      haruka: readSavedFloat('lv_ttsPitch_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.pitch),
      nanami: readSavedFloat('lv_ttsPitch_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.pitch),
      keita: readSavedFloat('lv_ttsPitch_keita', DEFAULT_TTS_VOICE_PRESETS.keita.pitch)
    };
    const volumeMap: Record<TtsVoiceKey, number> = {
      local_nanami: readSavedFloat('lv_ttsVolume_local_nanami', DEFAULT_TTS_VOICE_PRESETS.local_nanami.volume),
      local_keita: readSavedFloat('lv_ttsVolume_local_keita', DEFAULT_TTS_VOICE_PRESETS.local_keita.volume),
      ichiro: readSavedFloat('lv_ttsVolume_ichiro', DEFAULT_TTS_VOICE_PRESETS.ichiro.volume),
      haruka: readSavedFloat('lv_ttsVolume_haruka', DEFAULT_TTS_VOICE_PRESETS.haruka.volume),
      nanami: readSavedFloat('lv_ttsVolume_nanami', DEFAULT_TTS_VOICE_PRESETS.nanami.volume),
      keita: readSavedFloat('lv_ttsVolume_keita', DEFAULT_TTS_VOICE_PRESETS.keita.volume)
    };

    return {
      rate: rateMap[vKey],
      volume: volumeMap[vKey],
      pitch: pitchMap[vKey],
      voiceURI: savedVoiceURI
    };
  });

  const ttsSettingsRef = useRef(ttsSettings);
  ttsSettingsRef.current = ttsSettings;

  useEffect(() => {
    const toOption = (voice: SpeechSynthesisVoice): TtsVoiceOption => ({
      voiceURI: voice.voiceURI,
      name: voice.name,
      lang: voice.lang,
      isLocalEdge: false,
      nativeVoice: voice
    });

    const loadVoices = () => {
      const v = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
      const nativeOptions: TtsVoiceOption[] = [];

      if (v.length > 0) {
        // Google の音声は除外
        const nonGoogle = v.filter(voice => !voice.name.toLowerCase().includes('google'));

        // 「一郎」「遥」「七海」「啓太」の4人のみを抽出（あゆみ・さやか等は除外）
        const ichiroVoices = nonGoogle.filter(voice =>
          voice.name.toLowerCase().includes('ichiro') || voice.name.includes('一郎')
        );
        const harukaVoices = nonGoogle.filter(voice =>
          voice.name.toLowerCase().includes('haruka') || voice.name.includes('遥') || voice.name.includes('はるか')
        );
        const nanamiVoices = nonGoogle.filter(voice =>
          voice.name.toLowerCase().includes('nanami') || voice.name.includes('七海') || voice.name.includes('ななみ')
        );
        const keitaVoices = nonGoogle.filter(voice =>
          voice.name.toLowerCase().includes('keita') || voice.name.includes('啓太') || voice.name.includes('けいた')
        );

        if (ichiroVoices.length > 0 || harukaVoices.length > 0 || nanamiVoices.length > 0 || keitaVoices.length > 0) {
          if (ichiroVoices[0]) nativeOptions.push(toOption(ichiroVoices[0]));
          if (harukaVoices[0]) nativeOptions.push(toOption(harukaVoices[0]));
          if (nanamiVoices[0]) nativeOptions.push(toOption(nanamiVoices[0]));
          if (keitaVoices[0]) nativeOptions.push(toOption(keitaVoices[0]));
        } else {
          // もしシステムに上記4音声が存在しない環境（Mac等）のためのフォールバック（最大2音声）
          const jaVoices = nonGoogle.filter(voice => voice.lang.toLowerCase().startsWith('ja'));
          const fallbackNative = jaVoices.length > 0 ? jaVoices.slice(0, 2) : nonGoogle.slice(0, 2);
          fallbackNative.forEach(fv => nativeOptions.push(toOption(fv)));
        }
      }

      // 先頭にローカル Edge-TTS (Nanami / Keita) を配置
      const finalVoices: TtsVoiceOption[] = [...LOCAL_EDGE_VOICE_OPTIONS, ...nativeOptions];
      voicesRef.current = finalVoices;
      setVoices(finalVoices);

      const currentSavedURI = localStorage.getItem('lv_ttsVoiceURI') || '';
      const currentSelected = finalVoices.find(voice => voice.voiceURI === currentSavedURI);
      const rates = voiceRatesRef.current;
      const pitches = voicePitchesRef.current;
      const volumes = voiceVolumesRef.current;

      if (currentSelected) {
        const vKey = detectVoiceKey(currentSelected.name + ' ' + currentSelected.voiceURI);
        const activeRate = rates[vKey];
        const activePitch = pitches[vKey];
        const activeVolume = volumes[vKey];
        const nextSettings = {
          ...ttsSettingsRef.current,
          voiceURI: currentSelected.voiceURI,
          rate: activeRate,
          pitch: activePitch,
          volume: activeVolume
        };
        ttsSettingsRef.current = nextSettings;
        setTtsSettings(nextSettings);
        localStorage.setItem('lv_ttsRate', activeRate.toString());
        localStorage.setItem('lv_ttsPitch', activePitch.toString());
        localStorage.setItem('lv_ttsVolume', activeVolume.toString());
      } else {
        // 未設定や存在しないURIの場合：一郎（あれば）または先頭のローカル七海を選択
        const defaultVoice =
          finalVoices.find(voice => !voice.isLocalEdge && (voice.name.toLowerCase().includes('ichiro') || voice.name.includes('一郎'))) ||
          finalVoices[0];

        if (defaultVoice) {
          const vKey = detectVoiceKey(defaultVoice.name + ' ' + defaultVoice.voiceURI);
          const activeRate = rates[vKey];
          const activePitch = pitches[vKey];
          const activeVolume = volumes[vKey];
          const nextSettings = {
            ...ttsSettingsRef.current,
            voiceURI: defaultVoice.voiceURI,
            rate: activeRate,
            pitch: activePitch,
            volume: activeVolume
          };
          ttsSettingsRef.current = nextSettings;
          setTtsSettings(nextSettings);
          localStorage.setItem('lv_ttsVoiceURI', defaultVoice.voiceURI);
          localStorage.setItem('lv_ttsRate', activeRate.toString());
          localStorage.setItem('lv_ttsPitch', activePitch.toString());
          localStorage.setItem('lv_ttsVolume', activeVolume.toString());
        }
      }
    };

    loadVoices();
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  const updateTtsSettings = (updates: Partial<TTSSettings>) => {
    const prev = ttsSettingsRef.current;
    const nextVoiceURI = updates.voiceURI !== undefined ? updates.voiceURI : prev.voiceURI;
    const targetVoice = voicesRef.current.find(v => v.voiceURI === nextVoiceURI);
    const vKey = detectVoiceKey((targetVoice ? targetVoice.name : '') + ' ' + nextVoiceURI);

    let nextRate = updates.rate !== undefined ? updates.rate : prev.rate;
    let nextPitch = updates.pitch !== undefined ? updates.pitch : prev.pitch;
    let nextVolume = updates.volume !== undefined ? updates.volume : prev.volume;

    // ボイスが切り替えられた場合：そのボイスに保持されている個別速度・音程・音量へ自動切り替え
    if (updates.voiceURI !== undefined && updates.voiceURI !== prev.voiceURI) {
      if (updates.rate === undefined) {
        nextRate = voiceRatesRef.current[vKey];
      }
      if (updates.pitch === undefined) {
        nextPitch = voicePitchesRef.current[vKey];
      }
      if (updates.volume === undefined) {
        nextVolume = voiceVolumesRef.current[vKey];
      }
    }

    // 速度が変更された場合：現在選択されているボイス専用の速度として保存
    if (updates.rate !== undefined) {
      const rateVal = updates.rate;
      const nextRates = { ...voiceRatesRef.current, [vKey]: rateVal };
      voiceRatesRef.current = nextRates;
      setVoiceRates(nextRates);
      localStorage.setItem(`lv_ttsRate_${vKey}`, rateVal.toString());
    }

    // 音程が変更された場合：現在選択されているボイス専用の音程として保存
    if (updates.pitch !== undefined) {
      const pitchVal = updates.pitch;
      const nextPitches = { ...voicePitchesRef.current, [vKey]: pitchVal };
      voicePitchesRef.current = nextPitches;
      setVoicePitches(nextPitches);
      localStorage.setItem(`lv_ttsPitch_${vKey}`, pitchVal.toString());
    }

    // 音量が変更された場合：現在選択されているボイス専用の音量として保存＋再生中Gainへ即時反映
    if (updates.volume !== undefined) {
      const volumeVal = updates.volume;
      const nextVolumes = { ...voiceVolumesRef.current, [vKey]: volumeVal };
      voiceVolumesRef.current = nextVolumes;
      setVoiceVolumes(nextVolumes);
      localStorage.setItem(`lv_ttsVolume_${vKey}`, volumeVal.toString());
      updateLocalEdgeTtsVolume(volumeVal);
    }

    const next: TTSSettings = {
      ...prev,
      ...updates,
      rate: nextRate,
      pitch: nextPitch,
      volume: nextVolume,
      voiceURI: nextVoiceURI
    };

    ttsSettingsRef.current = next;
    setTtsSettings(next);

    localStorage.setItem('lv_ttsRate', next.rate.toString());
    localStorage.setItem('lv_ttsVolume', next.volume.toString());
    localStorage.setItem('lv_ttsPitch', next.pitch.toString());
    localStorage.setItem('lv_ttsVoiceURI', next.voiceURI);
    return next;
  };

  const resetTtsVoiceSettings = (targetKey?: TtsVoiceKey) => {
    const keysToReset: TtsVoiceKey[] = targetKey
      ? [targetKey]
      : (Object.keys(DEFAULT_TTS_VOICE_PRESETS) as TtsVoiceKey[]);

    const nextRates = { ...voiceRatesRef.current };
    const nextPitches = { ...voicePitchesRef.current };
    const nextVolumes = { ...voiceVolumesRef.current };

    keysToReset.forEach((k) => {
      const preset = DEFAULT_TTS_VOICE_PRESETS[k];
      nextRates[k] = preset.rate;
      nextPitches[k] = preset.pitch;
      nextVolumes[k] = preset.volume;
      localStorage.setItem(`lv_ttsRate_${k}`, preset.rate.toString());
      localStorage.setItem(`lv_ttsPitch_${k}`, preset.pitch.toString());
      localStorage.setItem(`lv_ttsVolume_${k}`, preset.volume.toString());
    });

    voiceRatesRef.current = nextRates;
    voicePitchesRef.current = nextPitches;
    voiceVolumesRef.current = nextVolumes;
    setVoiceRates(nextRates);
    setVoicePitches(nextPitches);
    setVoiceVolumes(nextVolumes);

    const prev = ttsSettingsRef.current;
    const currentVoice = voicesRef.current.find(v => v.voiceURI === prev.voiceURI);
    const currentKey = detectVoiceKey((currentVoice ? currentVoice.name : '') + ' ' + prev.voiceURI);

    if (!targetKey || targetKey === currentKey) {
      const preset = DEFAULT_TTS_VOICE_PRESETS[currentKey];
      const nextSettings: TTSSettings = {
        ...prev,
        rate: preset.rate,
        pitch: preset.pitch,
        volume: preset.volume
      };
      ttsSettingsRef.current = nextSettings;
      setTtsSettings(nextSettings);
      localStorage.setItem('lv_ttsRate', preset.rate.toString());
      localStorage.setItem('lv_ttsPitch', preset.pitch.toString());
      localStorage.setItem('lv_ttsVolume', preset.volume.toString());
      updateLocalEdgeTtsVolume(preset.volume);
    }
  };

  const [lang, setLangState] = useState<Language>(() => (localStorage.getItem('lv_lang') as Language) || 'ja');
  
  const setLang = (l: Language) => {
    setLangState(l);
    localStorage.setItem('lv_lang', l);
  };
  
  const t = translations[lang];

  const [sidebarPosition, setSidebarPositionState] = useState<'left' | 'right'>(() => {
    return (localStorage.getItem('lv_sidebarPosition') as 'left' | 'right') || 'left';
  });

  const setSidebarPosition = (pos: 'left' | 'right') => {
    setSidebarPositionState(pos);
    localStorage.setItem('lv_sidebarPosition', pos);
    window.dispatchEvent(new Event('settingsChanged'));
  };

  const toggleSidebarPosition = () => {
    setSidebarPosition(sidebarPosition === 'left' ? 'right' : 'left');
  };

  const [categoryOpenState, setCategoryOpenState] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('lv_categoryOpenState');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem('lv_categoryOpenState', JSON.stringify(categoryOpenState));
    } catch (e) {}
  }, [categoryOpenState]);
  
  const [movePanelState, setMovePanelState] = useState<{isOpen: boolean, type: 'single'|'bulk'|'folder', mode?: 'move'|'shortcut'|'duplicate', triggerRect?: any, targetFiles?: FileObj[]} | null>(null);
  const setMovePanelMode = (mode: 'move'|'shortcut'|'duplicate') => {
    setMovePanelState(prev => prev ? { ...prev, mode } : null);
  };
  
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = React.useRef<any>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'warn' = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2800);
  };
  
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [pendingResumeHandle, setPendingResumeHandle] = useState<any>(null);
  const [isBackgroundLoading, setIsBackgroundLoading] = useState(false);
  const [backgroundProgress, setBackgroundProgress] = useState({ loaded: 0, total: 0 });
  const loadSessionIdRef = useRef(0);

  useEffect(() => {
    localStorage.setItem('lv_highlightOff', isHighlightOff ? '1' : '0');
    if (isHighlightOff) {
      document.body.classList.add('highlight-off');
    } else {
      document.body.classList.remove('highlight-off');
    }
  }, [isHighlightOff]);

  useEffect(() => {
    if (isSelectMode) {
      document.body.classList.add('select-mode');
    } else {
      document.body.classList.remove('select-mode');
    }
  }, [isSelectMode]);

  const resumeSavedFolder = async () => {
    if (!pendingResumeHandle) return;
    try {
      setIsResuming(true);
      const perm = await (pendingResumeHandle as any).requestPermission({ mode: 'readwrite' });
      if (perm === 'granted') {
        setDirHandle(pendingResumeHandle);
        setLoading(true);
        await loadFiles(pendingResumeHandle);
        setLoading(false);
        setPendingResumeHandle(null);
      }
    } catch(e) {
      console.warn('Resume request failed:', e);
    } finally {
      setIsResuming(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      // 1. IndexedDBから超高速メタデータキャッシュを先行読み込み（画面0秒復元）
      let hasCachedFiles = false;
      try {
        const [metaCache, recentContents] = await Promise.all([
          loadFileMetaCache(),
          loadRecentFileContents()
        ]);
        if (metaCache && metaCache.files && metaCache.files.length > 0) {
          const cachedFiles: FileObj[] = metaCache.files.map(cf => {
            const cacheKey = makeFileContentCacheKey(cf.category, cf.filename);
            const fullCached = recentContents[cacheKey]?.content;
            return {
              filename: cf.filename,
              handle: null,
              category: cf.category,
              folderHandle: null,
              date: cf.date,
              time: cf.time,
              title: cf.title,
              dateSource: cf.dateSource,
              content: fullCached || cf.snippet || '',
              isPartialContent: true,
              isImage: isImageFilename(cf.filename)
            };
          });
          const cachedPFolders: PhysicalFolder[] = (metaCache.pFolders || []).map(pf => ({
            name: pf.name,
            handle: null
          }));
          const shortcutsFromCache = (metaCache.shortcuts && Object.keys(metaCache.shortcuts).length > 0)
            ? metaCache.shortcuts
            : fileShortcutsRef.current;
          if (metaCache.shortcuts && Object.keys(metaCache.shortcuts).length > 0) {
            setFileShortcuts(metaCache.shortcuts);
            fileShortcutsRef.current = metaCache.shortcuts;
          }
          setRawFiles(cachedFiles);
          const merged = buildAllFiles(cachedFiles, shortcutsFromCache, cachedPFolders);
          setAllFiles(merged);
          setPhysicalFolders(cachedPFolders);
          updateFilter(merged, cachedPFolders, searchQueries);
          restoreLastLocation(merged, cachedPFolders);
          hasCachedFiles = true;
        }
      } catch (e) {
        console.warn('Metadata cache restore error:', e);
      }

      let fallbackData = await loadFallbackData();
      if (!fallbackData && !window.showDirectoryPicker) {
        const sampleContent = `# AI Search 検索ログ & Markdown再現テスト

AI Searchから出力されたリサーチ結果のMarkdownデータです。
外枠やマス目のある**枠線付きテーブル（表）**、**太字**、# 見出し、箇条書き（リスト）が綺麗に整形表示されます。

## 機能比較テーブル

| 機能名 | 従来表示 | アップデート後 | 対応状況 |
| :--- | :--- | :--- | :--- |
| テーブル（表）枠線 | 記号のまま | 外枠・マス目付きテーブル | 完了 |
| 縦組み（VERT） | 一部崩れ | 縦書き列構造で完全再現 | 完了 |
| 太字・見出し装飾 | アスタリスク | 本来のタイポグラフィ | 完了 |
| LH・SIZE連動 | 固定 | ツールバー＆設定と完全追従 | 完了 |

### 今後のスケジュール
- **Phase 1**: マークダウンパーサーの実装
- **Phase 2**: 縦組みモードおよびテーブルレスポンシブ対応
- **Phase 3**: ツールバーのLH/SIZE同期の最適化

> 本文エリアをダブルクリックすると「編集（EDIT）」モードへ瞬時に切り替わります。
`;
        const sampleFile: FileObj = {
          handle: null,
          filename: '2025-05-18_14-30_「AI Search 検索ログ & Markdownサンプル」.md',
          category: 'AI Research',
          date: '2025-05-18',
          time: '14:30',
          title: 'AI Search 検索ログ & Markdownサンプル',
          dateSource: 'filename',
          folderHandle: null,
          content: sampleContent
        };
        fallbackData = {
          rootFolderName: 'AI Search Logs',
          pFolders: [{ name: 'AI Research', handle: null }],
          fileObjs: [sampleFile]
        };
        await saveFallbackData(fallbackData);
      }

      if (!window.showDirectoryPicker) {
        if (fallbackData) {
          const fallbackShortcuts = fallbackData.shortcuts || fileShortcutsRef.current;
          if (fallbackData.shortcuts) {
            setFileShortcuts(fallbackData.shortcuts);
            fileShortcutsRef.current = fallbackData.shortcuts;
          }
          setDirHandle({ name: fallbackData.rootFolderName, isFallback: true });
          setIsFallbackMode(true);
          setRawFiles(fallbackData.fileObjs);
          const merged = buildAllFiles(fallbackData.fileObjs, fallbackShortcuts, fallbackData.pFolders);
          setAllFiles(merged);
          setPhysicalFolders(fallbackData.pFolders);
          updateFilter(merged, fallbackData.pFolders, searchQueries);
          restoreLastLocation(merged, fallbackData.pFolders);
        }
      } else {
        const handle = await loadFolderHandle();
        if (handle) {
          if (!hasCachedFiles) {
            setIsResuming(true);
          }
          try {
            const perm = typeof (handle as any).queryPermission === 'function'
              ? await (handle as any).queryPermission({ mode: 'readwrite' })
              : 'prompt';

            if (perm === 'granted') {
              setDirHandle(handle);
              // キャッシュで既に一覧が表示されていれば全体スピナーは出さず静かに更新
              if (!hasCachedFiles) {
                setLoading(true);
              }
              await loadFiles(handle);
              setLoading(false);
            } else {
              setPendingResumeHandle(handle);
            }
          } catch(e) {
            console.warn('Resume check failed:', e);
            setPendingResumeHandle(handle);
          } finally {
            setIsResuming(false);
          }
        }
      }

      // PWA アプリショートカットアクションの検出・実行（?action=new-file, open-folder, all-data）
      try {
        const params = new URLSearchParams(window.location.search);
        const action = params.get('action');
        if (action) {
          if (action === 'new-file') {
            setTimeout(() => {
              openNewFileDialog(null);
            }, 350);
          } else if (action === 'open-folder') {
            setTimeout(() => {
              openFolder();
            }, 350);
          } else if (action === 'explorer' || action === 'all-data') {
            setTimeout(() => {
              openExplorer(null);
            }, 100);
          }
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } catch (e) {
        console.warn('PWA URL shortcut handling error:', e);
      }
    };
    init();
  }, []);

  // 階層パス（例: "親フォルダー/子フォルダー"）から DirectoryHandle を再帰的に作成・取得する
  const getDirectoryHandleByPath = async (rootDirHandle: any, pathStr: string, create = true) => {
    if (!rootDirHandle || !pathStr) return rootDirHandle;
    const parts = pathStr.split('/').filter(p => p.trim().length > 0);
    let current = rootDirHandle;
    for (const part of parts) {
      current = await current.getDirectoryHandle(part, { create });
    }
    return current;
  };

  const loadFiles = async (handle: any, overrideShortcuts?: Record<string, string[]>) => {
    const currentSessionId = ++loadSessionIdRef.current;

    // 【最優先: 現在表示中／前回開いていた1ファイルだけ先に直接パスで即座に読み込む】
    // 全フォルダー走査（100+フォルダー）を待たずに数msで全文を表示し、3〜4行スニペットで止まる現象を解消
    const directLoadedMap = new Map<string, string>();
    const priorityLoadPromise = (async () => {
      try {
        let targetCat: string | null = null;
        let targetName: string | null = null;
        const cur = currentFileObjRef.current;
        if (cur && !cur.isImage) {
          targetCat = cur.isShortcut ? (cur.originalCategory || null) : (cur.category || null);
          targetName = cur.isShortcut ? (cur.originalFilename || cur.filename) : cur.filename;
        } else {
          const lastLocRaw = localStorage.getItem('lv_lastLocation');
          if (lastLocRaw) {
            const parsed = JSON.parse(lastLocRaw);
            if (parsed?.type === 'file' && parsed.filename && !isImageFilename(parsed.filename)) {
              targetCat = parsed.category || null;
              targetName = parsed.filename;
            }
          }
        }
        if (!targetName || isImageFilename(targetName)) return;
        const targetDir = targetCat ? await getDirectoryHandleByPath(handle, targetCat, false) : handle;
        const fileHandle = await targetDir.getFileHandle(targetName, { create: false });
        const file = await fileHandle.getFile();
        const text = await file.text();
        if (loadSessionIdRef.current !== currentSessionId) return;
        const key = makeFileContentCacheKey(targetCat, targetName);
        directLoadedMap.set(key, text);
        saveRecentFileContent(key, text);
        // すでに同じファイルが開かれていれば即座に全文へ差し替え
        const activeNow = currentFileObjRef.current;
        if (activeNow) {
          const activeOrigCat = activeNow.isShortcut ? (activeNow.originalCategory || null) : (activeNow.category || null);
          const activeOrigName = activeNow.isShortcut ? (activeNow.originalFilename || activeNow.filename) : activeNow.filename;
          if (activeOrigName === targetName && (activeOrigCat || null) === (targetCat || null)) {
            activeNow.content = text;
            activeNow.isPartialContent = false;
            activeNow.handle = fileHandle;
            setCurrentContent(text);
          }
        }
      } catch {
        // 削除・移動済み等の場合は通常走査にフォールバック
      }
    })();

    const entries: {handle: any, category: string | null, folderHandle: any | null}[] = [];
    const pFolders: PhysicalFolder[] = [];
    
    // サブフォルダーを並列走査して2000件超のディレクトリスキャンを高速化
    async function collect(dirH: any, currentCat: string | null) {
      if (!dirH.values) return;
      const subDirs: { item: any; nextCat: string }[] = [];
      for await (const item of dirH.values()) {
        if (item.kind === 'file' && isSupportedFilename(item.name)) {
          entries.push({ handle: item, category: currentCat, folderHandle: currentCat ? dirH : null });
        } else if (item.kind === 'directory') {
          if (item.name.startsWith('.')) continue; // ignore hidden folders like .git
          const nextCat = currentCat ? `${currentCat}/${item.name}` : item.name;
          pFolders.push({ name: nextCat, handle: item });
          subDirs.push({ item, nextCat });
        }
      }
      if (subDirs.length > 0) {
        await Promise.all(subDirs.map(sd => collect(sd.item, sd.nextCat)));
      }
    }
    await Promise.all([collect(handle, null), priorityLoadPromise]);
    
    pFolders.sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    
    // 【第1段階: メタデータ先行即時生成 ＆ キャッシュ引き継ぎ】
    // 全文読み込み済みのrawFilesおよび直前ダイレクト読み込み済みの本文を引き継ぐ
    const existingMap = new Map<string, FileObj>(rawFilesRef.current.map(f => [(f.category || '') + '::' + f.filename, f]));

    const initialFiles: FileObj[] = entries.map(entry => {
      const p = parseFilename(entry.handle.name);
      const isImg = isImageFilename(entry.handle.name);
      const mapKey = (entry.category || '') + '::' + entry.handle.name;
      const existing = existingMap.get(mapKey);
      const directContent = directLoadedMap.get(mapKey);
      const hasFullExistingContent = !!(directContent !== undefined || (existing && !existing.isPartialContent));
      const date = p.date || existing?.date || '';
      const time = p.time || existing?.time || '';
      const title = p.title || existing?.title || entry.handle.name.replace(/\.[^.]+$/,'');
      const content = directContent !== undefined
        ? directContent
        : (hasFullExistingContent ? existing!.content : (existing?.content || ''));
      const isPartialContent = isImg ? false : !hasFullExistingContent;
      return { 
        filename: entry.handle.name, 
        handle: entry.handle, 
        category: entry.category, 
        folderHandle: entry.folderHandle, 
        date, 
        time, 
        title, 
        dateSource: p.date ? 'filename' : (existing?.dateSource || ''), 
        content,
        isPartialContent,
        isImage: isImg
      };
    });

    // ファイル名から日付が取れなかった少数のファイル（00_... 等）のOS更新日時を並列取得
    const dateMissingFiles = initialFiles.filter(f => !f.date && f.handle);
    if (dateMissingFiles.length > 0) {
      await Promise.all(dateMissingFiles.map(async f => {
        try {
          const file = await f.handle.getFile();
          const lm = new Date(file.lastModified);
          f.date = `${lm.getFullYear()}-${String(lm.getMonth()+1).padStart(2,'0')}-${String(lm.getDate()).padStart(2,'0')}`;
          f.time = `${String(lm.getHours()).padStart(2,'0')}:${String(lm.getMinutes()).padStart(2,'0')}:${String(lm.getSeconds()).padStart(2,'0')}`;
          f.dateSource = 'os';
        } catch(e) {}
      }));
    }
    
    initialFiles.sort((a, b) => {
      const dtA = (a.date || '') + (a.time || '');
      const dtB = (b.date || '') + (b.time || '');
      return dtB.localeCompare(dtA);
    });

    // 【ダイジェスト用の超軽量スニペット先行取得】
    // 全文(file.text)を80件待たず、まだスニペットが無い上位40件だけ先頭512バイトのみを高速取得（大きなファイルでも一瞬）
    const prioritySnippetFiles = initialFiles
      .filter(f => !f.isImage && f.isPartialContent && !f.content && f.handle)
      .slice(0, 40);
    if (prioritySnippetFiles.length > 0) {
      await Promise.all(prioritySnippetFiles.map(async f => {
        try {
          if (f.handle) {
            const file = await f.handle.getFile();
            f.content = await file.slice(0, 512).text();
            // 先頭のみ取得なので isPartialContent は true のまま維持（クリック時に全文即読込）
          }
        } catch(e) {}
      }));
    }

    setRawFiles(initialFiles);
    
    // ディスク上の _shortcuts.json が存在する場合は読み込み・双方向統合同期
    let shortcutsToUse = overrideShortcuts || fileShortcutsRef.current;
    try {
      if (handle && !isFallbackMode) {
        let diskData: Record<string, string[]> = {};
        try {
          const sf = await handle.getFileHandle('_shortcuts.json', { create: false });
          const file = await sf.getFile();
          const text = await file.text();
          if (text) {
            const parsed = JSON.parse(text);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              diskData = parsed;
            }
          }
        } catch (e) {
          // _shortcuts.json がまだ無い場合
        }

        if (overrideShortcuts) {
          shortcutsToUse = overrideShortcuts;
        } else {
          // 双方向ユニオンマージ（ローカルとディスクのショートカット双方のデータを保持して合体）
          const mergedShortcuts: Record<string, string[]> = {};
          const allKeys = new Set([...Object.keys(shortcutsToUse), ...Object.keys(diskData)]);
          allKeys.forEach(key => {
            const targets = Array.from(new Set([
              ...(shortcutsToUse[key] || []),
              ...(diskData[key] || [])
            ]));
            if (targets.length > 0) {
              mergedShortcuts[key] = targets;
            }
          });
          shortcutsToUse = mergedShortcuts;
        }

        // 実在しないゴーストフォルダーへの孤立ショートカットをクリーンアップ
        const physicalNames = new Set(pFolders.map(p => p.name));
        const cleanedShortcuts: Record<string, string[]> = {};
        let hadGhostPruned = false;
        Object.entries(shortcutsToUse).forEach(([k, targets]) => {
          const validTargets = (targets as string[]).filter(t => t === '' || physicalNames.has(t));
          if (validTargets.length !== targets.length) {
            hadGhostPruned = true;
          }
          if (validTargets.length > 0) {
            cleanedShortcuts[k] = validTargets;
          }
        });
        if (hadGhostPruned) {
          shortcutsToUse = cleanedShortcuts;
        }

        localStorage.setItem('lv_file_shortcuts', JSON.stringify(shortcutsToUse));
        fileShortcutsRef.current = shortcutsToUse;
        setFileShortcutsState(shortcutsToUse);

        // ディスク上の内容と差分がある場合、直ちにディスクへ書き込み同期
        const diskStr = JSON.stringify(diskData);
        const mergedStr = JSON.stringify(shortcutsToUse);
        if (diskStr !== mergedStr) {
          try {
            await syncShortcutsToDisk(shortcutsToUse, handle);
          } catch (syncErr) {
            console.warn('Auto sync shortcuts to disk failed:', syncErr);
          }
        }
      }
    } catch (e) {}

    // ディスク上の _logviewer_sync.json（並び順＆マーク）を読み込み・双方向上乗せ統合同期
    try {
      if (handle && !isFallbackMode) {
        let diskSyncPayload: LogViewerSyncPayload | null = null;
        try {
          const syncHandle = await handle.getFileHandle(SYNC_FILENAME, { create: false });
          const syncFile = await syncHandle.getFile();
          const syncText = await syncFile.text();
          if (syncText) {
            const parsed = parseSyncPayload(syncText);
            if (parsed.payload) {
              diskSyncPayload = parsed.payload;
            }
          }
        } catch {
          // _logviewer_sync.json がまだ無い場合
        }

        const { merged: mergedSync, payload: syncPayload, diskNeedsWrite } = mergeOrdersAndMarks(
          {
            customFolderOrders: customFolderOrdersRef.current,
            customFileOrders: customFileOrdersRef.current,
            fileMarks: fileMarksRef.current,
            meta: syncMetaRef.current
          },
          diskSyncPayload
        );

        persistSyncStateRefs(
          mergedSync.customFolderOrders,
          mergedSync.customFileOrders,
          mergedSync.fileMarks,
          mergedSync.meta
        );

        if (diskNeedsWrite) {
          try {
            await writeSyncPayloadToDisk(syncPayload, handle);
          } catch (syncErr) {
            console.warn(`Auto sync ${SYNC_FILENAME} to disk failed:`, syncErr);
          }
        }
      }
    } catch (e) {}

    const merged = buildAllFiles(initialFiles, shortcutsToUse, pFolders);
    setAllFiles(merged);
    setPhysicalFolders(pFolders);
    updateFilter(merged, pFolders, searchQueries);

    // レジューム機能: 最後に開いていた場所（ファイル／フォルダー／ALL DATA）を復元
    restoreLastLocation(merged, pFolders);

    // ★ここでローディング表示を即座に解除！画面が表示されてユーザーが即操作可能に★
    setLoading(false);
    setIsResuming(false);

    // 【第2段階: バックグラウンド非同期読み込み ＆ IndexedDBキャッシュ更新】
    // 画面操作を一切ブロックしないよう、25件ごとのバッチで裏側で本文を順次ロード
    setIsBackgroundLoading(true);
    setBackgroundProgress({ loaded: 0, total: initialFiles.length });

    (async () => {
      const chunkSize = 50;
      let totalLoaded = 0;
      for (let i = 0; i < initialFiles.length; i += chunkSize) {
        if (loadSessionIdRef.current !== currentSessionId) return; // 別のフォルダが開かれた場合は中断

        const chunk = initialFiles.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async f => {
          try {
            // 画像ファイル、または既に全文と日付がある場合は重いディスクI/O(getFile)をスキップ
            if (f.isImage && f.date) {
              return;
            }
            if (!f.isImage && !f.isPartialContent && f.date) {
              return;
            }
            if (f.handle) {
              const file = await f.handle.getFile();
              if (!f.isImage && (!f.content || f.isPartialContent)) {
                f.content = await file.text();
                f.isPartialContent = false;
              }
              if (!f.date) {
                const lm = new Date(file.lastModified);
                f.date = `${lm.getFullYear()}-${String(lm.getMonth()+1).padStart(2,'0')}-${String(lm.getDate()).padStart(2,'0')}`;
                f.time = `${String(lm.getHours()).padStart(2,'0')}:${String(lm.getMinutes()).padStart(2,'0')}:${String(lm.getSeconds()).padStart(2,'0')}`;
                f.dateSource = 'os';
              }
            }
          } catch(e) {}
        }));

        totalLoaded = Math.min(i + chunkSize, initialFiles.length);
        if (loadSessionIdRef.current === currentSessionId) {
          setBackgroundProgress({ loaded: totalLoaded, total: initialFiles.length });
        }

        // メインスレッドのUI描画を優先するため1フレーム分インターバル
        await new Promise(r => setTimeout(r, 16));

        // 適度な間隔（300件ごと、または全件完了時）で画面データを静かに同期
        if ((i + chunkSize >= initialFiles.length) || (i > 0 && i % 300 === 0)) {
          if (loadSessionIdRef.current === currentSessionId) {
            setRawFiles([...initialFiles]);
            setAllFiles(prev => {
              const sc = fileShortcutsRef.current;
              return buildAllFiles(initialFiles, sc, pFolders);
            });
          }
        }
      }

      if (loadSessionIdRef.current === currentSessionId) {
        setIsBackgroundLoading(false);
        // バックグラウンド完了時にIndexedDBへ軽量メタデータキャッシュを保存
        try {
          const cacheFiles: CachedFileMeta[] = initialFiles.map(f => ({
            filename: f.filename,
            category: f.category,
            date: f.date,
            time: f.time,
            title: f.title,
            dateSource: f.dateSource,
            snippet: f.content ? f.content.slice(0, 100) : ''
          }));
          await saveFileMetaCache({
            rootName: handle.name || 'Root',
            pFolders: pFolders.map(pf => ({ name: pf.name })),
            files: cacheFiles,
            savedAt: Date.now(),
            shortcuts: shortcutsToUse
          });
        } catch(e) {
          console.warn('Failed to save metadata cache:', e);
        }
      }
    })();
  };

  const updateFilter = (files: FileObj[], pFolders: PhysicalFolder[], queries: string[]) => {
    let filtered = files;
    if (queries.length > 0) {
      filtered = files.filter(f => {
        const target = (f.title + ' ' + f.filename + ' ' + (f.category||'') + ' ' + (f.date||'') + ' ' + f.content).toLowerCase();
        return queries.every(q => target.includes(q.toLowerCase()));
      });
    }

    const getSortableName = (filename: string) => {
      if (/^\d{8}_\d{4}_/.test(filename)) {
        return filename.slice(14);
      }
      return filename;
    };

    filtered = [...filtered].sort((a, b) => {
      if (sortMode === 'date') {
        const dtA = (a.date || '') + (a.time || '');
        const dtB = (b.date || '') + (b.time || '');
        return sortDirection === 'asc' ? dtA.localeCompare(dtB) : dtB.localeCompare(dtA);
      } else if (sortMode === 'name') {
        const nameA = getSortableName(a.filename);
        const nameB = getSortableName(b.filename);
        const cmp = nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
        return sortDirection === 'asc' ? cmp : -cmp;
      } else {
        // sortMode === 'custom'
        const catKeyA = a.category || '__root__';
        const catKeyB = b.category || '__root__';
        if (catKeyA === catKeyB) {
          const list = customFileOrdersRef.current[catKeyA] || [];
          const idxA = list.indexOf(a.filename);
          const idxB = list.indexOf(b.filename);
          const posA = idxA >= 0 ? idxA : 999999;
          const posB = idxB >= 0 ? idxB : 999999;
          if (posA !== posB) return posA - posB;
        }
        // fallback to date desc
        const dtA = (a.date || '') + (a.time || '');
        const dtB = (b.date || '') + (b.time || '');
        return dtB.localeCompare(dtA);
      }
    });

    const catMap = new Map();
    const pFolderMap = new Map<string, any>();
    pFolders.forEach(pf => pFolderMap.set(pf.name, pf.handle));

    if (queries.length === 0) {
      pFolders.forEach(pf => {
        catMap.set(pf.name, { name: pf.name, handle: pf.handle, files: [] });
      });
    }

    filtered.forEach(f => {
      if (f.category) {
        if (!catMap.has(f.category)) {
          catMap.set(f.category, { name: f.category, handle: f.folderHandle || pFolderMap.get(f.category) || null, files: [] });
        }
        catMap.get(f.category).files.push(f);

        // 祖先フォルダーも確実に登録（ツリー構造の寸断・孤立化防止）
        const parts = f.category.split('/');
        let cur = '';
        for (let i = 0; i < parts.length - 1; i++) {
          cur = cur ? `${cur}/${parts[i]}` : parts[i];
          if (!catMap.has(cur)) {
            catMap.set(cur, { name: cur, handle: pFolderMap.get(cur) || null, files: [] });
          }
        }
      }
    });

    setAllCategories(sortFoldersHierarchically(Array.from(catMap.values()), sortMode, sortDirection, customFolderOrdersRef.current));
  };

  useEffect(() => {
    updateFilter(allFiles, physicalFolders, searchQueries);
  }, [sortMode, sortDirection, allFiles, physicalFolders, searchQueries, customFileOrders, customFolderOrders]);

  const openFolderFallback = () => {
    const input = document.createElement("input");
    input.type = "file";
    (input as any).webkitdirectory = true;
    (input as any).directory = true;

    input.onchange = async (e) => {
      const target = e.target as HTMLInputElement;
      if (!target.files || target.files.length === 0) return;

      const filesArr = Array.from(target.files);
      setLoading(true);

      const pFoldersMap = new Map<string, any>();

      const fileObjs = await Promise.all(
        filesArr
          .filter(f => isSupportedFilename(f.name))
          .map(async file => {
            const parts = (file as any).webkitRelativePath.split('/');
            let category: string | null = null;
            if (parts.length > 2) {
               for (let i = 1; i < parts.length - 1; i++) {
                 const catPath = parts.slice(1, i + 1).join('/');
                 pFoldersMap.set(catPath, { name: catPath, handle: null });
               }
               category = parts.slice(1, -1).join('/');
            }
            
            const isImg = isImageFilename(file.name);
            const p = parseFilename(file.name);
            let content = '';
            let imageUrl: string | undefined = undefined;
            if (isImg) {
              imageUrl = URL.createObjectURL(file);
            } else {
              content = await file.text();
            }
            let d = p.date, t = p.time, src = '';
            if (!d) {
              const lm = new Date(file.lastModified);
              d = `${lm.getFullYear()}-${String(lm.getMonth()+1).padStart(2,'0')}-${String(lm.getDate()).padStart(2,'0')}`;
              t = `${String(lm.getHours()).padStart(2,'0')}:${String(lm.getMinutes()).padStart(2,'0')}`;
              src = 'os';
            }
            
            return { 
              filename: file.name, handle: null, category, folderHandle: null, 
              date: d, time: t, title: p.title || file.name.replace(/\.[^.]+$/,''), 
              dateSource: src, content,
              isImage: isImg,
              imageUrl
            } as FileObj;
          })
      );

      fileObjs.sort((a, b) => {
        const dtA = (a.date || '') + (a.time || '');
        const dtB = (b.date || '') + (b.time || '');
        return dtB.localeCompare(dtA);
      });

      const pFolders = Array.from(pFoldersMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
      
      const rootFolderName = (filesArr[0] as any).webkitRelativePath.split('/')[0] || 'Selected Folder';
      setDirHandle({ name: rootFolderName, isFallback: true });
      setIsFallbackMode(true);
      
      setRawFiles(fileObjs);
      const merged = buildAllFiles(fileObjs, fileShortcuts, pFolders);
      setAllFiles(merged);
      setPhysicalFolders(pFolders);
      updateFilter(merged, pFolders, searchQueries);
      await saveFallbackData({ fileObjs, pFolders, rootFolderName });
      setLoading(false);
    };
    input.click();
  };

  const openFolder = async () => {
    try {
      if (!window.showDirectoryPicker) {
        openFolderFallback();
        return;
      }
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      setDirHandle(handle);
      setIsFallbackMode(false);
      await saveFolderHandle(handle);
      setLoading(true);
      await loadFiles(handle);
      setLoading(false);
    } catch(e: any) {
      if (e.name !== 'AbortError') {
        openFolderFallback();
      }
    }
  };

  const reopenFolder = async () => {
    if (!window.showDirectoryPicker) {
      const fallbackData = await loadFallbackData();
      if (fallbackData) {
        setDirHandle({ name: fallbackData.rootFolderName, isFallback: true });
        setIsFallbackMode(true);
        setAllFiles(fallbackData.fileObjs);
        setPhysicalFolders(fallbackData.pFolders);
        updateFilter(fallbackData.fileObjs, fallbackData.pFolders, searchQueries);
      }
      return;
    }
    const handle = await loadFolderHandle();
    if (!handle) return;
    try {
      if (await (handle as any).requestPermission({ mode: 'readwrite' }) !== 'granted') return;
      setDirHandle(handle);
      setLoading(true);
      await loadFiles(handle);
      setLoading(false);
    } catch(e) { console.warn(e); }
  };

  const refreshFolder = async () => {
    if (!dirHandle) return;
    setRefreshing(true);
    await loadFiles(dirHandle);
    setRefreshing(false);
  };

  const setSearchQuery = (query: string) => {
    const qStr = query.trim();
    const queries = qStr ? qStr.split(/[\s　]+/).filter(s=>s) : [];
    setSearchQueries(queries);
    updateFilter(allFiles, physicalFolders, queries);
  };

  const clearSearch = () => setSearchQuery("");

  const removeSearchQuery = (query: string) => {
    const newVal = searchQueries.filter(q => q !== query).join(' ');
    setSearchQuery(newVal);
  };

  const selectFile = async (f: FileObj, fromNav = false, startEditing = false) => {
    let content = f.content;
    const isImg = isImageFilename(f.filename);
    f.isImage = isImg;

    if (isImg) {
      if (!f.imageUrl && f.handle) {
        try {
          const file = await f.handle.getFile();
          f.imageUrl = URL.createObjectURL(file);
          if (!f.date) {
            const lm = new Date(file.lastModified);
            f.date = `${lm.getFullYear()}-${String(lm.getMonth()+1).padStart(2,'0')}-${String(lm.getDate()).padStart(2,'0')}`;
            f.time = `${String(lm.getHours()).padStart(2,'0')}:${String(lm.getMinutes()).padStart(2,'0')}:${String(lm.getSeconds()).padStart(2,'0')}`;
            f.dateSource = 'os';
          }
        } catch (e) {
          console.warn('Image load failed:', e);
        }
      }
    } else if ((!content || f.isPartialContent) && f.handle) {
      try {
        const file = await f.handle.getFile();
        content = await file.text();
        f.content = content;
        f.isPartialContent = false;
        const origCat = f.isShortcut ? (f.originalCategory || null) : (f.category || null);
        const origName = f.isShortcut ? (f.originalFilename || f.filename) : f.filename;
        saveRecentFileContent(makeFileContentCacheKey(origCat, origName), content);
        const rawMatch = rawFilesRef.current.find(rf => (rf.category || null) === origCat && rf.filename === origName);
        if (rawMatch) {
          rawMatch.content = content;
          rawMatch.isPartialContent = false;
        }
        if (!f.date) {
          const lm = new Date(file.lastModified);
          f.date = `${lm.getFullYear()}-${String(lm.getMonth()+1).padStart(2,'0')}-${String(lm.getDate()).padStart(2,'0')}`;
          f.time = `${String(lm.getHours()).padStart(2,'0')}:${String(lm.getMinutes()).padStart(2,'0')}:${String(lm.getSeconds()).padStart(2,'0')}`;
          f.dateSource = 'os';
        }
      } catch (e) {
        console.warn('On-demand file read failed:', e);
      }
    } else if (!isImg) {
      const origCat = f.isShortcut ? (f.originalCategory || null) : (f.category || null);
      const origName = f.isShortcut ? (f.originalFilename || f.filename) : f.filename;
      const cacheKey = makeFileContentCacheKey(origCat, origName);
      if (f.isPartialContent && !f.handle) {
        try {
          const recentMap = await loadRecentFileContents();
          if (recentMap[cacheKey]?.content) {
            content = recentMap[cacheKey].content;
            f.content = content;
          }
        } catch {}
      } else if (content && !f.isPartialContent) {
        saveRecentFileContent(cacheKey, content);
      }
    }
    setCurrentFileObj(f);
    setCurrentContent(content || '');
    setIsEditing(isImg ? false : startEditing);
    setViewMode('reader');
    if (f.category) {
      setExplorerCategory(f.category);
    }
    try {
      localStorage.setItem('lv_lastLocation', JSON.stringify({ type: 'file', filename: f.filename, category: f.category || null }));
      localStorage.setItem('lv_lastFile', JSON.stringify({ filename: f.filename, category: f.category || null }));
    } catch (e) {}
    if (!fromNav) {
      pushNav({ type: 'file', filename: f.filename, category: f.category || null, fileObj: f });
    }
  };

  const toggleEdit = () => setIsEditing(!isEditing);

  const saveFile = async (newContent: string) => {
    if (!currentFileObj) return;
    try {
      if (!currentFileObj.handle) {
        // Fallback: trigger download
        const blob = new Blob([newContent], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = currentFileObj.filename;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const w = await currentFileObj.handle.createWritable();
        await w.write(newContent);
        await w.close();
      }
      const origCat = currentFileObj.isShortcut ? (currentFileObj.originalCategory || '') : (currentFileObj.category || '');
      const origName = currentFileObj.isShortcut ? (currentFileObj.originalFilename || currentFileObj.filename) : currentFileObj.filename;
      saveRecentFileContent(makeFileContentCacheKey(origCat || null, origName), newContent);

      const updated = { ...currentFileObj, content: newContent, isPartialContent: false };
      setCurrentFileObj(updated);
      setCurrentContent(newContent);

      const nextRaw = rawFiles.map(f => {
        if ((f.category || '') === origCat && f.filename === origName) {
          return { ...f, content: newContent, isPartialContent: false };
        }
        return f;
      });
      setRawFiles(nextRaw);

      const merged = buildAllFiles(nextRaw, fileShortcuts, physicalFolders);
      setAllFiles(merged);
      updateFilter(merged, physicalFolders, searchQueries);

      if (isFallbackMode) {
        await saveFallbackData({ fileObjs: nextRaw, pFolders: physicalFolders, rootFolderName: dirHandle?.name || 'Selected Folder' });
      }
      setIsEditing(false);
    } catch(e: any) {
      alert(e.message);
    }
  };

  const [lastSelectedKey, setLastSelectedKey] = useState<string | null>(null);

  const toggleSelectMode = () => {
    const next = !isSelectMode;
    setIsSelectMode(next);
    if (!next) {
      setSelectedFiles(new Set());
      setSelectedFileMap(new Map());
      setMovePanelState(null);
      setLastSelectedKey(null);
    }
  };

  const toggleFileSelection = (f: FileObj) => {
    const key = (f.category||'')+'::'+f.filename;
    const newSet = new Set(selectedFiles);
    const newMap = new Map(selectedFileMap);
    if (newSet.has(key)) {
      newSet.delete(key);
      newMap.delete(key);
    } else {
      newSet.add(key);
      newMap.set(key, f);
    }
    setSelectedFiles(newSet);
    setSelectedFileMap(newMap);
    if (newSet.size === 0) setMovePanelState(null);
    setLastSelectedKey(key);
  };

  const selectFileRange = (targetFile: FileObj, orderedFiles: FileObj[], forceSelect?: boolean) => {
    const targetKey = (targetFile.category || '') + '::' + targetFile.filename;
    
    // アンカーが無い、またはファイル一覧が空の場合は単一トグルとして処理
    if (!lastSelectedKey || orderedFiles.length === 0) {
      toggleFileSelection(targetFile);
      setLastSelectedKey(targetKey);
      return;
    }

    const anchorIdx = orderedFiles.findIndex(f => ((f.category || '') + '::' + f.filename) === lastSelectedKey);
    const targetIdx = orderedFiles.findIndex(f => ((f.category || '') + '::' + f.filename) === targetKey);

    if (anchorIdx === -1 || targetIdx === -1) {
      toggleFileSelection(targetFile);
      setLastSelectedKey(targetKey);
      return;
    }

    const start = Math.min(anchorIdx, targetIdx);
    const end = Math.max(anchorIdx, targetIdx);
    const rangeFiles = orderedFiles.slice(start, end + 1);

    const newSet = new Set(selectedFiles);
    const newMap = new Map(selectedFileMap);

    // 範囲内の全ファイルが既に選択されている場合は「範囲解除」、それ以外は「範囲選択」
    const allSelected = rangeFiles.every(f => newSet.has((f.category || '') + '::' + f.filename));
    const shouldSelect = forceSelect !== undefined ? forceSelect : !allSelected;

    rangeFiles.forEach(f => {
      const k = (f.category || '') + '::' + f.filename;
      if (shouldSelect) {
        newSet.add(k);
        newMap.set(k, f);
      } else {
        newSet.delete(k);
        newMap.delete(k);
      }
    });

    setSelectedFiles(newSet);
    setSelectedFileMap(newMap);
    if (newSet.size === 0) setMovePanelState(null);
    setLastSelectedKey(targetKey);
  };

  const selectAllFiles = (files: FileObj[]) => {
    const newSet = new Set(selectedFiles);
    const newMap = new Map(selectedFileMap);
    files.forEach(f => {
      const key = (f.category || '') + '::' + f.filename;
      newSet.add(key);
      newMap.set(key, f);
    });
    setSelectedFiles(newSet);
    setSelectedFileMap(newMap);
  };

  const deselectAllFiles = (files: FileObj[]) => {
    const newSet = new Set(selectedFiles);
    const newMap = new Map(selectedFileMap);
    files.forEach(f => {
      const key = (f.category || '') + '::' + f.filename;
      newSet.delete(key);
      newMap.delete(key);
    });
    setSelectedFiles(newSet);
    setSelectedFileMap(newMap);
    if (newSet.size === 0) setMovePanelState(null);
  };

  const clearFileSelection = () => {
    setSelectedFiles(new Set());
    setSelectedFileMap(new Map());
    setIsSelectMode(false);
    setMovePanelState(null);
  };

  const toggleHighlight = () => setIsHighlightOff(!isHighlightOff);
  const toggleSettings = () => setSettingsOpen(!settingsOpen);
  
  const setCategoryOpen = (key: string, open: boolean) => {
    setCategoryOpenState(prev => ({...prev, [key]: open}));
  };

  const setSpeakerMode = (val: boolean) => {
    setSpeakerModeEnabled(val);
    localStorage.setItem('lv_speakerMode', val ? '1' : '0');
  };
  
  const expandAllGroups = () => {
    const newState: Record<string, boolean> = {};
    allCategories.forEach(cat => { newState['cat:' + cat.name] = true; });
    allFiles.filter(f => !f.category).forEach(f => {
      const dKey = f.date || '__nodate__';
      if (dKey !== '__nodate__') {
        newState['month:' + dKey.slice(0, 7)] = true;
        newState['date:' + dKey] = true;
      }
    });
    setCategoryOpenState(newState);
  };
  
  const collapseAllGroups = () => {
    const newState: Record<string, boolean> = {};
    allCategories.forEach(cat => { newState['cat:' + cat.name] = false; });
    allFiles.filter(f => !f.category).forEach(f => {
      const dKey = f.date || '__nodate__';
      if (dKey !== '__nodate__') {
        newState['month:' + dKey.slice(0, 7)] = false;
        newState['date:' + dKey] = false;
      }
    });
    setCategoryOpenState(newState);
  };

  const openMovePanel = (e: React.MouseEvent, type: 'single'|'bulk'|'folder', defaultMode: 'move'|'shortcut'|'duplicate' = 'move', targetFiles?: FileObj[]) => {
    setMovePanelState({ isOpen: true, type, mode: defaultMode, triggerRect: e.currentTarget.getBoundingClientRect(), targetFiles });
    e.stopPropagation();
  };
  const closeMovePanels = () => setMovePanelState(null);

  const createShortcut = async (file: FileObj, targetCatName: string | null) => {
    const origCat = file.isShortcut ? (file.originalCategory || '') : (file.category || '');
    const origName = file.isShortcut ? (file.originalFilename || file.filename) : file.filename;
    const key = origCat + '::' + origName;
    const dest = targetCatName || '';
    if (dest === origCat) {
      showToast(lang === 'en' ? 'Cannot create shortcut in the same folder as original' : '原本と同じフォルダーにはショートカットを作成できません', 'warn');
      return;
    }

    const currentShortcuts = fileShortcutsRef.current;
    const current = currentShortcuts[key] || [];
    if (current.includes(dest)) {
      showToast(lang === 'en' ? 'Shortcut already exists in target folder' : '指定フォルダーには既にショートカットが存在します', 'info');
      return;
    }
    const next = { ...currentShortcuts, [key]: [...current, dest] };
    localStorage.setItem('lv_file_shortcuts', JSON.stringify(next));
    fileShortcutsRef.current = next;
    setFileShortcuts(next);

    const merged = buildAllFiles(rawFilesRef.current, next, physicalFoldersRef.current);
    setAllFiles(merged);
    updateFilter(merged, physicalFoldersRef.current, searchQueries);
    showToast(lang === 'en' ? `✓ Created shortcut in 「${dest || 'Root'}」` : `✓ 「${dest || 'ALL DATA (ルート)'}」にショートカットを作成しました`, 'success');

    // ディスクの _shortcuts.json と IndexedDB フォールバックへ同期永続化
    await syncShortcutsToDisk(next);
    if (isFallbackMode) {
      await saveFallbackData({ fileObjs: rawFilesRef.current, pFolders: physicalFoldersRef.current, rootFolderName: dirHandle?.name || 'Local Logs', shortcuts: next });
    }
  };

  const removeShortcut = async (file: FileObj) => {
    if (!file.isShortcut) return;
    const origCat = file.originalCategory || '';
    const origName = file.originalFilename || file.filename;
    const key = origCat + '::' + origName;
    const currentCat = file.category || '';

    const currentShortcuts = fileShortcutsRef.current;
    const current = currentShortcuts[key] || [];
    const updated = current.filter(c => c !== currentCat);
    const next = { ...currentShortcuts };
    if (updated.length > 0) {
      next[key] = updated;
    } else {
      delete next[key];
    }
    localStorage.setItem('lv_file_shortcuts', JSON.stringify(next));
    fileShortcutsRef.current = next;
    setFileShortcuts(next);

    const merged = buildAllFiles(rawFilesRef.current, next, physicalFoldersRef.current);
    setAllFiles(merged);
    updateFilter(merged, physicalFoldersRef.current, searchQueries);
    showToast(lang === 'en' ? '✓ Shortcut removed (Original preserved)' : '✓ ショートカットを解除しました（原本は安全に残っています）', 'info');

    // ディスクの _shortcuts.json と IndexedDB フォールバックへ同期永続化
    await syncShortcutsToDisk(next);
    if (isFallbackMode) {
      await saveFallbackData({ fileObjs: rawFilesRef.current, pFolders: physicalFoldersRef.current, rootFolderName: dirHandle?.name || 'Local Logs', shortcuts: next });
    }

    if (currentFileObj && currentFileObj.filename === file.filename && currentFileObj.category === file.category) {
      setCurrentFileObj(null);
      setCurrentContent('');
    }
  };

  const execBulkShortcut = async (files: FileObj[], destCatName: string | null) => {
    let addedCount = 0;
    const next = { ...fileShortcutsRef.current };
    files.forEach(f => {
      const origCat = f.isShortcut ? (f.originalCategory || '') : (f.category || '');
      const origName = f.isShortcut ? (f.originalFilename || f.filename) : f.filename;
      const key = origCat + '::' + origName;
      const dest = destCatName || '';
      if (dest === origCat) return;
      const current = next[key] || [];
      if (!current.includes(dest)) {
        next[key] = [...current, dest];
        addedCount++;
      }
    });
    localStorage.setItem('lv_file_shortcuts', JSON.stringify(next));
    fileShortcutsRef.current = next;
    setFileShortcuts(next);

    const merged = buildAllFiles(rawFilesRef.current, next, physicalFoldersRef.current);
    setAllFiles(merged);
    updateFilter(merged, physicalFoldersRef.current, searchQueries);
    showToast(lang === 'en' ? `✓ Created ${addedCount} shortcut(s) in 「${destCatName || 'Root'}」` : `✓ 「${destCatName || 'ALL DATA (ルート)'}」に${addedCount}件のショートカットを作成しました`, 'success');

    // ディスクの _shortcuts.json と IndexedDB フォールバックへ同期永続化
    await syncShortcutsToDisk(next);
    if (isFallbackMode) {
      await saveFallbackData({ fileObjs: rawFilesRef.current, pFolders: physicalFoldersRef.current, rootFolderName: dirHandle?.name || 'Local Logs', shortcuts: next });
    }

    if (isSelectMode) toggleSelectMode();
    else clearFileSelection();
  };

  const duplicateFile = async (file: FileObj, destCatName?: string | null) => {
    const targetCat = destCatName !== undefined ? destCatName : (file.isShortcut ? (file.originalCategory || null) : file.category);
    const dotIdx = file.filename.lastIndexOf('.');
    const baseName = dotIdx !== -1 ? file.filename.slice(0, dotIdx) : file.filename;
    const ext = dotIdx !== -1 ? file.filename.slice(dotIdx) : '.txt';
    
    // 現在の最新日時を取得して新しいタイムスタンプを作成（日付順で一番上に来るように秒まで設定）
    const now = new Date();
    const curDate = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const curTime = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
    const nowPrefix = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}_`;

    let baseNameWithoutDate = baseName;
    let hasDatePrefix = false;
    if (/^\d{8}_\d{4}_/.test(baseName)) {
      baseNameWithoutDate = baseName.slice(14);
      hasDatePrefix = true;
    } else if (/^\d{4}-\d{2}-\d{2}_/.test(baseName)) {
      baseNameWithoutDate = baseName.slice(11);
      hasDatePrefix = true;
    }

    // Check existing names in target folder
    const existing = new Set(rawFiles.filter(f => (f.category || null) === targetCat).map(f => f.filename));
    let newFilename = hasDatePrefix 
      ? `${nowPrefix}${baseNameWithoutDate}_copy${ext}`
      : `${baseName}_copy${ext}`;
    let counter = 2;
    while (existing.has(newFilename)) {
      newFilename = hasDatePrefix 
        ? `${nowPrefix}${baseNameWithoutDate}_copy${counter}${ext}`
        : `${baseName}_copy${counter}${ext}`;
      counter++;
    }

    const parsed = parseFilename(newFilename);

    // カスタム並び順（手動並び順）でもフォルダーの一番先頭（最上部）に配置
    const catKey = targetCat || '__root__';
    setCustomFileOrders(prev => {
      const existingList = prev[catKey] ? [...prev[catKey]] : rawFiles.filter(rf => (rf.category || null) === targetCat).map(rf => rf.filename);
      const updatedList = [newFilename, ...existingList.filter(n => n !== newFilename)];
      localStorage.setItem('lv_custom_file_orders', JSON.stringify({ ...prev, [catKey]: updatedList }));
      return { ...prev, [catKey]: updatedList };
    });
    syncMetaRef.current = {
      ...syncMetaRef.current,
      initialized: true,
      fileOrderUpdatedAt: { ...syncMetaRef.current.fileOrderUpdatedAt, [catKey]: Date.now() }
    };
    saveSyncMetadata(syncMetaRef.current);
    scheduleSyncOrdersAndMarksToDisk();

    if (isFallbackMode || !dirHandle) {
      const newFile: FileObj = {
        filename: newFilename,
        handle: null,
        category: targetCat,
        folderHandle: null,
        date: curDate,
        time: curTime,
        title: (file.title || baseNameWithoutDate) + ' (コピー)',
        dateSource: 'custom',
        content: file.content
      };
      const nextRaw = [newFile, ...rawFiles];
      setRawFiles(nextRaw);
      const merged = buildAllFiles(nextRaw, fileShortcutsRef.current, physicalFolders);
      setAllFiles(merged);
      updateFilter(merged, physicalFolders, searchQueries);
      await saveFallbackData({ fileObjs: nextRaw, pFolders: physicalFolders, rootFolderName: dirHandle?.name || 'Selected Folder' });
      showToast(lang === 'en' ? `✓ Duplicated: ${newFilename}` : `✓ 複製しました: ${newFilename}`, 'success');
    } else {
      try {
        const targetHandle = targetCat ? await getDirectoryHandleByPath(dirHandle, targetCat, true) : dirHandle;
        const nf = await targetHandle.getFileHandle(newFilename, { create: true });
        const w = await nf.createWritable();
        await w.write(file.content);
        await w.close();

        // 楽観的即時UI更新（タイムラグ0で一番上に反映）
        const newFile: FileObj = {
          filename: newFilename,
          handle: nf,
          category: targetCat,
          folderHandle: targetCat ? targetHandle : null,
          date: curDate,
          time: curTime,
          title: parsed.title || newFilename.replace(/\.[^.]+$/, ''),
          dateSource: 'custom',
          content: file.content
        };
        const nextRaw = [newFile, ...rawFiles];
        setRawFiles(nextRaw);
        const merged = buildAllFiles(nextRaw, fileShortcutsRef.current, physicalFolders);
        setAllFiles(merged);
        updateFilter(merged, physicalFolders, searchQueries);

        showToast(lang === 'en' ? `✓ Duplicated: ${newFilename}` : `✓ 複製しました: ${newFilename}`, 'success');
      } catch (e: any) {
        alert(e.message);
      }
    }
  };

  const execBulkDuplicate = async (files: FileObj[], destHandle: any | null, destCatName: string | null) => {
    for (const f of files) {
      await duplicateFile(f, destCatName);
    }
    if (isSelectMode) toggleSelectMode();
    else clearFileSelection();
  };

  const execBulkMove = async (files: FileObj[], destHandle: any | null, destCatName: string | null) => {
    if (isFallbackMode) {
      alert(t.main.fallbackMoveError);
      return;
    }
    const targetFolderHandle = destHandle || (destCatName ? await getDirectoryHandleByPath(dirHandle, destCatName, true) : dirHandle);
    
    // 1. ショートカットファイルの移動処理（ショートカット先フォルダーの更新）
    let shortcutsUpdated = false;
    const nextShortcuts = { ...fileShortcutsRef.current };

    files.forEach(f => {
      if (f.isShortcut) {
        const origCat = f.originalCategory || '';
        const origName = f.originalFilename || f.filename;
        const origKey = origCat + '::' + origName;
        const currentTargetCat = f.category || '';
        const newDestCat = destCatName || '';
        
        const curTargets = nextShortcuts[origKey] || [];
        const filtered = curTargets.filter(c => c !== currentTargetCat);
        // 原本と異なるフォルダーであれば移動先（ルート''含む）を追加
        if (newDestCat !== origCat && !filtered.includes(newDestCat)) {
          filtered.push(newDestCat);
        }
        if (filtered.length > 0) {
          nextShortcuts[origKey] = filtered;
        } else {
          delete nextShortcuts[origKey];
        }
        shortcutsUpdated = true;
      }
    });

    // 2. 実体ファイルの移動処理に伴う原本ショートカットキーの追従
    const physicalFiles = files.filter(f => !f.isShortcut);
    physicalFiles.forEach(f => {
      const oldOrigKey = (f.category || '') + '::' + f.filename;
      const newOrigKey = (destCatName || '') + '::' + f.filename;
      if (oldOrigKey !== newOrigKey && nextShortcuts[oldOrigKey]) {
        const targets = nextShortcuts[oldOrigKey].filter(t => t !== (destCatName || ''));
        delete nextShortcuts[oldOrigKey];
        if (targets.length > 0) {
          nextShortcuts[newOrigKey] = targets;
        }
        shortcutsUpdated = true;
      }
    });

    if (shortcutsUpdated) {
      localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
      setFileShortcuts(nextShortcuts);
      fileShortcutsRef.current = nextShortcuts;
      await syncShortcutsToDisk(nextShortcuts);
    }

    // 3. 実体ファイルの移動処理（楽観的即時更新）
    const movedFilenames = new Set(physicalFiles.map(f => (f.category || '') + '::' + f.filename));

    const nextRaw = rawFiles.map(rf => {
      const key = (rf.category || '') + '::' + rf.filename;
      if (movedFilenames.has(key)) {
        return { ...rf, category: destCatName, folderHandle: destCatName ? targetFolderHandle : null };
      }
      return rf;
    });
    setRawFiles(nextRaw);
    const merged = buildAllFiles(nextRaw, shortcutsUpdated ? nextShortcuts : fileShortcutsRef.current, physicalFolders);
    setAllFiles(merged);
    updateFilter(merged, physicalFolders, searchQueries);

    if (currentFileObj) {
      if (currentFileObj.isShortcut) {
        if (files.some(f => f.filename === currentFileObj.filename && f.category === currentFileObj.category)) {
          setCurrentFileObj({ ...currentFileObj, category: destCatName });
        }
      } else if (movedFilenames.has((currentFileObj.category || '') + '::' + currentFileObj.filename)) {
        setCurrentFileObj({ ...currentFileObj, category: destCatName, folderHandle: destCatName ? targetFolderHandle : null });
      }
    }

    showToast(lang === 'en' ? `✓ Moved ${files.length} file(s) to 「${destCatName || 'Root'}」` : `✓ ${files.length}件を「${destCatName || 'ALL DATA (ルート)'}」へ移動しました`, 'success');

    // 4. 物理ディスク書き込み（実体ファイルのみ実行）
    for (const f of physicalFiles) {
      try {
        if (f.category === destCatName) continue;
        const target = targetFolderHandle;
        const nf = await target.getFileHandle(f.filename, {create:true});
        const w = await nf.createWritable();
        await w.write(f.content);
        await w.close();
        
        if (f.folderHandle) await f.folderHandle.removeEntry(f.filename);
        else await dirHandle.removeEntry(f.filename);
      } catch(e) { console.warn(e); }
    }

    if(isSelectMode) toggleSelectMode();
    else clearFileSelection();
  };

  const moveToNewFolder = async (folderName: string, isBulk: boolean) => {
    if (!folderName) return;
    try {
      const trimmed = folderName.trim();
      const parts = trimmed.split('/').filter(Boolean);
      const normalizedPath = parts.join('/');
      if (parts.length > 1 && !physicalFoldersRef.current.some(pf => pf.name === normalizedPath)) {
        const parentPath = parts.slice(0, -1).join('/');
        prependSubcategoryOrder(parentPath, normalizedPath);
      }
      const nh = await getDirectoryHandleByPath(dirHandle, normalizedPath, true);
      const files = isBulk ? Array.from(selectedFileMap.values()) : (currentFileObj ? [currentFileObj] : []);
      await execBulkMove(files, nh, normalizedPath);
    } catch(e: any) { alert(e.message); }
  };

  const bulkDeleteFiles = async () => {
    if(!selectedFileMap.size || !confirm(`${selectedFileMap.size}${t.main.confirmDeleteBulk}`)) return;
    let dc = false;
    const nextShortcuts = { ...fileShortcutsRef.current };
    let shortcutsChanged = false;

    for (const f of selectedFileMap.values()) {
      try {
        if (f.isShortcut) {
          const origCat = f.originalCategory || '';
          const origName = f.originalFilename || f.filename;
          const key = origCat + '::' + origName;
          const cur = nextShortcuts[key] || [];
          nextShortcuts[key] = cur.filter(c => c !== (f.category || ''));
          shortcutsChanged = true;
          if (currentFileObj && currentFileObj.filename === f.filename && currentFileObj.category === f.category) dc = true;
        } else {
          if(f.folderHandle) await f.folderHandle.removeEntry(f.filename);
          else if (dirHandle && !isFallbackMode) await dirHandle.removeEntry(f.filename);
          
          const origKey = (f.category || '') + '::' + f.filename;
          if (nextShortcuts[origKey]) {
            delete nextShortcuts[origKey];
            shortcutsChanged = true;
          }
          if(currentFileObj && currentFileObj.filename === f.filename) dc = true;
        }
      } catch(e){}
    }

    if (shortcutsChanged) {
      localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
      setFileShortcuts(nextShortcuts);
      fileShortcutsRef.current = nextShortcuts;
      await syncShortcutsToDisk(nextShortcuts);
    }

    if (dc) setCurrentFileObj(null);
    if (!isFallbackMode && dirHandle) {
      await loadFiles(dirHandle);
    } else {
      const remainingRaw = rawFiles.filter(rf => !selectedFileMap.has((rf.category||'')+'::'+rf.filename));
      setRawFiles(remainingRaw);
      const merged = buildAllFiles(remainingRaw, nextShortcuts, physicalFolders);
      setAllFiles(merged);
      updateFilter(merged, physicalFolders, searchQueries);
    }
    if(isSelectMode) toggleSelectMode();
    else clearFileSelection();
  };

  const deleteCurrentFile = async () => {
    if (!currentFileObj) return;
    if (currentFileObj.isShortcut) {
      if (!confirm(lang === 'en' ? 'Remove this shortcut? (Original file will not be deleted)' : 'このショートカットを解除しますか？（原本ファイルは削除されません）')) return;
      await removeShortcut(currentFileObj);
      return;
    }
    if (isFallbackMode) {
      alert(t.main.fallbackDeleteError);
      return;
    }
    if(!confirm(t.main.confirmDeleteFile)) return;
    try {
      if(currentFileObj.folderHandle) await currentFileObj.folderHandle.removeEntry(currentFileObj.filename);
      else await dirHandle.removeEntry(currentFileObj.filename);
      
      const origKey = (currentFileObj.category || '') + '::' + currentFileObj.filename;
      if (fileShortcutsRef.current[origKey]) {
        const nextShortcuts = { ...fileShortcutsRef.current };
        delete nextShortcuts[origKey];
        localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
        setFileShortcuts(nextShortcuts);
        fileShortcutsRef.current = nextShortcuts;
        await syncShortcutsToDisk(nextShortcuts);
      }
      setCurrentFileObj(null);
      await loadFiles(dirHandle);
    } catch(e:any) { alert(e.message); }
  };

  const renameCurrentFile = async (newName: string) => {
    if(!currentFileObj || !newName || newName === currentFileObj.filename) return;

    // 実体ファイル（原本）の場所とファイル名を特定
    const isShortcut = !!currentFileObj.isShortcut;
    const realCat = isShortcut ? (currentFileObj.originalCategory || null) : (currentFileObj.category || null);
    const realOrigFilename = isShortcut ? (currentFileObj.originalFilename || currentFileObj.filename) : currentFileObj.filename;

    if (isFallbackMode) {
      const parsed = parseFilename(newName);
      const updatedFiles = rawFiles.map(f => {
        if (f.filename === realOrigFilename && (f.category || null) === realCat) {
          return {
            ...f,
            filename: newName,
            title: parsed.title || newName.replace(/\.[^.]+$/, ''),
            date: parsed.date || f.date,
            time: parsed.time || f.time
          };
        }
        return f;
      });
      setRawFiles(updatedFiles);

      // ショートカットキーの追従
      const oldKey = (realCat || '') + '::' + realOrigFilename;
      const newKey = (realCat || '') + '::' + newName;
      let nextShortcuts = { ...fileShortcutsRef.current };
      let shortcutsUpdated = false;
      if (nextShortcuts[oldKey]) {
        nextShortcuts[newKey] = nextShortcuts[oldKey];
        delete nextShortcuts[oldKey];
        shortcutsUpdated = true;
      }
      if (nextShortcuts[realOrigFilename]) {
        nextShortcuts[newName] = nextShortcuts[realOrigFilename];
        delete nextShortcuts[realOrigFilename];
        shortcutsUpdated = true;
      }
      if (shortcutsUpdated) {
        localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
        setFileShortcuts(nextShortcuts);
        fileShortcutsRef.current = nextShortcuts;
      }

      const merged = buildAllFiles(updatedFiles, nextShortcuts, physicalFolders);
      setAllFiles(merged);
      updateFilter(merged, physicalFolders, searchQueries);
      await saveFallbackData({
        rootFolderName: dirHandle?.name || 'Local Logs',
        pFolders: physicalFolders,
        fileObjs: updatedFiles,
        shortcuts: nextShortcuts
      });
      const nextFileObj: FileObj = {
        ...currentFileObj,
        filename: newName,
        originalFilename: isShortcut ? newName : currentFileObj.originalFilename,
        title: parsed.title || newName.replace(/\.[^.]+$/, ''),
        date: parsed.date || currentFileObj.date,
        time: parsed.time || currentFileObj.time
      };
      setCurrentFileObj(nextFileObj);
      try {
        localStorage.setItem('lv_lastLocation', JSON.stringify({ type: 'file', filename: newName, category: currentFileObj.category || null }));
        localStorage.setItem('lv_lastFile', JSON.stringify({ filename: newName, category: currentFileObj.category || null }));
      } catch(e) {}
      showToast(lang === 'en' ? `✓ Renamed to 「${nextFileObj.title}」` : `✓ タイトルを「${nextFileObj.title}」に変更しました`, 'success');
      return;
    }

    try {
      if (!dirHandle) {
        showToast(lang === 'en' ? 'Directory not opened' : 'フォルダーが開かれていません', 'warn');
        return;
      }

      // 1. 実体ファイルが保存されている正しい DirectoryHandle を安全に探索・特定
      let targetDirH: any = null;

      if (realCat) {
        try {
          const h = await getDirectoryHandleByPath(dirHandle, realCat, false);
          // そのフォルダー内に実体ファイルが存在するか確認
          await h.getFileHandle(realOrigFilename, { create: false });
          targetDirH = h;
        } catch {}
      }

      if (!targetDirH && !realCat) {
        try {
          await dirHandle.getFileHandle(realOrigFilename, { create: false });
          targetDirH = dirHandle;
        } catch {}
      }

      if (!targetDirH && !isShortcut && currentFileObj.folderHandle) {
        try {
          await currentFileObj.folderHandle.getFileHandle(realOrigFilename, { create: false });
          targetDirH = currentFileObj.folderHandle;
        } catch {}
      }

      // 万一見つからない場合、全フォルダーから実体ファイルの在り処を検索
      if (!targetDirH) {
        const foundInRaw = rawFiles.find(rf => rf.filename === realOrigFilename);
        if (foundInRaw && foundInRaw.category) {
          try {
            const h = await getDirectoryHandleByPath(dirHandle, foundInRaw.category, false);
            await h.getFileHandle(realOrigFilename, { create: false });
            targetDirH = h;
          } catch {}
        } else {
          try {
            await dirHandle.getFileHandle(realOrigFilename, { create: false });
            targetDirH = dirHandle;
          } catch {}
        }
      }

      if (!targetDirH) {
        targetDirH = (isShortcut ? null : currentFileObj.folderHandle) || dirHandle;
      }

      // 2. 本文データの保全
      let contentToWrite = currentFileObj.content;
      if (contentToWrite === undefined || contentToWrite === null || contentToWrite === '') {
        if (currentContent) {
          contentToWrite = currentContent;
        } else if (currentFileObj.handle) {
          try {
            const srcFile = await currentFileObj.handle.getFile();
            contentToWrite = await srcFile.text();
          } catch(e) {}
        }
      }
      if (contentToWrite === undefined || contentToWrite === null) {
        contentToWrite = '';
      }

      // 3. 新しいファイル名で作成して書き込み
      const nf = await targetDirH.getFileHandle(newName, { create: true });
      const w = await nf.createWritable();
      await w.write(contentToWrite);
      await w.close();

      // 4. 元のファイルを安全に削除（存在する場合のみ）
      try {
        await targetDirH.removeEntry(realOrigFilename);
      } catch (removeErr) {
        console.warn('Old file removeEntry warning:', removeErr);
      }

      // 5. ショートカットキーの追従
      const oldKey = (realCat || '') + '::' + realOrigFilename;
      const newKey = (realCat || '') + '::' + newName;
      let nextShortcuts = { ...fileShortcutsRef.current };
      let shortcutsUpdated = false;

      if (nextShortcuts[oldKey]) {
        nextShortcuts[newKey] = nextShortcuts[oldKey];
        delete nextShortcuts[oldKey];
        shortcutsUpdated = true;
      }
      if (nextShortcuts[realOrigFilename]) {
        nextShortcuts[newName] = nextShortcuts[realOrigFilename];
        delete nextShortcuts[realOrigFilename];
        shortcutsUpdated = true;
      }
      if (shortcutsUpdated) {
        localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
        setFileShortcuts(nextShortcuts);
        fileShortcutsRef.current = nextShortcuts;
        await syncShortcutsToDisk(nextShortcuts);
      }

      const parsed = parseFilename(newName);
      const nextFileObj: FileObj = {
        ...currentFileObj,
        filename: newName,
        originalFilename: isShortcut ? newName : currentFileObj.originalFilename,
        title: parsed.title || newName.replace(/\.[^.]+$/, ''),
        date: parsed.date || currentFileObj.date,
        time: parsed.time || currentFileObj.time,
        handle: nf
      };
      setCurrentFileObj(nextFileObj);

      try {
        localStorage.setItem('lv_lastLocation', JSON.stringify({ type: 'file', filename: newName, category: currentFileObj.category || null }));
        localStorage.setItem('lv_lastFile', JSON.stringify({ filename: newName, category: currentFileObj.category || null }));
      } catch(e) {}

      await loadFiles(dirHandle, shortcutsUpdated ? nextShortcuts : undefined);
      showToast(lang === 'en' ? `✓ Renamed to 「${nextFileObj.title}」` : `✓ タイトルを「${nextFileObj.title}」に変更しました`, 'success');
    } catch(e:any) {
      console.error('Rename failed:', e);
      showToast(lang === 'en' ? `Rename failed: ${e.message}` : `ファイル名変更エラー: ${e.message}`, 'warn');
    }
  };

  const renameFolder = async (oldCategoryPath: string, folderHandle?: any, explicitNewName?: string): Promise<boolean> => {
    const oldParts = oldCategoryPath.split('/');
    const oldShortName = oldParts[oldParts.length - 1];
    const parentPath = oldParts.length > 1 ? oldParts.slice(0, -1).join('/') : null;

    const newShortNameRaw = explicitNewName !== undefined 
      ? explicitNewName 
      : prompt(`${t.main.renameFolderPrompt || 'フォルダー名を変更:'} ${oldShortName}\n\n${t.main.renamePrompt || '新しい名前を入力してください:'}`, oldShortName);
    if (!newShortNameRaw || newShortNameRaw.trim() === '' || newShortNameRaw.trim() === oldShortName) return false;
    const newShortName = newShortNameRaw.trim();
    const newCategoryPath = parentPath ? `${parentPath}/${newShortName}` : newShortName;

    // ショートカットの移行処理マップ（フォルダー名変更に同期追従）
    const nextShortcuts: Record<string, string[]> = {};
    let shortcutsChanged = false;
    Object.entries(fileShortcutsRef.current).forEach(([key, rawTargets]) => {
      const targets = rawTargets as string[];
      let newKey = key;
      const [catPart, fname] = key.split('::');
      if (catPart === oldCategoryPath) {
        newKey = `${newCategoryPath}::${fname}`;
        shortcutsChanged = true;
      } else if (catPart.startsWith(oldCategoryPath + '/')) {
        const suffix = catPart.slice(oldCategoryPath.length);
        newKey = `${newCategoryPath}${suffix}::${fname}`;
        shortcutsChanged = true;
      }

      const newTargets = targets.map(target => {
        if (target === oldCategoryPath) {
          shortcutsChanged = true;
          return newCategoryPath;
        } else if (target.startsWith(oldCategoryPath + '/')) {
          shortcutsChanged = true;
          return newCategoryPath + target.slice(oldCategoryPath.length);
        }
        return target;
      });

      nextShortcuts[newKey] = newTargets;
    });

    if (shortcutsChanged) {
      localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
      setFileShortcuts(nextShortcuts);
      fileShortcutsRef.current = nextShortcuts;
      await syncShortcutsToDisk(nextShortcuts);
    }

    // カスタム並び順の移行（ファイル並び順 ＆ フォルダー並び順）
    const renameTs = Date.now();
    setCustomFileOrders(prev => {
      const nextOrders: Record<string, string[]> = {};
      Object.entries(prev).forEach(([k, val]) => {
        if (k === oldCategoryPath) {
          nextOrders[newCategoryPath] = val;
        } else if (k.startsWith(oldCategoryPath + '/')) {
          nextOrders[newCategoryPath + k.slice(oldCategoryPath.length)] = val;
        } else {
          nextOrders[k] = val;
        }
      });
      localStorage.setItem('lv_custom_file_orders', JSON.stringify(nextOrders));
      return nextOrders;
    });

    const parentKey = parentPath || '__root__';
    const currentParentSiblings = sortFoldersHierarchically(
      physicalFoldersRef.current.filter(pf => {
        const parts = pf.name.split('/');
        const pfParent = parts.length > 1 ? parts.slice(0, -1).join('/') : null;
        return pfParent === parentPath;
      }),
      sortMode,
      sortDirection,
      customFolderOrdersRef.current
    ).map(pf => pf.name);

    setCustomFolderOrders(prev => {
      const nextOrders: Record<string, string[]> = {};
      Object.entries(prev).forEach(([k, list]) => {
        let newKey = k;
        if (k === oldCategoryPath) {
          newKey = newCategoryPath;
        } else if (k.startsWith(oldCategoryPath + '/')) {
          newKey = newCategoryPath + k.slice(oldCategoryPath.length);
        }
        nextOrders[newKey] = list.map(item => {
          if (item === oldCategoryPath) return newCategoryPath;
          if (item.startsWith(oldCategoryPath + '/')) return newCategoryPath + item.slice(oldCategoryPath.length);
          return item;
        });
      });

      // カスタム順モード中にこの親階層の並び順がまだ保存されていなかった場合は、現在の表示順を保持したままリネーム先を置き換える
      if (sortMode === 'custom' && (!nextOrders[parentKey] || !nextOrders[parentKey].includes(newCategoryPath))) {
        const baseList = nextOrders[parentKey] && nextOrders[parentKey].length > 0
          ? [...nextOrders[parentKey]]
          : currentParentSiblings;
        if (baseList.includes(oldCategoryPath)) {
          nextOrders[parentKey] = baseList.map(item => item === oldCategoryPath ? newCategoryPath : item);
        } else if (currentParentSiblings.includes(oldCategoryPath)) {
          nextOrders[parentKey] = currentParentSiblings.map(item => item === oldCategoryPath ? newCategoryPath : item);
        }
      }

      localStorage.setItem('lv_custom_folder_orders', JSON.stringify(nextOrders));
      return nextOrders;
    });

    const nextRenameMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      fileOrderUpdatedAt: { ...syncMetaRef.current.fileOrderUpdatedAt },
      folderOrderUpdatedAt: { ...syncMetaRef.current.folderOrderUpdatedAt },
      deletedFileOrders: { ...syncMetaRef.current.deletedFileOrders },
      deletedFolderOrders: { ...syncMetaRef.current.deletedFolderOrders }
    };
    Object.keys(customFileOrdersRef.current).forEach(k => {
      nextRenameMeta.fileOrderUpdatedAt[k] = renameTs;
      delete nextRenameMeta.deletedFileOrders[k];
    });
    Object.keys(customFolderOrdersRef.current).forEach(k => {
      nextRenameMeta.folderOrderUpdatedAt[k] = renameTs;
      delete nextRenameMeta.deletedFolderOrders[k];
    });
    syncMetaRef.current = nextRenameMeta;
    saveSyncMetadata(nextRenameMeta);
    scheduleSyncOrdersAndMarksToDisk();

    setCategoryOpenState(prev => {
      let changed = false;
      const nextState: Record<string, boolean> = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (k === `cat:${oldCategoryPath}`) {
          nextState[`cat:${newCategoryPath}`] = v;
          changed = true;
        } else if (k.startsWith(`cat:${oldCategoryPath}/`)) {
          nextState[`cat:${newCategoryPath}${k.slice(`cat:${oldCategoryPath}`.length)}`] = v;
          changed = true;
        } else {
          nextState[k] = v;
        }
      });
      return changed ? nextState : prev;
    });

    // フォールバックモードの場合
    if (isFallbackMode) {
      const updatedFiles = rawFiles.map(f => {
        if (!f.category) return f;
        if (f.category === oldCategoryPath) {
          return { ...f, category: newCategoryPath };
        } else if (f.category.startsWith(oldCategoryPath + '/')) {
          const suffix = f.category.slice(oldCategoryPath.length);
          return { ...f, category: newCategoryPath + suffix };
        }
        return f;
      });
      const updatedFolders = physicalFolders.map(p => {
        if (p.name === oldCategoryPath) {
          return { ...p, name: newCategoryPath };
        } else if (p.name.startsWith(oldCategoryPath + '/')) {
          const suffix = p.name.slice(oldCategoryPath.length);
          return { ...p, name: newCategoryPath + suffix };
        }
        return p;
      });
      setRawFiles(updatedFiles);
      setPhysicalFolders(updatedFolders);
      const merged = buildAllFiles(updatedFiles, nextShortcuts, updatedFolders);
      setAllFiles(merged);
      updateFilter(merged, updatedFolders, searchQueries);
      await saveFallbackData({
        rootFolderName: dirHandle?.name || 'Local Logs',
        pFolders: updatedFolders,
        fileObjs: updatedFiles
      });
      if (explorerCategory === oldCategoryPath) {
        setExplorerCategory(newCategoryPath);
      } else if (explorerCategory && explorerCategory.startsWith(oldCategoryPath + '/')) {
        setExplorerCategory(newCategoryPath + explorerCategory.slice(oldCategoryPath.length));
      }
      migrateFolderVisualSettings(oldCategoryPath, newCategoryPath);
      return true;
    }

    // 通常の File System Access API モード
    try {
      // 1. 親フォルダーのハンドルを取得
      const parentHandle = parentPath ? await getDirectoryHandleByPath(dirHandle, parentPath, false) : dirHandle;
      
      // 2. 元のフォルダーハンドルを取得
      let srcHandle = folderHandle;
      if (!srcHandle) {
        srcHandle = await getDirectoryHandleByPath(dirHandle, oldCategoryPath, false);
      }

      // 3. 親フォルダー内に新しい名前でフォルダーを作成
      const newDirHandle = await parentHandle.getDirectoryHandle(newShortName, { create: true });

      // 4. 再帰的に中身（ファイルおよびサブフォルダー）をコピー（バイナリ・画像安全）
      const copyRecursively = async (src: any, dest: any) => {
        if (!src || !src.values) return;
        for await (const entry of src.values()) {
          if (entry.kind === 'file') {
            const file = await entry.getFile();
            const buffer = await file.arrayBuffer();
            const newFileHandle = await dest.getFileHandle(entry.name, { create: true });
            const writable = await newFileHandle.createWritable();
            await writable.write(buffer);
            await writable.close();
          } else if (entry.kind === 'directory') {
            const newSubDir = await dest.getDirectoryHandle(entry.name, { create: true });
            await copyRecursively(entry, newSubDir);
          }
        }
      };
      await copyRecursively(srcHandle, newDirHandle);

      // 5. 元のフォルダーを親フォルダーから再帰削除
      await parentHandle.removeEntry(oldShortName, { recursive: true });

      // 6. 現在開いているファイルやエクスプローラーの表示位置を更新
      if (currentFileObj && (currentFileObj.category === oldCategoryPath || currentFileObj.category?.startsWith(oldCategoryPath + '/'))) {
        const newCat = currentFileObj.category === oldCategoryPath 
          ? newCategoryPath 
          : newCategoryPath + currentFileObj.category.slice(oldCategoryPath.length);
        setCurrentFileObj({ ...currentFileObj, category: newCat });
      }
      if (explorerCategory === oldCategoryPath) {
        setExplorerCategory(newCategoryPath);
      } else if (explorerCategory && explorerCategory.startsWith(oldCategoryPath + '/')) {
        setExplorerCategory(newCategoryPath + explorerCategory.slice(oldCategoryPath.length));
      }

      migrateFolderVisualSettings(oldCategoryPath, newCategoryPath);
      closeMovePanels();
      await loadFiles(dirHandle, nextShortcuts);
      return true;
    } catch (e: any) {
      alert(`フォルダー名変更に失敗しました: ${e.message}`);
      return false;
    }
  };

  const syncShortcutsToDisk = async (shortcuts: Record<string, string[]>, targetDirHandle?: any) => {
    const dh = targetDirHandle || dirHandle;
    if (!dh || isFallbackMode) return;
    try {
      const fileHandle = await dh.getFileHandle('_shortcuts.json', { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(JSON.stringify(shortcuts, null, 2));
      await writable.close();
    } catch(e) {
      console.warn('Could not sync _shortcuts.json to disk', e);
    }
  };

  const exportShortcutsJson = (): string => {
    return JSON.stringify(fileShortcutsRef.current, null, 2);
  };

  const importShortcuts = async (jsonStr: string): Promise<{ success: boolean; count: number; error?: string }> => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { success: false, count: 0, error: 'JSON形式が不正です（オブジェクト形式である必要があります）' };
      }
      const next = { ...fileShortcutsRef.current, ...parsed };
      localStorage.setItem('lv_file_shortcuts', JSON.stringify(next));
      fileShortcutsRef.current = next;
      setFileShortcuts(next);

      const merged = buildAllFiles(rawFilesRef.current, next, physicalFoldersRef.current);
      setAllFiles(merged);
      updateFilter(merged, physicalFoldersRef.current, searchQueries);

      await syncShortcutsToDisk(next);
      if (isFallbackMode) {
        await saveFallbackData({ fileObjs: rawFilesRef.current, pFolders: physicalFoldersRef.current, rootFolderName: dirHandle?.name || 'Local Logs', shortcuts: next });
      }

      const totalItems = Object.keys(next).length;
      showToast(lang === 'en' ? `✓ Imported shortcuts (${totalItems} items)` : `✓ ショートカット設定を反映しました（全${totalItems}件）`, 'success');
      return { success: true, count: totalItems };
    } catch (err: any) {
      return { success: false, count: 0, error: err.message };
    }
  };

  const syncShortcutsToFolder = async (): Promise<boolean> => {
    if (!dirHandle || isFallbackMode) {
      showToast(lang === 'en' ? 'Folder not opened or in fallback mode' : 'フォルダーが開かれていないかフォールバックモードです', 'warn');
      return false;
    }
    try {
      await syncShortcutsToDisk(fileShortcutsRef.current, dirHandle);
      showToast(lang === 'en' ? '✓ Synced _shortcuts.json to folder' : '✓ フォルダー直下の _shortcuts.json へ書き込み同期しました', 'success');
      return true;
    } catch (e: any) {
      showToast(`同期エラー: ${e.message}`, 'warn');
      return false;
    }
  };

  const exportOrdersAndMarksJson = (): string => {
    const payload = buildSyncPayload(
      customFolderOrdersRef.current,
      customFileOrdersRef.current,
      fileMarksRef.current,
      syncMetaRef.current
    );
    return JSON.stringify(payload, null, 2);
  };

  const importOrdersAndMarks = async (
    jsonStr: string,
    mode: 'merge' | 'overwrite' = 'merge'
  ): Promise<{ success: boolean; folderOrderCount: number; fileOrderCount: number; markCount: number; error?: string }> => {
    const { payload, error } = parseSyncPayload(jsonStr);
    if (!payload) {
      return { success: false, folderOrderCount: 0, fileOrderCount: 0, markCount: 0, error };
    }

    const now = Date.now();
    if (mode === 'overwrite') {
      const nextMeta: SyncMetadata = {
        initialized: true,
        folderOrderUpdatedAt: {},
        fileOrderUpdatedAt: {},
        fileMarkUpdatedAt: {},
        deletedFolderOrders: { ...payload.meta.deletedFolderOrders },
        deletedFileOrders: { ...payload.meta.deletedFileOrders },
        deletedFileMarks: { ...payload.meta.deletedFileMarks }
      };
      Object.keys(payload.customFolderOrders).forEach(k => {
        nextMeta.folderOrderUpdatedAt[k] = now;
      });
      Object.keys(payload.customFileOrders).forEach(k => {
        nextMeta.fileOrderUpdatedAt[k] = now;
      });
      Object.keys(payload.fileMarks).forEach(k => {
        nextMeta.fileMarkUpdatedAt[k] = now;
      });

      persistSyncStateRefs(
        payload.customFolderOrders,
        payload.customFileOrders,
        payload.fileMarks,
        nextMeta
      );
    } else {
      const { merged } = mergeOrdersAndMarks(
        {
          customFolderOrders: customFolderOrdersRef.current,
          customFileOrders: customFileOrdersRef.current,
          fileMarks: fileMarksRef.current,
          meta: syncMetaRef.current
        },
        payload,
        now
      );
      persistSyncStateRefs(
        merged.customFolderOrders,
        merged.customFileOrders,
        merged.fileMarks,
        merged.meta
      );
    }

    updateFilter(allFiles, physicalFoldersRef.current, searchQueries);

    if (dirHandleRef.current && !isFallbackMode) {
      await syncOrdersAndMarksToDiskNow(dirHandleRef.current);
    }

    const folderOrderCount = Object.keys(customFolderOrdersRef.current).length;
    const fileOrderCount = Object.keys(customFileOrdersRef.current).length;
    const markCount = Object.keys(fileMarksRef.current).length;

    showToast(
      lang === 'en'
        ? `✓ Synced orders & marks (${folderOrderCount} folder orders, ${fileOrderCount} file orders, ${markCount} marks)`
        : `✓ 並び順・マークを反映しました（フォルダー順 ${folderOrderCount}件 / ファイル順 ${fileOrderCount}件 / マーク ${markCount}件）`,
      'success'
    );
    return { success: true, folderOrderCount, fileOrderCount, markCount };
  };

  const syncOrdersAndMarksToFolder = async (): Promise<boolean> => {
    if (!dirHandle || isFallbackMode) {
      showToast(lang === 'en' ? 'Folder not opened or in fallback mode' : 'フォルダーが開かれていないかフォールバックモードです', 'warn');
      return false;
    }
    try {
      const now = Date.now();
      const nextMeta: SyncMetadata = {
        ...syncMetaRef.current,
        initialized: true,
        folderOrderUpdatedAt: { ...syncMetaRef.current.folderOrderUpdatedAt },
        fileOrderUpdatedAt: { ...syncMetaRef.current.fileOrderUpdatedAt },
        fileMarkUpdatedAt: { ...syncMetaRef.current.fileMarkUpdatedAt }
      };
      Object.keys(customFolderOrdersRef.current).forEach(k => {
        nextMeta.folderOrderUpdatedAt[k] = now;
      });
      Object.keys(customFileOrdersRef.current).forEach(k => {
        nextMeta.fileOrderUpdatedAt[k] = now;
      });
      Object.keys(fileMarksRef.current).forEach(k => {
        nextMeta.fileMarkUpdatedAt[k] = now;
      });
      syncMetaRef.current = nextMeta;
      saveSyncMetadata(nextMeta);

      const ok = await syncOrdersAndMarksToDiskNow(dirHandle);
      if (ok) {
        showToast(lang === 'en' ? `✓ Synced ${SYNC_FILENAME} to folder` : `✓ フォルダー直下の ${SYNC_FILENAME} へ書き込み同期しました`, 'success');
      } else {
        showToast(lang === 'en' ? `Failed to write ${SYNC_FILENAME}` : `${SYNC_FILENAME} の書き込みに失敗しました`, 'warn');
      }
      return ok;
    } catch (e: any) {
      showToast(`同期エラー: ${e.message}`, 'warn');
      return false;
    }
  };

  const deleteFolder = async (name: string, folderHandle?: any) => {
    const parts = name.split('/');
    const shortName = parts[parts.length - 1];
    const parentPath = parts.length > 1 ? parts.slice(0, -1).join('/') : null;

    // 削除確認メッセージの作成（内部ファイル数集計）
    let count = 0;
    let srcHandle = folderHandle;
    if (!isFallbackMode && dirHandle) {
      try {
        if (!srcHandle) srcHandle = await getDirectoryHandleByPath(dirHandle, name, false);
        if (srcHandle && srcHandle.values) {
          for await (const item of srcHandle.values()) {
            if (item.kind === 'file') count++;
          }
        }
      } catch (e) {}
    } else {
      count = rawFiles.filter(f => f.category === name || (f.category && f.category.startsWith(name + '/'))).length;
    }

    const msg = count > 0 
      ? (lang === 'en' ? `Delete folder 「${shortName}」?\n⚠️ Warning: Contains ${count} files (All contents will be deleted)` : `「${shortName}」フォルダーを削除しますか？\n⚠️ 警告: このフォルダーには ${count} 件のファイルが含まれており、中身もすべて削除されます`)
      : (lang === 'en' ? `Delete folder 「${shortName}」?` : `「${shortName}」フォルダーを削除しますか？`);
    if (!confirm(msg)) return;

    // 削除フォルダーに属するショートカットをクリーンアップ
    const nextShortcuts: Record<string, string[]> = {};
    let shortcutsChanged = false;

    Object.entries(fileShortcutsRef.current).forEach(([key, rawTargets]) => {
      const targets = rawTargets as string[];
      const [catPart] = key.split('::');
      if (catPart === name || catPart.startsWith(name + '/')) {
        shortcutsChanged = true;
        return;
      }
      const filteredTargets = targets.filter(t => t !== name && !t.startsWith(name + '/'));
      if (filteredTargets.length !== targets.length) {
        shortcutsChanged = true;
      }
      if (filteredTargets.length > 0) {
        nextShortcuts[key] = filteredTargets;
      }
    });

    if (shortcutsChanged) {
      localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
      setFileShortcuts(nextShortcuts);
      fileShortcutsRef.current = nextShortcuts;
      await syncShortcutsToDisk(nextShortcuts);
    }

    // カスタム並び順のクリーンアップ（ファイル並び順 ＆ フォルダー並び順）
    const delTs = Date.now();
    const removedFileKeys: string[] = [];
    setCustomFileOrders(prev => {
      const next: Record<string, string[]> = {};
      Object.entries(prev).forEach(([k, val]) => {
        if (k !== name && !k.startsWith(name + '/')) {
          next[k] = val;
        } else {
          removedFileKeys.push(k);
        }
      });
      localStorage.setItem('lv_custom_file_orders', JSON.stringify(next));
      return next;
    });

    const removedFolderKeys: string[] = [];
    const updatedFolderKeys: string[] = [];
    setCustomFolderOrders(prev => {
      const next: Record<string, string[]> = {};
      Object.entries(prev).forEach(([k, list]) => {
        if (k === name || k.startsWith(name + '/')) {
          removedFolderKeys.push(k);
          return;
        }
        const filtered = list.filter(item => item !== name && !item.startsWith(name + '/'));
        if (filtered.length !== list.length) {
          updatedFolderKeys.push(k);
        }
        if (filtered.length > 0) {
          next[k] = filtered;
        } else if (list.length > 0) {
          removedFolderKeys.push(k);
        }
      });
      localStorage.setItem('lv_custom_folder_orders', JSON.stringify(next));
      return next;
    });

    const nextDelMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      fileOrderUpdatedAt: { ...syncMetaRef.current.fileOrderUpdatedAt },
      folderOrderUpdatedAt: { ...syncMetaRef.current.folderOrderUpdatedAt },
      deletedFileOrders: { ...syncMetaRef.current.deletedFileOrders },
      deletedFolderOrders: { ...syncMetaRef.current.deletedFolderOrders }
    };
    removedFileKeys.forEach(k => {
      delete nextDelMeta.fileOrderUpdatedAt[k];
      nextDelMeta.deletedFileOrders[k] = delTs;
    });
    removedFolderKeys.forEach(k => {
      delete nextDelMeta.folderOrderUpdatedAt[k];
      nextDelMeta.deletedFolderOrders[k] = delTs;
    });
    updatedFolderKeys.forEach(k => {
      nextDelMeta.folderOrderUpdatedAt[k] = delTs;
    });
    syncMetaRef.current = nextDelMeta;
    saveSyncMetadata(nextDelMeta);
    scheduleSyncOrdersAndMarksToDisk();

    // 1. フォールバックモードの場合
    if (isFallbackMode) {
      const remainingRaw = rawFiles.filter(f => f.category !== name && !(f.category && f.category.startsWith(name + '/')));
      const remainingFolders = physicalFolders.filter(p => p.name !== name && !p.name.startsWith(name + '/'));
      setRawFiles(remainingRaw);
      setPhysicalFolders(remainingFolders);
      const merged = buildAllFiles(remainingRaw, nextShortcuts, remainingFolders);
      setAllFiles(merged);
      updateFilter(merged, remainingFolders, searchQueries);
      await saveFallbackData({
        rootFolderName: dirHandle?.name || 'Local Logs',
        pFolders: remainingFolders,
        fileObjs: remainingRaw
      });
      if (currentFileObj && (currentFileObj.category === name || currentFileObj.category?.startsWith(name + '/'))) {
        setCurrentFileObj(null);
      }
      if (explorerCategory === name || explorerCategory?.startsWith(name + '/')) {
        setExplorerCategory(parentPath);
      }
      closeMovePanels();
      showToast(lang === 'en' ? `✓ Deleted folder 「${shortName}」` : `✓ フォルダー「${shortName}」を削除しました`, 'info');
      return;
    }

    // 2. 通常の File System Access API モード
    try {
      const parentHandle = parentPath ? await getDirectoryHandleByPath(dirHandle, parentPath, false) : dirHandle;
      if (parentHandle) {
        try {
          await parentHandle.removeEntry(shortName, { recursive: true });
        } catch (removeErr: any) {
          // 実フォルダーがディスク上にまだ無い場合（ショートカットのみの仮想フォルダー等）はNotFoundを許容
          if (removeErr.name !== 'NotFoundError') {
            console.warn('Could not remove physical entry:', removeErr);
          }
        }
      }

      if (currentFileObj && (currentFileObj.category === name || currentFileObj.category?.startsWith(name + '/'))) {
        setCurrentFileObj(null);
      }
      if (explorerCategory === name || explorerCategory?.startsWith(name + '/')) {
        setExplorerCategory(parentPath);
      }
      closeMovePanels();
      await loadFiles(dirHandle, nextShortcuts);
      showToast(lang === 'en' ? `✓ Deleted folder 「${shortName}」` : `✓ フォルダー「${shortName}」を削除しました`, 'info');
    } catch(e: any){ 
      alert(`フォルダー削除に失敗しました: ${e.message}`); 
    }
  };

  const [isMoveFolderModalOpen, setIsMoveFolderModalOpen] = useState(false);
  const [movingFolderPaths, setMovingFolderPaths] = useState<string[]>([]);
  const movingFolderPath = movingFolderPaths[0] || null;

  const openMoveFolderDialog = (folderPaths: string | string[]) => {
    const list = Array.isArray(folderPaths) ? folderPaths : [folderPaths];
    if (list.length === 0) return;
    setMovingFolderPaths(list);
    setIsMoveFolderModalOpen(true);
  };

  const closeMoveFolderDialog = () => {
    setIsMoveFolderModalOpen(false);
    setMovingFolderPaths([]);
  };

  const moveFolder = async (oldCategoryPath: string, newParentPath: string | null, silent: boolean = false): Promise<boolean> => {
    const oldParts = oldCategoryPath.split('/');
    const folderShortName = oldParts[oldParts.length - 1];
    const currentParentPath = oldParts.length > 1 ? oldParts.slice(0, -1).join('/') : null;

    const targetParent = newParentPath ? newParentPath.trim() : null;
    if (targetParent === currentParentPath) {
      if (!silent) showToast(lang === 'en' ? 'Already in this location' : '既にこの場所にあります', 'info');
      return false;
    }
    if (targetParent === oldCategoryPath || (targetParent && targetParent.startsWith(oldCategoryPath + '/'))) {
      if (!silent) alert(lang === 'en' ? 'Cannot move folder into itself or its subfolder.' : '自分自身または自分のサブフォルダー内へは移動できません。');
      return false;
    }

    const newCategoryPath = targetParent ? `${targetParent}/${folderShortName}` : folderShortName;

    // ショートカットの移行処理マップ
    const nextShortcuts: Record<string, string[]> = {};
    let shortcutsChanged = false;
    Object.entries(fileShortcutsRef.current).forEach(([key, rawTargets]) => {
      const targets = rawTargets as string[];
      let newKey = key;
      const [catPart, fname] = key.split('::');
      if (catPart === oldCategoryPath) {
        newKey = `${newCategoryPath}::${fname}`;
        shortcutsChanged = true;
      } else if (catPart.startsWith(oldCategoryPath + '/')) {
        const suffix = catPart.slice(oldCategoryPath.length);
        newKey = `${newCategoryPath}${suffix}::${fname}`;
        shortcutsChanged = true;
      }

      const newTargets = targets.map(target => {
        if (target === oldCategoryPath) {
          shortcutsChanged = true;
          return newCategoryPath;
        } else if (target.startsWith(oldCategoryPath + '/')) {
          shortcutsChanged = true;
          return newCategoryPath + target.slice(oldCategoryPath.length);
        }
        return target;
      });

      nextShortcuts[newKey] = newTargets;
    });

    if (shortcutsChanged) {
      localStorage.setItem('lv_file_shortcuts', JSON.stringify(nextShortcuts));
      setFileShortcuts(nextShortcuts);
      fileShortcutsRef.current = nextShortcuts;
      await syncShortcutsToDisk(nextShortcuts);
    }

    // カスタム並び順の移行（ファイル並び順 ＆ フォルダー並び順）
    const moveTs = Date.now();
    setCustomFileOrders(prev => {
      const nextOrders: Record<string, string[]> = {};
      Object.entries(prev).forEach(([k, val]) => {
        if (k === oldCategoryPath) {
          nextOrders[newCategoryPath] = val;
        } else if (k.startsWith(oldCategoryPath + '/')) {
          nextOrders[newCategoryPath + k.slice(oldCategoryPath.length)] = val;
        } else {
          nextOrders[k] = val;
        }
      });
      localStorage.setItem('lv_custom_file_orders', JSON.stringify(nextOrders));
      return nextOrders;
    });

    setCustomFolderOrders(prev => {
      const oldParentKey = currentParentPath || '__root__';
      const newParentKey = targetParent || '__root__';
      const nextOrders: Record<string, string[]> = {};

      Object.entries(prev).forEach(([k, list]) => {
        let newKey = k;
        if (k === oldCategoryPath) {
          newKey = newCategoryPath;
        } else if (k.startsWith(oldCategoryPath + '/')) {
          newKey = newCategoryPath + k.slice(oldCategoryPath.length);
        }

        const updatedList = list
          .filter(item => !(k === oldParentKey && item === oldCategoryPath))
          .map(item => {
            if (item === oldCategoryPath) return newCategoryPath;
            if (item.startsWith(oldCategoryPath + '/')) return newCategoryPath + item.slice(oldCategoryPath.length);
            return item;
          });
        nextOrders[newKey] = updatedList;
      });

      if (nextOrders[newParentKey] && !nextOrders[newParentKey].includes(newCategoryPath)) {
        nextOrders[newParentKey] = [...nextOrders[newParentKey], newCategoryPath];
      }

      localStorage.setItem('lv_custom_folder_orders', JSON.stringify(nextOrders));
      return nextOrders;
    });

    const nextMoveMeta: SyncMetadata = {
      ...syncMetaRef.current,
      initialized: true,
      fileOrderUpdatedAt: { ...syncMetaRef.current.fileOrderUpdatedAt },
      folderOrderUpdatedAt: { ...syncMetaRef.current.folderOrderUpdatedAt }
    };
    Object.keys(customFileOrdersRef.current).forEach(k => {
      nextMoveMeta.fileOrderUpdatedAt[k] = moveTs;
    });
    Object.keys(customFolderOrdersRef.current).forEach(k => {
      nextMoveMeta.folderOrderUpdatedAt[k] = moveTs;
    });
    syncMetaRef.current = nextMoveMeta;
    saveSyncMetadata(nextMoveMeta);
    scheduleSyncOrdersAndMarksToDisk();

    setCategoryOpenState(prev => {
      let changed = false;
      const nextState: Record<string, boolean> = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (k === `cat:${oldCategoryPath}`) {
          nextState[`cat:${newCategoryPath}`] = v;
          changed = true;
        } else if (k.startsWith(`cat:${oldCategoryPath}/`)) {
          nextState[`cat:${newCategoryPath}${k.slice(`cat:${oldCategoryPath}`.length)}`] = v;
          changed = true;
        } else {
          nextState[k] = v;
        }
      });
      return changed ? nextState : prev;
    });

    // 1. フォールバックモードの場合
    if (isFallbackMode) {
      const updatedFiles = rawFiles.map(f => {
        if (!f.category) return f;
        if (f.category === oldCategoryPath) {
          return { ...f, category: newCategoryPath };
        } else if (f.category.startsWith(oldCategoryPath + '/')) {
          const suffix = f.category.slice(oldCategoryPath.length);
          return { ...f, category: newCategoryPath + suffix };
        }
        return f;
      });
      const updatedFolders = physicalFolders.map(p => {
        if (p.name === oldCategoryPath) {
          return { ...p, name: newCategoryPath };
        } else if (p.name.startsWith(oldCategoryPath + '/')) {
          const suffix = p.name.slice(oldCategoryPath.length);
          return { ...p, name: newCategoryPath + suffix };
        }
        return p;
      });
      setRawFiles(updatedFiles);
      setPhysicalFolders(updatedFolders);
      const merged = buildAllFiles(updatedFiles, nextShortcuts, updatedFolders);
      setAllFiles(merged);
      updateFilter(merged, updatedFolders, searchQueries);
      await saveFallbackData({
        rootFolderName: dirHandle?.name || 'Local Logs',
        pFolders: updatedFolders,
        fileObjs: updatedFiles,
        shortcuts: nextShortcuts
      });
      if (currentFileObj && (currentFileObj.category === oldCategoryPath || currentFileObj.category?.startsWith(oldCategoryPath + '/'))) {
        const newCat = currentFileObj.category === oldCategoryPath 
          ? newCategoryPath 
          : newCategoryPath + currentFileObj.category.slice(oldCategoryPath.length);
        setCurrentFileObj({ ...currentFileObj, category: newCat });
      }
      setExplorerCategory(newCategoryPath);
      migrateFolderVisualSettings(oldCategoryPath, newCategoryPath);
      if (!silent) {
        showToast(lang === 'en' ? `✓ Moved folder 「${folderShortName}」 to 「${targetParent || 'Root'}」` : `✓ フォルダー「${folderShortName}」を「${targetParent || 'ALL DATA (ルート)'}」へ移動しました`, 'success');
      }
      return true;
    }

    // 2. 通常の File System Access API モード
    try {
      const oldParentHandle = currentParentPath ? await getDirectoryHandleByPath(dirHandle, currentParentPath, false) : dirHandle;
      const srcHandle = await getDirectoryHandleByPath(dirHandle, oldCategoryPath, false);

      const newParentHandle = targetParent ? await getDirectoryHandleByPath(dirHandle, targetParent, true) : dirHandle;
      const newDirHandle = await newParentHandle.getDirectoryHandle(folderShortName, { create: true });

      const copyRecursively = async (src: any, dest: any) => {
        if (!src || !src.values) return;
        for await (const entry of src.values()) {
          if (entry.kind === 'file') {
            const file = await entry.getFile();
            const buffer = await file.arrayBuffer();
            const newFileHandle = await dest.getFileHandle(entry.name, { create: true });
            const writable = await newFileHandle.createWritable();
            await writable.write(buffer);
            await writable.close();
          } else if (entry.kind === 'directory') {
            const newSubDir = await dest.getDirectoryHandle(entry.name, { create: true });
            await copyRecursively(entry, newSubDir);
          }
        }
      };
      await copyRecursively(srcHandle, newDirHandle);
      await oldParentHandle.removeEntry(folderShortName, { recursive: true });

      if (currentFileObj && (currentFileObj.category === oldCategoryPath || currentFileObj.category?.startsWith(oldCategoryPath + '/'))) {
        const newCat = currentFileObj.category === oldCategoryPath 
          ? newCategoryPath 
          : newCategoryPath + currentFileObj.category.slice(oldCategoryPath.length);
        setCurrentFileObj({ ...currentFileObj, category: newCat });
      }
      setExplorerCategory(newCategoryPath);

      migrateFolderVisualSettings(oldCategoryPath, newCategoryPath);
      if (!silent) {
        await loadFiles(dirHandle, nextShortcuts);
        showToast(lang === 'en' ? `✓ Moved folder 「${folderShortName}」 to 「${targetParent || 'Root'}」` : `✓ フォルダー「${folderShortName}」を「${targetParent || 'ALL DATA (ルート)'}」へ移動しました`, 'success');
      }
      return true;
    } catch (e: any) {
      if (!silent) alert(`フォルダー移動に失敗しました: ${e.message}`);
      return false;
    }
  };

  const execBulkMoveFolders = async (folderPaths: string[], newParentPath: string | null): Promise<boolean> => {
    if (!folderPaths.length) return false;
    const targetParent = newParentPath ? newParentPath.trim() : null;

    // バリデーション: 移動先フォルダーが選択中のいずれかのフォルダー自身または子孫である場合は不可
    for (const fp of folderPaths) {
      if (targetParent === fp || (targetParent && targetParent.startsWith(fp + '/'))) {
        alert(lang === 'en' 
          ? `Cannot move into 「${fp}」 (cannot move folder into itself or its subfolder).` 
          : `「${fp}」の配下へは移動できません（選択したフォルダー自身またはそのサブフォルダーです）。`);
        return false;
      }
    }

    let successCount = 0;
    for (const fp of folderPaths) {
      const ok = await moveFolder(fp, targetParent, true);
      if (ok) successCount++;
    }

    if (successCount > 0) {
      if (!isFallbackMode && dirHandle) {
        await loadFiles(dirHandle);
      }
      showToast(
        lang === 'en' 
          ? `✓ Moved ${successCount} folder(s) to 「${targetParent || 'Root'}」` 
          : `✓ ${successCount}件のフォルダーを「${targetParent || 'ALL DATA (ルート)'}」へ一括移動しました`, 
        'success'
      );
      return true;
    }
    return false;
  };

  const execBulkDeleteFolders = async (folderPaths: string[]) => {
    if (!folderPaths.length) return;
    const msg = lang === 'en'
      ? `Delete ${folderPaths.length} selected folder(s)?\n⚠️ Warning: All files in these folders will be deleted.`
      : `選択した ${folderPaths.length} 件のフォルダーを削除しますか？\n⚠️ 警告: フォルダー内に含まれるすべてのファイルも削除されます。`;
    if (!confirm(msg)) return;

    for (const fp of folderPaths) {
      const found = physicalFolders.find(p => p.name === fp);
      await deleteFolder(fp, found?.handle);
    }
  };

  const createNewFolder = async (parentFolderHandle?: any, parentPath?: string | null, explicitFolderName?: string): Promise<boolean> => {
    let folderName = explicitFolderName;
    if (!folderName) {
      const promptMsg = parentPath 
        ? `【${parentPath}】${lang === 'en' ? ' - Subfolder name:' : ' の中に作成する新しいフォルダー名:'}`
        : (t.main.newFolderPrompt || "新しいフォルダー名:");
      folderName = prompt(promptMsg) || undefined;
    }
    if (!folderName || !folderName.trim()) return false;
    const trimmed = folderName.trim();
    const targetParent = parentPath && parentPath.trim() ? parentPath.trim() : null;
    const fullPath = targetParent ? `${targetParent}/${trimmed}` : trimmed;

    // フォールバックモードの場合
    if (isFallbackMode) {
      if (physicalFolders.some(p => p.name === fullPath)) {
        showToast(lang === 'en' ? 'Folder already exists' : '同じフォルダーが既に存在します', 'warn');
        return false;
      }
      if (targetParent) {
        prependSubcategoryOrder(targetParent, fullPath);
      }
      const updatedFolders = [...physicalFolders, { name: fullPath, handle: null }];
      setPhysicalFolders(updatedFolders);
      const merged = buildAllFiles(rawFiles, fileShortcutsRef.current, updatedFolders);
      setAllFiles(merged);
      updateFilter(merged, updatedFolders, searchQueries);
      await saveFallbackData({
        rootFolderName: dirHandle?.name || 'Local Logs',
        pFolders: updatedFolders,
        fileObjs: rawFiles,
        shortcuts: fileShortcutsRef.current
      });
      openExplorer(fullPath);
      showToast(lang === 'en' ? `✓ Created folder 「${trimmed}」` : `✓ フォルダー「${trimmed}」を作成しました`, 'success');
      return true;
    }

    try {
      const alreadyExists = physicalFoldersRef.current.some(p => p.name === fullPath);
      if (targetParent) {
        const parentHandle = await getDirectoryHandleByPath(dirHandle, targetParent, true);
        await parentHandle.getDirectoryHandle(trimmed, { create: true });
        if (!alreadyExists) {
          prependSubcategoryOrder(targetParent, fullPath);
        }
      } else {
        await dirHandle.getDirectoryHandle(trimmed, { create: true });
      }
      await loadFiles(dirHandle);
      openExplorer(fullPath);
      showToast(lang === 'en' ? `✓ Created folder 「${trimmed}」` : `✓ フォルダー「${trimmed}」を作成しました`, 'success');
      return true;
    } catch (e: any) {
      alert(e.message);
      return false;
    }
  };

  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [newFolderInitialParentPath, setNewFolderInitialParentPath] = useState<string | null>(null);

  const openNewFolderDialog = (initialParentPath?: string | null) => {
    setNewFolderInitialParentPath(initialParentPath !== undefined ? initialParentPath : (explorerCategory || null));
    setIsNewFolderModalOpen(true);
  };

  const closeNewFolderDialog = () => {
    setIsNewFolderModalOpen(false);
  };

  const [isNewFileModalOpen, setIsNewFileModalOpen] = useState(false);
  const [newFileInitialCategory, setNewFileInitialCategory] = useState<string | null>(null);

  const openNewFileDialog = (initialCategory?: string | null) => {
    setNewFileInitialCategory(initialCategory !== undefined ? initialCategory : (explorerCategory || null));
    setIsNewFileModalOpen(true);
  };

  const closeNewFileDialog = () => {
    setIsNewFileModalOpen(false);
  };

  const createAndOpenFile = async (fileNameInput: string, targetCategory: string | null) => {
    let raw = fileNameInput.trim();
    if (!raw) return;

    // 拡張子の判定（未指定なら既存ファイルと同じ標準の .txt、明示的に .md が入力された場合のみ .md）
    let ext = '.txt';
    if (raw.endsWith('.md')) {
      ext = '';
    } else if (raw.endsWith('.txt')) {
      ext = '';
    }

    // カオルさまの時系列フォーマット: 現在日時プリフィックス（YYYYMMDD_HHMM_）
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const datePrefix = `${yyyy}${mm}${dd}_${hh}${min}_`;

    let finalFilename = raw + ext;
    // すでに日時プリフィックスが入っていない場合は自動付与（例: 0001 -> 20261006_2215_0001.txt）
    if (!/^\d{4}-?\d{2}-?\d{2}_\d{2}-?\d{2}\.?_/.test(finalFilename)) {
      finalFilename = datePrefix + finalFilename;
    }

    const p = parseFilename(finalFilename);
    const dateStr = p.date || `${yyyy}-${mm}-${dd}`;
    const timeStr = p.time || `${hh}:${min}`;

    // レジューム復元先をあらかじめ新ファイルにセット（loadFilesの復元で別ファイルに上書きされないようにする）
    try {
      localStorage.setItem('lv_lastLocation', JSON.stringify({ type: 'file', filename: finalFilename, category: targetCategory || null }));
      localStorage.setItem('lv_lastFile', JSON.stringify({ filename: finalFilename, category: targetCategory || null }));
    } catch(e) {}

    let fh: any = null;
    let targetDirHandle: any = null;

    if (!isFallbackMode && dirHandle) {
      try {
        targetDirHandle = targetCategory 
          ? await getDirectoryHandleByPath(dirHandle, targetCategory, true)
          : dirHandle;

        fh = await targetDirHandle.getFileHandle(finalFilename, { create: true });
        const w = await fh.createWritable();
        await w.write("");
        await w.close();
      } catch (e: any) {
        alert(e.message);
        return;
      }
    }

    const newFileObj: FileObj = {
      filename: finalFilename,
      handle: fh,
      category: targetCategory || null,
      folderHandle: targetCategory ? targetDirHandle : null,
      date: dateStr,
      time: timeStr,
      title: p.title || finalFilename.replace(/\.[^.]+$/, ''),
      dateSource: 'filename',
      content: ''
    };

    if (isFallbackMode) {
      const nextRaw = [newFileObj, ...rawFiles];
      setRawFiles(nextRaw);
      const merged = buildAllFiles(nextRaw, fileShortcuts, physicalFolders);
      setAllFiles(merged);
      updateFilter(merged, physicalFolders, searchQueries);
      await saveFallbackData({ fileObjs: nextRaw, pFolders: physicalFolders, rootFolderName: dirHandle?.name || 'Selected Folder' });
    } else if (dirHandle) {
      await loadFiles(dirHandle);
    }

    // モーダルを閉じ、作成したファイルを選択して直ちに編集モードを開始！
    setIsNewFileModalOpen(false);
    await selectFile(newFileObj, false, true);
    setIsEditing(true);

    // loadFiles の並行処理や画面再描画による上書きを防ぐため、確実に編集モードを維持
    setTimeout(() => {
      setIsEditing(true);
    }, 40);
    setTimeout(() => {
      setIsEditing(true);
    }, 150);

    showToast(lang === 'en' ? `Created: ${finalFilename}` : `ファイルを作成しました: ${finalFilename}`, 'success');
  };

  const createNewFile = async (folderHandle?: any) => {
    openNewFileDialog(explorerCategory || null);
  };

  const importExistingFiles = async (targetFolderHandle: any, targetCategory?: string) => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.accept = '.txt,.md,.markdown,.log,.json,.csv,.text,text/*';
      
      input.onchange = async () => {
        if (!input.files || input.files.length === 0) return;
        const files = Array.from(input.files);
        
        if (dirHandle && targetFolderHandle) {
          for (const file of files) {
            try {
              const fileContent = await file.text();
              const fh = await targetFolderHandle.getFileHandle(file.name, { create: true });
              const w = await fh.createWritable();
              await w.write(fileContent);
              await w.close();
            } catch (err: any) {
              console.error(`Error saving ${file.name}:`, err);
            }
          }
          await loadFiles(dirHandle);
        } else if (isFallbackMode) {
          const newLoadedFiles: any[] = [];
          for (const file of files) {
            const content = await file.text();
            const ext = file.name.split('.').pop() || 'txt';
            newLoadedFiles.push({
              fileHandle: null,
              filename: file.name,
              category: targetCategory || '',
              content: content,
              title: file.name.replace(/\.[^/.]+$/, ''),
              digest: content.slice(0, 160).replace(/[#*`\n\r]/g, ' ').trim(),
              charCount: content.length,
              lineCount: content.split('\n').length,
              lastModified: file.lastModified,
              fileSize: file.size,
              extension: ext
            });
          }
          setAllFiles(prev => [...prev, ...newLoadedFiles]);
        }
      };
      
      input.click();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const currentFileIndex = useMemo(() => {
    if (!currentFileObj) return -1;
    return allFiles.findIndex(f =>
      f.filename === currentFileObj.filename && f.category === currentFileObj.category
    );
  }, [allFiles, currentFileObj]);
  const hasPrevFile = currentFileIndex > 0;
  const hasNextFile = currentFileIndex >= 0 && currentFileIndex < allFiles.length - 1;

  const goToPrevFile = () => {
    if (currentFileIndex > 0) {
      selectFile(allFiles[currentFileIndex - 1]);
    }
  };

  const goToNextFile = () => {
    if (currentFileIndex >= 0 && currentFileIndex < allFiles.length - 1) {
      selectFile(allFiles[currentFileIndex + 1]);
    }
  };

  window.__draggedFiles = isSelectMode ? Array.from(selectedFileMap.values()) : (currentFileObj ? [currentFileObj] : null);

  const sortedPhysicalFoldersForDisplay = useMemo(() => {
    const base = physicalFolders.length > 0 ? physicalFolders : allCategories;
    return sortFoldersHierarchically(base, sortMode, sortDirection, customFolderOrders);
  }, [physicalFolders, allCategories, sortMode, sortDirection, customFolderOrders]);

  const folderDisplayNames = useMemo(
    () => computeFolderDisplayNames(sortedPhysicalFoldersForDisplay),
    [sortedPhysicalFoldersForDisplay]
  );

  return (
    <AppContext.Provider value={{
      dirHandle, isFallbackMode, allFiles, allCategories, physicalFolders, searchQueries,
      currentFileObj, currentContent, isEditing, selectedFiles, selectedFileMap, isSelectMode,
      settingsOpen, isHighlightOff, categoryOpenState, movePanelState, loading, refreshing,
      sortMode, sortDirection, setSortMode, setSortDirection,
      customFileOrders, saveFolderCustomOrder, resetFolderCustomOrder,
      customFolderOrders, saveFolderCustomFolderOrder, resetFolderCustomFolderOrder,
      moveFolderOrder, folderDisplayNames,
      viewMode, setViewMode, explorerCategory, setExplorerCategory, openExplorer,
      canGoBack, canGoForward, goBack, goForward, goBackExplorer, goForwardExplorer,
      openFolder, reopenFolder, refreshFolder, setSearchQuery, clearSearch, removeSearchQuery,
      selectFile, toggleEdit, saveFile, toggleSelectMode, toggleFileSelection, selectFileRange, selectAllFiles, deselectAllFiles, clearFileSelection, toggleHighlight,
      toggleSettings, setCategoryOpen, expandAllGroups, collapseAllGroups,
      openMovePanel, closeMovePanels, setMovePanelMode, execBulkMove, moveToNewFolder,
      createShortcut, removeShortcut, execBulkShortcut, duplicateFile, execBulkDuplicate, fileShortcuts,
      exportShortcutsJson, importShortcuts, syncShortcutsToFolder,
      toast, showToast,
      bulkDeleteFiles, deleteCurrentFile,
      renameCurrentFile, renameFolder, deleteFolder, moveFolder, isMoveFolderModalOpen, movingFolderPath, movingFolderPaths, openMoveFolderDialog, closeMoveFolderDialog, execBulkMoveFolders, execBulkDeleteFolders, createNewFolder, createNewFile, importExistingFiles, lang, setLang, t, speakerModeEnabled, setSpeakerMode,
      isNewFolderModalOpen, newFolderInitialParentPath, openNewFolderDialog, closeNewFolderDialog,
      isNewFileModalOpen, newFileInitialCategory, openNewFileDialog, closeNewFileDialog, createAndOpenFile,
      ttsSettings, updateTtsSettings, resetTtsVoiceSettings, voiceRates, voicePitches, voiceVolumes, voices, writingMode, setWritingMode,
      currentTheme, setTheme, cycleTheme,
      paperMode, paperColor, setPaperColor, setPaperMode, togglePaperMode, loadPaperForTheme,
      mainBgWhite, setMainBgWhite, toggleMainBgWhite,
      sidebarPosition, setSidebarPosition, toggleSidebarPosition,
      fileMarks, setFileMark, setBulkFileMarks,
      exportOrdersAndMarksJson, importOrdersAndMarks, syncOrdersAndMarksToFolder,
      markColors, setMarkColor, resetMarkColors, setAllMarkColorsMono, hasPrevFile, hasNextFile, goToPrevFile, goToNextFile,
      isResuming, pendingResumeHandle, resumeSavedFolder,
      isBackgroundLoading, backgroundProgress,
      showThumbnails, setShowThumbnails, toggleShowThumbnails,
      showImageFiles, setShowImageFiles, toggleShowImageFiles
    }}>
      {children}
    </AppContext.Provider>
  );
};
