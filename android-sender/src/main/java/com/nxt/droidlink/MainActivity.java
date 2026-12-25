package com.nxt.droidlink;

import android.app.Activity;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Bundle;
import android.widget.*;
import java.net.*;
import java.util.Collections;

public class MainActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(48, 120, 48, 48);
        TextView info = new TextView(this);
        info.setTextSize(20);
        StringBuilder s = new StringBuilder("Port: 8443\nTry these IPs on the TV:\n");
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces()))
                for (InetAddress a : Collections.list(n.getInetAddresses()))
                    if (a instanceof Inet4Address && !a.isLoopbackAddress())
                        s.append(a.getHostAddress()).append("  (").append(n.getName()).append(")\n");
        } catch (Exception e) { s.append(e); }
        info.setText(s);
        Button start = new Button(this);
        start.setText("Start mirroring");
        start.setOnClickListener(v -> startActivityForResult(
            getSystemService(MediaProjectionManager.class).createScreenCaptureIntent(), 1));
        Button stop = new Button(this);
        stop.setText("Stop");
        stop.setOnClickListener(v -> stopService(new Intent(this, MirrorService.class)));
        box.addView(info);
        box.addView(start);
        box.addView(stop);
        setContentView(box);
    }

    @Override protected void onActivityResult(int req, int result, Intent data) {
        if (result == RESULT_OK && data != null)
            startForegroundService(new Intent(this, MirrorService.class).putExtra("data", data));
    }
}
