package com.aivance.careeros;

import com.getcapacitor.BridgeActivity;

final class FlavorPlugins {
    static void register(BridgeActivity activity) {
        activity.registerPlugin(PlayBillingPlugin.class);
    }
}
