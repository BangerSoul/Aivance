package com.aivance.careeros;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ShareTarget")
public class ShareTargetPlugin extends Plugin {
    private static ShareTargetPlugin instance;
    private static String pendingText;

    @Override
    public void load() {
        instance = this;
        if (pendingText != null && !pendingText.trim().isEmpty()) {
            deliver(pendingText);
            pendingText = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) {
            instance = null;
        }
        super.handleOnDestroy();
    }

    public static void deliver(String text) {
        if (text == null || text.trim().isEmpty()) return;
        if (instance == null) {
            pendingText = text;
            return;
        }
        JSObject data = new JSObject();
        data.put("text", text);
        instance.notifyListeners("share", data, true);
    }
}