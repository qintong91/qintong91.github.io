(function () {
  // Theme toggle (persisted in localStorage, defaults to system preference)
  const root = document.documentElement;
  const saved = localStorage.getItem("qt-theme");
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initial = saved || (prefersDark ? "dark" : "light");
  root.setAttribute("data-theme", initial);

  const themeBtn = document.getElementById("themeToggle");
  function syncThemeIcon() {
    if (!themeBtn) return;
    const isDark = root.getAttribute("data-theme") === "dark";
    themeBtn.textContent = isDark ? "☀" : "☾";
    themeBtn.title = isDark ? "切换浅色模式" : "切换深色模式";
  }
  syncThemeIcon();
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("qt-theme", next);
      syncThemeIcon();
    });
  }

  // Homepage filter + search
  const grid = document.getElementById("sharesGrid");
  if (grid) {
    const cards = Array.from(grid.querySelectorAll(".visual-card"));
    const pills = Array.from(document.querySelectorAll("#filterPills .pill"));
    const search = document.getElementById("searchInput");
    const countLabel = document.getElementById("countLabel");
    const emptyState = document.getElementById("emptyState");
    let activeFilter = "all";

    function applyFilter() {
      const q = (search ? search.value : "").trim().toLowerCase();
      let visible = 0;
      cards.forEach((card) => {
        const cat = card.dataset.cat || "";
        const hasVideo = card.dataset.video === "1";
        const hay = (card.dataset.search || "").toLowerCase();
        const matchFilter =
          activeFilter === "all" ? true :
          activeFilter === "video" ? hasVideo :
          cat === activeFilter;
        const matchQuery = !q || hay.includes(q);
        const show = matchFilter && matchQuery;
        card.classList.toggle("hidden", !show);
        if (show) visible += 1;
      });
      if (countLabel) countLabel.textContent = `共 ${visible} 组`;
      if (emptyState) emptyState.classList.toggle("hidden", visible > 0);
    }

    pills.forEach((p) => {
      p.addEventListener("click", () => {
        activeFilter = p.dataset.filter || "all";
        pills.forEach((x) => x.classList.remove("active"));
        p.classList.add("active");
        applyFilter();
      });
    });

    if (search) {
      search.addEventListener("input", applyFilter);
    }
    applyFilter();
  }

  // Detail page: Video / Slides mode switch + swipeable carousel + lightbox
  const carouselEl = document.getElementById("carouselRoot");
  if (carouselEl) {
    const slides = JSON.parse(carouselEl.dataset.slides || "[]");
    const mainImg = document.getElementById("carouselMainImg");
    const counter = document.getElementById("carouselCounter");
    const prevBtn = document.getElementById("carouselPrev");
    const nextBtn = document.getElementById("carouselNext");
    const thumbs = Array.from(document.querySelectorAll(".thumb-item"));
    const lightbox = document.getElementById("lightbox");
    const lightboxImg = document.getElementById("lightboxImg");
    let idx = 0;

    function showSlide(nextIdx) {
      if (!slides.length) return;
      idx = Math.max(0, Math.min(slides.length - 1, nextIdx));
      if (mainImg) mainImg.src = slides[idx];
      if (counter) counter.textContent = `${idx + 1} / ${slides.length}`;
      if (prevBtn) prevBtn.disabled = idx === 0;
      if (nextBtn) nextBtn.disabled = idx === slides.length - 1;
      thumbs.forEach((t, i) => {
        const active = i === idx;
        t.classList.toggle("active", active);
        if (active) t.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      });
    }

    if (prevBtn) prevBtn.addEventListener("click", () => showSlide(idx - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => showSlide(idx + 1));
    thumbs.forEach((t, i) => t.addEventListener("click", () => showSlide(i)));

    // Touch swipe on mobile
    let touchStartX = null;
    if (mainImg) {
      mainImg.addEventListener("touchstart", (e) => {
        touchStartX = e.changedTouches[0].clientX;
      }, { passive: true });
      mainImg.addEventListener("touchend", (e) => {
        if (touchStartX === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(dx) > 40) showSlide(dx < 0 ? idx + 1 : idx - 1);
      }, { passive: true });
      mainImg.addEventListener("click", () => {
        if (!lightbox || !lightboxImg) return;
        lightboxImg.src = slides[idx];
        lightbox.classList.add("open");
      });
    }

    if (lightbox) {
      lightbox.addEventListener("click", () => lightbox.classList.remove("open"));
    }

    document.addEventListener("keydown", (e) => {
      const slidesPane = document.getElementById("paneSlides");
      if (slidesPane && slidesPane.classList.contains("hidden")) return;
      if (e.key === "ArrowLeft") showSlide(idx - 1);
      if (e.key === "ArrowRight") showSlide(idx + 1);
      if (e.key === "Escape" && lightbox) lightbox.classList.remove("open");
    });

    showSlide(0);
  }

  // Video vs Slides mode toggle
  const modeBtns = Array.from(document.querySelectorAll(".mode-btn"));
  if (modeBtns.length) {
    const videoPane = document.getElementById("paneVideo");
    const slidesPane = document.getElementById("paneSlides");
    const videoEl = videoPane ? videoPane.querySelector("video") : null;
    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.mode;
        if (!mode) return;
        modeBtns.forEach((x) => {
          if (x.dataset.mode) x.classList.toggle("active", x === btn);
        });
        if (videoPane) videoPane.classList.toggle("hidden", mode !== "video");
        if (slidesPane) slidesPane.classList.toggle("hidden", mode !== "slides");
        if (mode !== "video" && videoEl && !videoEl.paused) videoEl.pause();
        if (window.umami && typeof window.umami.track === "function") {
          window.umami.track("media-mode-switch", { mode, path: location.pathname });
        }
      });
    });
  }

  // Umami custom event hooks (active automatically once Umami Cloud script is injected)
  function trackEvent(name, data) {
    if (window.umami && typeof window.umami.track === "function") {
      window.umami.track(name, data);
    }
  }
  const trackedVideo = document.querySelector("#paneVideo video");
  if (trackedVideo) {
    let playTracked = false;
    trackedVideo.addEventListener("play", () => {
      if (playTracked) return;
      playTracked = true;
      trackEvent("video-play", { path: location.pathname });
    });
  }
  document.querySelectorAll('a[href$="interactive.html"]').forEach((link) => {
    link.addEventListener("click", () => {
      trackEvent("interactive-open", { path: location.pathname });
    });
  });
})();
