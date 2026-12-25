import React from 'react';
import { Power, RefreshCw } from 'lucide-react';
import type { ConnectionPhase } from '../connection/connectionManager';

export type AppTab = 'receiver' | 'discovery' | 'diagnostics' | 'settings';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  connectionPhase: ConnectionPhase;
  onPrimaryConnectAction: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'receiver', label: 'Receiver' },
  { id: 'discovery', label: 'Discovery' },
  { id: 'diagnostics', label: 'Diagnostics' },
  { id: 'settings', label: 'Settings' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  connectionPhase,
  onPrimaryConnectAction,
}) => {
  const isBusy = connectionPhase === 'checking' || connectionPhase === 'reconnecting';
  const isConnected = connectionPhase === 'connected';

  return (
    <header className="w-full border-b border-[#1F2733] bg-[#080A0F]/95 sticky top-0 z-30">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark only */}
        <button
          type="button"
          data-focusable="true"
          onClick={() => onSelectTab('receiver')}
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 rounded-md px-1 py-1 cursor-pointer"
        >
          DroidLink TV
        </button>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-focusable="true"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-2 px-1 text-sm font-medium whitespace-nowrap shrink-0 rounded-sm cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[13px] h-[2px] bg-blue-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          data-focusable="true"
          onClick={onPrimaryConnectAction}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            isConnected || isBusy
              ? 'bg-[#151B26] text-slate-100 border border-[#2E3A4D] hover:bg-[#1E2635]'
              : 'bg-blue-600 text-white hover:bg-blue-500'
          }`}
        >
          {isBusy ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Power className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{isConnected ? 'Disconnect' : isBusy ? 'Cancel' : 'Connect'}</span>
        </button>
      </div>
    </header>
  );
};
