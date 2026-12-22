package com.medicare.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;

public class MedicationAlarmBootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        SharedPreferences preferences = MedicationAlarmPlugin.prefs(context);
        Set<String> keys = preferences.getAll().keySet();
        Set<String> active = new HashSet<>(preferences.getStringSet(MedicationAlarmPlugin.ACTIVE_IDS, new HashSet<>()));
        long now = System.currentTimeMillis();
        for (String key : new ArrayList<>(keys)) {
            if (!key.startsWith(MedicationAlarmPlugin.SCHEDULED_AT)) continue;
            String id = key.substring(MedicationAlarmPlugin.SCHEDULED_AT.length());
            long at = preferences.getLong(key, 0L);
            if (at <= now) {
                if (!active.contains(id)) {
                    preferences.edit()
                        .remove(MedicationAlarmPlugin.SCHEDULED_AT + id)
                        .remove(MedicationAlarmPlugin.SCHEDULED_TITLE + id)
                        .remove(MedicationAlarmPlugin.SCHEDULED_TEXT + id)
                        .apply();
                    continue;
                }
                at = now + 5_000L;
                preferences.edit().putLong(key, at).apply();
            }
            try {
                MedicationAlarmPlugin.scheduleExact(context, id, at);
            } catch (SecurityException e) {
                Log.e("MediCareAlarm", "Exact alarm permission is unavailable after reboot.", e);
                return;
            }
        }
    }
}
