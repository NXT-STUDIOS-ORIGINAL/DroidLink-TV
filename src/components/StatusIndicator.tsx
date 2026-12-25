import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, MinusCircle, Radio } from 'lucide-react';
import type { SupportLevel } from '../diagnostics/diagnostics';

interface SupportStatusProps {
  level: SupportLevel;
  label?: string;
}

export const SupportStatus: React.FC<SupportStatusProps> = ({ level, label }) => {
  if (level === 'supported') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label || 'Supported'}</span>
      </span>
    );
  }
  if (level === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label || 'Partial'}</span>
      </span>
    );
  }
  if (level === 'unavailable') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
        <MinusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label || 'Unavailable'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label || 'Unsupported'}</span>
    </span>
  );
};

interface ConnectionStatusTextProps {
  phase: 'disconnected' | 'checking' | 'error' | 'reconnecting' | 'connected';
  label: string;
}

export const ConnectionStatusText: React.FC<ConnectionStatusTextProps> = ({ phase, label }) => {
  if (phase === 'connected') {
    return (
      <span className="inline-flex items-center gap-2 text-sm font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (phase === 'checking' || phase === 'reconnecting') {
    return (
      <span className="inline-flex items-center gap-2 text-sm font-medium text-amber-400 whitespace-nowrap">
        <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (phase === 'error') {
    return (
      <span className="inline-flex items-center gap-2 text-sm font-medium text-red-400 whitespace-nowrap">
        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 whitespace-nowrap">
      <MinusCircle className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
