const YARDS = [
  {
    city: "Tacoma",
    name: "Walrath Landscape Supply — Tacoma",
    addr: "4810 Portland Ave E, Tacoma, WA 98404",
    phone: "(253) 472-1252",
    tel: "tel:2534721252",
    email: "wlst@tewalrath.com",
    hours: "See our Google page for the most up-to-date hours",
    maps: "https://goo.gl/maps/d4XXSGqsRHw",
    img: "img/yards/tacoma.jpg",
    note: "Family-owned and operated, proudly serving the Tacoma community since 2000. Bulk materials for commercial and residential projects — topsoil, medium and fine bark, compost, and aggregates. Select mulch, compost and soil products in 40–50 lb bags; select aggregates in 50–60 lb bags. We deliver any size load.",
    stock: [
      "Topsoil",
      "Medium & fine bark",
      "Compost",
      "Utility sand",
      "Pea gravel",
      "Drain rock",
      "Bagged materials",
      "House Blend potting soil",
    ],
  },
  {
    city: "Gig Harbor",
    name: "Walrath Landscape Supply — Gig Harbor",
    addr: "4521 56th St NW, Gig Harbor, WA 98335",
    phone: "(253) 858-8184",
    tel: "tel:2538588184",
    email: "wlsg@tewalrath.com",
    hours: "See our Google page for the most up-to-date hours",
    maps: "https://goo.gl/maps/4PNUB9agf6U2",
    img: "img/yards/gigharbor.jpg",
    note: "Proudly serving Gig Harbor since 2014. Bulk materials and nursery plants for landscapers and homeowners, plus hardscape (flagstone, pavers, brick, steps, patios, walls, benches, fire kits — including Castohn®), Aquascapes® pond supplies, outdoor furniture, and John Deere equipment rental by the day, week, or month.",
    stock: [
      "Bulk materials",
      "Nursery plants",
      "Mulches & bark",
      "Sand & gravel",
      "Soils & amendments",
      "Hardscape & pavers",
      "Equipment rental",
      "Bagged goods",
    ],
  },
  {
    city: "Olympia",
    name: "Walrath Landscape Supply — Olympia",
    addr: "9418 Old Highway 99 SE, Olympia, WA 98501",
    phone: "(360) 754-3722",
    tel: "tel:3607543722",
    email: "wlso@tewalrath.com",
    hours: "See our Google page for the most up-to-date hours",
    maps: "https://www.google.com/maps/place/Walrath+Landscape+Supply/@46.9514699,-122.8622127,553m",
    img: "img/yards/olympia.jpg",
    note: "Proudly serving the Olympia community since 2023. Large selection of bulk materials for residential and commercial customers — topsoil, mulch, soil amendments, compost, and aggregates. Bagged House Blend, mushroom compost, utility sand, pea gravel, drain rock, and more. We deliver any size load.",
    stock: [
      "Topsoil",
      "Mulch",
      "Soil amendments",
      "Compost",
      "Aggregates",
      "Bagged materials",
      "House Blend potting soil",
    ],
  },
  {
    city: "NE Tacoma",
    name: "Northeast Tacoma (closed to public)",
    addr: "2244 Marine View Dr, Tacoma, WA 98422",
    phone: "(253) 572-3009",
    tel: "tel:2535723009",
    email: "support@tewalrath.com",
    hours: "Permanently closed to the public — no bulk yard at this time",
    maps: "https://tewalrath.com/landscape-supply-2/northeast-tacoma/",
    img: "img/yards/netacoma.jpg",
    note: "Walrath has stopped selling bulk materials to the public at NE Tacoma while restructuring operations. Please visit Tacoma (4810 Portland Ave E) or Gig Harbor (4521 56th St NW) — and as always, we can deliver any size load. Portland Avenue Nursery is now part of the Walrath family; customers with a valid business license can get 20% off plant orders at any of their 3 nursery sites.",
    stock: ["Delivery — any size load", "Redirect to Tacoma or Gig Harbor"],
  },
];

const state = {
  yard: 0,
  len: 24,
  wid: 14,
  depth: 3,
  login: false,
};

function cubicYards(len, wid, depthIn) {
  return (len * wid * (depthIn / 12)) / 27;
}

function updateClock() {
  const el = document.getElementById("yard-clock");
  if (!el) return;
  el.textContent = `${new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Los_Angeles",
  })} — Pacific`;
}

