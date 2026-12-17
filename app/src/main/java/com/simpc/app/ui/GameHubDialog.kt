package com.simpc.app.ui

import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.LayoutInflater
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.simpc.app.R
import com.simpc.app.databinding.DialogGameHubBinding
import com.simpc.app.games.BuiltInGameInfo
import com.simpc.app.games.SimPcGameCatalog

object GameHubDialog {

    fun show(
        activity: AppCompatActivity,
        onPlayGame: (BuiltInGameInfo, Boolean) -> Unit,
        onOpenBrowser: (String, String) -> Unit
    ) {
        if (activity.isFinishing || activity.isDestroyed) return
        val binding = DialogGameHubBinding.inflate(LayoutInflater.from(activity))
        val dialog = AlertDialog.Builder(activity)
            .setView(binding.root)
            .setCancelable(true)
            .create()

        val density = activity.resources.displayMetrics.density

        for (game in SimPcGameCatalog.GAMES) {
            val accentColor = runCatching { Color.parseColor(game.accentHex) }
                .getOrDefault(ContextCompat.getColor(activity, R.color.accent_game))

            val card = LinearLayout(activity).apply {
                orientation = LinearLayout.VERTICAL
                background = GradientDrawable().apply {
                    setColor(ContextCompat.getColor(activity, R.color.bg_canvas))
                    cornerRadius = 10f * density
                    setStroke((1.2f * density).toInt(), Color.argb(110, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)))
                }
                setPadding((12 * density).toInt(), (10 * density).toInt(), (12 * density).toInt(), (10 * density).toInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (8 * density).toInt() }
            }

            val topRow = LinearLayout(activity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val tvTitle = TextView(activity).apply {
                text = game.title
                textSize = 13.5f
                setTextColor(ContextCompat.getColor(activity, R.color.text_primary))
                setTypeface(null, android.graphics.Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val tvTag = TextView(activity).apply {
                text = game.genreTag
                textSize = 9.5f
                setTextColor(accentColor)
                setPadding((7 * density).toInt(), (2 * density).toInt(), (7 * density).toInt(), (2 * density).toInt())
                background = GradientDrawable().apply {
                    setColor(Color.argb(36, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)))
                    cornerRadius = 6f * density
                }
            }
            topRow.addView(tvTitle)
            topRow.addView(tvTag)

            val tvDesc = TextView(activity).apply {
                text = game.subtitle
                textSize = 11f
                setTextColor(ContextCompat.getColor(activity, R.color.text_secondary))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * density).toInt() }
            }

            val btnRow = LinearLayout(activity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.END
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (8 * density).toInt() }
            }

            val btnPlay = TextView(activity).apply {
                text = "Chơi ngay"
                textSize = 11f
                setTypeface(null, android.graphics.Typeface.BOLD)
                setTextColor(ContextCompat.getColor(activity, R.color.bg_canvas))
                gravity = Gravity.CENTER
                setPadding((12 * density).toInt(), (6 * density).toInt(), (12 * density).toInt(), (6 * density).toInt())
                background = GradientDrawable().apply {
                    setColor(accentColor)
                    cornerRadius = 7f * density
                }
                setOnClickListener {
                    dialog.dismiss()
                    onPlayGame(game, false)
                }
            }

            val btnMulti = TextView(activity).apply {
                text = "+ Mở thêm Tab"
                textSize = 10.5f
                setTextColor(ContextCompat.getColor(activity, R.color.text_primary))
                gravity = Gravity.CENTER
                setPadding((10 * density).toInt(), (6 * density).toInt(), (10 * density).toInt(), (6 * density).toInt())
                background = GradientDrawable().apply {
                    setColor(ContextCompat.getColor(activity, R.color.bg_surface))
                    cornerRadius = 7f * density
                    setStroke((1 * density).toInt(), ContextCompat.getColor(activity, R.color.border_subtle))
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { marginEnd = (6 * density).toInt() }
                setOnClickListener {
                    dialog.dismiss()
                    onPlayGame(game, true)
                }
            }

            btnRow.addView(btnMulti)
            btnRow.addView(btnPlay)

            card.addView(topRow)
            card.addView(tvDesc)
            card.addView(btnRow)
            binding.gameHubCardsContainer.addView(card)
        }

        binding.btnHubOpenYouTube.setOnClickListener {
            dialog.dismiss()
            onOpenBrowser("https://m.youtube.com", "YouTube")
        }
        binding.btnHubOpenMusic.setOnClickListener {
            dialog.dismiss()
            onOpenBrowser("https://music.youtube.com", "Nhạc")
        }
        binding.btnHubClose.setOnClickListener { dialog.dismiss() }

        dialog.show()
    }
}

