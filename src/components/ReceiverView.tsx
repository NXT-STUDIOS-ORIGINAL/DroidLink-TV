import React, { useState } from 'react';
import {
  Power,
  RefreshCw,
  AlertTriangle,
  Monitor,
  Tablet,
  Wifi,
  Gauge,
  Film,
  Gamepad2,
  ArrowRight,
  Check,
  X,
} from 'lucide-react';
import type { ConnectionSnapshot } from '../connection/connectionManager';
import {
  PROFILE_LIST,
  TARGET_HARDWARE,
  type MirrorProfile,
  type MirrorProfileId,
  type ReceiverSettings,
} from '../settings/settings';
import type { DiscoveredSender } from '../discovery/deviceDiscovery';
import { measureDisplayRefreshRate, type NetworkInfoSnapshot } from '../diagnostics/diagnostics';
import { ConnectionStatusText } from './StatusIndicator';
import type { AppTab } from './TopBar';

interface ReceiverViewProps {
  settings: ReceiverSettings;
  activeProfile: MirrorProfile;
  connection: ConnectionSnapshot;
  network: NetworkInfoSnapshot;
  activeSender: DiscoveredSender | null;
  onSelectProfile: (id: MirrorProfileId) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onClearError: () => void;
  onNavigate: (tab: AppTab) => void;
}

const PROFILE_ICON: Record<MirrorProfileId, React.ComponentType<{ className?: string }>> = {
  gaming: Gamepad2,
  movie: Film,
  desktop: Monitor,
};