function renderYard() {
  if (!document.getElementById("yard-name")) return;
  const yard = YARDS[state.yard];

  document.getElementById("yard-name").textContent = yard.name;
  const statusEl = document.getElementById("yard-status");
  statusEl.textContent = yard.hours;
  statusEl.style.color = yard.city === "NE Tacoma" ? "#C62828" : "#6B7280";

  document.getElementById("yard-addr").textContent = yard.addr;
  document.getElementById("yard-phone").textContent = yard.phone;
  document.getElementById("yard-email").textContent = yard.email;
  document.getElementById("yard-hours").textContent = yard.hours;
  document.getElementById("yard-note").textContent = yard.note;

  const img = document.getElementById("yard-img");
  img.src = yard.img;
  img.alt = `${yard.city} location`;

  const stock = document.getElementById("yard-stock");
  stock.innerHTML = yard.stock.map((s) => `<span>${s}</span>`).join("");

  const call = document.getElementById("yard-call");
  call.href = yard.tel;
  call.textContent = `Call ${yard.phone}`;

  document.getElementById("yard-maps").href = yard.maps;

  document.querySelectorAll(".yard-tab").forEach((btn, i) => {
    btn.classList.toggle("is-active", i === state.yard);
  });
}

function renderCalc() {
  if (!document.getElementById("cubic-yards")) return;
  const cy = cubicYards(state.len, state.wid, state.depth);
  document.getElementById("len-display").textContent = `${state.len} ft`;
  document.getElementById("wid-display").textContent = `${state.wid} ft`;
  document.getElementById("depth-display").textContent = `${state.depth} in`;
  document.getElementById("cubic-yards").textContent = cy.toFixed(1);
  document.getElementById("coverage").textContent =
    `${(state.len * state.wid).toLocaleString()} ft²`;
  document.getElementById("cubic-feet").textContent = Math.round(
    state.len * state.wid * (state.depth / 12)
  ).toLocaleString();
}

function setupReveal() {
  const blocks = Array.from(document.querySelectorAll("[data-reveal]"));
  if (!blocks.length) return;

  const show = (el) => {
    if (el.dataset.shown === "1") return;
    el.dataset.shown = "1";
    el.classList.add("is-shown");
  };

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    blocks.forEach(show);
    return;
  }

  if (!window.IntersectionObserver) {
    blocks.forEach(show);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) show(e.target);
      });
    },
    { threshold: 0, rootMargin: "0px 0px -8% 0px" }
  );

  blocks.forEach((el) => io.observe(el));

  const sweep = () => {
    const vh = window.innerHeight;
    blocks.forEach((el) => {
      if (el.dataset.shown === "1") return;
      if (el.getBoundingClientRect().top < vh * 0.98) show(el);
    });
  };

  window.addEventListener("scroll", sweep, { passive: true });
  window.addEventListener("resize", sweep);
  requestAnimationFrame(sweep);
}

const FLEET = {
  hauling: [
    {
      name: "Dump Truck & Pup Trailer",
      copy: "Maximum payload efficiency for bulk soils, bark, rock, and aggregates — pup in tow when the job needs volume.",
      img: "img/bands/trucking.jpg",
      pos: "center 45%",
    },
    {
      name: "Dump Truck & Transfer Trailer",
      copy: "Transfer combinations for longer hauls and staged dumping when the site or route demands it.",
      img: "img/bands/trucking.jpg",
      pos: "42% 48%",
    },
    {
      name: "Side Dump Truck",
      copy: "Side discharge for controlled placement along embankments, shoulders, and constrained pads.",
      img: "img/bands/trucking.jpg",
      pos: "55% 50%",
    },
    {
      name: "Bottom Dump Trailers",
      copy: "Bottom dumps for windrowing base rock and aggregates across open grades.",
      img: "img/bands/trucking.jpg",
      pos: "48% 42%",
    },
    {
      name: "High Cube Dump & Pup",
      copy: "High-cube volume when lighter materials need cubic capacity without a second trip.",
      img: "img/bands/trucking.jpg",
      pos: "50% 40%",
    },
  ],
  equipment: [
    {
      name: "Heavy Haul – Low Boy Services",
      copy: "Low boy moves for equipment and oversized loads coordinated through dispatch.",
      img: "img/hero/supply-yard.jpg",
      pos: "center 40%",
    },
    {
      name: "Belt Trailers",
      copy: "Belt placement when the bunker, bin, or pour needs controlled delivery instead of a dump.",
      img: "img/bands/trucking.jpg",
      pos: "60% 45%",
    },
    {
      name: "Pneumatic Tankers",
      copy: "Pneumatic delivery for sand and fine materials that need clean, directed placement.",
      img: "img/bands/trucking.jpg",
      pos: "35% 50%",
    },
  ],
  specialty: [
    {
      name: "Self-Loader Log Truck",
      copy: "Self-loader capability for log work when the crew needs on-truck loading.",
      img: "img/bands/trucking.jpg",
      pos: "center 35%",
    },
    {
      name: "Logs, Poles, Hauling",
      copy: "Long material and poles — routed and timed with dispatch for safe delivery.",
      img: "img/bands/trucking.jpg",
      pos: "40% 40%",
    },
  ],
};

