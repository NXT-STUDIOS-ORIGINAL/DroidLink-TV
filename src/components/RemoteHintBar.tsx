import React from 'react';
import type { AppTab } from './TopBar';
import type { RemoteKeyEventInfo } from '../navigation/useRemoteNavigation';

interface RemoteHintBarProps {
  onSelectTab: (tab: AppTab) => void;
  lastKey: RemoteKeyEventInfo | null;
}

export const RemoteHintBar: React.FC<RemoteHintBarProps> = ({ onSelectTab, lastKey }) => {
  return (
    <footer className="w-full border-t border-[#1F2733] bg-[#080A0F] mt-auto">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <kbd className="font-mono text-[11px] text-slate-200 px-1.5 py-0.5 rounded bg-[#151B26] border border-[#2E3A4D]">
              Arrows
            </kbd>
            <span>Navigate</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <kbd className="font-mono text-[11px] text-slate-200 px-1.5 py-0.5 rounded bg-[#151B26] border border-[#2E3A4D]">
              OK
            </kbd>
            <span>Select</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <kbd className="font-mono text-[11px] text-slate-200 px-1.5 py-0.5 rounded bg-[#151B26] border border-[#2E3A4D]">
              Return
            </kbd>
            <span>Back</span>
          </span>
          <span aria-hidden="true" className="text-slate-600 hidden sm:inline">
            ·
          </span>
          <div className="hidden sm:flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectTab('receiver')}
              className="inline-flex items-center gap-1.5 hover:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <span className="w-2.5 h-2.5 rounded-xs bg-red-500" aria-hidden="true" />
              <span>Receiver</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('discovery')}
              className="inline-flex items-center gap-1.5 hover:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" aria-hidden="true" />
              <span>Discovery</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('diagnostics')}
              className="inline-flex items-center gap-1.5 hover:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" aria-hidden="true" />
              <span>Diagnostics</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="inline-flex items-center gap-1.5 hover:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>
        </div>

        <div className="font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
          {lastKey
            ? `Last input: ${lastKey.label} (${lastKey.keyCode})`
            : 'Target: Samsung UA32T4600AKBXL'}
        </div>
      </div>
    </footer>
  );
};
