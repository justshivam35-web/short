// Scroll reveal: smooth Apple-style rise and fade.
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add("visible"); revealObserver.unobserve(entry.target); }
  });
}, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
document.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));

// Mobile navigation.
const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
menuButton.addEventListener("click", () => {
  const opened = nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(opened));
});
nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
  nav.classList.remove("open"); menuButton.setAttribute("aria-expanded", "false");
}));

// Video playback: the Mux Reel plays INSIDE its own card and is loaded only on click.
const modal = document.querySelector(".video-modal");
const message = modal.querySelector(".video-message");
const playerSlot = modal.querySelector(".mux-player-slot");
const poster = modal.querySelector(".modal-poster");
let muxHlsPromise;
function loadHls() {
  if (window.Hls) return Promise.resolve(window.Hls);
  if (!muxHlsPromise) muxHlsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/hls.js@latest";
    script.onload = () => resolve(window.Hls);
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return muxHlsPromise;
}
function playMuxInsideCard(card) {
  if (card.querySelector("video")) return;
  const id = card.dataset.muxPlayback;
  const video = document.createElement("video");
  video.className = "mux-inline-video";
  video.controls = false; // Show controls after the first frame is ready.
  video.playsInline = true;
  video.autoplay = true;
  video.muted = false;
  video.defaultMuted = false;
  video.volume = 1;
  video.preload = "none";
  video.setAttribute("aria-label", "Reels editing video");
  const playButton = card.querySelector(".play");
  const cardLabel = card.querySelector(".card-label");
  card.classList.add("is-loading");
  const fail = () => {
    video.remove();
    card.classList.remove("is-loading", "is-playing");
    if (playButton) playButton.style.display = "grid";
    if (cardLabel) cardLabel.style.display = "block";
    let error = card.querySelector(".mux-inline-error");
    if (!error) { error = document.createElement("span"); error.className = "mux-inline-error"; error.textContent = "Video load nahi hua. Dobara try karein."; card.appendChild(error); }
  };
  video.addEventListener("playing", () => {
    video.controls = true;
    card.classList.remove("is-loading");
    card.classList.add("is-playing");
    if (playButton) playButton.style.display = "none";
    if (cardLabel) cardLabel.style.display = "none";
    const error = card.querySelector(".mux-inline-error"); if (error) error.remove();
  }, { once: true });
  video.addEventListener("error", fail, { once: true });
  card.appendChild(video);
  const error = card.querySelector(".mux-inline-error"); if (error) error.remove();
  if (playButton) playButton.style.display = "none";
  if (cardLabel) cardLabel.style.display = "none";
  // Keep the supplied thumbnail visible with a spinner until the first real playback frame.
  const src = `https://stream.mux.com/${id}.m3u8`;
  if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = src;
    video.load();
    video.play().catch(() => { video.controls = true; card.classList.remove("is-loading"); });
  } else {
    loadHls().then(Hls => {
      if (!card.contains(video)) return;
      if (Hls && Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true });
        video._muxHls = hls;
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => { video.muted = false; video.volume = 1; video.play().catch(() => { video.controls = true; card.classList.remove("is-loading"); }); });
        hls.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) fail(); });
      } else fail();
    }).catch(fail);
  }
}

// Existing non-Mux cards continue to use the original modal player.
document.querySelectorAll(".video-card").forEach(card => {
  card.addEventListener("click", async () => {
    if (card.dataset.muxPlayback) { playMuxInsideCard(card); return; }
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    message.hidden = true;
    playerSlot.replaceChildren();
    poster.classList.remove("is-hidden");
    const video = document.createElement("video");
    video.controls = true; video.playsInline = true; video.autoplay = true;
    video.src = card.dataset.video;
    playerSlot.replaceChildren(video);
    poster.classList.add("is-hidden");
    video.play().catch(() => { message.hidden = false; });
  });
});
function resetMuxCardPlayers() {
  document.querySelectorAll(".video-card.mux-card video").forEach(video => {
    if (video._muxHls) video._muxHls.destroy();
    video.pause(); video.removeAttribute("src"); video.load(); video.remove();
  });
  document.querySelectorAll(".video-card.mux-card").forEach(card => {
    card.classList.remove("is-playing", "is-loading");
    const play = card.querySelector(".play"), label = card.querySelector(".card-label");
    if (play) play.style.display = "grid";
    if (label) label.style.display = "block";
    const error = card.querySelector(".mux-inline-error"); if (error) error.remove();
  });
}
function closeModal() {
  const player = playerSlot.querySelector("mux-player, video");
  if (player) { try { player.pause(); } catch (_) {} }
  playerSlot.replaceChildren(); poster.classList.remove("is-hidden"); message.hidden = true;
  resetMuxCardPlayers(); modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true");
}
modal.querySelector(".modal-close").addEventListener("click", closeModal);
modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && modal.classList.contains("open")) closeModal(); });