const SOILS = [
  {
    name: "3-Way Topsoil",
    use: "Lawn · landscape · general fill",
    body: "A premium all-purpose topsoil made with compost, clean mined sand and screened sandy loam from select sources. Suitable as an all-purpose landscape soil.",
    tech: "Compost + clean mined sand + screened sandy loam. All-purpose landscape use.",
    img: "img/bulk/soil.jpg",
  },
  {
    name: "TURF Booster Mix",
    use: "Topdressing · new lawns · WDOE turf BMP",
    body: "A Walrath Signature Blend of fine St. Helens mineral sand, coarse washed sand and Compost Plus. For top dressing or new lawn installation; meets requirements for Turf in the Post-Construction Soil Quality & Depth BMP in the WDOE Stormwater Manual.",
    tech: "Fine St. Helens mineral sand + coarse washed sand + Compost Plus. Turf BMP references as published.",
    img: "img/bands/soil.jpg",
  },
  {
    name: "Premium Garden Blend",
    use: "Raised beds · berms · vegetables",
    body: "A Walrath Signature Blend — an outstanding choice for raised beds, berming and vegetable growing, or any new landscape project where a premium mix is desirable. Contains screened topsoil, a custom compost blend, and sand for filtration.",
    tech: "Screened topsoil + custom compost blend + sand for filtration.",
    img: "img/bulk/bags.jpg",
  },
  {
    name: "Bioretention / Rain Garden Soil",
    use: "Stormwater · rain gardens · agency specs",
    body: "A mix designed for porosity and infiltration. Contains well-graded (specified) aggregate and quality compost to meet regulations and public agencies’ specifications.",
    tech: "Well-graded specified aggregate + quality compost for infiltration applications.",
    img: "img/soil/production.jpg",
  },
];

function setupFleet() {
  const list = document.getElementById("fleet-list");
  if (!list) return;
  let group = "hauling";
  let index = 0;

  const title = document.getElementById("fleet-title");
  const copy = document.getElementById("fleet-copy");
  const img = document.getElementById("fleet-img");

  const paint = () => {
    const items = FLEET[group] || [];
    list.innerHTML = items
      .map(
        (item, i) =>
          `<button type="button" class="fleet-option${i === index ? " is-active" : ""}" role="option" aria-selected="${i === index}" data-index="${i}">${item.name}</button>`
      )
      .join("");
    const active = items[index] || items[0];
    if (!active) return;
    title.textContent = active.name;
    copy.textContent = active.copy;
    img.src = active.img;
    img.alt = active.name;
    img.style.objectPosition = active.pos || "center center";
  };

  document.querySelectorAll(".fleet-group").forEach((btn) => {
    btn.addEventListener("click", () => {
      group = btn.dataset.group;
      index = 0;
      document.querySelectorAll(".fleet-group").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      paint();
    });
  });

  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".fleet-option");
    if (!btn) return;
    index = Number(btn.dataset.index);
    paint();
  });

  paint();
}

