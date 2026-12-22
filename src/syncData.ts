export const SYNC_FILENAME = '_logviewer_sync.json';
export const SYNC_META_STORAGE_KEY = 'lv_sync_meta';

export interface SyncTimestampMaps {
  folderOrderUpdatedAt: Record<string, number>;
  fileOrderUpdatedAt: Record<string, number>;
  fileMarkUpdatedAt: Record<string, number>;
  deletedFolderOrders: Record<string, number>;
  deletedFileOrders: Record<string, number>;
  deletedFileMarks: Record<string, number>;
}

export interface SyncMetadata extends SyncTimestampMaps {
  initialized: boolean;
}

export interface LogViewerSyncPayload {
  version: 1;
  updatedAt: number;
  customFolderOrders: Record<string, string[]>;
  customFileOrders: Record<string, string[]>;
  fileMarks: Record<string, string>;
  meta: SyncTimestampMaps;
}

export interface LocalSyncState {
  customFolderOrders: Record<string, string[]>;
  customFileOrders: Record<string, string[]>;
  fileMarks: Record<string, string>;
  meta: SyncMetadata;
}

export const createEmptySyncTimestampMaps = (): SyncTimestampMaps => ({
  folderOrderUpdatedAt: {},
  fileOrderUpdatedAt: {},
  fileMarkUpdatedAt: {},
  deletedFolderOrders: {},
  deletedFileOrders: {},
  deletedFileMarks: {}
});

export const createEmptySyncMetadata = (): SyncMetadata => ({
  initialized: false,
  ...createEmptySyncTimestampMaps()
});

const sanitizeNumberMap = (raw: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[k] = v;
    }
  });
  return out;
};

export const sanitizeOrderMap = (raw: unknown): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => {
    if (Array.isArray(v)) {
      const cleaned = v.filter((item): item is string => typeof item === 'string' && item.length > 0);
      if (cleaned.length > 0) {
        out[k] = cleaned;
      }
    }
  });
  return out;
};

export const sanitizeMarksMap = (raw: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => {
    if (typeof v === 'string' && v.trim().length > 0) {
      out[k] = v.trim();
    }
  });
  return out;
};

export const loadSyncMetadata = (): SyncMetadata => {
  try {
    const raw = localStorage.getItem(SYNC_META_STORAGE_KEY);
    if (!raw) return createEmptySyncMetadata();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptySyncMetadata();
    }
    return {
      initialized: Boolean(parsed.initialized),
      folderOrderUpdatedAt: sanitizeNumberMap(parsed.folderOrderUpdatedAt),
      fileOrderUpdatedAt: sanitizeNumberMap(parsed.fileOrderUpdatedAt),
      fileMarkUpdatedAt: sanitizeNumberMap(parsed.fileMarkUpdatedAt),
      deletedFolderOrders: sanitizeNumberMap(parsed.deletedFolderOrders),
      deletedFileOrders: sanitizeNumberMap(parsed.deletedFileOrders),
      deletedFileMarks: sanitizeNumberMap(parsed.deletedFileMarks)
    };
  } catch {
    return createEmptySyncMetadata();
  }
};

