/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar, type AppTab } from './components/TopBar';
import { ReceiverView } from './components/ReceiverView';
import { DiscoveryView } from './components/DiscoveryView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { SettingsView } from './components/SettingsView';
import { RemoteHintBar } from './components/RemoteHintBar';
import {
  MIRROR_PROFILES,
  loadSettings,
  resetSettings,
  saveSettings,
  type MirrorProfileId,
  type ReceiverSettings,
} from './settings/settings';
import { deviceDiscovery, type DiscoveredSender } from './discovery/deviceDiscovery';
import { connectionManager, type ConnectionSnapshot } from './connection/connectionManager';
import {
  getNetworkSnapshot,
  runFullDiagnostics,
  type DiagnosticsReport,
  type NetworkInfoSnapshot,
} from './diagnostics/diagnostics';
import { audioPlayback } from './audio/audioPlayback';
import { useRemoteNavigation } from './navigation/useRemoteNavigation';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('receiver');
  const [settings, setSettings] = useState<ReceiverSettings>(() => loadSettings());
  const [savedSenders, setSavedSenders] = useState<DiscoveredSender[]>(() =>
    deviceDiscovery.getManualSenders()
  );
  const [connection, setConnection] = useState<ConnectionSnapshot>(() =>
    connectionManager.getSnapshot()
  );
  const [diagnostics, setDiagnostics] = useState<DiagnosticsReport | null>(null);
  const [diagRunning, setDiagRunning] = useState(false);
  const [network, setNetwork] = useState<NetworkInfoSnapshot>(() => getNetworkSnapshot());

  const activeProfile = useMemo(
    () => MIRROR_PROFILES[settings.activeProfileId],
    [settings.activeProfileId]
  );

  const activeSender = useMemo(() => {
    if (!settings.manualSenderHost) return null;
    return (
      savedSenders.find(
        (s) => s.host === settings.manualSenderHost && s.port === settings.manualSenderPort
      ) || null
    );
  }, [savedSenders, settings.manualSenderHost, settings.manualSenderPort]);

  const executeDiagnostics = useCallback(async () => {
    setDiagRunning(true);
    try {
      const report = await runFullDiagnostics();
      setDiagnostics(report);
      setNetwork(report.network);
    } finally {
      setDiagRunning(false);
    }
  }, []);

  // Subscribe to connection state machine and initialize audio settings
  useEffect(() => {
    const unsubscribe = connectionManager.subscribe(setConnection);
    return unsubscribe;
  }, []);

  useEffect(() => {
    saveSettings(settings);
    audioPlayback.setMuted(settings.audioMuted);
    audioPlayback.setSyncOffsetMs(settings.audioOffsetMs);
    deviceDiscovery.setMode(settings.discoveryMode);
  }, [settings]);

  // Run initial non-intrusive hardware probe on boot and listen to network status events
  useEffect(() => {
    void executeDiagnostics();

    const updateNet = () => setNetwork(getNetworkSnapshot());
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);

    const conn = (
      navigator as unknown as {
        connection?: { addEventListener?: (e: string, cb: () => void) => void; removeEventListener?: (e: string, cb: () => void) => void };
      }
    ).connection;

    conn?.addEventListener?.('change', updateNet);

    return () => {
      window.removeEventListener('online', updateNet);
      window.removeEventListener('offline', updateNet);
      conn?.removeEventListener?.('change', updateNet);
    };
  }, [executeDiagnostics]);

  const handleUpdateSettings = useCallback((patch: Partial<ReceiverSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectProfile = useCallback((id: MirrorProfileId) => {
    setSettings((prev) => ({ ...prev, activeProfileId: id }));
  }, []);

  const handleResetSettings = useCallback(() => {
    const defaults = resetSettings();
    setSettings(defaults);
  }, []);

  const handleConnect = useCallback(() => {
    void connectionManager.connect(settings, activeProfile);
  }, [settings, activeProfile]);

  const handleDisconnect = useCallback(() => {
    connectionManager.disconnect();
  }, []);

  const handlePrimaryConnectAction = useCallback(() => {
    if (
      connection.phase === 'checking' ||
      connection.phase === 'reconnecting' ||
      connection.phase === 'connected'
    ) {
      handleDisconnect();
    } else {
      handleConnect();
    }
  }, [connection.phase, handleConnect, handleDisconnect]);

  const handleSelectSender = useCallback((sender: DiscoveredSender) => {
    setSettings((prev) => ({
      ...prev,
      manualSenderHost: sender.host,
      manualSenderPort: sender.port,
    }));
    setActiveTab('receiver');
  }, []);

  const handleBack = useCallback(() => {
    if (activeTab !== 'receiver') {
      setActiveTab('receiver');
    } else if (connection.phase === 'error' || connection.phase === 'reconnecting') {
      connectionManager.clearError();
    }
  }, [activeTab, connection.phase]);

  const lastKey = useRemoteNavigation({
    onSelectTab: setActiveTab,
    onBack: handleBack,
    onMediaStop: handleDisconnect,
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#080A0F] text-[#F1F5F9]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        connectionPhase={connection.phase}
        onPrimaryConnectAction={handlePrimaryConnectAction}
      />

      <main
        className={`flex-1 w-full max-w-[1440px] mx-auto transition-[padding] duration-200 ${
          settings.overscanSafeMargin ? 'px-10 sm:px-14 lg:px-16 py-8 sm:py-10' : 'px-6 lg:px-10 py-8'
        }`}
      >
        {activeTab === 'receiver' && (
          <ReceiverView
            settings={settings}
            activeProfile={activeProfile}
            connection={connection}
            network={network}
            activeSender={activeSender}
            onSelectProfile={handleSelectProfile}
            onConnect={handleConnect}
            onDisconnect={handleDisconnect}
            onClearError={() => connectionManager.clearError()}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'discovery' && (
          <DiscoveryView
            settings={settings}
            savedSenders={savedSenders}
            onUpdateSettings={handleUpdateSettings}
            onSendersChange={setSavedSenders}
            onSelectSender={handleSelectSender}
          />
        )}

        {activeTab === 'diagnostics' && (
          <DiagnosticsView
            report={diagnostics}
            running={diagRunning}
            onRerun={executeDiagnostics}
            lastKey={lastKey}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onResetSettings={handleResetSettings}
          />
        )}
      </main>

      <RemoteHintBar onSelectTab={setActiveTab} lastKey={lastKey} />
    </div>
  );
}