function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const ReceiverView: React.FC<ReceiverViewProps> = ({
  settings,
  activeProfile,
  connection,
  network,
  activeSender,
  onSelectProfile,
  onConnect,
  onDisconnect,
  onClearError,
  onNavigate,
}) => {
  const [refreshProbe, setRefreshProbe] = useState<{
    running: boolean;
    hz: number | null;
    intervalMs: number | null;
    samples: number | null;
  }>({ running: false, hz: null, intervalMs: null, samples: null });

  const isBusy = connection.phase === 'checking' || connection.phase === 'reconnecting';
  const hasError = connection.phase === 'error';

  const handleMeasureHz = async () => {
    if (refreshProbe.running) return;
    setRefreshProbe((prev) => ({ ...prev, running: true }));
    const res = await measureDisplayRefreshRate(650);
    setRefreshProbe({
      running: false,
      hz: res.hz > 0 ? res.hz : null,
      intervalMs: res.frameIntervalMs > 0 ? res.frameIntervalMs : null,
      samples: res.samples,
    });
  };

  return (
    <div className="space-y-8">
      {/* Error / Reconnection Notice */}
      {(hasError || connection.phase === 'reconnecting') && (
        <div
          role="alert"
          className={`rounded-xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
            connection.phase === 'reconnecting'
              ? 'bg-[#17140D] border-amber-500/35 text-amber-100'
              : 'bg-[#181113] border-red-500/35 text-red-100'
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <AlertTriangle
              className={`w-5 h-5 mt-0.5 shrink-0 ${
                connection.phase === 'reconnecting' ? 'text-amber-400' : 'text-red-400'
              }`}
              aria-hidden="true"
            />
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="text-sm font-semibold text-white">
                  {connection.statusLabel}
                </h2>
                {connection.errorCode && (
                  <span className="font-mono text-xs text-slate-300">
                    · {connection.errorCode}
                  </span>
                )}
                {connection.phase === 'reconnecting' &&
                  connection.reconnectCountdownSec !== null && (
                    <span className="font-mono tabular-nums text-xs text-amber-300">
                      · Attempt {connection.reconnectAttempt}/{connection.maxReconnectAttempts} in{' '}
                      {connection.reconnectCountdownSec}s
                    </span>
                  )}
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">{connection.message}</p>
              {connection.technicalDetail && (
                <p className="text-xs text-slate-400 font-mono leading-relaxed break-words">
                  {connection.technicalDetail}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {connection.phase === 'error' && (
              <button
                type="button"
                data-focusable="true"
                onClick={onConnect}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1F2733] text-white hover:bg-[#2E3A4D] whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              data-focusable="true"
              onClick={onClearError}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-slate-200 hover:bg-white/5 whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{connection.phase === 'reconnecting' ? 'Cancel' : 'Dismiss'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Primary Hero Split: Standby Receiver Canvas + Large Connect Control */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Receiver Control Anchor */}
        <div className="lg:col-span-5 bg-[#10141C] border border-[#1F2733] rounded-xl p-7 lg:p-8 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <ConnectionStatusText
                phase={connection.phase}
                label={connection.statusLabel}
              />
              <span className="font-mono text-xs text-slate-400 whitespace-nowrap">
                Local LAN only
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-[clamp(1.85rem,2.8vw,2.65rem)] font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
                {settings.receiverName}
              </h1>
              <p className="text-sm text-slate-400 leading-relaxed max-w-[44ch]">
                Ultra-low-latency receiver foundation built for direct wireless mirroring from Lenovo Tab Plus without cloud relay servers.
              </p>
            </div>

            <div className="pt-2 border-t border-[#1F2733] space-y-2 text-xs text-slate-400">
              <div className="flex items-center justify-between gap-4">
                <span>Target TV</span>
                <span className="font-mono text-slate-200 text-right">
                  {TARGET_HARDWARE.model}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>Firmware</span>
                <span className="font-mono text-slate-200 text-right">
                  {TARGET_HARDWARE.firmware}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>Transport adapter</span>
                <span className="font-mono text-slate-200 text-right">
                  {settings.transportPreference === 'udp'
                    ? 'Custom UDP (bridge req.)'
                    : 'WebRTC (pending signaling)'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              data-focusable="true"
              onClick={isBusy ? onDisconnect : onConnect}
              className={`w-full h-14 rounded-xl text-base font-semibold inline-flex items-center justify-center gap-3 cursor-pointer whitespace-nowrap ${
                isBusy
                  ? 'bg-[#1A2230] border border-[#2E3A4D] text-white hover:bg-[#232E40]'
                  : 'bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {isBusy ? (
                <RefreshCw className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Power className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              <span>{isBusy ? 'Cancel Connection Attempt' : 'Connect'}</span>
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-focusable="true"
                onClick={() => onNavigate('discovery')}
                className="h-11 rounded-lg bg-[#151B26] border border-[#1F2733] hover:border-[#2E3A4D] text-sm font-medium text-slate-200 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>Device Discovery</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-focusable="true"
                onClick={() => onNavigate('diagnostics')}
                className="h-11 rounded-lg bg-[#151B26] border border-[#1F2733] hover:border-[#2E3A4D] text-sm font-medium text-slate-200 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>Run Diagnostics</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Video Surface Stage (Honest Standby Canvas — No Fake Stream) */}
        <div className="lg:col-span-7 bg-[#10141C] border border-[#1F2733] rounded-xl overflow-hidden flex flex-col justify-between min-h-[300px]">
          <div className="flex-1 relative flex items-center justify-center p-8 bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.08)_0%,rgba(8,10,15,0)_72%)]">
            {/* Subtle alignment frame representing 16:9 broadcast stage */}
            <div className="w-full max-w-[460px] aspect-video flex flex-col items-center justify-center text-center px-6 py-8">
              <Monitor className="w-10 h-10 text-slate-500 mb-4" strokeWidth={1.5} aria-hidden="true" />
              <p className="text-base font-semibold text-slate-100">
                No Active Video Stream
              </p>
              <p className="text-sm text-slate-400 mt-1.5 max-w-[38ch] leading-relaxed">
                This receiver surface binds to WebRTC, MediaSource, WebCodecs, or Tizen AVPlay once hardware signaling is connected in Milestone 2.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono tabular-nums">
                <span>Profile: {activeProfile.name}</span>
                <span aria-hidden="true">·</span>
                <span>Target {activeProfile.targetResolution}</span>
                <span aria-hidden="true">·</span>
                <span>{activeProfile.targetFps} fps</span>
              </div>
            </div>
          </div>

          <div className="border-t border-[#1F2733] px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5 text-slate-300">
              <Tablet className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <span>
                {activeSender
                  ? `${activeSender.name} (${activeSender.host}:${activeSender.port})`
                  : settings.manualSenderHost
                    ? `Target ${settings.manualSenderHost}:${settings.manualSenderPort}`
                    : 'No sender paired — Lenovo Tab Plus expected'}
              </span>
            </div>
            <span className="font-mono text-slate-500">
              {settings.overscanSafeMargin ? 'Overscan margin 4%' : 'Overscan margin 0%'}
            </span>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Telemetry Strip (Strictly Honest Real / Empty Values) */}
      <section
        aria-label="Live receiver metrics"
        className="bg-[#10141C] border border-[#1F2733] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F2733]"
      >
        {/* 1. Resolution & FPS */}
        <div className="p-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Stream Resolution &amp; FPS</span>
            <Monitor className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-white">
            — <span className="text-sm font-normal text-slate-500">fps</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed font-mono tabular-nums">
            No active stream · Target {activeProfile.targetResolution} @ {activeProfile.targetFps}
          </p>
        </div>

        {/* 2. Video Latency Measurement */}
        <div className="p-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Video Latency</span>
            <Gauge className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-white">
            — <span className="text-sm font-normal text-slate-500">ms</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <span className="font-mono tabular-nums truncate">
              {refreshProbe.hz
                ? `Panel ${refreshProbe.hz} Hz (${refreshProbe.intervalMs} ms)`
                : 'Awaiting frame stream'}
            </span>
            <button
              type="button"
              data-focusable="true"
              onClick={handleMeasureHz}
              className="text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              {refreshProbe.running ? 'Measuring...' : 'Test Hz'}
            </button>
          </div>
        </div>

        {/* 3. Network Signal */}
        <div className="p-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Network Signal</span>
            <Wifi className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-white">
            {network.online ? 'Online' : 'Offline'}
          </div>
          <p className="text-xs text-slate-400 leading-relaxed font-mono tabular-nums">
            {network.connectionApiExposed
              ? `${network.type || network.effectiveType || 'Link'} · ${
                  network.downlinkMbps !== null ? `${network.downlinkMbps} Mbps` : 'Mbps n/a'
                } · ${network.rttMs !== null ? `${network.rttMs} ms RTT` : 'RTT n/a'}`
              : 'RSSI unavailable in browser API'}
          </p>
        </div>

        {/* 4. Sender Device Info */}
        <div className="p-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Sender Device</span>
            <Tablet className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="text-xl font-semibold text-white truncate">
            {activeSender ? activeSender.name : 'Not paired'}
          </div>
          <p className="text-xs text-slate-400 leading-relaxed font-mono truncate">
            {activeSender
              ? `${activeSender.model} · ${activeSender.host}`
              : TARGET_HARDWARE.senderModel}
          </p>
        </div>
      </section>

      {/* Latency Pipeline Breakdown + Streaming Profiles */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profiles: Gaming / Movie / Desktop */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-white">Streaming Profiles</h2>
            <span className="text-xs text-slate-400">Target encoder &amp; jitter parameters</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {PROFILE_LIST.map((profile) => {
              const Icon = PROFILE_ICON[profile.id];
              const isActive = settings.activeProfileId === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  data-focusable="true"
                  onClick={() => onSelectProfile(profile.id)}
                  aria-pressed={isActive}
                  className={`text-left rounded-xl p-5 border flex flex-col justify-between gap-5 cursor-pointer ${
                    isActive
                      ? 'bg-[#151D2B] border-blue-500/80'
                      : 'bg-[#10141C] border-[#1F2733] hover:border-[#2E3A4D]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        className={`w-5 h-5 ${isActive ? 'text-blue-400' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-400">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Active</span>
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">{profile.name}</h3>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                        {profile.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] space-y-1.5 font-mono tabular-nums text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Target</span>
                      <span className="text-slate-200">
                        {profile.targetResolution} · {profile.targetFps} fps
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Bitrate</span>
                      <span className="text-slate-200">≤ {profile.maxBitrateMbps} Mbps</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Buffer</span>
                      <span className="text-slate-200">{profile.jitterBufferMs} ms</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Latency Measurement Breakdown & Connection Events */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold text-white">Latency Pipeline</h2>
            <span className="text-xs text-slate-400">Populates on active stream</span>
          </div>

          <div className="bg-[#10141C] border border-[#1F2733] rounded-xl divide-y divide-[#1F2733]">
            {[
              { stage: 'Transport RTT', value: '— ms', note: 'Pending ICE/UDP timestamp echo' },
              { stage: 'Jitter Buffer Target', value: `${activeProfile.jitterBufferMs} ms`, note: `${activeProfile.name} profile setting` },
              { stage: 'Video Decode Time', value: '— ms', note: 'Hardware decoder callback inactive' },
              { stage: 'Display Render Queue', value: refreshProbe.intervalMs ? `${refreshProbe.intervalMs} ms` : '— ms', note: refreshProbe.hz ? `Measured ${refreshProbe.hz} Hz vsync interval` : 'Run Test Hz to measure vsync' },
            ].map((row) => (
              <div key={row.stage} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-200">{row.stage}</div>
                  <div className="text-xs text-slate-500 truncate">{row.note}</div>
                </div>
                <span className="font-mono tabular-nums text-sm font-medium text-slate-200 whitespace-nowrap">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Connection Log */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold text-white">Connection Activity</h2>
          <span className="text-xs text-slate-400">Real state transitions from connectionManager</span>
        </div>
        <div className="bg-[#10141C] border border-[#1F2733] rounded-xl overflow-hidden divide-y divide-[#1F2733]">
          {connection.logs.slice(0, 5).map((entry) => (
            <div
              key={entry.id}
              className="px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 text-xs"
            >
              <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                {formatClock(entry.timestamp)}
              </span>
              <span
                className={`font-mono uppercase text-[11px] w-16 shrink-0 ${
                  entry.level === 'error'
                    ? 'text-red-400'
                    : entry.level === 'warning'
                      ? 'text-amber-400'
                      : 'text-slate-400'
                }`}
              >
                {entry.level}
              </span>
              <span className="text-slate-300 leading-relaxed">{entry.message}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
