import type { DiscoveryMode } from '../settings/settings';

export type DiscoveryState = 'idle' | 'scanning' | 'unavailable' | 'ready';

export interface DiscoveredSender {
  id: string;
  name: string;
  model: string;
  host: string;
  port: number;
  source: 'manual' | 'lan_ws' | 'tizen_mdns';
  protocol: 'webrtc' | 'udp' | 'unknown';
  lastSeenAt: number;
  verified: boolean;
  notes?: string;
}

export interface DiscoveryScanResult {
  state: DiscoveryState;
  message: string;
  detail: string;
  timestamp: number;
  senders: DiscoveredSender[];
}

export interface IDeviceDiscovery {
  readonly mode: DiscoveryMode;
  startScan(timeoutMs?: number): Promise<DiscoveryScanResult>;
  stopScan(): void;
  getManualSenders(): DiscoveredSender[];
  addManualSender(name: string, host: string, port: number, model?: string): DiscoveredSender;
  removeManualSender(id: string): DiscoveredSender[];
}

const MANUAL_SENDERS_KEY = 'droidlink_tv_manual_senders_v1';

/**
 * Validates an IPv4 address or simple LAN hostname (no URL schemes or paths).
 */
export function validateSenderHost(raw: string): { valid: boolean; reason?: string; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Enter a LAN IP address or hostname.', normalized: '' };
  }
  const ipv4Pattern =
    /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
  const hostnamePattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

  if (ipv4Pattern.test(trimmed) || hostnamePattern.test(trimmed)) {
    return { valid: true, normalized: trimmed };
  }
  return {
    valid: false,
    reason: 'Use a valid IPv4 address (e.g. 192.168.1.42) or local hostname.',
    normalized: trimmed,
  };
}

export function isTizenRuntimeAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.tizen || w.webapis);
}

export class ReceiverDeviceDiscovery implements IDeviceDiscovery {
  private _mode: DiscoveryMode;
  private abortController: AbortController | null = null;

  constructor(mode: DiscoveryMode = 'manual') {
    this._mode = mode;
  }

  get mode(): DiscoveryMode {
    return this._mode;
  }

  setMode(mode: DiscoveryMode): void {
    this._mode = mode;
  }

  getManualSenders(): DiscoveredSender[] {
    try {
      const raw = window.localStorage.getItem(MANUAL_SENDERS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as DiscoveredSender[]) : [];
    } catch {
      return [];
    }
  }

  private persistManualSenders(list: DiscoveredSender[]): void {
    try {
      window.localStorage.setItem(MANUAL_SENDERS_KEY, JSON.stringify(list));
    } catch {
      // Safe fallback when storage is unavailable
    }
  }

  addManualSender(
    name: string,
    host: string,
    port: number,
    model = 'Lenovo Tab Plus (Android)'
  ): DiscoveredSender {
    const existing = this.getManualSenders();
    const id = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const entry: DiscoveredSender = {
      id,
      name: name.trim() || `Sender ${host}`,
      model: model.trim() || 'Android Sender',
      host: host.trim(),
      port,
      source: 'manual',
      protocol: 'unknown',
      lastSeenAt: Date.now(),
      verified: false,
      notes: 'Saved manually. Not yet verified over LAN.',
    };
    const updated = [entry, ...existing.filter((s) => !(s.host === entry.host && s.port === entry.port))];
    this.persistManualSenders(updated);
    return entry;
  }

  removeManualSender(id: string): DiscoveredSender[] {
    const updated = this.getManualSenders().filter((s) => s.id !== id);
    this.persistManualSenders(updated);
    return updated;
  }

  stopScan(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  /**
   * Honest discovery probe: browsers cannot send raw mDNS/SSDP UDP multicast packets.
   * When packaged for Tizen, this interface binds to native network discovery APIs
   * or a local LAN WebSocket beacon on the sender tablet.
   */
  async startScan(timeoutMs = 1200): Promise<DiscoveryScanResult> {
    this.stopScan();
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    const manualSenders = this.getManualSenders();
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, Math.min(timeoutMs, 900));
      signal.addEventListener(
        'abort',
        () => {
          window.clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
    });

    if (signal.aborted) {
      return {
        state: 'idle',
        message: 'Discovery cancelled',
        detail: 'No active scan is running.',
        timestamp: Date.now(),
        senders: manualSenders,
      };
    }

    if (this._mode === 'tizen_mdns') {
      const hasTizen = isTizenRuntimeAvailable();
      return {
        state: hasTizen ? 'idle' : 'unavailable',
        message: hasTizen
          ? 'Tizen runtime detected — mDNS listener not bound'
          : 'Tizen mDNS unavailable in standard web browser',
        detail: hasTizen
          ? 'Register the native service discovery privilege in config.xml and implement the Tizen service handler in Milestone 2.'
          : 'Browsers cannot open raw UDP multicast sockets (224.0.0.251:5353). Package as a Tizen .wgt or enter your Lenovo Tab Plus LAN IP manually.',
        timestamp: Date.now(),
        senders: manualSenders,
      };
    }

    if (this._mode === 'lan_ws') {
      return {
        state: 'unavailable',
        message: 'No LAN WebSocket beacon active',
        detail:
          'LAN WebSocket discovery requires the DroidLink Android sender app running a local signaling socket on the same subnet. No automatic senders responded.',
        timestamp: Date.now(),
        senders: manualSenders,
      };
    }

    return {
      state: manualSenders.length > 0 ? 'ready' : 'idle',
      message:
        manualSenders.length > 0
          ? `${manualSenders.length} saved endpoint${manualSenders.length === 1 ? '' : 's'} ready for Milestone 2`
          : 'No sender endpoints configured',
      detail:
        'Manual entry avoids browser multicast restrictions. Add your Lenovo Tab Plus LAN IP and port below to prepare the receiver.',
      timestamp: Date.now(),
      senders: manualSenders,
    };
  }
}

export const deviceDiscovery = new ReceiverDeviceDiscovery('manual');
