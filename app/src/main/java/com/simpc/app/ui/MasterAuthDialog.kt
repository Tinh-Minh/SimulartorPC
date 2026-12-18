package com.simpc.app.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.simpc.app.R
import com.simpc.app.cloud.ApiOutcome
import com.simpc.app.cloud.MasterSessionState
import com.simpc.app.cloud.MasterSessionStore
import com.simpc.app.cloud.SupabaseApiClient
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Dialog Đăng nhập / Đăng ký / Quên mật khẩu & Quản lý Tài khoản Lớn SimPC (Master Account).
 * Kết nối trực tiếp Supabase Auth + `core.platform_profiles`.
 */
object MasterAuthDialog {

    fun show(
        activity: AppCompatActivity,
        sessionStore: MasterSessionStore,
        apiClient: SupabaseApiClient,
        onSessionChanged: (MasterSessionState?) -> Unit
    ) {
        if (activity.isFinishing || activity.isDestroyed) return
        val d = activity.resources.displayMetrics.density
        val existing = sessionStore.load()

        if (existing?.isLoggedIn == true) {
            showProfileDialog(activity, existing, apiClient, onSessionChanged, d)
            return
        }

        val root = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(ContextCompat.getColor(activity, R.color.bg_surface))
            setPadding((16 * d).toInt(), (14 * d).toInt(), (16 * d).toInt(), (14 * d).toInt())
        }

        val title = TextView(activity).apply {
            text = "Tài Khoản Lớn SimPC (Cloud)"
            textSize = 16f
            setTypeface(null, android.graphics.Typeface.BOLD)
            setTextColor(ContextCompat.getColor(activity, R.color.text_primary))
        }
        val subtitle = TextView(activity).apply {
            text = "Đăng nhập 1 tài khoản lớn để mở nhiều nick con song song trong 3 game & đồng bộ Supabase PostgreSQL."
            textSize = 11.5f
            setTextColor(ContextCompat.getColor(activity, R.color.text_secondary))
            setPadding(0, (4 * d).toInt(), 0, (10 * d).toInt())
        }

