package com.simpc.app.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.MotionEvent
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import com.google.android.material.button.MaterialButton
import com.simpc.app.R
import com.simpc.app.databinding.DialogKeymapSettingsBinding
import com.simpc.app.keymap.CameraConfig
import com.simpc.app.keymap.JoystickConfig
import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile
import com.simpc.app.keymap.KeymapRepository
import com.simpc.app.keymap.KeymapTemplates
import com.simpc.app.keymap.TriggerCodes
import java.util.Locale
import java.util.UUID

/**
 * Dialogs for:
 * 1) Selecting starter keymap templates, tuning mouse sensitivity, exporting/importing JSON.
 * 2) Adding or rebinding a key/mouse node by listening to real physical key or mouse button input.
 */
object KeymapProfileDialog {

    fun showSettings(
        context: Context,
        currentProfile: KeymapProfile,
        repository: KeymapRepository,
        onProfileUpdated: (KeymapProfile) -> Unit
    ) {
        val binding = DialogKeymapSettingsBinding.inflate(LayoutInflater.from(context))
        binding.tvKeymapDialogTitle.text = "Cấu hình phím: ${currentProfile.displayName}"

        var draft = currentProfile

        fun syncControlsFromDraft() {
            binding.cbEnableJoystick.isChecked = draft.joystick?.enabled == true
            val cam = draft.camera ?: CameraConfig(enabled = false)
            binding.cbEnableCamera.isChecked = cam.enabled
            binding.cbInvertY.isChecked = cam.invertY
            binding.sbSensX.progress = (cam.sensitivityX * 100f).toInt().coerceIn(10, 300)
            binding.sbSensY.progress = (cam.sensitivityY * 100f).toInt().coerceIn(10, 300)
            binding.tvSensXLabel.text = String.format(Locale.US, "Độ nhạy ngang (X): %.2f", cam.sensitivityX)
            binding.tvSensYLabel.text = String.format(Locale.US, "Độ nhạy dọc (Y): %.2f", cam.sensitivityY)
        }

        // Populate starter templates
        for (type in KeymapTemplates.TemplateType.entries) {
            val btn = MaterialButton(context, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = "${type.title}\n${type.subtitle}"
                isAllCaps = false
                textSize = 11f
                textAlignment = TextView.TEXT_ALIGNMENT_VIEW_START
                setTextColor(context.getColor(R.color.text_primary))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = 8 }
                setOnClickListener {
                    draft = KeymapTemplates.create(type, draft.packageName, draft.displayName)
                    syncControlsFromDraft()
                    onProfileUpdated(draft)
                    Toast.makeText(context, "Đã nạp ${type.title}. Kéo các nút để căn khớp màn hình!", Toast.LENGTH_SHORT).show()
                }
            }
            binding.templateButtonList.addView(btn)
        }

        syncControlsFromDraft()

        binding.cbEnableJoystick.setOnCheckedChangeListener { _, isChecked ->
            val joy = (draft.joystick ?: JoystickConfig()).copy(enabled = isChecked)
            draft = draft.copy(joystick = joy)
            onProfileUpdated(draft)
        }

        binding.cbEnableCamera.setOnCheckedChangeListener { _, isChecked ->
            val cam = (draft.camera ?: CameraConfig()).copy(enabled = isChecked)
            draft = draft.copy(camera = cam)
            onProfileUpdated(draft)
        }

        binding.cbInvertY.setOnCheckedChangeListener { _, isChecked ->
            val cam = (draft.camera ?: CameraConfig()).copy(invertY = isChecked)
            draft = draft.copy(camera = cam)
            onProfileUpdated(draft)
        }

