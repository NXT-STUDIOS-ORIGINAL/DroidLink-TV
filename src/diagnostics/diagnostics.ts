import {
  hasManagedMediaSource,
  hasMediaSource,
  hasRequestVideoFrameCallback,
  hasTizenAVPlay,
  hasWebCodecsDecoder,
  probeVideoSinks,
  type VideoSinkCapability,
} from '../video/videoPlayback';
import { probeAudioCapabilities, type AudioCapabilityReport } from '../audio/audioPlayback';
import { probeAllTransports, type TransportCapability } from '../transport/videoTransport';

export type SupportLevel = 'supported' | 'partial' | 'unsupported' | 'unavailable';

export interface CodecProbeResult {
  id: string;
  label: string;
  codecString: string;
  mimeType: string;
  canPlayType: CanPlayTypeResult | 'error';
  mseSupported: boolean | null;
  webCodecsSupported: boolean | null;
  status: SupportLevel;
}

export interface BrowserEngineInfo {
  userAgent: string;
  platform: string;
  language: string;
  engineLabel: string;
  isTizen: boolean;
  tizenVersion: string | null;
  hasWebApisGlobal: boolean;
  hasTizenGlobal: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
}

export interface DisplayMetricsInfo {
  screenWidth: number;
  screenHeight: number;
  availWidth: number;
  availHeight: number;
  innerWidth: number;
  innerHeight: number;
  devicePixelRatio: number;
  colorDepth: number;
  orientation: string;
  hdrDynamicRangeHigh: boolean;
  matchesTargetPanel: boolean;
}

export interface NetworkInfoSnapshot {
  online: boolean;
  connectionApiExposed: boolean;
  type: string | null;
  effectiveType: string | null;
  downlinkMbps: number | null;
  rttMs: number | null;
  saveData: boolean | null;
  note: string;
}

export interface WebRTCDiagnosticInfo {
  available: boolean;
  hasRTCPeerConnection: boolean;
  hasRTCSessionDescription: boolean;
  hasRTCIceCandidate: boolean;
  hasGetCapabilities: boolean;
  videoCodecs: string[];
  h264Advertised: boolean;
}

export interface WebSocketDiagnosticInfo {
  available: boolean;
  binaryTypeSupported: boolean;
  secureContext: boolean;
  pageProtocol: string;
  mixedContentWarning: boolean;
}

export interface DiagnosticsReport {
  timestamp: number;
  browser: BrowserEngineInfo;
  videoSinks: VideoSinkCapability[];
  hasRequestVideoFrameCallback: boolean;
  mediaSource: {
    standard: boolean;
    managed: boolean;
    sourceBuffer: boolean;
    changeTypeSupported: boolean;
  };
  h264Profiles: CodecProbeResult[];
  otherCodecs: CodecProbeResult[];
  webrtc: WebRTCDiagnosticInfo;
  websocket: WebSocketDiagnosticInfo;
  display: DisplayMetricsInfo;
  network: NetworkInfoSnapshot;
  audio: AudioCapabilityReport;
  transports: TransportCapability[];
}

interface NavigatorConnectionLike {
  type?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}

function parseBrowserEngine(ua: string): { engineLabel: string; isTizen: boolean; tizenVersion: string | null } {
  const tizenMatch = ua.match(/Tizen[\s/](\d+(?:\.\d+)*)/i);
  const chromeMatch = ua.match(/Chrome\/(\d+(?:\.\d+)*)/i);
  const safariMatch = ua.match(/Version\/(\d+(?:\.\d+)*).*Safari/i);
  const firefoxMatch = ua.match(/Firefox\/(\d+(?:\.\d+)*)/i);
  const edgeMatch = ua.match(/Edg\/(\d+(?:\.\d+)*)/i);

  const isTizen = Boolean(tizenMatch) || /SMART-TV|SamsungBrowser/i.test(ua);
  let engineLabel = 'Unknown browser engine';

  if (edgeMatch) engineLabel = `Blink / Chromium ${edgeMatch[1]} (Edge)`;
  else if (chromeMatch && tizenMatch) engineLabel = `Tizen WebKit/Blink · Chrome ${chromeMatch[1]}`;
  else if (chromeMatch) engineLabel = `Blink / Chromium ${chromeMatch[1]}`;
  else if (firefoxMatch) engineLabel = `Gecko / Firefox ${firefoxMatch[1]}`;
  else if (safariMatch) engineLabel = `WebKit / Safari ${safariMatch[1]}`;
  else if (/AppleWebKit/i.test(ua)) engineLabel = 'WebKit engine';

  return {
    engineLabel,
    isTizen,
    tizenVersion: tizenMatch ? tizenMatch[1] : null,
  };
}

