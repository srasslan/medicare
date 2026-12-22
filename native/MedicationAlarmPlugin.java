package com.medicare.app;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.content.SharedPreferences;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONException;

@CapacitorPlugin(name = "MedicationAlarm")
public class MedicationAlarmPlugin extends Plugin {
    static final String PREFS = "medicare_medication_alarm";
    static final String SCHEDULED_AT = "alarm_at:";
    static final String SCHEDULED_TITLE = "alarm_title:";
    static final String SCHEDULED_TEXT = "alarm_text:";
    static final String ACTIVE_IDS = "active_alarm_ids";

    @PluginMethod
    public void schedule(PluginCall call) {
        JSArray alarms = call.getArray("alarms");
        List<JSObject> entries = new ArrayList<>();
        try {
            if (alarms != null) {
                for (int i = 0; i < alarms.length(); i++) {
                    JSObject entry = JSObject.fromJSONObject(alarms.getJSONObject(i));
                    if (entry == null || entry.getString("id") == null || entry.optLong("at", 0L) <= 0L) {
                        call.reject("Each alarm needs an id and timestamp.");
                        return;
                    }
                    entries.add(entry);
                }
            }
        } catch (JSONException e) {
            call.reject("Invalid medication alarm schedule.", e);
            return;
        }

        cancelScheduled(getContext());
        int scheduled = 0;
        try {
            for (JSObject entry : entries) {
                String id = entry.getString("id");
                long at = entry.optLong("at", 0L);
                if (at <= System.currentTimeMillis()) continue;
                scheduleExact(getContext(), id, at);
                prefs(getContext()).edit()
                    .putLong(SCHEDULED_AT + id, at)
                    .putString(SCHEDULED_TITLE + id, entry.getString("title", "MediCare"))
                    .putString(SCHEDULED_TEXT + id, entry.getString("text", ""))
                    .apply();
                scheduled++;
            }
        } catch (SecurityException e) {
            call.reject("Exact alarm permission is required for medication ringtones.", e);
            return;
        }
        JSObject result = new JSObject();
        result.put("scheduled", scheduled);
        call.resolve(result);
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        String id = call.getString("id");
        if (id == null || id.isEmpty()) {
            call.reject("An alarm id is required.");
            return;
        }
        cancelMatching(getContext(), id);
        Set<String> active = prefs(getContext()).getStringSet(ACTIVE_IDS, new HashSet<>());
        if (active != null) {
            for (String activeId : active) {
                if (activeId.equals(id) || activeId.startsWith(id + "#")) {
                    Intent intent = new Intent(getContext(), MedicationAlarmService.class)
                        .setAction(MedicationAlarmService.ACTION_STOP)
                        .putExtra(MedicationAlarmService.EXTRA_ID, id);
                    startService(intent);
                    break;
                }
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void pickRingtone(PluginCall call) {
        Intent intent = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_RINGTONE);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Medication reminder ringtone");
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
        String existing = prefs(getContext()).getString("ringtone_uri", null);
        Uri current = existing == null
            ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            : Uri.parse(existing);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, current);
        startActivityForResult(call, intent, "ringtoneResult");
    }

    @ActivityCallback
    private void ringtoneResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Ringtone selection was cancelled.");
            return;
        }
        Uri selected = result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        SharedPreferences.Editor editor = prefs(getContext()).edit();
        if (selected == null) editor.remove("ringtone_uri");
        else editor.putString("ringtone_uri", selected.toString());
        editor.apply();
        JSObject response = new JSObject();
        response.put("selected", selected != null);
        call.resolve(response);
    }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void scheduleExact(Context context, String id, long at) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !manager.canScheduleExactAlarms()) {
            throw new SecurityException("Exact alarm permission is not granted.");
        }
        manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pendingIntent(context, id));
    }

    static void cancelScheduled(Context context) {
        SharedPreferences preferences = prefs(context);
        Set<String> active = preferences.getStringSet(ACTIVE_IDS, new HashSet<>());
        Set<String> scheduledIds = new HashSet<>();
        for (String key : preferences.getAll().keySet()) {
            if (key.startsWith(SCHEDULED_AT)) scheduledIds.add(key.substring(SCHEDULED_AT.length()));
        }
        for (String id : scheduledIds) {
            if (active == null || !active.contains(id)) cancelOne(context, id);
        }
    }

    static void cancelMatching(Context context, String id) {
        SharedPreferences preferences = prefs(context);
        Set<String> scheduledIds = new HashSet<>();
        for (String key : preferences.getAll().keySet()) {
            if (key.startsWith(SCHEDULED_AT)) {
                String candidate = key.substring(SCHEDULED_AT.length());
                if (candidate.equals(id) || candidate.startsWith(id + "#")) scheduledIds.add(candidate);
            }
        }
        for (String candidate : scheduledIds) cancelOne(context, candidate);
    }

    private static void cancelOne(Context context, String id) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        manager.cancel(pendingIntent(context, id));
        prefs(context).edit().remove(SCHEDULED_AT + id).remove(SCHEDULED_TITLE + id).remove(SCHEDULED_TEXT + id).apply();
    }

    private static PendingIntent pendingIntent(Context context, String id) {
        Intent intent = new Intent(context, MedicationAlarmReceiver.class)
            .setAction(MedicationAlarmReceiver.ACTION_RING)
            .setData(Uri.parse("medicare-alarm://dose/" + Uri.encode(id)))
            .putExtra(MedicationAlarmService.EXTRA_ID, id);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, id.hashCode(), intent, flags);
    }

    private void startService(Intent intent) {
        Context context = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent);
        else context.startService(intent);
    }
}