        var mode = "LOGIN" // LOGIN | REGISTER | RESET
        val tabRow = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, (8 * d).toInt())
        }

        val etName = makeField(activity, "Tên hiển thị (VD: MinhGamer)", InputType.TYPE_CLASS_TEXT, d).apply {
            visibility = View.GONE
        }
        val etEmail = makeField(activity, "Email (VD: minh@gmail.com)", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, d)
        val etPass = makeField(activity, "Mật khẩu (tối thiểu 6 ký tự)", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD, d)
        val tvStatus = TextView(activity).apply {
            textSize = 11.5f
            setTextColor(ContextCompat.getColor(activity, R.color.status_warn))
            setPadding(0, (4 * d).toInt(), 0, (6 * d).toInt())
        }
        val btnSubmit = makeButton(activity, "Đăng Nhập SimPC", R.color.accent_ui, d)
        val btnOffline = makeButton(activity, "Tạm chơi Offline (Local)", R.color.border_subtle, d).apply {
            setTextColor(ContextCompat.getColor(activity, R.color.text_primary))
        }

        val tabLogin = makeTab(activity, "Đăng nhập", d)
        val tabReg = makeTab(activity, "Đăng ký", d)
        val tabReset = makeTab(activity, "Quên MK", d)

        fun updateTabs() {
            listOf(tabLogin to "LOGIN", tabReg to "REGISTER", tabReset to "RESET").forEach { (tv, key) ->
                val active = mode == key
                tv.setBackgroundResource(if (active) R.drawable.bg_pill_ui else R.drawable.bg_pill_neutral)
                tv.setTextColor(ContextCompat.getColor(activity, if (active) R.color.text_primary else R.color.text_secondary))
            }
            etName.visibility = if (mode == "REGISTER") View.VISIBLE else View.GONE
            etPass.visibility = if (mode == "RESET") View.GONE else View.VISIBLE
            btnSubmit.text = when (mode) {
                "REGISTER" -> "Tạo Tài Khoản SimPC"
                "RESET" -> "Gửi Email Đặt Lại Mật Khẩu"
                else -> "Đăng Nhập SimPC"
            }
            tvStatus.text = ""
        }

        tabLogin.setOnClickListener { mode = "LOGIN"; updateTabs() }
        tabReg.setOnClickListener { mode = "REGISTER"; updateTabs() }
        tabReset.setOnClickListener { mode = "RESET"; updateTabs() }
        tabRow.addView(tabLogin)
        tabRow.addView(tabReg)
        tabRow.addView(tabReset)

        val btnRow = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
        }
        btnRow.addView(btnOffline)
        val spacer = View(activity).apply { layoutParams = LinearLayout.LayoutParams((8 * d).toInt(), 1) }
        btnRow.addView(spacer)
        btnRow.addView(btnSubmit)

        root.addView(title)
        root.addView(subtitle)
        root.addView(tabRow)
        root.addView(etName)
        root.addView(etEmail)
        root.addView(etPass)
        root.addView(tvStatus)
        root.addView(btnRow)
        updateTabs()

        val scroll = ScrollView(activity).apply { addView(root) }
        val dialog = AlertDialog.Builder(activity)
            .setView(scroll)
            .setCancelable(true)
            .create()

        btnOffline.setOnClickListener { dialog.dismiss() }

        btnSubmit.setOnClickListener {
            val email = etEmail.text?.toString()?.trim().orEmpty()
            val pass = etPass.text?.toString().orEmpty()
            val name = etName.text?.toString()?.trim().orEmpty()

            if (!email.contains("@")) {
                tvStatus.text = "Vui lòng nhập email hợp lệ."
                return@setOnClickListener
            }
            if (mode != "RESET" && pass.length < 6) {
                tvStatus.text = "Mật khẩu SimPC cần ít nhất 6 ký tự."
                return@setOnClickListener
            }
            if (mode == "REGISTER" && name.length < 2) {
                tvStatus.text = "Tên hiển thị cần ít nhất 2 ký tự."
                return@setOnClickListener
            }

            btnSubmit.isEnabled = false
            tvStatus.setTextColor(ContextCompat.getColor(activity, R.color.accent_ui))
            tvStatus.text = "Đang kết nối Supabase..."

            activity.lifecycleScope.launch {
                val res = when (mode) {
                    "REGISTER" -> apiClient.signUp(email, pass, name)
                    "RESET" -> when (val r = apiClient.sendPasswordReset(email)) {
                        is ApiOutcome.Ok -> ApiOutcome.Err("RESET_SENT", "Đã gửi email đặt lại mật khẩu! Kiểm tra hộp thư.")
                        is ApiOutcome.Err -> r
                    }
                    else -> apiClient.signIn(email, pass)
                }
                btnSubmit.isEnabled = true
                when (res) {
                    is ApiOutcome.Ok -> {
                        onSessionChanged(res.data)
                        Toast.makeText(activity, "Xin chào ${res.data.displayName} [${res.data.role}]!", Toast.LENGTH_SHORT).show()
                        dialog.dismiss()
                    }
                    is ApiOutcome.Err -> {
                        tvStatus.setTextColor(ContextCompat.getColor(activity, R.color.status_warn))
                        tvStatus.text = res.message
                    }
                }
            }
        }

        dialog.show()
    }

    private fun showProfileDialog(
        activity: AppCompatActivity,
        state: MasterSessionState,
        apiClient: SupabaseApiClient,
        onSessionChanged: (MasterSessionState?) -> Unit,
        d: Float
    ) {
        val root = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(ContextCompat.getColor(activity, R.color.bg_surface))
            setPadding((16 * d).toInt(), (14 * d).toInt(), (16 * d).toInt(), (14 * d).toInt())
        }
        val title = TextView(activity).apply {
            text = "Hồ Sơ Tài Khoản SimPC"
            textSize = 16f
            setTypeface(null, android.graphics.Typeface.BOLD)
            setTextColor(ContextCompat.getColor(activity, R.color.text_primary))
        }
        val info = TextView(activity).apply {
            text = """
                Tên hiển thị: ${state.displayName}
                Email: ${state.email}
                Quyền (RBAC): ${state.role} (${state.status})
                Hạn mức nick con: ${state.maxAccountsPerGame} nick/game
                Cửa sổ tối đa: ${state.maxConcurrentWindows} cửa sổ
            """.trimIndent()
            textSize = 12f
            setTextColor(ContextCompat.getColor(activity, R.color.text_secondary))
            setPadding(0, (8 * d).toInt(), 0, (12 * d).toInt())
        }
        val tvMsg = TextView(activity).apply {
            textSize = 11.5f
            setTextColor(ContextCompat.getColor(activity, R.color.accent_game))
            setPadding(0, 0, 0, (8 * d).toInt())
        }

        val btnRefresh = makeButton(activity, "Làm mới quyền", R.color.accent_ui, d)
        val btnExport = makeButton(activity, "Xuất dữ liệu JSON", R.color.accent_game, d)
        val btnLogout = makeButton(activity, "Đăng xuất", R.color.status_warn, d)

        val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        row.addView(btnRefresh)
        row.addView(View(activity).apply { layoutParams = LinearLayout.LayoutParams((6 * d).toInt(), 1) })
        row.addView(btnExport)
        row.addView(View(activity).apply { layoutParams = LinearLayout.LayoutParams((6 * d).toInt(), 1) })
        row.addView(btnLogout)

        root.addView(title)
        root.addView(info)
        root.addView(tvMsg)
        root.addView(row)

        val dialog = AlertDialog.Builder(activity).setView(root).create()

        btnRefresh.setOnClickListener {
            activity.lifecycleScope.launch {
                when (val r = apiClient.refreshMasterProfile()) {
                    is ApiOutcome.Ok -> {
                        onSessionChanged(r.data)
                        tvMsg.text = "Đã cập nhật quyền: ${r.data.role}"
                    }
                    is ApiOutcome.Err -> tvMsg.text = r.message
                }
            }
        }
        btnExport.setOnClickListener {
            activity.lifecycleScope.launch {
                when (val r = apiClient.callApiRpc("rpc_export_my_data", JSONObject())) {
                    is ApiOutcome.Ok -> {
                        val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("SimPC Data Export", r.data))
                        tvMsg.text = "Đã sao chép toàn bộ JSON dữ liệu tài khoản vào Clipboard!"
                    }
                    is ApiOutcome.Err -> tvMsg.text = r.message
                }
            }
        }
        btnLogout.setOnClickListener {
            activity.lifecycleScope.launch {
                apiClient.signOut()
                onSessionChanged(null)
                dialog.dismiss()
            }
        }
        dialog.show()
    }

    private fun makeTab(ctx: Context, label: String, d: Float): TextView = TextView(ctx).apply {
        text = label
        textSize = 11.5f
        setPadding((11 * d).toInt(), (5 * d).toInt(), (11 * d).toInt(), (5 * d).toInt())
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = (6 * d).toInt() }
    }

    private fun makeField(ctx: Context, hintStr: String, type: Int, d: Float): EditText = EditText(ctx).apply {
        hint = hintStr
        inputType = type
        textSize = 12.5f
        setTextColor(ContextCompat.getColor(ctx, R.color.text_primary))
        setHintTextColor(ContextCompat.getColor(ctx, R.color.text_secondary))
        background = GradientDrawable().apply {
            setColor(ContextCompat.getColor(ctx, R.color.bg_canvas))
            cornerRadius = 7f * d
            setStroke((1 * d).toInt(), ContextCompat.getColor(ctx, R.color.border_subtle))
        }
        setPadding((10 * d).toInt(), (8 * d).toInt(), (10 * d).toInt(), (8 * d).toInt())
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (8 * d).toInt() }
    }

    private fun makeButton(ctx: Context, label: String, colorRes: Int, d: Float): TextView = TextView(ctx).apply {
        text = label
        textSize = 11.5f
        setTypeface(null, android.graphics.Typeface.BOLD)
        setTextColor(Color.parseColor("#080C14"))
        gravity = Gravity.CENTER
        setPadding((11 * d).toInt(), (8 * d).toInt(), (11 * d).toInt(), (8 * d).toInt())
        background = GradientDrawable().apply {
            setColor(ContextCompat.getColor(ctx, colorRes))
            cornerRadius = 7f * d
        }
    }
}

