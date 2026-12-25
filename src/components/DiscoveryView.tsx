import React, { useState } from 'react';
import { Search, Plus, Trash2, Check, Tablet, Info, RefreshCw } from 'lucide-react';
import {
  deviceDiscovery,
  validateSenderHost,
  type DiscoveredSender,
  type DiscoveryScanResult,
} from '../discovery/deviceDiscovery';
import type { DiscoveryMode, ReceiverSettings } from '../settings/settings';

interface DiscoveryViewProps {
  settings: ReceiverSettings;
  savedSenders: DiscoveredSender[];
  onUpdateSettings: (patch: Partial<ReceiverSettings>) => void;
  onSendersChange: (senders: DiscoveredSender[]) => void;
  onSelectSender: (sender: DiscoveredSender) => void;
}

const DISCOVERY_MODES: Array<{ id: DiscoveryMode; label: string; description: string }> = [
  {
    id: 'manual',
    label: 'Manual LAN IP',
    description: 'Reliable in browser preview and TV builds without multicast permissions.',
  },
  {
    id: 'lan_ws',
    label: 'LAN WebSocket Beacon',
    description: 'Queries a local signaling socket running on the Android sender app.',
  },
  {
    id: 'tizen_mdns',
    label: 'Tizen mDNS Service',
    description: 'Reserved for native Tizen .wgt builds with network discovery privileges.',
  },
];

