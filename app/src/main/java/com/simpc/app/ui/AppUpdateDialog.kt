package com.simpc.app.ui

import android.view.LayoutInflater
import android.view.View
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.simpc.app.BuildConfig
import com.simpc.app.databinding.DialogAppUpdateBinding
import com.simpc.app.shizuku.ISimPcShellService
import com.simpc.app.update.ApkDownloadResult
import com.simpc.app.update.AppUpdateManager
import com.simpc.app.update.InstallOutcome
import com.simpc.app.update.SystemInstallResult
import com.simpc.app.update.UpdateManifest
import com.simpc.app.update.UpdateManifestParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

object AppUpdateDialog {

    fun show(
        activity: AppCompatActivity,
        manifest: UpdateManifest,
        updateManager: AppUpdateManager,
        shellServiceProvider: () -> ISimPcShellService?,
        onPendingSystemInstall: (File) -> Unit
    ) {
        if (activity.isFinishing || activity.isDestroyed) return

        val binding = DialogAppUpdateBinding.inflate(LayoutInflater.from(activity))
        binding.tvUpdateTitle.text = "Có bản cập nhật mới"
        binding.tvUpdateBadge.text = "v${manifest.versionName}"
        binding.tvUpdateMeta.text =
            "Hiện tại: v${BuildConfig.VERSION_NAME}  →  Mới: v${manifest.versionName}  •  ${UpdateManifestParser.formatSizeMb(manifest.sizeBytes)}"

        binding.tvUpdateChangelog.text = if (manifest.changelog.isNotEmpty()) {
            manifest.changelog.joinToString("\n") { "• $it" }
        } else {
            "• Cải thiện hiệu năng, sửa lỗi và tối ưu trải nghiệm SimPC."
        }

        val dialog = AlertDialog.Builder(activity)
            .setView(binding.root)
            .setCancelable(true)
            .create()

        var updateJob: Job? = null

        binding.btnUpdateLater.setOnClickListener {
            updateJob?.cancel()
            dialog.dismiss()
        }

        binding.btnUpdateNow.setOnClickListener {
            if (updateJob?.isActive == true) return@setOnClickListener

            dialog.setCancelable(false)
            binding.btnUpdateNow.isEnabled = false
            binding.btnUpdateNow.text = "Đang tải..."
            binding.btnUpdateLater.isEnabled = false
            binding.updateProgressGroup.visibility = View.VISIBLE
            binding.pbUpdateProgress.isIndeterminate = false
            binding.pbUpdateProgress.progress = 0
            binding.tvUpdateStatus.text = "Đang kết nối tải SimPC v${manifest.versionName}..."

            updateJob = activity.lifecycleScope.launch {
                val dl = updateManager.downloadAndVerifyApk(manifest) { downloaded, total, percent ->
                    activity.runOnUiThread {
                        binding.pbUpdateProgress.progress = percent
                        val dlStr = UpdateManifestParser.formatSizeMb(downloaded)
                        val totStr = UpdateManifestParser.formatSizeMb(total)
                        binding.tvUpdateStatus.text = "Đang tải... $percent% ($dlStr / $totStr)"
                    }
                }

                when (dl) {
                    is ApkDownloadResult.Error -> {
                        dialog.setCancelable(true)
                        binding.btnUpdateNow.isEnabled = true
                        binding.btnUpdateNow.text = "Thử lại"
                        binding.btnUpdateLater.isEnabled = true
                        binding.tvUpdateStatus.text = "Lỗi: ${dl.message}"
                    }

                    is ApkDownloadResult.Success -> {
                        binding.pbUpdateProgress.isIndeterminate = true
                        val svc = shellServiceProvider()
                        if (svc != null) {
                            binding.btnUpdateNow.text = "Đang tự cài..."
                            binding.tvUpdateStatus.text =
                                "Đã xác thực SHA-256! Đang tự cài đặt qua Shizuku (app sẽ tự mở lại)..."
                            val outcome = updateManager.installViaShizuku(dl.apkFile, svc)
                            if (outcome is InstallOutcome.ShizukuSucceeded) {
                                binding.tvUpdateStatus.text = "Cài đặt thành công! Đang khởi động lại SimPC..."
                                dialog.dismiss()
                                return@launch
                            }
                        }

                        // Seamless fallback to Android's native PackageInstaller via FileProvider
                        binding.tvUpdateStatus.text = "Đã xác thực SHA-256! Đang mở trình cài đặt Android..."
                        val sysRes = withContext(Dispatchers.Main) {
                            updateManager.launchSystemInstaller(dl.apkFile)
                        }
                        when (sysRes) {
                            SystemInstallResult.Launched -> {
                                dialog.dismiss()
                            }
                            SystemInstallResult.NeedsUnknownSourcesPermission -> {
                                onPendingSystemInstall(dl.apkFile)
                                Toast.makeText(
                                    activity,
                                    "Hãy bật 'Cho phép từ nguồn này' cho SimPC (chỉ 1 lần), sau đó quay lại để cài ngay!",
                                    Toast.LENGTH_LONG
                                ).show()
                                runCatching {
                                    activity.startActivity(updateManager.createUnknownSourcesSettingsIntent())
                                }
                                dialog.dismiss()
                            }
                            is SystemInstallResult.Error -> {
                                dialog.setCancelable(true)
                                binding.pbUpdateProgress.isIndeterminate = false
                                binding.btnUpdateNow.isEnabled = true
                                binding.btnUpdateNow.text = "Thử lại"
                                binding.btnUpdateLater.isEnabled = true
                                binding.tvUpdateStatus.text = sysRes.message
                            }
                        }
                    }
                }
            }
        }

        dialog.show()
    }
}

