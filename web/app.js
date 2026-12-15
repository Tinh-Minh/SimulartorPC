(() => {
  const stageImage = document.getElementById("stageImage");
  const stageCaption = document.getElementById("stageCaption");
  const tabs = Array.from(document.querySelectorAll(".stage-tab"));

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const nextSrc = tab.getAttribute("data-src");
      const nextCaption = tab.getAttribute("data-caption");
      if (!nextSrc || !stageImage) return;

      stageImage.src = nextSrc;
      stageImage.alt = nextCaption || "Ảnh chụp SimPC trên Android 14";
      if (stageCaption && nextCaption) {
        stageCaption.textContent = nextCaption;
      }

      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
    });
  });

  const btnCopySha = document.getElementById("btnCopySha");
  const shaValue = document.getElementById("shaValue");
  if (btnCopySha && shaValue) {
    btnCopySha.addEventListener("click", async () => {
      const text = shaValue.textContent?.trim() || "";
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        btnCopySha.textContent = "Đã sao chép";
        setTimeout(() => {
          btnCopySha.textContent = "Sao chép";
        }, 1800);
      } catch {
        btnCopySha.textContent = "Chọn thủ công";
      }
    });
  }
})();

