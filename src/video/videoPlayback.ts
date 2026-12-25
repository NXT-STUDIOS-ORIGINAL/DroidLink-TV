import type { DecoderPreference } from '../settings/settings';

export type VideoSinkKind = 'html_video' | 'mse' | 'webcodecs' | 'tizen_avplay';

export interface VideoSinkCapability {
  kind: VideoSinkKind;
  label: string;
  available: boolean;
  detail: string;
}

export interface VideoFrameMetrics {
  width: number | null;
  height: number | null;
  fps: number | null;
  droppedFrames: number | null;
  decodeTimeMs: number | null;
  renderDelayMs: number | null;
}

export interface IVideoPlaybackSink {
  readonly kind: VideoSinkKind;
  probe(): VideoSinkCapability;
  attachElement(element: HTMLVideoElement | null): void;
  reset(): void;
  getMetrics(): VideoFrameMetrics;
}

const EMPTY_VIDEO_METRICS: VideoFrameMetrics = {
  width: null,
  height: null,
  fps: null,
  droppedFrames: null,
  decodeTimeMs: null,
  renderDelayMs: null,
};

export function hasTizenAVPlay(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { webapis?: { avplay?: unknown } };
  return Boolean(w.webapis && w.webapis.avplay);
}

export function hasMediaSource(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { MediaSource?: unknown }).MediaSource === 'function'
  );
}

export function hasManagedMediaSource(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { ManagedMediaSource?: unknown }).ManagedMediaSource === 'function'
  );
}

export function hasWebCodecsDecoder(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { VideoDecoder?: unknown }).VideoDecoder === 'function'
  );
}

export function hasRequestVideoFrameCallback(): boolean {
  if (typeof document === 'undefined') return false;
  const video = document.createElement('video');
  return 'requestVideoFrameCallback' in video;
}

export function probeVideoSinks(): VideoSinkCapability[] {
  const htmlVideoAvailable =
    typeof document !== 'undefined' &&
    typeof document.createElement('video').canPlayType === 'function';

  const mseAvailable = hasMediaSource();
  const managedMse = hasManagedMediaSource();
  const webCodecsAvailable = hasWebCodecsDecoder();
  const avplayAvailable = hasTizenAVPlay();

  return [
    {
      kind: 'html_video',
      label: 'HTMLVideoElement (<video>)',
      available: htmlVideoAvailable,
      detail: htmlVideoAvailable
        ? hasRequestVideoFrameCallback()
          ? 'Available with requestVideoFrameCallback for per-frame latency timing.'
          : 'Available without requestVideoFrameCallback; fallback timing required.'
        : 'HTMLVideoElement not detected.',
    },
    {
      kind: 'mse',
      label: 'MediaSource Extensions (MSE)',
      available: mseAvailable || managedMse,
      detail: mseAvailable
        ? 'Standard window.MediaSource is available for fragmented MP4/H.264 playback.'
        : managedMse
          ? 'ManagedMediaSource detected (Safari/WebKit variant).'
          : 'MediaSource API is not exposed in this runtime.',
    },
    {
      kind: 'webcodecs',
      label: 'WebCodecs VideoDecoder',
      available: webCodecsAvailable,
      detail: webCodecsAvailable
        ? 'Low-level VideoDecoder available for raw Annex-B/AVCC H.264 frame decoding.'
        : 'Not exposed. Typical on Tizen 5.5 (2020 UA32T4600AKBXL) Chromium engines.',
    },
    {
      kind: 'tizen_avplay',
      label: 'Samsung Tizen AVPlay (webapis.avplay)',
      available: avplayAvailable,
      detail: avplayAvailable
        ? 'Hardware-backed Tizen AVPlay object detected.'
        : 'Only injected when packaged and launched as a Tizen .wgt app on Samsung TV hardware.',
    },
  ];
}

export class ModularVideoPlaybackSink implements IVideoPlaybackSink {
  readonly kind: VideoSinkKind;
  private videoEl: HTMLVideoElement | null = null;

  constructor(preference: DecoderPreference = 'auto') {
    if (preference === 'avplay') this.kind = 'tizen_avplay';
    else if (preference === 'webcodecs') this.kind = 'webcodecs';
    else if (preference === 'mse') this.kind = 'mse';
    else {
      if (hasTizenAVPlay()) this.kind = 'tizen_avplay';
      else if (hasWebCodecsDecoder()) this.kind = 'webcodecs';
      else if (hasMediaSource()) this.kind = 'mse';
      else this.kind = 'html_video';
    }
  }

  probe(): VideoSinkCapability {
    const all = probeVideoSinks();
    return all.find((s) => s.kind === this.kind) || all[0];
  }

  attachElement(element: HTMLVideoElement | null): void {
    this.videoEl = element;
  }

  reset(): void {
    if (this.videoEl) {
      this.videoEl.srcObject = null;
      this.videoEl.removeAttribute('src');
      this.videoEl.load();
    }
  }

  getMetrics(): VideoFrameMetrics {
    if (!this.videoEl || this.videoEl.videoWidth === 0) {
      return { ...EMPTY_VIDEO_METRICS };
    }
    return {
      width: this.videoEl.videoWidth,
      height: this.videoEl.videoHeight,
      fps: null,
      droppedFrames: null,
      decodeTimeMs: null,
      renderDelayMs: null,
    };
  }
}
