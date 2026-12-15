package com.simpc.app.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.view.LayoutInflater
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import com.simpc.app.databinding.DialogShizukuGuideBinding
import com.simpc.app.shizuku.ShizukuBridge
import com.simpc.app.shizuku.ShizukuState

object ShizukuGuideDialog {

    fun show(context: Context, bridge: ShizukuBridge) {
        val binding = DialogShizukuGuideBinding.inflate(LayoutInflater.from(context))
        val state = bridge.state.value
        val lastErr = runCatching { bridge.service?.lastError.orEmpty() }.getOrDefault("")

        binding.tvShizukuDiag.text = buildString {
            append("Trạng thái: ")
            when (state) {
                ShizukuState.NotInstalled -> append("Chưa cài đặt ứng dụng Shizuku")
                ShizukuState.NotRunning -> append("Đã cài Shizuku nhưng dịch vụ chưa chạy (cần bật Gỡ lỗi không dây & Start)")
                ShizukuState.PermissionRequired -> append("Shizuku đang chạy — chờ bạn cấp quyền cho SimPC")
                ShizukuState.Connecting -> append("Đang kết nối UserService...")
                is ShizukuState.Connected -> {
                    append("ĐÃ KẾT NỐI\n")
                    append(state.serviceInfo)
                }
                is ShizukuState.Error -> append("Lỗi: ${state.message}")
            }
            if (lastErr.isNotBlank()) {
                append("\nLỗi gần nhất: $lastErr")
            }
        }

        val dialog = AlertDialog.Builder(context)
            .setView(binding.root)
            .setNegativeButton("Đóng", null)
            .create()

        binding.btnRequestShizukuPerm.setOnClickListener {
            bridge.refreshStatus()
            bridge.requestPermission()
            Toast.makeText(context, "Đang kiểm tra / xin quyền Shizuku...", Toast.LENGTH_SHORT).show()
            dialog.dismiss()
        }

        binding.btnEnableMultiWindow.setOnClickListener {
            val svc = bridge.service
            if (svc == null) {
                Toast.makeText(context, "Cần kết nối Shizuku trước.", Toast.LENGTH_SHORT).show()
            } else {
                val ok = runCatching { svc.enableMultiWindowFlags() }.getOrDefault(false)
                Toast.makeText(
                    context,
                    if (ok) "Đã bật force_resizable_activities & enable_freeform_support!" else "Không bật được cờ hệ thống.",
                    Toast.LENGTH_LONG
                ).show()
            }
        }

        binding.btnOpenShizukuApp.setOnClickListener {
            val launch = context.packageManager.getLaunchIntentForPackage(ShizukuBridge.SHIZUKU_PACKAGE)
            if (launch != null) {
                context.startActivity(launch)
            } else {
                val playIntent = Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("https://github.com/RikkaApps/Shizuku/releases")
                )
                runCatching { context.startActivity(playIntent) }
            }
        }

        binding.btnOpenDevSettings.setOnClickListener {
            val intent = Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)
            runCatching { context.startActivity(intent) }.onFailure {
                context.startActivity(Intent(Settings.ACTION_SETTINGS))
            }
        }

        dialog.show()
    }
}