export const saveSyncMetadata = (meta: SyncMetadata): void => {
  try {
    localStorage.setItem(SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
};

export const buildSyncPayload = (
  customFolderOrders: Record<string, string[]>,
  customFileOrders: Record<string, string[]>,
  fileMarks: Record<string, string>,
  meta: SyncMetadata,
  now: number = Date.now()
): LogViewerSyncPayload => {
  const cleanFolderOrders = sanitizeOrderMap(customFolderOrders);
  const cleanFileOrders = sanitizeOrderMap(customFileOrders);
  const cleanMarks = sanitizeMarksMap(fileMarks);

  const folderOrderUpdatedAt: Record<string, number> = {};
  Object.keys(cleanFolderOrders).forEach(k => {
    folderOrderUpdatedAt[k] = meta.folderOrderUpdatedAt[k] || now;
  });

  const fileOrderUpdatedAt: Record<string, number> = {};
  Object.keys(cleanFileOrders).forEach(k => {
    fileOrderUpdatedAt[k] = meta.fileOrderUpdatedAt[k] || now;
  });

  const fileMarkUpdatedAt: Record<string, number> = {};
  Object.keys(cleanMarks).forEach(k => {
    fileMarkUpdatedAt[k] = meta.fileMarkUpdatedAt[k] || now;
  });

  return {
    version: 1,
    updatedAt: now,
    customFolderOrders: cleanFolderOrders,
    customFileOrders: cleanFileOrders,
    fileMarks: cleanMarks,
    meta: {
      folderOrderUpdatedAt,
      fileOrderUpdatedAt,
      fileMarkUpdatedAt,
      deletedFolderOrders: { ...meta.deletedFolderOrders },
      deletedFileOrders: { ...meta.deletedFileOrders },
      deletedFileMarks: { ...meta.deletedFileMarks }
    }
  };
};

export const parseSyncPayload = (
  jsonStr: string,
  fallbackNow: number = Date.now()
): { payload: LogViewerSyncPayload | null; error?: string } => {
  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { payload: null, error: 'JSON形式が不正です（オブジェクト形式である必要があります）' };
    }

    const hasExpectedKey =
      'customFolderOrders' in parsed ||
      'customFileOrders' in parsed ||
      'fileMarks' in parsed;

    if (!hasExpectedKey) {
      return {
        payload: null,
        error: '並び順・マークデータ（customFolderOrders / customFileOrders / fileMarks）が見つかりません'
      };
    }

    const customFolderOrders = sanitizeOrderMap(parsed.customFolderOrders);
    const customFileOrders = sanitizeOrderMap(parsed.customFileOrders);
    const fileMarks = sanitizeMarksMap(parsed.fileMarks);

    const rawMeta = parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {};
    const parsedFolderUpd = sanitizeNumberMap(rawMeta.folderOrderUpdatedAt);
    const parsedFileUpd = sanitizeNumberMap(rawMeta.fileOrderUpdatedAt);
    const parsedMarkUpd = sanitizeNumberMap(rawMeta.fileMarkUpdatedAt);

    const folderOrderUpdatedAt: Record<string, number> = {};
    Object.keys(customFolderOrders).forEach(k => {
      folderOrderUpdatedAt[k] = parsedFolderUpd[k] || (typeof parsed.updatedAt === 'number' && parsed.updatedAt > 0 ? parsed.updatedAt : fallbackNow);
    });

    const fileOrderUpdatedAt: Record<string, number> = {};
    Object.keys(customFileOrders).forEach(k => {
      fileOrderUpdatedAt[k] = parsedFileUpd[k] || (typeof parsed.updatedAt === 'number' && parsed.updatedAt > 0 ? parsed.updatedAt : fallbackNow);
    });

    const fileMarkUpdatedAt: Record<string, number> = {};
    Object.keys(fileMarks).forEach(k => {
      fileMarkUpdatedAt[k] = parsedMarkUpd[k] || (typeof parsed.updatedAt === 'number' && parsed.updatedAt > 0 ? parsed.updatedAt : fallbackNow);
    });

    return {
      payload: {
        version: 1,
        updatedAt: typeof parsed.updatedAt === 'number' && parsed.updatedAt > 0 ? parsed.updatedAt : fallbackNow,
        customFolderOrders,
        customFileOrders,
        fileMarks,
        meta: {
          folderOrderUpdatedAt,
          fileOrderUpdatedAt,
          fileMarkUpdatedAt,
          deletedFolderOrders: sanitizeNumberMap(rawMeta.deletedFolderOrders),
          deletedFileOrders: sanitizeNumberMap(rawMeta.deletedFileOrders),
          deletedFileMarks: sanitizeNumberMap(rawMeta.deletedFileMarks)
        }
      }
    };
  } catch (err: any) {
    return { payload: null, error: err?.message || 'JSONの解析に失敗しました' };
  }
};

const arraysEqual = (a: string[], b: string[]): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
};