export function getNetworkSnapshot(): NetworkInfoSnapshot {
  if (typeof navigator === 'undefined') {
    return {
      online: false,
      connectionApiExposed: false,
      type: null,
      effectiveType: null,
      downlinkMbps: null,
      rttMs: null,
      saveData: null,
      note: 'Navigator API unavailable.',
    };
  }

  const nav = navigator as unknown as {
    connection?: NavigatorConnectionLike;
    mozConnection?: NavigatorConnectionLike;
    webkitConnection?: NavigatorConnectionLike;
  };
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;

  if (!conn) {
    return {
      online: navigator.onLine,
      connectionApiExposed: false,
      type: null,
      effectiveType: null,
      downlinkMbps: null,
      rttMs: null,
      saveData: null,
      note: 'Network Information API (navigator.connection) is not exposed by this browser engine. Signal strength and link speed must be read from Tizen network APIs on target hardware.',
    };
  }

  return {
    online: navigator.onLine,
    connectionApiExposed: true,
    type: conn.type ?? null,
    effectiveType: conn.effectiveType ?? null,
    downlinkMbps: typeof conn.downlink === 'number' ? conn.downlink : null,
    rttMs: typeof conn.rtt === 'number' ? conn.rtt : null,
    saveData: typeof conn.saveData === 'boolean' ? conn.saveData : null,
    note: 'Values reported directly by navigator.connection (browser estimate, not real Wi-Fi dBm RSSI).',
  };
}

function getDisplayMetrics(): DisplayMetricsInfo {
  const screen = window.screen;
  const orientationType =
    screen.orientation && typeof screen.orientation.type === 'string'
      ? screen.orientation.type
      : window.innerWidth >= window.innerHeight
        ? 'landscape'
        : 'portrait';

  let hdrHigh = false;
  try {
    hdrHigh = window.matchMedia('(dynamic-range: high)').matches;
  } catch {
    hdrHigh = false;
  }

  const matchesTargetPanel =
    (screen.width === 1366 && screen.height === 768) ||
    (screen.width === 1280 && screen.height === 720);

  return {
    screenWidth: screen.width,
    screenHeight: screen.height,
    availWidth: screen.availWidth,
    availHeight: screen.availHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    devicePixelRatio: Number((window.devicePixelRatio || 1).toFixed(2)),
    colorDepth: screen.colorDepth,
    orientation: orientationType,
    hdrDynamicRangeHigh: hdrHigh,
    matchesTargetPanel,
  };
}

async function probeCodec(
  video: HTMLVideoElement,
  id: string,
  label: string,
  codecString: string,
  mimeBase: string,
  mseAvailable: boolean,
  webCodecsAvailable: boolean
): Promise<CodecProbeResult> {
  const fullMime = `${mimeBase}; codecs="${codecString}"`;

  let canPlay: CanPlayTypeResult | 'error' = '';
  try {
    canPlay = video.canPlayType(fullMime);
  } catch {
    canPlay = 'error';
  }

  let mseSupported: boolean | null = null;
  if (mseAvailable) {
    try {
      const MS = (window as unknown as { MediaSource: typeof MediaSource }).MediaSource;
      mseSupported = typeof MS.isTypeSupported === 'function' ? MS.isTypeSupported(fullMime) : false;
    } catch {
      mseSupported = false;
    }
  }

  let webCodecsSupported: boolean | null = null;
  if (webCodecsAvailable) {
    try {
      const VD = (
        window as unknown as {
          VideoDecoder: {
            isConfigSupported: (cfg: { codec: string; codedWidth: number; codedHeight: number }) => Promise<{
              supported: boolean;
            }>;
          };
        }
      ).VideoDecoder;
      const res = await VD.isConfigSupported({
        codec: codecString,
        codedWidth: 1280,
        codedHeight: 720,
      });
      webCodecsSupported = Boolean(res.supported);
    } catch {
      webCodecsSupported = false;
    }
  }

  let status: SupportLevel = 'unsupported';
  if (canPlay === 'probably' && (mseSupported === true || mseSupported === null)) {
    status = 'supported';
  } else if (canPlay === 'probably' || canPlay === 'maybe' || mseSupported === true || webCodecsSupported === true) {
    status = 'partial';
  }

  return {
    id,
    label,
    codecString,
    mimeType: fullMime,
    canPlayType: canPlay,
    mseSupported,
    webCodecsSupported,
    status,
  };
}

