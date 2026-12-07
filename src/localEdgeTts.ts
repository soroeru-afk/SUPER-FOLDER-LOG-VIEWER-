export const LOCAL_EDGE_TTS_BASE_URL = 'http://127.0.0.1:5055';

export type LocalEdgeVoiceId = 'ja-JP-NanamiNeural' | 'ja-JP-KeitaNeural';

export const LOCAL_NANAMI_URI = 'local-edge-tts:ja-JP-NanamiNeural';
export const LOCAL_KEITA_URI = 'local-edge-tts:ja-JP-KeitaNeural';

export interface TtsVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  isLocalEdge: boolean;
  localEdgeVoice?: LocalEdgeVoiceId;
  nativeVoice?: SpeechSynthesisVoice;
}

export const LOCAL_EDGE_VOICE_OPTIONS: TtsVoiceOption[] = [
  {
    voiceURI: LOCAL_NANAMI_URI,
    name: '★ [ローカル] Microsoft Nanami (七海 / Chrome対応)',
    lang: 'ja-JP',
    isLocalEdge: true,
    localEdgeVoice: 'ja-JP-NanamiNeural'
  },
  {
    voiceURI: LOCAL_KEITA_URI,
    name: '★ [ローカル] Microsoft Keita (啓太 / Chrome対応)',
    lang: 'ja-JP',
    isLocalEdge: true,
    localEdgeVoice: 'ja-JP-KeitaNeural'
  }
];

