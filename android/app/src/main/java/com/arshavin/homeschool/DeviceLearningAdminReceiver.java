package com.arshavin.homeschool;

import android.app.admin.DeviceAdminReceiver;
import android.content.Context;
import android.content.Intent;

/** Enrollment is performed explicitly by a device administrator, never by the app. */
public final class DeviceLearningAdminReceiver extends DeviceAdminReceiver {
    @Override public void onEnabled(Context context,Intent intent) {
        // Do not enable a timer, wipe, restrict users or auto-provision on activation.
        DeviceLearningController.get(context);
    }
    @Override public void onDisabled(Context context,Intent intent) {
        DeviceLearningController.get(context).disable();
    }
}