        binding.sbSensX.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val sens = (progress.coerceAtLeast(10)) / 100f
                binding.tvSensXLabel.text = String.format(Locale.US, "Độ nhạy ngang (X): %.2f", sens)
                if (fromUser) {
                    val cam = (draft.camera ?: CameraConfig()).copy(sensitivityX = sens)
                    draft = draft.copy(camera = cam)
                    onProfileUpdated(draft)
                }
            }
            override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
            override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
        })

        binding.sbSensY.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val sens = (progress.coerceAtLeast(10)) / 100f
                binding.tvSensYLabel.text = String.format(Locale.US, "Độ nhạy dọc (Y): %.2f", sens)
                if (fromUser) {
                    val cam = (draft.camera ?: CameraConfig()).copy(sensitivityY = sens)
                    draft = draft.copy(camera = cam)
                    onProfileUpdated(draft)
                }
            }
            override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
            override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
        })

        binding.btnExportJson.setOnClickListener {
            val json = repository.exportToJson(draft)
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("SimPC Keymap JSON", json))
            Toast.makeText(context, "Đã sao chép JSON hồ sơ phím vào clipboard!", Toast.LENGTH_SHORT).show()
        }

        binding.btnImportJson.setOnClickListener {
            val input = EditText(context).apply {
                hint = "Dán nội dung JSON KeymapProfile vào đây"
                minLines = 6
                setTextColor(context.getColor(R.color.text_primary))
            }
            AlertDialog.Builder(context)
                .setTitle("Nhập hồ sơ phím từ JSON")
                .setView(input)
                .setPositiveButton("Nhập") { _, _ ->
                    val raw = input.text?.toString().orEmpty()
                    repository.importFromJson(raw)
                        .onSuccess { imported ->
                            draft = imported.copy(
                                packageName = draft.packageName,
                                displayName = draft.displayName
                            )
                            syncControlsFromDraft()
                            onProfileUpdated(draft)
                            Toast.makeText(context, "Đã nhập JSON thành công!", Toast.LENGTH_SHORT).show()
                        }
                        .onFailure { err ->
                            Toast.makeText(context, "JSON không hợp lệ: ${err.message}", Toast.LENGTH_LONG).show()
                        }
                }
                .setNegativeButton("Hủy", null)
                .show()
        }

        AlertDialog.Builder(context)
            .setView(binding.root)
            .setPositiveButton("Xong", null)
            .show()
    }

    /**
     * Prompts user to press any physical keyboard key OR click a mouse preset button (LMB/RMB/MMB)
     * to add or rebind a keymap button node.
     */
    fun showBindKeyDialog(
        context: Context,
        existingButton: KeyButtonConfig?,
        onConfirmed: (KeyButtonConfig) -> Unit
    ) {
        var capturedTrigger = existingButton?.triggerCode ?: KeyEvent.KEYCODE_E

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(44, 28, 44, 16)
        }

        val etLabel = EditText(context).apply {
            hint = "Tên nút (vd: Bắn, Nhảy, Chiêu 1)"
            setText(existingButton?.label ?: "Nút mới")
            setTextColor(context.getColor(R.color.text_primary))
        }
        val tvKeyCapture = TextView(context).apply {
            text = "Phím đã chọn: [${TriggerCodes.displayName(capturedTrigger)}]\n(Bấm 1 phím bất kỳ trên bàn phím rời, hoặc chọn nút chuột bên dưới)"
            setTextColor(context.getColor(R.color.accent_ui))
            textSize = 13f
            setPadding(0, 20, 0, 16)
        }

        val mouseRow = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
        val mouseChoices = listOf(
            "Chuột Trái (LMB)" to TriggerCodes.MOUSE_LEFT,
            "Chuột Phải (RMB)" to TriggerCodes.MOUSE_RIGHT,
            "Chuột Giữa (MMB)" to TriggerCodes.MOUSE_MIDDLE
        )
        for ((title, code) in mouseChoices) {
            val b = MaterialButton(context, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = title
                isAllCaps = false
                textSize = 11f
                setOnClickListener {
                    capturedTrigger = code
                    tvKeyCapture.text = "Phím đã chọn: [${TriggerCodes.displayName(capturedTrigger)}]"
                }
            }
            mouseRow.addView(b)
        }

        container.addView(etLabel)
        container.addView(tvKeyCapture)
        container.addView(mouseRow)

        val dialog = AlertDialog.Builder(context)
            .setTitle(if (existingButton == null) "Thêm nút phím mới" else "Đổi phím cho '${existingButton.label}'")
            .setView(container)
            .setPositiveButton("Áp dụng") { _, _ ->
                val label = etLabel.text?.toString()?.trim().orEmpty().ifBlank { TriggerCodes.displayName(capturedTrigger) }
                val node = existingButton?.copy(label = label, triggerCode = capturedTrigger)
                    ?: KeyButtonConfig(
                        id = "btn_${UUID.randomUUID().toString().take(8)}",
                        label = label,
                        triggerCode = capturedTrigger,
                        x = 0.50f,
                        y = 0.50f
                    )
                onConfirmed(node)
            }
            .setNegativeButton("Hủy", null)
            .create()

        dialog.setOnKeyListener { _, keyCode, event ->
            if (event.action == KeyEvent.ACTION_DOWN &&
                keyCode != KeyEvent.KEYCODE_BACK &&
                keyCode != KeyEvent.KEYCODE_ENTER &&
                !etLabel.hasFocus()
            ) {
                capturedTrigger = keyCode
                tvKeyCapture.text = "Phím đã chọn: [${TriggerCodes.displayName(capturedTrigger)}]"
                true
            } else {
                false
            }
        }

        // Also allow capturing right/middle mouse click inside the key-capture banner
        tvKeyCapture.setOnGenericMotionListener { _, event ->
            if (event.actionMasked == MotionEvent.ACTION_BUTTON_PRESS) {
                val mapped = when (event.actionButton) {
                    MotionEvent.BUTTON_PRIMARY -> TriggerCodes.MOUSE_LEFT
                    MotionEvent.BUTTON_SECONDARY -> TriggerCodes.MOUSE_RIGHT
                    MotionEvent.BUTTON_TERTIARY -> TriggerCodes.MOUSE_MIDDLE
                    else -> null
                }
                if (mapped != null) {
                    capturedTrigger = mapped
                    tvKeyCapture.text = "Phím đã chọn: [${TriggerCodes.displayName(capturedTrigger)}]"
                    return@setOnGenericMotionListener true
                }
            }
            false
        }

        dialog.show()
    }
}

