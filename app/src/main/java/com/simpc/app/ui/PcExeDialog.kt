package com.simpc.app.ui

import android.content.Intent
import android.net.Uri
import android.view.LayoutInflater
import android.view.View
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.simpc.app.R
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.databinding.DialogPcExeBinding
import com.simpc.app.exe.DetectedExeRunner
import com.simpc.app.exe.PcExeBridge
import com.simpc.app.shizuku.ISimPcShellService
import com.simpc.app.update.ApkDownloadResult
import com.simpc.app.update.AppUpdateManager
import com.simpc.app.update.InstallOutcome
import com.simpc.app.update.SystemInstallResult
import com.simpc.app.update.UpdateManifestParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

object PcExeDialog {

    fun show(
        activity: AppCompatActivity,
        installedAppsProvider: () -> List<InstalledAppInfo>,
        updateManager: AppUpdateManager,
        shellServiceProvider: () -> ISimPcShellService?,
        onLaunchInSimPcWindow: (InstalledAppInfo) -> Unit,
        onAppsReloadRequested: () -> Unit,
        onPendingSystemInstall: (File) -> Unit
    ) {
        if (activity.isFinishing || activity.isDestroyed) return

        val binding = DialogPcExeBinding.inflate(LayoutInflater.from(activity))
        val dialog = AlertDialog.Builder(activity)
            .setView(binding.root)
            .setCancelable(true)
            .create()

        var downloadJob: Job? = null

        fun bindRunnerState(runner: DetectedExeRunner?) {
            if (runner != null) {
                binding.tvExeEngineBadge.text = "${runner.engineLabel} • Sẵn sàng"
                binding.tvExeEngineBadge.setBackgroundResource(R.drawable.bg_pill_game)
                binding.tvExeEngineBadge.setTextColor(ContextCompat.getColor(activity, R.color.accent_game))
                binding.tvExeEngineSummary.text =
                    "Đã tìm thấy ${runner.engineLabel} (${runner.app.packageName}). Bạn có thể mở ngay trong cửa sổ nổi của SimPC hoặc mở toàn màn hình để treo nhiều tab .exe."
                binding.exeInstalledActions.visibility = View.VISIBLE
                binding.exeInstallActions.visibility = View.GONE

                binding.btnExeLaunchWindow.setOnClickListener {
                    dialog.dismiss()
                    onLaunchInSimPcWindow(runner.app)
                }
                binding.btnExeLaunchFullscreen.setOnClickListener {
                    dialog.dismiss()
                    val launch = activity.packageManager.getLaunchIntentForPackage(runner.app.packageName)
                    if (launch != null) {
                        activity.startActivity(launch)
                    } else {
                        Toast.makeText(activity, "Không mở được ${runner.engineLabel}", Toast.LENGTH_SHORT).show()
                    }
                }
            } else {
                binding.tvExeEngineBadge.text = "Chưa cài Winlator"
                binding.tvExeEngineBadge.setBackgroundResource(R.drawable.bg_pill_warn)
                binding.tvExeEngineBadge.setTextColor(ContextCompat.getColor(activity, R.color.status_warn))
                binding.tvExeEngineSummary.text =
                    "Cài ${PcExeBridge.WINLATOR_VERSION_LABEL} chính chủ (Box64 + Wine + Vortek Vulkan 1.3) để chạy DragonBoy.exe, QLTK.exe và nhiều cửa sổ Windows ngay trên máy."
                binding.exeInstalledActions.visibility = View.GONE
                binding.exeInstallActions.visibility = View.VISIBLE
            }
        }

        bindRunnerState(PcExeBridge.findInstalledRunner(installedAppsProvider()))

        // Scan /sdcard/Download via Shizuku (read-only) to show existing .exe / .zip files
        activity.lifecycleScope.launch {
            val files = PcExeBridge.scanDownloadExeFiles(shellServiceProvider())
            if (files.isNotEmpty() && dialog.isShowing) {
                binding.exeFilesCard.visibility = View.VISIBLE
                binding.tvExeFileList.text = files.joinToString("\n") { "• D:\\$it" }
            }
        }

        binding.btnExeOpenGithub.setOnClickListener {
            runCatching {
                activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(PcExeBridge.WINLATOR_RELEASES_PAGE)))
            }
        }

        binding.btnExeInstallWinlator.setOnClickListener {
            if (downloadJob?.isActive == true) return@setOnClickListener

            dialog.setCancelable(false)
            binding.btnExeInstallWinlator.isEnabled = false
            binding.btnExeInstallWinlator.text = "Đang tải..."
            binding.btnExeOpenGithub.isEnabled = false
            binding.exeProgressGroup.visibility = View.VISIBLE
            binding.pbExeDownload.isIndeterminate = false
            binding.pbExeDownload.progress = 0
            binding.tvExeDownloadStatus.text = "Đang kết nối GitHub tải Winlator 11.3..."

            val manifest = PcExeBridge.createWinlatorDownloadManifest()

            downloadJob = activity.lifecycleScope.launch {
                val dl = updateManager.downloadAndVerifyApk(manifest) { downloaded, total, percent ->
                    activity.runOnUiThread {
                        binding.pbExeDownload.progress = percent
                        val dlStr = UpdateManifestParser.formatSizeMb(downloaded)
                        val totStr = UpdateManifestParser.formatSizeMb(total)
                        binding.tvExeDownloadStatus.text = "Đang tải Winlator 11.3... $percent% ($dlStr / $totStr)"
                    }
                }

                when (dl) {
                    is ApkDownloadResult.Error -> {
                        dialog.setCancelable(true)
                        binding.btnExeInstallWinlator.isEnabled = true
                        binding.btnExeInstallWinlator.text = "Thử tải lại"
                        binding.btnExeOpenGithub.isEnabled = true
                        binding.tvExeDownloadStatus.text = "Lỗi tải: ${dl.message}"
                    }

                    is ApkDownloadResult.Success -> {
                        binding.pbExeDownload.isIndeterminate = true
                        val svc = shellServiceProvider()
                        if (svc != null) {
                            binding.btnExeInstallWinlator.text = "Đang cài..."
                            binding.tvExeDownloadStatus.text = "Tải xong! Đang tự cài Winlator 11.3 qua Shizuku..."
                            val outcome = updateManager.installViaShizuku(
                                apkFile = dl.apkFile,
                                shellService = svc,
                                relaunchComponent = "" // Keep SimPC open right in place!
                            )
                            if (outcome is InstallOutcome.ShizukuSucceeded) {
                                onAppsReloadRequested()
                                Toast.makeText(
                                    activity,
                                    "Đã cài xong Winlator 11.3! Bấm nút EXE lại để mở Windows PC.",
                                    Toast.LENGTH_LONG
                                ).show()
                                dialog.dismiss()
                                return@launch
                            }
                        }

                        // Fallback to standard Android PackageInstaller via FileProvider
                        binding.tvExeDownloadStatus.text = "Tải xong! Đang mở trình cài đặt Android..."
                        val sysRes = withContext(Dispatchers.Main) {
                            updateManager.launchSystemInstaller(dl.apkFile)
                        }
                        when (sysRes) {
                            SystemInstallResult.Launched -> {
                                onAppsReloadRequested()
                                dialog.dismiss()
                            }
                            SystemInstallResult.NeedsUnknownSourcesPermission -> {
                                onPendingSystemInstall(dl.apkFile)
                                Toast.makeText(
                                    activity,
                                    "Hãy bật 'Cho phép từ nguồn này' cho SimPC (chỉ 1 lần), sau đó quay lại để cài Winlator!",
                                    Toast.LENGTH_LONG
                                ).show()
                                runCatching {
                                    activity.startActivity(updateManager.createUnknownSourcesSettingsIntent())
                                }
                                dialog.dismiss()
                            }
                            is SystemInstallResult.Error -> {
                                dialog.setCancelable(true)
                                binding.pbExeDownload.isIndeterminate = false
                                binding.btnExeInstallWinlator.isEnabled = true
                                binding.btnExeInstallWinlator.text = "Thử lại"
                                binding.btnExeOpenGithub.isEnabled = true
                                binding.tvExeDownloadStatus.text = sysRes.message
                            }
                        }
                    }
                }
            }
        }

        binding.btnExeClose.setOnClickListener {
            downloadJob?.cancel()
            dialog.dismiss()
        }

        dialog.show()
    }
}

