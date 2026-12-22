package com.medicare.app;

import android.app.Activity;
import android.database.Cursor;
import android.provider.ContactsContract;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PhonePicker")
public class PhonePickerPlugin extends Plugin {
    @PluginMethod
    public void pickPhone(PluginCall call) {
        startActivityForResult(call, new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI), "pickPhoneResult");
    }

    @ActivityCallback
    private void pickPhoneResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null && result.getData().getData() != null) {
            String[] cols = { ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER };
            try (Cursor c = getContext().getContentResolver().query(result.getData().getData(), cols, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    r.put("name", c.getString(0));
                    r.put("phone", c.getString(1));
                }
            } catch (Exception e) {
                call.reject(e.getMessage());
                return;
            }
        }
        call.resolve(r);
    }
}
