export interface AudioCapabilityReport {
  webAudioAvailable: boolean;
  audioContextState: string;
  aacSupport: CanPlayTypeResult | 'unsupported';
  opusSupport: CanPlayTypeResult | 'unsupported';
  mp3Support: CanPlayTypeResult | 'unsupported';
  pcmSupport: CanPlayTypeResult | 'unsupported';
  detail: string;
}

export interface IAudioPlaybackSink {
  probeCapabilities(): AudioCapabilityReport;
  setMuted(muted: boolean): void;
  setSyncOffsetMs(offsetMs: number): void;
  isMuted(): boolean;
  getSyncOffsetMs(): number;
  reset(): void;
}

export function probeAudioCapabilities(): AudioCapabilityReport {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      webAudioAvailable: false,
      audioContextState: 'unavailable',
      aacSupport: 'unsupported',
      opusSupport: 'unsupported',
      mp3Support: 'unsupported',
      pcmSupport: 'unsupported',
      detail: 'Browser audio APIs are unavailable outside a window context.',
    };
  }

  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtx = w.AudioContext || w.webkitAudioContext;
  const webAudioAvailable = typeof AudioCtx === 'function';

  let audioContextState = 'unavailable';
  if (webAudioAvailable && AudioCtx) {
    try {
      const ctx = new AudioCtx();
      audioContextState = ctx.state;
      void ctx.close().catch(() => {});
    } catch {
      audioContextState = 'blocked_or_restricted';
    }
  }

  const audio = document.createElement('audio');
  const canPlay = (mime: string): CanPlayTypeResult | 'unsupported' => {
    try {
      return audio.canPlayType(mime);
    } catch {
      return 'unsupported';
    }
  };

  return {
    webAudioAvailable,
    audioContextState,
    aacSupport: canPlay('audio/mp4; codecs="mp4a.40.2"'),
    opusSupport: canPlay('audio/ogg; codecs="opus"') || canPlay('audio/webm; codecs="opus"'),
    mp3Support: canPlay('audio/mpeg'),
    pcmSupport: canPlay('audio/wav; codecs="1"'),
    detail: webAudioAvailable
      ? 'Web Audio API is present. Low-latency Opus/PCM jitter playback awaits transport stream.'
      : 'Web Audio API not detected; rely on HTMLAudioElement or Tizen AVPlay audio track.',
  };
}

export class ReceiverAudioPlayback implements IAudioPlaybackSink {
  private muted = false;
  private offsetMs = 0;

  probeCapabilities(): AudioCapabilityReport {
    return probeAudioCapabilities();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  setSyncOffsetMs(offsetMs: number): void {
    this.offsetMs = Math.max(-250, Math.min(250, offsetMs));
  }

  isMuted(): boolean {
    return this.muted;
  }

  getSyncOffsetMs(): number {
    return this.offsetMs;
  }

  reset(): void {
    // No active audio worklet or MediaStream track in Milestone 1.
  }
}

export const audioPlayback = new ReceiverAudioPlayback();
