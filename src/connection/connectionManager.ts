import type { MirrorProfile, ReceiverSettings } from '../settings/settings';
import { createTransportAdapter, type IVideoTransport, type TransportErrorCode } from '../transport/videoTransport';
import { validateSenderHost } from '../discovery/deviceDiscovery';

export type ConnectionPhase =
  | 'disconnected'
  | 'checking'
  | 'error'
  | 'reconnecting'
  | 'connected'; // Reserved for Milestone 2 real transport — never entered by Milestone 1.

export interface ConnectionLogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'warning' | 'error';
  message: string;
}

export interface ConnectionSnapshot {
  phase: ConnectionPhase;
  statusLabel: string;
  message: string;
  technicalDetail: string | null;
  errorCode: TransportErrorCode | 'INVALID_HOST' | null;
  activeTransportLabel: string;
  targetHost: string | null;
  targetPort: number | null;
  reconnectAttempt: number;
  maxReconnectAttempts: number;
  reconnectCountdownSec: number | null;
  logs: ConnectionLogEntry[];
}

type Listener = (snapshot: ConnectionSnapshot) => void;

const MAX_LOG_ENTRIES = 16;

export class ConnectionManager {
  private listeners = new Set<Listener>();
  private transport: IVideoTransport | null = null;
  private reconnectTimer: number | null = null;
  private countdownTimer: number | null = null;
  private state: ConnectionSnapshot = {
    phase: 'disconnected',
    statusLabel: 'Disconnected',
    message: 'Ready for local LAN receiver setup. No sender stream is active.',
    technicalDetail: null,
    errorCode: null,
    activeTransportLabel: 'WebRTC (ICE/DTLS/SRTP)',
    targetHost: null,
    targetPort: null,
    reconnectAttempt: 0,
    maxReconnectAttempts: 5,
    reconnectCountdownSec: null,
    logs: [
      {
        id: 'init',
        timestamp: Date.now(),
        level: 'info',
        message: 'Connection manager initialized in Milestone 1 receiver-foundation mode.',
      },
    ],
  };

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): ConnectionSnapshot {
    return { ...this.state, logs: [...this.state.logs] };
  }

  private emit(patch: Partial<ConnectionSnapshot>): void {
    this.state = {
      ...this.state,
      ...patch,
      logs: patch.logs ? patch.logs : this.state.logs,
    };
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private appendLog(level: ConnectionLogEntry['level'], message: string): ConnectionLogEntry[] {
    const entry: ConnectionLogEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      level,
      message,
    };
    return [entry, ...this.state.logs].slice(0, MAX_LOG_ENTRIES);
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.countdownTimer !== null) {
      window.clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  async connect(settings: ReceiverSettings, profile: MirrorProfile): Promise<void> {
    this.clearTimers();

    const adapter = createTransportAdapter(settings.transportPreference);
    this.transport = adapter;

    const hostCheck = validateSenderHost(settings.manualSenderHost);
    if (!settings.manualSenderHost.trim()) {
      this.emit({
        phase: 'error',
        statusLabel: 'Sender Not Configured',
        message: 'Enter your Lenovo Tab Plus LAN IP address in Discovery or Settings to prepare a connection.',
        technicalDetail: `Active transport adapter: ${adapter.label}. No cloud signaling server is used.`,
        errorCode: 'NO_ENDPOINT',
        activeTransportLabel: adapter.label,
        targetHost: null,
        targetPort: settings.manualSenderPort,
        reconnectCountdownSec: null,
        logs: this.appendLog('warning', 'Connect blocked: no sender LAN IP address configured.'),
      });
      return;
    }

    if (!hostCheck.valid) {
      this.emit({
        phase: 'error',
        statusLabel: 'Invalid Sender Address',
        message: hostCheck.reason || 'Check the configured sender IP address or hostname.',
        technicalDetail: `Received value: "${settings.manualSenderHost}"`,
        errorCode: 'INVALID_HOST',
        activeTransportLabel: adapter.label,
        targetHost: settings.manualSenderHost,
        targetPort: settings.manualSenderPort,
        reconnectCountdownSec: null,
        logs: this.appendLog('error', `Invalid host rejected: "${settings.manualSenderHost}".`),
      });
      return;
    }

    this.emit({
      phase: 'checking',
      statusLabel: 'Probing Transport',
      message: `Checking ${adapter.label} runtime capability for ${hostCheck.normalized}:${settings.manualSenderPort}...`,
      technicalDetail: null,
      errorCode: null,
      activeTransportLabel: adapter.label,
      targetHost: hostCheck.normalized,
      targetPort: settings.manualSenderPort,
      reconnectCountdownSec: null,
      logs: this.appendLog(
        'info',
        `Probing ${adapter.label} targeting ${hostCheck.normalized}:${settings.manualSenderPort} (${profile.name} profile).`
      ),
    });

    await new Promise((resolve) => window.setTimeout(resolve, 420));

    const result = await adapter.connect({
      host: hostCheck.normalized,
      port: settings.manualSenderPort,
      profile,
    });

    if (result.ok) {
      // Unreachable in Milestone 1 by design — transport never fakes success.
      return;
    }

    const nextAttempt = this.state.reconnectAttempt + 1;
    const shouldRetry =
      settings.autoReconnect &&
      result.code !== 'NOT_IMPLEMENTED' &&
      result.code !== 'UNSUPPORTED_RUNTIME' &&
      nextAttempt <= settings.maxReconnectAttempts;

    const logs = this.appendLog('error', `${result.message} [${result.code || 'ERROR'}]`);

    if (shouldRetry) {
      let remaining = settings.reconnectDelaySec;
      this.emit({
        phase: 'reconnecting',
        statusLabel: 'Reconnecting',
        message: result.message,
        technicalDetail: result.technicalDetail,
        errorCode: result.code || null,
        activeTransportLabel: adapter.label,
        targetHost: hostCheck.normalized,
        targetPort: settings.manualSenderPort,
        reconnectAttempt: nextAttempt,
        maxReconnectAttempts: settings.maxReconnectAttempts,
        reconnectCountdownSec: remaining,
        logs,
      });

      this.countdownTimer = window.setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          this.emit({ reconnectCountdownSec: remaining });
        }
      }, 1000);

      this.reconnectTimer = window.setTimeout(() => {
        void this.connect(settings, profile);
      }, settings.reconnectDelaySec * 1000);
    } else {
      this.emit({
        phase: 'error',
        statusLabel: result.code === 'NOT_IMPLEMENTED' ? 'Transport Pending' : 'Connection Unavailable',
        message: result.message,
        technicalDetail: result.technicalDetail,
        errorCode: result.code || null,
        activeTransportLabel: adapter.label,
        targetHost: hostCheck.normalized,
        targetPort: settings.manualSenderPort,
        reconnectAttempt: 0,
        maxReconnectAttempts: settings.maxReconnectAttempts,
        reconnectCountdownSec: null,
        logs,
      });
    }
  }

  disconnect(): void {
    this.clearTimers();
    if (this.transport) {
      this.transport.disconnect();
    }
    this.emit({
      phase: 'disconnected',
      statusLabel: 'Disconnected',
      message: 'Receiver returned to standby. Ready when transport integration is enabled.',
      technicalDetail: null,
      errorCode: null,
      reconnectAttempt: 0,
      reconnectCountdownSec: null,
      logs: this.appendLog('info', 'Connection attempt cleared; receiver returned to standby.'),
    });
  }

  clearError(): void {
    if (this.state.phase === 'error' || this.state.phase === 'reconnecting') {
      this.disconnect();
    }
  }
}

export const connectionManager = new ConnectionManager();
