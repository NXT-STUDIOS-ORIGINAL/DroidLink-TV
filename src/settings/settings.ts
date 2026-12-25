export type MirrorProfileId = 'gaming' | 'movie' | 'desktop';
export type TransportPreference = 'auto' | 'webrtc' | 'udp';
export type DiscoveryMode = 'manual' | 'lan_ws' | 'tizen_mdns';
export type DecoderPreference = 'auto' | 'mse' | 'webcodecs' | 'avplay';

export interface MirrorProfile {
  id: MirrorProfileId;
  name: string;
  tagline: string;
  targetResolution: string;
  targetFps: number;
  maxBitrateMbps: number;
  jitterBufferMs: number;
  keyframeIntervalSec: number;
  audioSyncOffsetMs: number;
  chromaHint: string;
  framePacing: 'lowest_latency' | 'smooth_cadence' | 'text_clarity';
}

export interface ReceiverSettings {
  receiverName: string;
  activeProfileId: MirrorProfileId;
  transportPreference: TransportPreference;
  decoderPreference: DecoderPreference;
  discoveryMode: DiscoveryMode;
  manualSenderHost: string;
  manualSenderPort: number;
  autoReconnect: boolean;
  maxReconnectAttempts: number;
  reconnectDelaySec: number;
  overscanSafeMargin: boolean;
  showDiagnosticsOverlay: boolean;
  audioMuted: boolean;
  audioOffsetMs: number;
  targetDisplayPreset: 'ua32t4600' | '1080p' | 'auto';
}

export const MIRROR_PROFILES: Record<MirrorProfileId, MirrorProfile> = {
  gaming: {
    id: 'gaming',
    name: 'Gaming',
    tagline: 'Minimum buffer depth and aggressive frame pacing for responsive touch or controller play.',
    targetResolution: '1280×720',
    targetFps: 60,
    maxBitrateMbps: 14,
    jitterBufferMs: 8,
    keyframeIntervalSec: 1,
    audioSyncOffsetMs: 0,
    chromaHint: '4:2:0 Low-Delay H.264',
    framePacing: 'lowest_latency',
  },
  movie: {
    id: 'movie',
    name: 'Movie',
    tagline: 'Balanced jitter buffer for steady frame cadence, smooth pans, and consistent lip-sync.',
    targetResolution: '1366×768',
    targetFps: 30,
    maxBitrateMbps: 12,
    jitterBufferMs: 45,
    keyframeIntervalSec: 2,
    audioSyncOffsetMs: 15,
    chromaHint: '4:2:0 High Profile H.264',
    framePacing: 'smooth_cadence',
  },
  desktop: {
    id: 'desktop',
    name: 'Desktop',
    tagline: 'Sharp text readability for documents, split-screen apps, and tablet productivity.',
    targetResolution: '1366×768',
    targetFps: 30,
    maxBitrateMbps: 10,
    jitterBufferMs: 25,
    keyframeIntervalSec: 3,
    audioSyncOffsetMs: 0,
    chromaHint: '4:2:0 High Crisp H.264',
    framePacing: 'text_clarity',
  },
};

export const PROFILE_LIST: MirrorProfile[] = [
  MIRROR_PROFILES.gaming,
  MIRROR_PROFILES.movie,
  MIRROR_PROFILES.desktop,
];

export const TARGET_HARDWARE = {
  model: 'Samsung UA32T4600AKBXL',
  firmware: 'T-KTS2UABC-2743.0',
  panelResolution: '1366×768 (HD Ready)',
  platform: 'Samsung Tizen OS (Web Application .wgt)',
  senderModel: 'Lenovo Tab Plus (Android)',
} as const;

const STORAGE_KEY = 'droidlink_tv_settings_v1';

export const DEFAULT_SETTINGS: ReceiverSettings = {
  receiverName: 'Living Room UA32T4600',
  activeProfileId: 'gaming',
  transportPreference: 'webrtc',
  decoderPreference: 'auto',
  discoveryMode: 'manual',
  manualSenderHost: '',
  manualSenderPort: 8443,
  autoReconnect: true,
  maxReconnectAttempts: 5,
  reconnectDelaySec: 4,
  overscanSafeMargin: false,
  showDiagnosticsOverlay: false,
  audioMuted: false,
  audioOffsetMs: 0,
  targetDisplayPreset: 'ua32t4600',
};

export function loadSettings(): ReceiverSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ReceiverSettings>;
    const activeProfileId: MirrorProfileId =
      parsed.activeProfileId && parsed.activeProfileId in MIRROR_PROFILES
        ? parsed.activeProfileId
        : DEFAULT_SETTINGS.activeProfileId;

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      activeProfileId,
      manualSenderPort:
        typeof parsed.manualSenderPort === 'number' &&
        parsed.manualSenderPort >= 1 &&
        parsed.manualSenderPort <= 65535
          ? parsed.manualSenderPort
          : DEFAULT_SETTINGS.manualSenderPort,
      maxReconnectAttempts:
        typeof parsed.maxReconnectAttempts === 'number'
          ? Math.max(0, Math.min(20, parsed.maxReconnectAttempts))
          : DEFAULT_SETTINGS.maxReconnectAttempts,
      reconnectDelaySec:
        typeof parsed.reconnectDelaySec === 'number'
          ? Math.max(1, Math.min(30, parsed.reconnectDelaySec))
          : DEFAULT_SETTINGS.reconnectDelaySec,
      audioOffsetMs:
        typeof parsed.audioOffsetMs === 'number'
          ? Math.max(-250, Math.min(250, parsed.audioOffsetMs))
          : DEFAULT_SETTINGS.audioOffsetMs,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: ReceiverSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors safely on TV browsers.
  }
}

export function resetSettings(): ReceiverSettings {
  const defaults = { ...DEFAULT_SETTINGS };
  saveSettings(defaults);
  return defaults;
}