export function formatEdgeTtsRate(speed: number): string {
  const pct = Math.max(-50, Math.min(100, Math.round((speed - 1.0) * 100)));
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export function formatEdgeTtsPitch(pitch: number): string {
  const hz = Math.max(-40, Math.min(40, Math.round((pitch - 1.0) * 40)));
  return hz >= 0 ? `+${hz}Hz` : `${hz}Hz`;
}

export async function checkLocalEdgeTtsHealth(): Promise<{
  ok: boolean;
  port?: number;
  voices?: string[];
  error?: string;
}> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${LOCAL_EDGE_TTS_BASE_URL}/health`, {
      method: 'GET',
      mode: 'cors',
      signal: controller.signal
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return {
      ok: Boolean(data?.ok),
      port: typeof data?.port === 'number' ? data.port : undefined,
      voices: Array.isArray(data?.voices) ? data.voices : undefined
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.name === 'AbortError' ? 'タイムアウト (127.0.0.1:5055)' : (err?.message || '接続エラー')
    };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * 段落ごとの配列を、ローカルEdge-TTSでの連続再生に適した文単位チャンクに分割する
 */
export function splitTextChunksForLocalTts(lines: string[]): string[] {
  const chunks: string[] = [];
  const MAX_CHUNK_LEN = 180;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // 句点・感嘆符・疑問符の後ろで文分割（括弧閉じ直前でない一般的な終端）
    const sentences = line.split(/(?<=[。！？!?]+)/g).map(s => s.trim()).filter(Boolean);
    for (const sentence of sentences) {
      if (sentence.length <= MAX_CHUNK_LEN) {
        chunks.push(sentence);
      } else {
        // 長文の場合は読点・スペース等で分割して初動レイテンシを抑える
        const parts = sentence.split(/(?<=[、，,;；\s]+)/g).map(p => p.trim()).filter(Boolean);
        let buf = '';
        for (const part of parts) {
          if (buf && (buf.length + part.length) > MAX_CHUNK_LEN) {
            chunks.push(buf);
            buf = part;
          } else {
            buf += part;
          }
        }
        if (buf) chunks.push(buf);
      }
    }
  }

  return chunks;
}

// ─── Web Audio API 連続再生＆プリフェッチエンジン ───

let audioCtx: AudioContext | null = null;
let activeSessionId = 0;
let activeAbortController: AbortController | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeGainNode: GainNode | null = null;
let activeChunkStartedAt: number | null = null;
let activeChunkDuration = 0;
let localPlaying = false;
let localPaused = false;
let pauseWaitResolvers: Array<() => void> = [];
const stateListeners = new Set<(playing: boolean) => void>();
const pauseListeners = new Set<(paused: boolean) => void>();

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextCtor();
  }
  return audioCtx;
}

function setLocalPlaying(val: boolean) {
  if (localPlaying === val) return;
  localPlaying = val;
  stateListeners.forEach(fn => {
    try {
      fn(val);
    } catch {
      // ignore listener errors
    }
  });
}

function setLocalPaused(val: boolean) {
  if (localPaused === val) return;
  localPaused = val;
  if (!val && pauseWaitResolvers.length > 0) {
    const resolvers = pauseWaitResolvers;
    pauseWaitResolvers = [];
    resolvers.forEach(fn => fn());
  }
  pauseListeners.forEach(fn => {
    try {
      fn(val);
    } catch {
      // ignore listener errors
    }
  });
}

async function waitWhileLocalPaused(sessionId: number, signal: AbortSignal): Promise<void> {
  if (!localPaused || sessionId !== activeSessionId || signal.aborted) return;
  await new Promise<void>((resolve) => {
    const done = () => resolve();
    pauseWaitResolvers.push(done);
    const onAbort = () => {
      pauseWaitResolvers = pauseWaitResolvers.filter(fn => fn !== done);
      resolve();
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function isLocalEdgeTtsPlaying(): boolean {
  return localPlaying;
}

export function isLocalEdgeTtsPaused(): boolean {
  return localPlaying && localPaused;
}

export function subscribeLocalEdgeTtsState(listener: (playing: boolean) => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function subscribeLocalEdgeTtsPauseState(listener: (paused: boolean) => void): () => void {
  pauseListeners.add(listener);
  return () => {
    pauseListeners.delete(listener);
  };
}

export async function pauseLocalEdgeTts(): Promise<boolean> {
  if (!localPlaying || localPaused) return false;
  setLocalPaused(true);
  if (audioCtx && audioCtx.state === 'running') {
    try {
      await audioCtx.suspend();
      if ((!localPlaying || !localPaused) && audioCtx && (audioCtx.state as AudioContextState) === 'suspended') {
        await audioCtx.resume();
      }
    } catch {
      // ignore
    }
  }
  return true;
}

export async function resumeLocalEdgeTts(): Promise<boolean> {
  if (!localPlaying || !localPaused) return false;
  if (audioCtx && audioCtx.state === 'suspended') {
    try {
      await audioCtx.resume();
    } catch {
      // ignore
    }
  }
  setLocalPaused(false);
  return true;
}

export function updateLocalEdgeTtsVolume(volume: number): void {
  if (activeGainNode && audioCtx) {
    const clamped = Math.max(0, Math.min(1, volume));
    activeGainNode.gain.setValueAtTime(clamped, audioCtx.currentTime);
  }
}

export function getLocalEdgeTtsChunkProgress(): number {
  if (!audioCtx || activeChunkStartedAt === null || activeChunkDuration <= 0) return 0;
  const elapsed = Math.max(0, audioCtx.currentTime - activeChunkStartedAt);
  return Math.min(1, elapsed / activeChunkDuration);
}

export function stopLocalEdgeTts(): void {
  activeSessionId += 1;
  activeChunkStartedAt = null;
  activeChunkDuration = 0;
  setLocalPaused(false);

  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // ignore
    }
    activeAbortController = null;
  }

  if (activeSourceNode) {
    try {
      activeSourceNode.onended = null;
      activeSourceNode.stop();
    } catch {
      // already stopped
    }
    try {
      activeSourceNode.disconnect();
    } catch {
      // ignore
    }
    activeSourceNode = null;
  }

  if (activeGainNode) {
    try {
      activeGainNode.disconnect();
    } catch {
      // ignore
    }
    activeGainNode = null;
  }

  setLocalPlaying(false);
}

export interface LocalEdgePlayOptions {
  voice: LocalEdgeVoiceId;
  rate: number;
  pitch: number;
  volume: number;
  onChunkStart?: (chunkIndex: number) => void;
  onComplete?: () => void;
  onError?: (message: string) => void;
}

export async function playLocalEdgeTtsQueue(
  chunks: string[],
  options: LocalEdgePlayOptions
): Promise<void> {
  stopLocalEdgeTts();
  if (chunks.length === 0) return;

  const sessionId = activeSessionId;
  const controller = new AbortController();
  activeAbortController = controller;
  setLocalPlaying(true);

  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  if (sessionId !== activeSessionId || controller.signal.aborted) return;

  const rateStr = formatEdgeTtsRate(options.rate);
  const pitchStr = formatEdgeTtsPitch(options.pitch);

  const fetchAndDecode = async (text: string): Promise<AudioBuffer> => {
    const res = await fetch(`${LOCAL_EDGE_TTS_BASE_URL}/tts`, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text,
        voice: options.voice,
        rate: rateStr,
        pitch: pitchStr
      }),
      signal: controller.signal
    });

    if (!res.ok) {
      throw new Error(`Edge-TTSサーバーエラー (HTTP ${res.status})`);
    }

    const arrayBuffer = await res.arrayBuffer();
    if (sessionId !== activeSessionId) {
      throw new DOMException('Aborted', 'AbortError');
    }
    return await ctx.decodeAudioData(arrayBuffer);
  };

  try {
    let nextBufferPromise: Promise<AudioBuffer> | null = fetchAndDecode(chunks[0]);

    for (let i = 0; i < chunks.length; i++) {
      if (sessionId !== activeSessionId || controller.signal.aborted) break;

      if (localPaused) {
        await waitWhileLocalPaused(sessionId, controller.signal);
        if (sessionId !== activeSessionId || controller.signal.aborted) break;
      }

      options.onChunkStart?.(i);

      const currentPromise = nextBufferPromise!;
      // 先行プリフェッチ：現在のチャンクを待機・再生する裏で次のチャンクを先行取得
      if (i + 1 < chunks.length) {
        nextBufferPromise = fetchAndDecode(chunks[i + 1]);
        // 未捕捉Promise拒否の警告を抑制
        nextBufferPromise.catch(() => {});
      } else {
        nextBufferPromise = null;
      }

      const audioBuffer = await currentPromise;
      if (sessionId !== activeSessionId || controller.signal.aborted) break;

      if (localPaused) {
        await waitWhileLocalPaused(sessionId, controller.signal);
        if (sessionId !== activeSessionId || controller.signal.aborted) break;
      }

      await new Promise<void>((resolve) => {
        if (sessionId !== activeSessionId || controller.signal.aborted) {
          resolve();
          return;
        }

        const source = ctx.createBufferSource();
        const gainNode = ctx.createGain();
        source.buffer = audioBuffer;
        gainNode.gain.setValueAtTime(Math.max(0, Math.min(1, options.volume)), ctx.currentTime);

        source.connect(gainNode);
        gainNode.connect(ctx.destination);

        activeSourceNode = source;
        activeGainNode = gainNode;
        activeChunkStartedAt = ctx.currentTime;
        activeChunkDuration = audioBuffer.duration;

        source.onended = () => {
          if (activeSourceNode === source) {
            try {
              source.disconnect();
            } catch {
              // ignore
            }
            activeSourceNode = null;
            activeChunkStartedAt = null;
            activeChunkDuration = 0;
          }
          if (activeGainNode === gainNode) {
            try {
              gainNode.disconnect();
            } catch {
              // ignore
            }
            activeGainNode = null;
          }
          resolve();
        };

        source.start(0);
      });
    }
    if (sessionId === activeSessionId && !controller.signal.aborted) {
      options.onComplete?.();
    }
  } catch (err: any) {
    if (err?.name !== 'AbortError' && sessionId === activeSessionId) {
      options.onError?.(
        `ローカルEdge-TTS (http://127.0.0.1:5055) との通信に失敗しました: ${err?.message || 'サーバーが起動しているか確認してください'}`
      );
    }
  } finally {
    if (sessionId === activeSessionId) {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
      activeChunkStartedAt = null;
      activeChunkDuration = 0;
      setLocalPaused(false);
      setLocalPlaying(false);
    }
  }
}
