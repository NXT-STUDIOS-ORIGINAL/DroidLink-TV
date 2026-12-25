# Exporting DroidLink TV for Samsung Tizen (`.wgt`)

Target hardware: **Samsung UA32T4600AKBXL** (Firmware `T-KTS2UABC-2743.0`, Tizen TV OS, 1366×768 HD Ready panel).

## 1. Build with Relative Asset Paths
Samsung Tizen serves packaged web apps from the local widget filesystem rather than a root HTTP domain. Use the dedicated script:

```bash
npm run build:tizen
cp tizen/config.xml dist/config.xml
```

Verify that `dist/index.html` references `./assets/...` instead of `/assets/...`.

## 2. Enable Developer Mode on the TV
1. Open the Samsung **Apps** hub on the UA32T4600AKBXL.
2. Press `1`, `2`, `3`, `4`, `5` on the TV remote.
3. Toggle **Developer Mode** ON and enter your workstation's local LAN IP address.
4. Power-cycle the TV so the SDB debug daemon starts on port `26101`.

## 3. Sign & Package as `.wgt`
Install **Tizen Studio** with the **Samsung TV Extensions** and create a Samsung Certificate profile (Author + Distributor tied to the TV's DUID).

```bash
tizen package -t wgt -s <YourCertificateProfile> -- dist
```

## 4. Install & Run Hardware Diagnostics First
```bash
sdb connect <TV_IP>:26101
sdb devices
tizen install -n DroidLinkTV.wgt -t <TV_DEVICE_ID>
```

Launch **DroidLink TV** on the TV, open the **Diagnostics** tab, and use **Copy Report** or record:
- Exact Chromium/WebKit version in the User Agent string
- `RTCPeerConnection` and `RTCRtpReceiver.getCapabilities('video')` H.264 entries
- `MediaSource.isTypeSupported` results for H.264 Baseline 3.1 / Main 3.1–4.0 / High 4.1–4.2
- `webapis.avplay` presence
- Actual TV remote `keyCode` values using the live Last Remote Key Pressed readout

## 5. Milestone 2 Integration Points
- **Transport**: Implement local WebSocket SDP exchange inside `WebRTCTransportAdapter` (`src/transport/videoTransport.ts`), or connect a native/hybrid Tizen service bridge for `CustomUDPTransportAdapter`.
- **Video Sink**: Bind decoded frames via `ModularVideoPlaybackSink` (`src/video/videoPlayback.ts`) using whichever API passed hardware testing (WebRTC `<video>`, MSE, or `webapis.avplay`).
- **Audio Sink**: Route Opus/AAC/PCM tracks through `ReceiverAudioPlayback` (`src/audio/audioPlayback.ts`).
- **Discovery**: Replace/extend `ReceiverDeviceDiscovery` (`src/discovery/deviceDiscovery.ts`) with a LAN WebSocket beacon listener or Tizen native discovery plugin.
