import React, { useState } from 'react';
import { RefreshCw, Copy, Check } from 'lucide-react';
import type { DiagnosticsReport, SupportLevel } from '../diagnostics/diagnostics';
import type { RemoteKeyEventInfo } from '../navigation/useRemoteNavigation';
import { SupportStatus } from './StatusIndicator';

interface DiagnosticsViewProps {
  report: DiagnosticsReport | null;
  running: boolean;
  onRerun: () => void;
  lastKey: RemoteKeyEventInfo | null;
}

function boolToLevel(val: boolean): SupportLevel {
  return val ? 'supported' : 'unsupported';
}

export const DiagnosticsView: React.FC<DiagnosticsViewProps> = ({
  report,
  running,
  onRerun,
  lastKey,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyJson = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be restricted on some TV browsers
      setCopied(false);
    }
  };

  if (!report) {
    return (
      <div className="bg-[#10141C] border border-[#1F2733] rounded-xl p-12 text-center space-y-3">
        <RefreshCw className="w-6 h-6 text-blue-400 animate-spin mx-auto" aria-hidden="true" />
        <p className="text-sm text-slate-300">Running runtime hardware and codec probes...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-white">Runtime Diagnostics</h1>
          <p className="text-sm text-slate-400 max-w-[68ch] leading-relaxed">
            Live browser and hardware capability probes executed at{' '}
            <span className="font-mono tabular-nums text-slate-300">
              {new Date(report.timestamp).toLocaleTimeString()}
            </span>
            . Test this screen directly on Samsung UA32T4600AKBXL before implementing transport signaling.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            data-focusable="true"
            onClick={handleCopyJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#151B26] border border-[#2E3A4D] text-sm font-medium text-slate-200 hover:bg-[#1E2738] whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4 text-slate-400" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied JSON' : 'Copy Report'}</span>
          </button>

          <button
            type="button"
            data-focusable="true"
            onClick={onRerun}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-70 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{running ? 'Probing...' : 'Re-run Probes'}</span>
          </button>
        </div>
      </div>

      {/* Top Capability Summary Strip */}
      <section className="bg-[#10141C] border border-[#1F2733] rounded-xl grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[#1F2733]">
        <div className="p-5 space-y-2">
          <div className="text-xs text-slate-400">WebRTC API</div>
          <SupportStatus
            level={boolToLevel(report.webrtc.available)}
            label={report.webrtc.available ? 'Available' : 'Missing'}
          />
          <div className="font-mono text-[11px] text-slate-500">
            {report.webrtc.h264Advertised ? 'H.264 advertised' : 'Codec check n/a'}
          </div>
        </div>

        <div className="p-5 space-y-2">
          <div className="text-xs text-slate-400">WebSocket API</div>
          <SupportStatus
            level={boolToLevel(report.websocket.available)}
            label={report.websocket.available ? 'Available' : 'Missing'}
          />
          <div className="font-mono text-[11px] text-slate-500">
            {report.websocket.binaryTypeSupported ? 'Binary frames OK' : 'Text only'}
          </div>
        </div>

        <div className="p-5 space-y-2">
          <div className="text-xs text-slate-400">MediaSource</div>
          <SupportStatus
            level={
              report.mediaSource.standard
                ? 'supported'
                : report.mediaSource.managed
                  ? 'partial'
                  : 'unsupported'
            }
            label={
              report.mediaSource.standard
                ? 'Available'
                : report.mediaSource.managed
                  ? 'Managed MSE'
                  : 'Missing'
            }
          />
          <div className="font-mono text-[11px] text-slate-500">
            {report.mediaSource.changeTypeSupported ? 'changeType OK' : 'No changeType'}
          </div>
        </div>

        <div className="p-5 space-y-2">
          <div className="text-xs text-slate-400">Tizen Globals</div>
          <SupportStatus
            level={
              report.browser.hasTizenGlobal || report.browser.hasWebApisGlobal
                ? 'supported'
                : 'unavailable'
            }
            label={
              report.browser.hasTizenGlobal || report.browser.hasWebApisGlobal
                ? 'Detected'
                : 'Web Browser'
            }
          />
          <div className="font-mono text-[11px] text-slate-500">
            {report.browser.tizenVersion ? `Tizen ${report.browser.tizenVersion}` : 'No .wgt host'}
          </div>
        </div>

        <div className="p-5 space-y-2 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-400">Screen Dimensions</div>
          <div className="font-mono tabular-nums text-sm font-semibold text-white">
            {report.display.screenWidth}×{report.display.screenHeight}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-slate-500">
            Viewport {report.display.innerWidth}×{report.display.innerHeight} · {report.display.devicePixelRatio}x DPR
          </div>
        </div>
      </section>

      {/* H.264 Playback Matrix */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-white">H.264 Playback Capability</h2>
          <span className="text-xs text-slate-400">
            Probed via HTMLVideoElement.canPlayType, MediaSource, and WebCodecs
          </span>
        </div>

        <div className="bg-[#10141C] border border-[#1F2733] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#1F2733] text-xs font-medium text-slate-400">
                <th className="py-3.5 px-5">Profile / Level</th>
                <th className="py-3.5 px-4">Codec String</th>
                <th className="py-3.5 px-4">canPlayType</th>
                <th className="py-3.5 px-4">MediaSource</th>
                <th className="py-3.5 px-4">WebCodecs</th>
                <th className="py-3.5 px-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2733] text-sm">
              {report.h264Profiles.map((codec) => (
                <tr key={codec.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-5 font-medium text-slate-100">{codec.label}</td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-400">{codec.codecString}</td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                    {codec.canPlayType || '"" (no)'}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                    {codec.mseSupported === null ? 'n/a' : codec.mseSupported ? 'yes' : 'no'}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                    {codec.webCodecsSupported === null
                      ? 'n/a'
                      : codec.webCodecsSupported
                        ? 'yes'
                        : 'no'}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <div className="inline-flex justify-end">
                      <SupportStatus level={codec.status} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Video APIs + Secondary Codecs */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Video Playback APIs</h2>
          <div className="bg-[#10141C] border border-[#1F2733] rounded-xl divide-y divide-[#1F2733]">
            {report.videoSinks.map((sink) => (
              <div key={sink.kind} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-medium text-white">{sink.label}</div>
                  <div className="text-xs text-slate-400 leading-relaxed">{sink.detail}</div>
                </div>
                <SupportStatus
                  level={sink.available ? 'supported' : 'unavailable'}
                  label={sink.available ? 'Available' : 'Absent'}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Additional Video Codecs</h2>
          <div className="bg-[#10141C] border border-[#1F2733] rounded-xl divide-y divide-[#1F2733]">
            {report.otherCodecs.map((codec) => (
              <div key={codec.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white">{codec.label}</div>
                  <div className="font-mono text-xs text-slate-500 truncate">
                    {codec.mimeType}
                  </div>
                </div>
                <SupportStatus level={codec.status} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WebRTC, WebSocket & Network Exposure */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Transport &amp; WebRTC Details</h2>
          <div className="bg-[#10141C] border border-[#1F2733] rounded-xl divide-y divide-[#1F2733] text-sm">
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">RTCPeerConnection</span>
              <span className="font-mono text-slate-200">
                {report.webrtc.hasRTCPeerConnection ? 'true' : 'false'}
              </span>
            </div>
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">Advertised Video Codecs</span>
              <span className="font-mono text-xs text-slate-200 text-right max-w-[60%] truncate">
                {report.webrtc.videoCodecs.length > 0
                  ? report.webrtc.videoCodecs.join(', ')
                  : report.webrtc.hasGetCapabilities
                    ? 'None returned'
                    : 'API not exposed'}
              </span>
            </div>
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">Page Protocol / Secure Context</span>
              <span className="font-mono text-slate-200">
                {report.websocket.pageProtocol} · {report.websocket.secureContext ? 'secure' : 'insecure'}
              </span>
            </div>
            <div className="px-5 py-3.5 space-y-1">
              <div className="flex justify-between gap-4">
                <span className="text-slate-400">Mixed-Content Note</span>
                <span className="font-mono text-xs text-amber-300">
                  {report.websocket.mixedContentWarning ? 'HTTPS active' : 'Local HTTP/file'}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                HTTPS previews block unencrypted ws:// LAN sockets. When packaged as a Tizen .wgt, file:// context permits direct local LAN signaling.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Network, Display &amp; Audio</h2>
          <div className="bg-[#10141C] border border-[#1F2733] rounded-xl divide-y divide-[#1F2733] text-sm">
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">Network Information API</span>
              <span className="font-mono text-slate-200">
                {report.network.connectionApiExposed ? 'Exposed' : 'Not exposed'}
              </span>
            </div>
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">Connection Estimate</span>
              <span className="font-mono tabular-nums text-xs text-slate-200">
                {report.network.connectionApiExposed
                  ? `${report.network.effectiveType || 'n/a'} · ${report.network.downlinkMbps ?? 'n/a'} Mbps · ${report.network.rttMs ?? 'n/a'} ms`
                  : 'Unavailable (requires Tizen API)'}
              </span>
            </div>
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">Web Audio / Codecs</span>
              <span className="font-mono text-xs text-slate-200">
                {report.audio.webAudioAvailable ? 'AudioCtx OK' : 'No AudioCtx'} · AAC:{' '}
                {report.audio.aacSupport || 'no'} · Opus: {report.audio.opusSupport || 'no'}
              </span>
            </div>
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">Color Depth / HDR</span>
              <span className="font-mono tabular-nums text-slate-200">
                {report.display.colorDepth}-bit · HDR {report.display.hdrDynamicRangeHigh ? 'yes' : 'no'}
              </span>
            </div>
            <div className="px-5 py-3.5 flex justify-between gap-4">
              <span className="text-slate-400">Last Remote Key Pressed</span>
              <span className="font-mono tabular-nums text-xs text-blue-300">
                {lastKey ? `${lastKey.label} (code ${lastKey.keyCode})` : 'Press any remote/arrow key'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Browser Engine & User Agent */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Browser Engine &amp; User Agent</h2>
        <div className="bg-[#10141C] border border-[#1F2733] rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div>
              <span className="text-slate-400">Detected Engine: </span>
              <span className="font-medium text-white">{report.browser.engineLabel}</span>
            </div>
            <div>
              <span className="text-slate-400">Platform: </span>
              <span className="font-mono text-slate-200">{report.browser.platform}</span>
            </div>
            <div>
              <span className="text-slate-400">CPU Cores: </span>
              <span className="font-mono tabular-nums text-slate-200">
                {report.browser.hardwareConcurrency ?? 'n/a'}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Memory: </span>
              <span className="font-mono tabular-nums text-slate-200">
                {report.browser.deviceMemoryGb !== null
                  ? `${report.browser.deviceMemoryGb} GB`
                  : 'n/a'}
              </span>
            </div>
          </div>
          <div className="pt-3 border-t border-[#1F2733] font-mono text-xs text-slate-400 break-all leading-relaxed">
            {report.browser.userAgent}
          </div>
        </div>
      </section>
    </div>
  );
};
