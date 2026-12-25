import React, { useState } from 'react';
import { RotateCcw, Terminal, Check, Copy } from 'lucide-react';
import {
  TARGET_HARDWARE,
  type DecoderPreference,
  type ReceiverSettings,
  type TransportPreference,
} from '../settings/settings';

interface SettingsViewProps {
  settings: ReceiverSettings;
  onUpdateSettings: (patch: Partial<ReceiverSettings>) => void;
  onResetSettings: () => void;
}

const BUILD_COMMANDS = `npm run build:tizen
cp tizen/config.xml dist/config.xml
tizen package -t wgt -s <YourProfile> -- dist
sdb connect <TV_IP>:26101
tizen install -n DroidLinkTV.wgt -t <TV_DEVICE_ID>`;

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetSettings,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);

  const copyCommands = async () => {
    try {
      await navigator.clipboard.writeText(BUILD_COMMANDS);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
          <p className="text-sm text-slate-400 leading-relaxed max-w-[64ch]">
            Configure transport interfaces, reconnection rules, audio sync offset, and TV overscan safe margins. Preferences persist locally in your browser.
          </p>
        </div>

        <button
          type="button"
          data-focusable="true"
          onClick={onResetSettings}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#151B26] border border-[#2E3A4D] text-xs font-semibold text-slate-200 hover:bg-[#1E2738] whitespace-nowrap cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Operational Settings */}
        <div className="lg:col-span-7 space-y-6">
          {/* Receiver & Transport */}
          <section className="bg-[#10141C] border border-[#1F2733] rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-white">Receiver &amp; Transport Layer</h2>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Receiver Name</span>
              <input
                type="text"
                data-focusable="true"
                value={settings.receiverName}
                onChange={(e) => onUpdateSettings({ receiverName: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080A0F] border border-[#2E3A4D] text-sm text-white focus:border-blue-500"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Transport Adapter</span>
                <select
                  data-focusable="true"
                  value={settings.transportPreference}
                  onChange={(e) =>
                    onUpdateSettings({
                      transportPreference: e.target.value as TransportPreference,
                    })
                  }
                  className="w-full h-11 px-3 rounded-lg bg-[#080A0F] border border-[#2E3A4D] text-sm text-white focus:border-blue-500"
                >
                  <option value="webrtc">WebRTC (ICE/DTLS/SRTP)</option>
                  <option value="udp">Custom Low-Latency UDP (bridge required)</option>
                  <option value="auto">Auto (select best supported)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Video Decoder Sink</span>
                <select
                  data-focusable="true"
                  value={settings.decoderPreference}
                  onChange={(e) =>
                    onUpdateSettings({
                      decoderPreference: e.target.value as DecoderPreference,
                    })
                  }
                  className="w-full h-11 px-3 rounded-lg bg-[#080A0F] border border-[#2E3A4D] text-sm text-white focus:border-blue-500"
                >
                  <option value="auto">Auto-detect at runtime</option>
                  <option value="avplay">Samsung Tizen AVPlay</option>
                  <option value="mse">MediaSource Extensions (MSE)</option>
                  <option value="webcodecs">WebCodecs VideoDecoder</option>
                </select>
              </label>
            </div>
          </section>

          {/* Reconnection Policy */}
          <section className="bg-[#10141C] border border-[#1F2733] rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-white">Reconnection Policy</h2>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-200">Automatic Reconnect</div>
                <div className="text-xs text-slate-400">
                  Retry transient network disconnects (never loops on unsupported APIs).
                </div>
              </div>
              <button
                type="button"
                data-focusable="true"
                role="switch"
                aria-checked={settings.autoReconnect}
                onClick={() => onUpdateSettings({ autoReconnect: !settings.autoReconnect })}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  settings.autoReconnect
                    ? 'bg-blue-600/20 border-blue-500/60 text-blue-300'
                    : 'bg-[#080A0F] border-[#2E3A4D] text-slate-400'
                }`}
              >
                {settings.autoReconnect ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#1F2733]">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Max Retries ({settings.maxReconnectAttempts})
                </span>
                <input
                  type="range"
                  data-focusable="true"
                  min={1}
                  max={10}
                  value={settings.maxReconnectAttempts}
                  onChange={(e) =>
                    onUpdateSettings({ maxReconnectAttempts: Number(e.target.value) })
                  }
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Retry Delay ({settings.reconnectDelaySec}s)
                </span>
                <input
                  type="range"
                  data-focusable="true"
                  min={2}
                  max={15}
                  value={settings.reconnectDelaySec}
                  onChange={(e) =>
                    onUpdateSettings({ reconnectDelaySec: Number(e.target.value) })
                  }
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </label>
            </div>
          </section>

          {/* Audio & TV Display */}
          <section className="bg-[#10141C] border border-[#1F2733] rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-white">Audio &amp; Display</h2>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-200">TV Overscan Safe Margin</div>
                <div className="text-xs text-slate-400">
                  Adds a 4% outer inset to prevent bezel clipping on Samsung HD Ready panels.
                </div>
              </div>
              <button
                type="button"
                data-focusable="true"
                role="switch"
                aria-checked={settings.overscanSafeMargin}
                onClick={() =>
                  onUpdateSettings({ overscanSafeMargin: !settings.overscanSafeMargin })
                }
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  settings.overscanSafeMargin
                    ? 'bg-blue-600/20 border-blue-500/60 text-blue-300'
                    : 'bg-[#080A0F] border-[#2E3A4D] text-slate-400'
                }`}
              >
                {settings.overscanSafeMargin ? 'On (4%)' : 'Off (0%)'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#1F2733]">
              <div>
                <div className="text-sm font-medium text-slate-200">Audio Output Muted</div>
                <div className="text-xs text-slate-400">
                  Controls receiver AudioPlaybackSink default mute state.
                </div>
              </div>
              <button
                type="button"
                data-focusable="true"
                role="switch"
                aria-checked={settings.audioMuted}
                onClick={() => onUpdateSettings({ audioMuted: !settings.audioMuted })}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  settings.audioMuted
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                    : 'bg-[#080A0F] border-[#2E3A4D] text-slate-300'
                }`}
              >
                {settings.audioMuted ? 'Muted' : 'Unmuted'}
              </button>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#1F2733]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Lip-Sync Offset</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {settings.audioOffsetMs > 0 ? `+${settings.audioOffsetMs}` : settings.audioOffsetMs} ms
                </span>
              </div>
              <input
                type="range"
                data-focusable="true"
                min={-250}
                max={250}
                step={5}
                value={settings.audioOffsetMs}
                onChange={(e) => onUpdateSettings({ audioOffsetMs: Number(e.target.value) })}
                className="w-full accent-blue-500 cursor-pointer"
              />
            </div>
          </section>
        </div>

        {/* Right column: Tizen Packaging & Architecture Guide */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-[#10141C] border border-[#1F2733] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <h2 className="text-base font-semibold text-white">Samsung Tizen Packaging (.wgt)</h2>
              </div>
              <button
                type="button"
                data-focusable="true"
                onClick={copyCommands}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                {copiedCmd ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              This repository includes a relative-path build script (<code className="font-mono text-slate-200">build:tizen</code>) and a starter manifest at <code className="font-mono text-slate-200">tizen/config.xml</code> configured for {TARGET_HARDWARE.model}.
            </p>

            <pre className="p-4 rounded-lg bg-[#080A0F] border border-[#1F2733] font-mono text-[11px] leading-relaxed text-slate-300 overflow-x-auto">
              {BUILD_COMMANDS}
            </pre>

            <ol className="space-y-2 text-xs text-slate-400 leading-relaxed list-decimal list-inside pt-1">
              <li>Enable Developer Mode on the TV (Apps screen, enter <code className="font-mono text-slate-200">12345</code>) and enter your PC IP.</li>
              <li>Create a Samsung Certificate profile in Tizen Studio Device Manager.</li>
              <li>Install the packaged <code className="font-mono text-slate-200">.wgt</code> and launch Diagnostics on the TV to record real H.264 &amp; WebRTC support.</li>
            </ol>
          </section>

          <section className="bg-[#10141C] border border-[#1F2733] rounded-xl p-6 space-y-3">
            <h2 className="text-base font-semibold text-white">Target Hardware Spec</h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">TV Model</dt>
                <dd className="font-mono text-slate-200 text-right">{TARGET_HARDWARE.model}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Firmware</dt>
                <dd className="font-mono text-slate-200 text-right">{TARGET_HARDWARE.firmware}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Panel</dt>
                <dd className="font-mono text-slate-200 text-right">{TARGET_HARDWARE.panelResolution}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Planned Sender</dt>
                <dd className="font-mono text-slate-200 text-right">{TARGET_HARDWARE.senderModel}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
};
