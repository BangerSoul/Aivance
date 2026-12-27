package com.aivance.careeros;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ShareTarget")
public class ShareTargetPlugin extends Plugin {
    private static ShareTargetPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) {
            instance = null;
        }
        super.handleOnDestroy();
    }

    public static void deliver(String text) {
        if (instance == null || text == null || text.trim().isEmpty()) {
            return;
        }
        JSObject data = new JSObject();
        data.put("text", text);
        instance.notifyListeners("share", data, true);
    }
}