/**
 * 双方向「上乗せ（Overlay）」マージ:
 * - 片方にしか存在しない並び順やマークは、相手側へ上乗せして保持する
 * - 既に同期済み後の意図的な削除・リセットはタイムスタンプで優先反映する
 * - 双方に異なる値がある場合は更新日時が新しい方を採用（同値・未記録の初回競合時はディスク側を基準）
 */
export const mergeOrdersAndMarks = (
  local: LocalSyncState,
  disk: LogViewerSyncPayload | null,
  now: number = Date.now()
): {
  merged: LocalSyncState;
  payload: LogViewerSyncPayload;
  diskNeedsWrite: boolean;
} => {
  const localFolderOrders = sanitizeOrderMap(local.customFolderOrders);
  const localFileOrders = sanitizeOrderMap(local.customFileOrders);
  const localMarks = sanitizeMarksMap(local.fileMarks);
  const localMeta = local.meta;

  if (!disk) {
    const nextMeta: SyncMetadata = {
      initialized: true,
      folderOrderUpdatedAt: { ...localMeta.folderOrderUpdatedAt },
      fileOrderUpdatedAt: { ...localMeta.fileOrderUpdatedAt },
      fileMarkUpdatedAt: { ...localMeta.fileMarkUpdatedAt },
      deletedFolderOrders: { ...localMeta.deletedFolderOrders },
      deletedFileOrders: { ...localMeta.deletedFileOrders },
      deletedFileMarks: { ...localMeta.deletedFileMarks }
    };
    Object.keys(localFolderOrders).forEach(k => {
      if (!nextMeta.folderOrderUpdatedAt[k]) nextMeta.folderOrderUpdatedAt[k] = now;
    });
    Object.keys(localFileOrders).forEach(k => {
      if (!nextMeta.fileOrderUpdatedAt[k]) nextMeta.fileOrderUpdatedAt[k] = now;
    });
    Object.keys(localMarks).forEach(k => {
      if (!nextMeta.fileMarkUpdatedAt[k]) nextMeta.fileMarkUpdatedAt[k] = now;
    });

    const payload = buildSyncPayload(localFolderOrders, localFileOrders, localMarks, nextMeta, now);
    return {
      merged: {
        customFolderOrders: localFolderOrders,
        customFileOrders: localFileOrders,
        fileMarks: localMarks,
        meta: nextMeta
      },
      payload,
      diskNeedsWrite: true
    };
  }

  const mergeOrderCollection = (
    lMap: Record<string, string[]>,
    dMap: Record<string, string[]>,
    lUpdMap: Record<string, number>,
    dUpdMap: Record<string, number>,
    lDelMap: Record<string, number>,
    dDelMap: Record<string, number>
  ) => {
    const out: Record<string, string[]> = {};
    const outUpd: Record<string, number> = {};
    const outDel: Record<string, number> = {};

    const keys = new Set([
      ...Object.keys(lMap),
      ...Object.keys(dMap),
      ...Object.keys(lDelMap),
      ...Object.keys(dDelMap)
    ]);

    keys.forEach(k => {
      const lVal = lMap[k];
      const dVal = dMap[k];
      const lUpd = lUpdMap[k] || 0;
      const dUpd = dUpdMap[k] || 0;
      const lDel = lDelMap[k] || 0;
      const dDel = dDelMap[k] || 0;

      if (lVal && dVal) {
        if (arraysEqual(lVal, dVal)) {
          out[k] = lVal;
          outUpd[k] = Math.max(lUpd, dUpd) || now;
        } else if (lUpd > dUpd) {
          out[k] = lVal;
          outUpd[k] = lUpd;
        } else {
          out[k] = dVal;
          outUpd[k] = dUpd || now;
        }
      } else if (lVal && !dVal) {
        if (dDel > lUpd && (localMeta.initialized || lUpd > 0)) {
          outDel[k] = dDel;
        } else {
          // ディスク側に無いものは上乗せ
          out[k] = lVal;
          outUpd[k] = lUpd || now;
        }
      } else if (!lVal && dVal) {
        if (lDel > dUpd && dUpd > 0) {
          outDel[k] = lDel;
        } else {
          // ローカル側に無いものはディスクから上乗せ
          out[k] = dVal;
          outUpd[k] = dUpd || now;
        }
      } else {
        const maxDel = Math.max(lDel, dDel);
        if (maxDel > 0) outDel[k] = maxDel;
      }
    });

    return { out, outUpd, outDel };
  };

  const mergedFolders = mergeOrderCollection(
    localFolderOrders,
    disk.customFolderOrders,
    localMeta.folderOrderUpdatedAt,
    disk.meta.folderOrderUpdatedAt,
    localMeta.deletedFolderOrders,
    disk.meta.deletedFolderOrders
  );

  const mergedFiles = mergeOrderCollection(
    localFileOrders,
    disk.customFileOrders,
    localMeta.fileOrderUpdatedAt,
    disk.meta.fileOrderUpdatedAt,
    localMeta.deletedFileOrders,
    disk.meta.deletedFileOrders
  );

  const outMarks: Record<string, string> = {};
  const outMarksUpd: Record<string, number> = {};
  const outMarksDel: Record<string, number> = {};

  const markKeys = new Set([
    ...Object.keys(localMarks),
    ...Object.keys(disk.fileMarks),
    ...Object.keys(localMeta.deletedFileMarks),
    ...Object.keys(disk.meta.deletedFileMarks)
  ]);

  markKeys.forEach(k => {
    const lVal = localMarks[k];
    const dVal = disk.fileMarks[k];
    const lUpd = localMeta.fileMarkUpdatedAt[k] || 0;
    const dUpd = disk.meta.fileMarkUpdatedAt[k] || 0;
    const lDel = localMeta.deletedFileMarks[k] || 0;
    const dDel = disk.meta.deletedFileMarks[k] || 0;

    if (lVal && dVal) {
      if (lVal === dVal) {
        outMarks[k] = lVal;
        outMarksUpd[k] = Math.max(lUpd, dUpd) || now;
      } else if (lUpd > dUpd) {
        outMarks[k] = lVal;
        outMarksUpd[k] = lUpd;
      } else {
        outMarks[k] = dVal;
        outMarksUpd[k] = dUpd || now;
      }
    } else if (lVal && !dVal) {
      if (dDel > lUpd && (localMeta.initialized || lUpd > 0)) {
        outMarksDel[k] = dDel;
      } else {
        // ディスク側に無いマークは上乗せ
        outMarks[k] = lVal;
        outMarksUpd[k] = lUpd || now;
      }
    } else if (!lVal && dVal) {
      if (lDel > dUpd && dUpd > 0) {
        outMarksDel[k] = lDel;
      } else {
        // ローカル側に無いマークはディスクから上乗せ
        outMarks[k] = dVal;
        outMarksUpd[k] = dUpd || now;
      }
    } else {
      const maxDel = Math.max(lDel, dDel);
      if (maxDel > 0) outMarksDel[k] = maxDel;
    }
  });

  const nextMeta: SyncMetadata = {
    initialized: true,
    folderOrderUpdatedAt: mergedFolders.outUpd,
    fileOrderUpdatedAt: mergedFiles.outUpd,
    fileMarkUpdatedAt: outMarksUpd,
    deletedFolderOrders: mergedFolders.outDel,
    deletedFileOrders: mergedFiles.outDel,
    deletedFileMarks: outMarksDel
  };

  const payload = buildSyncPayload(
    mergedFolders.out,
    mergedFiles.out,
    outMarks,
    nextMeta,
    now
  );

  const canonicalSnapshot = (p: LogViewerSyncPayload) =>
    JSON.stringify({
      customFolderOrders: p.customFolderOrders,
      customFileOrders: p.customFileOrders,
      fileMarks: p.fileMarks,
      meta: p.meta
    });

  const diskNeedsWrite = canonicalSnapshot(disk) !== canonicalSnapshot(payload);

  return {
    merged: {
      customFolderOrders: mergedFolders.out,
      customFileOrders: mergedFiles.out,
      fileMarks: outMarks,
      meta: nextMeta
    },
    payload,
    diskNeedsWrite
  };
};
