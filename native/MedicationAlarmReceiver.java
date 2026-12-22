package com.medicare.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class MedicationAlarmReceiver extends BroadcastReceiver {
    static final String ACTION_RING = "com.medicare.app.RING_MEDICATION";

    @Override public void onReceive(Context context, Intent intent) {
        String id = intent.getStringExtra(MedicationAlarmService.EXTRA_ID);
        if (id == null) return;
        String text = MedicationAlarmPlugin.prefs(context)
            .getString(MedicationAlarmPlugin.SCHEDULED_TEXT + id, "");
        String title = MedicationAlarmPlugin.prefs(context)
            .getString(MedicationAlarmPlugin.SCHEDULED_TITLE + id, "MediCare");
        Intent service = new Intent(context, MedicationAlarmService.class)
            .setAction(MedicationAlarmService.ACTION_START)
            .putExtra(MedicationAlarmService.EXTRA_ID, id)
            .putExtra(MedicationAlarmService.EXTRA_TITLE, title)
            .putExtra(MedicationAlarmService.EXTRA_TEXT, text);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(service);
        else context.startService(service);
    }
}
