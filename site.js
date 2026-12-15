// Shared behaviour for the v4 division pages: project filters, timeline arrows, prototype forms.
(() => {
  document.querySelectorAll(".chips").forEach((group) => {
    const grid = group.parentElement.querySelector(".proj-grid");
    group.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      group.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-on", c === btn));
      const f = btn.dataset.filter;
      grid.querySelectorAll(".proj").forEach((p) => { p.hidden = f !== "all" && p.dataset.sector !== f; });
    });
  });

  document.querySelectorAll(".tl-wrap").forEach((wrap) => {
    const rail = wrap.querySelector(".timeline-rail");
    const step = () => (rail.querySelector(".tl-item")?.offsetWidth || 280) + 18;
    wrap.querySelector(".tl-prev")?.addEventListener("click", () => rail.scrollBy({ left: -step(), behavior: "smooth" }));
    wrap.querySelector(".tl-next")?.addEventListener("click", () => rail.scrollBy({ left: step(), behavior: "smooth" }));
  });

  // Forms are not wired to a backend yet — validate and show an honest status message.
  document.querySelectorAll("form[data-form]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const status = form.querySelector(".form-status");
      if (!form.checkValidity()) { form.reportValidity(); return; }
      status.textContent = "Thanks. This prototype form isn’t connected yet, so nothing was sent.";
    });
  });
})();
