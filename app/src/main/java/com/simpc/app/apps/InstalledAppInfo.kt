package com.simpc.app.apps

import android.graphics.drawable.Drawable

data class InstalledAppInfo(
    val packageName: String,
    val activityName: String,
    val label: String,
    val isGame: Boolean,
    val icon: Drawable? = null
)

