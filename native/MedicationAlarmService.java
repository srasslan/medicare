package com.medicare.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;
import java.util.HashSet;
import java.util.Set;

public class MedicationAlarmService extends Service {
    static final String ACTION_START = "com.medicare.app.START_MEDICATION_RING";
    static final String ACTION_STOP = "com.medicare.app.STOP_MEDICATION_RING";
    static final String EXTRA_ID = "alarm_id";
    static final String EXTRA_TITLE = "alarm_title";
    static final String EXTRA_TEXT = "alarm_text";
    private static final String CHANNEL_ID = "medicare-ringing-reminders";
    private static final int NOTIFICATION_ID = 7401;
    private final Set<String> activeIds = new HashSet<>();
    private final Handler ringtoneHandler = new Handler(Looper.getMainLooper());
    private final Runnable ringtoneLoop = new Runnable() {
        @Override public void run() {
            if (ringtone == null) return;
            if (!ringtone.isPlaying()) ringtone.play();
            ringtoneHandler.postDelayed(this, 1_000L);
        }
    };
    private Ringtone ringtone;
    private String notificationTitle = "MediCare";
    private String notificationText = "";

    @Override public void onCreate() {
        super.onCreate();
        Set<String> saved = MedicationAlarmPlugin.prefs(this).getStringSet(MedicationAlarmPlugin.ACTIVE_IDS, new HashSet<>());
        if (saved != null) activeIds.addAll(saved);
        createChannel();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String id = intent.getStringExtra(EXTRA_ID);
            if (ACTION_START.equals(intent.getAction()) && id != null) {
                activeIds.add(id);
                notificationTitle = intent.getStringExtra(EXTRA_TITLE) == null ? "MediCare" : intent.getStringExtra(EXTRA_TITLE);
                notificationText = intent.getStringExtra(EXTRA_TEXT) == null ? "" : intent.getStringExtra(EXTRA_TEXT);
                persistActive();
            } else if (ACTION_STOP.equals(intent.getAction()) && id != null) {
                activeIds.removeIf(active -> active.equals(id) || active.startsWith(id + "#"));
                persistActive();
            }
        }
        if (activeIds.isEmpty()) {
            stopRingtone();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
            stopSelf(startId);
            return START_NOT_STICKY;
        }
        startForeground(NOTIFICATION_ID, buildNotification());
        startRingtone();
        return START_STICKY;
    }

    @Override public void onDestroy() {
        stopRingtone();
        activeIds.clear();
        persistActive();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) {
        return null;
    }

    private void startRingtone() {
        stopRingtone();
        String selected = MedicationAlarmPlugin.prefs(this).getString("ringtone_uri", null);
        Uri uri = selected == null
            ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            : Uri.parse(selected);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        ringtone = RingtoneManager.getRingtone(this, uri);
        if (ringtone == null) {
            Log.e("MediCareAlarm", "Could not load the selected medication ringtone.");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            ringtone.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
        } else {
            ringtone.setStreamType(AudioManager.STREAM_ALARM);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) ringtone.setLooping(true);
        ringtone.play();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) ringtoneHandler.postDelayed(ringtoneLoop, 1_000L);
    }

    private void stopRingtone() {
        ringtoneHandler.removeCallbacks(ringtoneLoop);
        if (ringtone != null) {
            ringtone.stop();
            ringtone = null;
        }
    }

    private void persistActive() {
        MedicationAlarmPlugin.prefs(this).edit()
            .putStringSet(MedicationAlarmPlugin.ACTIVE_IDS, new HashSet<>(activeIds))
            .apply();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Active medication alarm", NotificationManager.IMPORTANCE_LOW);
        channel.setSound(null, null);
        channel.enableVibration(false);
        manager.createNotificationChannel(channel);
    }

    private Notification buildNotification() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent content = null;
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
            content = PendingIntent.getActivity(this, NOTIFICATION_ID, launch, pendingFlags);
        }
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(notificationTitle)
            .setContentText(notificationText.isEmpty() ? "Open the reminder to respond and stop the ringtone." : notificationText)
            .setCategory(Notification.CATEGORY_ALARM)
            .setOngoing(true)
            .setOnlyAlertOnce(true);
        if (content != null) builder.setContentIntent(content);
        return builder.build();
    }
}