function probeWebRTC(): WebRTCDiagnosticInfo {
  const w = window as unknown as Record<string, unknown>;
  const hasPeer = typeof w.RTCPeerConnection === 'function';
  const hasDesc = typeof w.RTCSessionDescription === 'function';
  const hasIce = typeof w.RTCIceCandidate === 'function';

  let hasGetCapabilities = false;
  let videoCodecs: string[] = [];
  let h264Advertised = false;

  try {
    const Receiver = w.RTCRtpReceiver as
      | { getCapabilities?: (kind: string) => { codecs?: Array<{ mimeType: string; sdpFmtpLine?: string }> } | null }
      | undefined;
    if (Receiver && typeof Receiver.getCapabilities === 'function') {
      hasGetCapabilities = true;
      const caps = Receiver.getCapabilities('video');
      if (caps && Array.isArray(caps.codecs)) {
        const seen = new Set<string>();
        caps.codecs.forEach((c) => {
          const short = c.mimeType.replace(/^video\//i, '');
          if (!seen.has(short)) {
            seen.add(short);
            videoCodecs.push(short);
          }
          if (/h264/i.test(c.mimeType)) {
            h264Advertised = true;
          }
        });
      }
    }
  } catch {
    // Some TV engines throw on getCapabilities
  }

  return {
    available: hasPeer && hasDesc && hasIce,
    hasRTCPeerConnection: hasPeer,
    hasRTCSessionDescription: hasDesc,
    hasRTCIceCandidate: hasIce,
    hasGetCapabilities,
    videoCodecs,
    h264Advertised,
  };
}

function probeWebSocket(): WebSocketDiagnosticInfo {
  const available = typeof window.WebSocket === 'function';
  let binaryTypeSupported = false;
  if (available) {
    try {
      binaryTypeSupported = 'binaryType' in window.WebSocket.prototype;
    } catch {
      binaryTypeSupported = false;
    }
  }

  const pageProtocol = window.location.protocol;
  const secureContext = Boolean(window.isSecureContext);

  return {
    available,
    binaryTypeSupported,
    secureContext,
    pageProtocol,
    mixedContentWarning: pageProtocol === 'https:',
  };
}

export async function runFullDiagnostics(): Promise<DiagnosticsReport> {
  const ua = navigator.userAgent || '';
  const parsed = parseBrowserEngine(ua);
  const w = window as unknown as Record<string, unknown>;
  const nav = navigator as unknown as { deviceMemory?: number; hardwareConcurrency?: number };

  const mseStandard = hasMediaSource();
  const mseManaged = hasManagedMediaSource();
  const webCodecs = hasWebCodecsDecoder();

  let hasSourceBuffer = false;
  let changeTypeSupported = false;
  if (typeof w.SourceBuffer === 'function') {
    hasSourceBuffer = true;
    try {
      changeTypeSupported = 'changeType' in (w.SourceBuffer as { prototype: object }).prototype;
    } catch {
      changeTypeSupported = false;
    }
  }

  const videoEl = document.createElement('video');

  const h264Profiles = await Promise.all([
    probeCodec(videoEl, 'h264-cb-31', 'H.264 Constrained Baseline L3.1', 'avc1.42E01F', 'video/mp4', mseStandard, webCodecs),
    probeCodec(videoEl, 'h264-m-31', 'H.264 Main Profile L3.1', 'avc1.4D401F', 'video/mp4', mseStandard, webCodecs),
    probeCodec(videoEl, 'h264-m-40', 'H.264 Main Profile L4.0', 'avc1.4D4028', 'video/mp4', mseStandard, webCodecs),
    probeCodec(videoEl, 'h264-h-41', 'H.264 High Profile L4.1', 'avc1.640029', 'video/mp4', mseStandard, webCodecs),
    probeCodec(videoEl, 'h264-h-42', 'H.264 High Profile L4.2 (60 fps)', 'avc1.64002A', 'video/mp4', mseStandard, webCodecs),
  ]);

  const otherCodecs = await Promise.all([
    probeCodec(videoEl, 'hevc', 'H.265 / HEVC Main L4.0', 'hvc1.1.6.L120.90', 'video/mp4', mseStandard, webCodecs),
    probeCodec(videoEl, 'vp8', 'VP8 (WebM)', 'vp8', 'video/webm', mseStandard, webCodecs),
    probeCodec(videoEl, 'vp9', 'VP9 Profile 0 (WebM)', 'vp09.00.10.08', 'video/webm', mseStandard, webCodecs),
    probeCodec(videoEl, 'av1', 'AV1 Main L4.0', 'av01.0.08M.08', 'video/mp4', mseStandard, webCodecs),
  ]);

  return {
    timestamp: Date.now(),
    browser: {
      userAgent: ua,
      platform: navigator.platform || 'Unknown',
      language: navigator.language || 'Unknown',
      engineLabel: parsed.engineLabel,
      isTizen: parsed.isTizen || Boolean(w.tizen || w.webapis),
      tizenVersion: parsed.tizenVersion,
      hasWebApisGlobal: Boolean(w.webapis),
      hasTizenGlobal: Boolean(w.tizen),
      hardwareConcurrency:
        typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
      deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    },
    videoSinks: probeVideoSinks(),
    hasRequestVideoFrameCallback: hasRequestVideoFrameCallback(),
    mediaSource: {
      standard: mseStandard,
      managed: mseManaged,
      sourceBuffer: hasSourceBuffer,
      changeTypeSupported,
    },
    h264Profiles,
    otherCodecs,
    webrtc: probeWebRTC(),
    websocket: probeWebSocket(),
    display: getDisplayMetrics(),
    network: getNetworkSnapshot(),
    audio: probeAudioCapabilities(),
    transports: probeAllTransports(),
  };
}

/**
 * Genuine browser display refresh-rate probe using requestAnimationFrame.
 * Measures actual vsync interval over ~650ms — does not fake stream FPS.
 */
export function measureDisplayRefreshRate(durationMs = 650): Promise<{
  hz: number;
  frameIntervalMs: number;
  samples: number;
}> {
  return new Promise((resolve) => {
    const timestamps: number[] = [];
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      timestamps.push(now);
      if (now - start >= durationMs && timestamps.length >= 10) {
        const deltas: number[] = [];
        for (let i = 1; i < timestamps.length; i++) {
          deltas.push(timestamps[i] - timestamps[i - 1]);
        }
        const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length;
        const hz = avg > 0 ? Math.round((1000 / avg) * 10) / 10 : 0;
        resolve({
          hz,
          frameIntervalMs: Math.round(avg * 100) / 100,
          samples: deltas.length,
        });
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    // Safety timeout in case tab is hidden
    window.setTimeout(() => {
      if (timestamps.length < 10) {
        window.cancelAnimationFrame(rafId);
        resolve({ hz: 0, frameIntervalMs: 0, samples: timestamps.length });
      }
    }, durationMs + 600);
  });
}

export function getTizenDiagnosticHint(): string {
  return hasTizenAVPlay()
    ? 'Tizen AVPlay detected on TV hardware.'
    : 'Running in a standard desktop/mobile browser. Package with config.xml as a .wgt to probe real Samsung UA32T4600AKBXL AVPlay and Tizen APIs.';
}
