package com.medicare.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PhonePickerPlugin.class);
        registerPlugin(MedicationAlarmPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