export const DiscoveryView: React.FC<DiscoveryViewProps> = ({
  settings,
  savedSenders,
  onUpdateSettings,
  onSendersChange,
  onSelectSender,
}) => {
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<DiscoveryScanResult | null>(null);
  const [name, setName] = useState('Lenovo Tab Plus');
  const [model, setModel] = useState('Lenovo Tab Plus (Android)');
  const [host, setHost] = useState(settings.manualSenderHost);
  const [port, setPort] = useState(String(settings.manualSenderPort));
  const [formError, setFormError] = useState<string | null>(null);

  const handleScan = async () => {
    setScanning(true);
    deviceDiscovery.setMode(settings.discoveryMode);
    const result = await deviceDiscovery.startScan(900);
    setScanResult(result);
    onSendersChange(result.senders);
    setScanning(false);
  };

  const handleAddSender = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const hostValidation = validateSenderHost(host);
    if (!hostValidation.valid) {
      setFormError(hostValidation.reason || 'Invalid sender IP or hostname.');
      return;
    }

    const parsedPort = Number(port);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setFormError('Port must be a whole number between 1 and 65535.');
      return;
    }

    deviceDiscovery.addManualSender(name, hostValidation.normalized, parsedPort, model);
    const updated = deviceDiscovery.getManualSenders();
    onSendersChange(updated);
    onUpdateSettings({
      manualSenderHost: hostValidation.normalized,
      manualSenderPort: parsedPort,
    });
  };

  const handleRemove = (id: string) => {
    const updated = deviceDiscovery.removeManualSender(id);
    onSendersChange(updated);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-white">Device Discovery</h1>
          <p className="text-sm text-slate-400 max-w-[65ch] leading-relaxed">
            Configure local LAN discovery adapters for your Lenovo Tab Plus sender. No simulated devices are shown.
          </p>
        </div>

        <button
          type="button"
          data-focusable="true"
          onClick={handleScan}
          disabled={scanning}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-70 whitespace-nowrap cursor-pointer shrink-0"
        >
          {scanning ? (
            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{scanning ? 'Scanning...' : 'Scan Network'}</span>
        </button>
      </div>

      {/* Discovery Mode Selector */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">Discovery Method</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DISCOVERY_MODES.map((mode) => {
            const active = settings.discoveryMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                data-focusable="true"
                onClick={() => onUpdateSettings({ discoveryMode: mode.id })}
                aria-pressed={active}
                className={`text-left rounded-xl p-5 border cursor-pointer space-y-2 ${
                  active
                    ? 'bg-[#151D2B] border-blue-500/80'
                    : 'bg-[#10141C] border-[#1F2733] hover:border-[#2E3A4D]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{mode.label}</span>
                  {active && (
                    <span className="text-xs font-medium text-blue-400">Selected</span>
                  )}
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{mode.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Honest Scan Feedback */}
      {scanResult && (
        <div className="bg-[#10141C] border border-[#1F2733] rounded-xl p-5 flex items-start gap-3.5">
          <Info className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-white">
              <span>{scanResult.message}</span>
              <span className="font-mono text-xs font-normal text-slate-500">
                · {new Date(scanResult.timestamp).toLocaleTimeString()}
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">{scanResult.detail}</p>
          </div>
        </div>
      )}

      {/* Main Split: Manual Sender Form + Saved Senders List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddSender}
          className="lg:col-span-5 bg-[#10141C] border border-[#1F2733] rounded-xl p-6 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">Add Sender Endpoint</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Saved locally on this TV/browser so Milestone 2 signaling can connect directly over your home Wi-Fi.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Display Name</span>
              <input
                type="text"
                data-focusable="true"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Lenovo Tab Plus"
                className="w-full h-11 px-3.5 rounded-lg bg-[#080A0F] border border-[#2E3A4D] text-sm text-white placeholder:text-slate-600 focus:border-blue-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Device Model</span>
              <input
                type="text"
                data-focusable="true"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Lenovo Tab Plus (Android)"
                className="w-full h-11 px-3.5 rounded-lg bg-[#080A0F] border border-[#2E3A4D] text-sm text-white placeholder:text-slate-600 focus:border-blue-500"
              />
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="col-span-2 block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">LAN IP / Hostname</span>
                <input
                  type="text"
                  data-focusable="true"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="192.168.1.42"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#080A0F] border border-[#2E3A4D] text-sm font-mono text-white placeholder:text-slate-600 focus:border-blue-500"
                />
              </label>

              <label className="col-span-1 block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Port</span>
                <input
                  type="number"
                  data-focusable="true"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#080A0F] border border-[#2E3A4D] text-sm font-mono tabular-nums text-white focus:border-blue-500"
                />
              </label>
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-400">
              {formError}
            </p>
          )}

          <button
            type="submit"
            data-focusable="true"
            className="w-full h-11 rounded-lg bg-[#1A2436] border border-[#2E3A4D] hover:bg-[#222F47] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Save Sender Endpoint</span>
          </button>
        </form>

        {/* Saved Endpoints List */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-base font-semibold text-white">Configured Senders</h2>
            <span className="font-mono tabular-nums text-xs text-slate-400">
              {savedSenders.length} saved
            </span>
          </div>

          <div className="bg-[#10141C] border border-[#1F2733] rounded-xl overflow-hidden divide-y divide-[#1F2733]">
            {savedSenders.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Tablet className="w-8 h-8 text-slate-600 mx-auto" strokeWidth={1.5} aria-hidden="true" />
                <p className="text-sm font-medium text-slate-200">No sender devices saved yet</p>
                <p className="text-xs text-slate-400 max-w-[40ch] mx-auto leading-relaxed">
                  Add your Lenovo Tab Plus LAN IP address using the form to prepare the receiver for local pairing.
                </p>
              </div>
            ) : (
              savedSenders.map((sender) => {
                const isSelected =
                  settings.manualSenderHost === sender.host &&
                  settings.manualSenderPort === sender.port;
                return (
                  <div
                    key={sender.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="text-sm font-semibold text-white truncate">
                          {sender.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          · {sender.verified ? 'Verified' : 'Unverified (manual)'}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-xs text-slate-400">
                        {sender.host}:{sender.port} · {sender.model}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-focusable="true"
                        onClick={() => onSelectSender(sender)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600/20 text-blue-300 border border-blue-500/50'
                            : 'bg-[#151B26] text-slate-200 border border-[#2E3A4D] hover:bg-[#1E2738]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>{isSelected ? 'Active Target' : 'Use Target'}</span>
                      </button>

                      <button
                        type="button"
                        data-focusable="true"
                        aria-label={`Remove ${sender.name}`}
                        onClick={() => handleRemove(sender.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