function setupSoilLab() {
  if (!document.getElementById("soil-detail")) return;
  const paint = (i) => {
    const item = SOILS[i];
    if (!item) return;
    document.getElementById("soil-name").textContent = item.name;
    document.getElementById("soil-use").textContent = item.use;
    document.getElementById("soil-body").textContent = item.body;
    document.getElementById("soil-tech").textContent = item.tech;
    const img = document.getElementById("soil-img");
    img.src = item.img;
    img.alt = item.name;
    document.querySelectorAll(".soil-nav-btn").forEach((btn) => {
      const on = Number(btn.dataset.soil) === i;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
  };
  document.querySelectorAll(".soil-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => paint(Number(btn.dataset.soil)));
  });
  paint(0);
}

function setupHeroParallax() {
  const hero = document.querySelector(".hero");
  const photos = document.querySelector(".hero-photos");
  const cards = document.querySelectorAll(".home-card-img img");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!hero && !cards.length) return;

  let ticking = false;
  const update = () => {
    ticking = false;
    if (hero && photos) {
      const rect = hero.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height, 1)));
      photos.style.setProperty("--hero-shift", `${progress * 72}px`);
      photos.style.setProperty("--hero-zoom", String(1.02 + progress * 0.08));
    }
    cards.forEach((img) => {
      const rect = img.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      const view = window.innerHeight || 1;
      const delta = (mid - view * 0.5) / view;
      img.style.setProperty("--card-shift", `${Math.max(-18, Math.min(18, delta * -28))}px`);
    });
  };

  window.addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    },
    { passive: true }
  );
  update();
}

function setupVideoSlots() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const available = window.WALRATH_TRUCKING_VIDEOS || {};
  document.querySelectorAll("[data-video-slot]").forEach((slot) => {
    const src = slot.dataset.src;
    if (!src || !available[src]) {
      slot.hidden = true;
      return;
    }
    const video = slot.querySelector("video");
    if (!video) return;
    video.poster = slot.dataset.poster || video.getAttribute("poster") || "";
    video.src = src;
    slot.hidden = false;
    if (reduce) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        });
      },
      { threshold: 0.35 }
    );
    io.observe(video);
  });
}

function setupCompanyTimeline() {
  const root = document.querySelector("[data-timeline-root]");
  const list = document.querySelector("[data-timeline-list]");
  const data = window.WALRATH_TIMELINE;
  if (!root || !list || !data || !data.publish || !Array.isArray(data.entries) || !data.entries.length) {
    if (root) {
      root.hidden = true;
      root.setAttribute("aria-hidden", "true");
    }
    return;
  }
  list.innerHTML = data.entries
    .map((item) => {
      const img = item.image
        ? `<figure class="timeline-photo"><img src="${item.image}" alt="" loading="lazy" width="640" height="400" /></figure>`
        : "";
      return `<li>
        <div class="year">${item.year || ""}</div>
        <div>
          <h3>${item.title || ""}</h3>
          <p>${item.body || ""}</p>
          ${img}
        </div>
      </li>`;
    })
    .join("");
  root.hidden = false;
  root.setAttribute("aria-hidden", "false");
}

document.addEventListener("DOMContentLoaded", () => {
  const nav = document.querySelector(".nav");
  const toggle = document.getElementById("nav-toggle");
  const panel = document.getElementById("nav-panel");

  const closeNav = () => {
    if (!nav || !toggle) return;
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  };

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = !nav.classList.contains("is-open");
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    panel?.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeNav));
  }

  const orderDrop = document.querySelector(".nav-drop.order");
  const orderBtn = orderDrop?.querySelector(".order-link");
  if (orderDrop && orderBtn) {
    orderBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const open = !orderDrop.classList.contains("is-open");
      orderDrop.classList.toggle("is-open", open);
      orderBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!orderDrop.contains(e.target)) {
        orderDrop.classList.remove("is-open");
        orderBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  document.querySelectorAll(".yard-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.yard = Number(btn.dataset.index);
      renderYard();
    });
  });

  const bindSlider = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      state[key] = Number(el.value);
      renderCalc();
    });
  };
  bindSlider("len", "len");
  bindSlider("wid", "wid");
  bindSlider("depth", "depth");

  const loginBtn = document.getElementById("login-btn");
  if (loginBtn) {
    loginBtn.addEventListener("click", () => {
      state.login = !state.login;
      document.getElementById("login-panel").classList.toggle("is-open", state.login);
    });
  }

  updateClock();
  renderYard();
  renderCalc();
  setupReveal();
  setupFleet();
  setupSoilLab();
  setupHeroParallax();
  setupVideoSlots();
  setupCompanyTimeline();

  setTimeout(() => {
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      if (el.dataset.shown !== "1") {
        el.dataset.shown = "1";
        el.classList.add("is-shown");
      }
    });
  }, 2500);

  setInterval(updateClock, 60000);
});
