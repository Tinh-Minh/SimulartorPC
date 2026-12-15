package com.simpc.app.ui

import android.content.Context
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.appcompat.app.AlertDialog
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.simpc.app.R
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.databinding.DialogAppPickerBinding
import com.simpc.app.databinding.ItemAppGridBinding

/**
 * Searchable app/game launcher dialog allowing users to pick any installed Android game or utility
 * (Free Fire, PUBG, Spotify, YouTube, etc.) for a specific desktop tile.
 */
object AppPickerDialog {

    fun show(
        context: Context,
        tileIndex: Int,
        allApps: List<InstalledAppInfo>,
        onAppSelected: (InstalledAppInfo) -> Unit
    ) {
        val binding = DialogAppPickerBinding.inflate(LayoutInflater.from(context))
        binding.tvPickerHeading.text = "Chọn ứng dụng cho Ô #${tileIndex + 1}"

        var gamesOnly = false
        var query = ""

        val dialog = AlertDialog.Builder(context)
            .setView(binding.root)
            .setNegativeButton("Đóng", null)
            .create()

        val adapter = AppGridAdapter { selected ->
            dialog.dismiss()
            onAppSelected(selected)
        }

        binding.rvApps.layoutManager = GridLayoutManager(context, 4)
        binding.rvApps.adapter = adapter

        fun applyFilter() {
            val q = query.trim().lowercase()
            val filtered = allApps.filter { app ->
                (!gamesOnly || app.isGame) &&
                    (q.isEmpty() || app.label.lowercase().contains(q) || app.packageName.lowercase().contains(q))
            }
            adapter.submit(filtered)
            binding.tvAppsEmpty.visibility = if (filtered.isEmpty()) View.VISIBLE else View.GONE
            binding.rvApps.visibility = if (filtered.isEmpty()) View.GONE else View.VISIBLE
        }

        fun updateTabs() {
            binding.tabAllApps.setBackgroundResource(if (!gamesOnly) R.drawable.bg_pill_ui else R.drawable.bg_pill_neutral)
            binding.tabGamesOnly.setBackgroundResource(if (gamesOnly) R.drawable.bg_pill_game else R.drawable.bg_pill_neutral)
        }

        binding.tabAllApps.setOnClickListener {
            gamesOnly = false
            updateTabs()
            applyFilter()
        }
        binding.tabGamesOnly.setOnClickListener {
            gamesOnly = true
            updateTabs()
            applyFilter()
        }

        binding.etSearchApp.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                query = s?.toString().orEmpty()
                applyFilter()
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })

        updateTabs()
        applyFilter()
        dialog.show()
    }

    private class AppGridAdapter(
        private val onClick: (InstalledAppInfo) -> Unit
    ) : RecyclerView.Adapter<AppGridAdapter.VH>() {

        private var items: List<InstalledAppInfo> = emptyList()

        fun submit(newItems: List<InstalledAppInfo>) {
            items = newItems
            notifyDataSetChanged()
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val b = ItemAppGridBinding.inflate(LayoutInflater.from(parent.context), parent, false)
            return VH(b)
        }

        override fun onBindViewHolder(holder: VH, position: Int) {
            val item = items[position]
            holder.binding.tvAppLabel.text = item.label
            holder.binding.ivAppIcon.setImageDrawable(item.icon)
            holder.binding.tvGameTag.visibility = if (item.isGame) View.VISIBLE else View.GONE
            holder.binding.root.setOnClickListener { onClick(item) }
        }

        override fun getItemCount(): Int = items.size

        class VH(val binding: ItemAppGridBinding) : RecyclerView.ViewHolder(binding.root)
    }
}

