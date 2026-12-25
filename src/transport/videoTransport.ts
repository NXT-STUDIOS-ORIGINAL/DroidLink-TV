import type { MirrorProfile, TransportPreference } from '../settings/settings';

export type TransportKind = 'webrtc' | 'udp';

export type TransportErrorCode =
  | 'UNSUPPORTED_RUNTIME'
  | 'NOT_IMPLEMENTED'
  | 'NO_ENDPOINT'
  | 'NO_SIGNALING'
  | 'ABORTED';

export interface TransportCapability {
  kind: TransportKind;
  label: string;
  available: boolean;
  reason: string;
  requiresBridge: boolean;
}

export interface TransportConnectParams {
  host: string;
  port: number;
  profile: MirrorProfile;
  signal?: AbortSignal;
}

export interface TransportConnectResult {
  ok: boolean;
  code?: TransportErrorCode;
  message: string;
  technicalDetail: string;
}

export interface TransportStatsSnapshot {
  bytesReceived: number | null;
  packetsLost: number | null;
  jitterMs: number | null;
  rttMs: number | null;
  bitrateMbps: number | null;
  measuredAt: number | null;
}

export interface IVideoTransport {
  readonly kind: TransportKind;
  readonly label: string;
  probeCapability(): TransportCapability;
  connect(params: TransportConnectParams): Promise<TransportConnectResult>;
  disconnect(): void;
  getStats(): TransportStatsSnapshot;
}

const EMPTY_STATS: TransportStatsSnapshot = {
  bytesReceived: null,
  packetsLost: null,
  jitterMs: null,
  rttMs: null,
  bitrateMbps: null,
  measuredAt: null,
};

/**
 * WebRTC transport adapter interface.
 * Detects browser RTCPeerConnection support truthfully and refuses to fake a connected stream.
 */
export class WebRTCTransportAdapter implements IVideoTransport {
  readonly kind: TransportKind = 'webrtc';
  readonly label = 'WebRTC (ICE/DTLS/SRTP)';

  probeCapability(): TransportCapability {
    const hasPeer = typeof window !== 'undefined' && typeof window.RTCPeerConnection === 'function';
    if (!hasPeer) {
      return {
        kind: this.kind,
        label: this.label,
        available: false,
        reason: 'RTCPeerConnection API is not exposed by this browser engine.',
        requiresBridge: false,
      };
    }

    return {
      kind: this.kind,
      label: this.label,
      available: true,
      reason: 'RTCPeerConnection detected. Local LAN signaling handshake pending Milestone 2.',
      requiresBridge: false,
    };
  }

  async connect(params: TransportConnectParams): Promise<TransportConnectResult> {
    const cap = this.probeCapability();
    if (!cap.available) {
      return {
        ok: false,
        code: 'UNSUPPORTED_RUNTIME',
        message: 'WebRTC is not supported on this device runtime.',
        technicalDetail: cap.reason,
      };
    }
    if (!params.host.trim()) {
      return {
        ok: false,
        code: 'NO_ENDPOINT',
        message: 'No sender IP address configured.',
        technicalDetail: 'Add the Lenovo Tab Plus LAN IP address in Discovery or Settings before attempting handshake.',
      };
    }

    // Milestone 1 boundary: never simulate SDP offer/answer or remote MediaStream.
    return {
      ok: false,
      code: 'NOT_IMPLEMENTED',
      message: 'WebRTC signaling transport is not enabled in Milestone 1.',
      technicalDetail: `Target prepared: ${params.host}:${params.port} (${params.profile.name}, ${params.profile.targetResolution} @ ${params.profile.targetFps} fps target). Wire local WebSocket SDP exchange in src/transport/videoTransport.ts after verifying H.264/WebRTC support on UA32T4600AKBXL.`,
    };
  }

  disconnect(): void {
    // No active RTCPeerConnection created in Milestone 1.
  }

  getStats(): TransportStatsSnapshot {
    return { ...EMPTY_STATS };
  }
}

/**
 * Custom low-latency UDP transport adapter interface.
 * Raw UDP sockets cannot run directly inside standard browser/Tizen web sandboxes without
 * a native helper, Tizen C/C++ service, or local WebSocket/WebTransport bridge.
 */
export class CustomUDPTransportAdapter implements IVideoTransport {
  readonly kind: TransportKind = 'udp';
  readonly label = 'Custom Low-Latency UDP';

  probeCapability(): TransportCapability {
    const hasTizen =
      typeof window !== 'undefined' &&
      Boolean((window as unknown as Record<string, unknown>).tizen);

    return {
      kind: this.kind,
      label: this.label,
      available: false,
      reason: hasTizen
        ? 'Tizen web apps cannot open raw UDP sockets directly from JavaScript; requires a Tizen native/hybrid companion service or WebSocket bridge.'
        : 'Standard browser engines block raw UDP sockets. Use WebRTC or a local native companion bridge during hardware testing.',
      requiresBridge: true,
    };
  }

  async connect(params: TransportConnectParams): Promise<TransportConnectResult> {
    const cap = this.probeCapability();
    if (!params.host.trim()) {
      return {
        ok: false,
        code: 'NO_ENDPOINT',
        message: 'No sender IP address configured.',
        technicalDetail: 'Specify a sender endpoint before testing the custom UDP adapter.',
      };
    }

    return {
      ok: false,
      code: 'UNSUPPORTED_RUNTIME',
      message: 'Direct UDP sockets are unavailable in this web runtime.',
      technicalDetail: `${cap.reason} Prepared target: ${params.host}:${params.port}.`,
    };
  }

  disconnect(): void {
    // No active UDP socket in browser runtime.
  }

  getStats(): TransportStatsSnapshot {
    return { ...EMPTY_STATS };
  }
}

export function createTransportAdapter(preference: TransportPreference): IVideoTransport {
  const webrtc = new WebRTCTransportAdapter();
  const udp = new CustomUDPTransportAdapter();

  if (preference === 'udp') return udp;
  if (preference === 'webrtc') return webrtc;

  // Auto mode selects WebRTC if supported; otherwise falls back to reporting UDP constraint cleanly.
  return webrtc.probeCapability().available ? webrtc : udp;
}

export function probeAllTransports(): TransportCapability[] {
  return [
    new WebRTCTransportAdapter().probeCapability(),
    new CustomUDPTransportAdapter().probeCapability(),
  ];
}
