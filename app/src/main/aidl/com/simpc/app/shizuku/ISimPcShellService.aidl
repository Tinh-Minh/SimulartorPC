package com.simpc.app.shizuku;

import android.os.ParcelFileDescriptor;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.Surface;

interface ISimPcShellService {
    // Reserved Shizuku destroy transaction code (16777114 in AIDL -> 16777115 on wire)
    void destroy() = 16777114;

    void exit() = 1;

    String getServiceInfo() = 2;

    String getLastError() = 3;

    int createVirtualDisplay(String name, int width, int height, int densityDpi, in Surface surface) = 4;

    boolean resizeVirtualDisplay(int displayId, int width, int height, int densityDpi) = 5;

    boolean setVirtualDisplaySurface(int displayId, in Surface surface) = 6;

    void releaseVirtualDisplay(int displayId) = 7;

    boolean launchAppOnDisplay(String packageName, String activityName, int displayId) = 8;

    boolean launchAppFreeform(String packageName, String activityName, int left, int top, int right, int bottom) = 9;

    boolean injectMotionEvent(in MotionEvent event, int displayId) = 10;

    boolean injectKeyEvent(in KeyEvent event, int displayId) = 11;

    boolean enableMultiWindowFlags() = 12;

    String runShellCommand(String command) = 13;

    int[] getDisplayMetrics(int displayId) = 14;

    String installApkFromFd(in ParcelFileDescriptor apkFd, long sizeBytes, String relaunchComponent) = 15;
}

