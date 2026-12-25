package com.nxt.droidlink;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.projection.MediaProjection;
import android.os.*;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import java.net.InetSocketAddress;
import java.util.*;
import java.util.regex.*;
import org.java_websocket.WebSocket;
import org.java_websocket.handshake.ClientHandshake;
import org.java_websocket.server.WebSocketServer;
import org.webrtc.*;

public class MirrorService extends Service {
    private final Handler main = new Handler(Looper.getMainLooper());
    private PeerConnectionFactory factory;
    private PeerConnection pc;
    private VideoTrack track;
    private ScreenCapturerAndroid capturer;
    private WebSocketServer server;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        if (factory != null || intent == null) return START_NOT_STICKY;
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel("m", "Mirroring", NotificationManager.IMPORTANCE_LOW));
        Notification n = new Notification.Builder(this, "m").setContentTitle("DroidLink is mirroring")
            .setSmallIcon(android.R.drawable.ic_media_play).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        else startForeground(1, n);

        PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(this).createInitializationOptions());
        EglBase egl = EglBase.create();
        PeerConnectionFactory.Options options = new PeerConnectionFactory.Options();
        options.disableNetworkMonitor = true; // so the hotspot interface is used
        factory = PeerConnectionFactory.builder().setOptions(options)
            .setVideoEncoderFactory(new DefaultVideoEncoderFactory(egl.getEglBaseContext(), true, true))
            .setVideoDecoderFactory(new DefaultVideoDecoderFactory(egl.getEglBaseContext()))
            .createPeerConnectionFactory();

        capturer = new ScreenCapturerAndroid(intent.getParcelableExtra("data"), new MediaProjection.Callback() {
            @Override public void onStop() { stopSelf(); }
        });
        VideoSource source = factory.createVideoSource(true);
        capturer.initialize(SurfaceTextureHelper.create("capture", egl.getEglBaseContext()), this, source.getCapturerObserver());
        DisplayMetrics m = new DisplayMetrics();
        getSystemService(WindowManager.class).getDefaultDisplay().getRealMetrics(m);
        float scale = 1280f / Math.max(m.widthPixels, m.heightPixels);
        capturer.startCapture((int) (m.widthPixels * scale) / 2 * 2, (int) (m.heightPixels * scale) / 2 * 2, 30);
        track = factory.createVideoTrack("video", source);

        server = new WebSocketServer(new InetSocketAddress(8443)) {
            @Override public void onStart() {}
            @Override public void onOpen(WebSocket ws, ClientHandshake h) { main.post(() -> offer(ws)); }
            @Override public void onMessage(WebSocket ws, String sdp) {
                main.post(() -> { if (pc != null) pc.setRemoteDescription(new Sdp(),
                    new SessionDescription(SessionDescription.Type.ANSWER, sdp)); });
            }
            @Override public void onClose(WebSocket ws, int c, String r, boolean remote) {}
            @Override public void onError(WebSocket ws, Exception e) { android.util.Log.e("DroidLink", "ws", e); }
        };
        server.setReuseAddr(true);
        server.start();
        return START_NOT_STICKY;
    }

    private void offer(WebSocket ws) {
        if (pc != null) pc.dispose();
        PeerConnection.RTCConfiguration config = new PeerConnection.RTCConfiguration(new ArrayList<>());
        config.sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN;
        pc = factory.createPeerConnection(config, new PeerConnection.Observer() {
            @Override public void onIceGatheringChange(PeerConnection.IceGatheringState s) {
                if (s == PeerConnection.IceGatheringState.COMPLETE)
                    main.post(() -> { if (ws.isOpen() && pc != null) ws.send(pc.getLocalDescription().description); });
            }
            @Override public void onSignalingChange(PeerConnection.SignalingState s) {}
            @Override public void onIceConnectionChange(PeerConnection.IceConnectionState s) {}
            @Override public void onIceConnectionReceivingChange(boolean b) {}
            @Override public void onIceCandidate(IceCandidate c) {}
            @Override public void onIceCandidatesRemoved(IceCandidate[] c) {}
            @Override public void onAddStream(MediaStream s) {}
            @Override public void onRemoveStream(MediaStream s) {}
            @Override public void onDataChannel(DataChannel d) {}
            @Override public void onRenegotiationNeeded() {}
        });
        RtpSender sender = pc.addTrack(track, Collections.singletonList("screen"));
        RtpParameters p = sender.getParameters();
        for (RtpParameters.Encoding e : p.encodings) e.maxBitrateBps = 6_000_000;
        sender.setParameters(p);
        pc.createOffer(new Sdp() {
            @Override public void onCreateSuccess(SessionDescription d) {
                main.post(() -> pc.setLocalDescription(new Sdp(), new SessionDescription(d.type, preferH264(d.description))));
            }
        }, new MediaConstraints());
    }

    // Put H.264 first so the TV can decode it in hardware
    private static String preferH264(String sdp) {
        List<String> h264 = new ArrayList<>();
        Matcher r = Pattern.compile("a=rtpmap:(\\d+) H264/").matcher(sdp);
        while (r.find()) h264.add(r.group(1));
        Matcher line = Pattern.compile("m=video [^\r\n]+").matcher(sdp);
        if (h264.isEmpty() || !line.find()) return sdp;
        String[] part = line.group().split(" ");
        List<String> ids = new ArrayList<>(Arrays.asList(part).subList(3, part.length));
        ids.removeAll(h264);
        ids.addAll(0, h264);
        return sdp.replace(line.group(), part[0] + " " + part[1] + " " + part[2] + " " + String.join(" ", ids));
    }

    private static class Sdp implements SdpObserver {
        @Override public void onCreateSuccess(SessionDescription d) {}
        @Override public void onSetSuccess() {}
        @Override public void onCreateFailure(String e) { android.util.Log.e("DroidLink", e); }
        @Override public void onSetFailure(String e) { android.util.Log.e("DroidLink", e); }
    }

    @Override public void onDestroy() {
        try { if (server != null) server.stop(500); } catch (Exception ignored) {}
        if (pc != null) pc.dispose();
        pc = null;
        try { if (capturer != null) capturer.stopCapture(); } catch (Exception ignored) {}
        super.onDestroy();
    }
}
