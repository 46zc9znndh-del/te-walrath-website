// The optional capability slot uses a photo until a separate clip is available.
const sources = {
  reel: "media/trucking/fleet-reel.mp4",
  capability: "",
};

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

for (const slot of document.querySelectorAll("[data-trucking-video]")) {
  const source = sources[slot.dataset.truckingVideo];
  if (!source) continue;

  const poster = slot.querySelector("img");
  const video = document.createElement("video");
  video.poster = poster.currentSrc || poster.src;
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  video.controls = true;
  video.setAttribute("aria-label", "Walrath trucking footage");
  video.hidden = true;
  slot.append(video);

  let hasPlayed = false;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) {
      video.pause();
      return;
    }
    if (!video.src) video.src = source;
    if (!hasPlayed && !reducedMotion.matches) {
      hasPlayed = true;
      video.play().catch(() => {});
    }
  }, { threshold: 0.5 });

  video.addEventListener("loadedmetadata", () => { video.hidden = false; });
  video.addEventListener("error", () => {
    video.hidden = true;
    observer.disconnect();
  });
  reducedMotion.addEventListener("change", ({ matches }) => {
    if (matches) video.pause();
  });
  observer.observe(slot);
}
