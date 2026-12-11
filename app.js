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
    img: "img/yards/tacoma.webp",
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
    img: "img/yards/gigharbor.webp",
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
    img: "img/yards/olympia.webp",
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
];

const state = {
  yard: 0,
  len: 24,
  wid: 14,
  depth: 3,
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
  document.getElementById("yard-panel").setAttribute("aria-labelledby", `yard-tab-${state.yard}`);

  document.getElementById("yard-name").textContent = yard.name;
  const statusEl = document.getElementById("yard-status");
  statusEl.textContent = yard.hours;
  statusEl.style.color = "#6B7280";

  document.getElementById("yard-addr").textContent = yard.addr;
  const phone = document.getElementById("yard-phone");
  phone.textContent = yard.phone;
  phone.href = yard.tel;
  const email = document.getElementById("yard-email");
  email.textContent = yard.email;
  email.href = `mailto:${yard.email}`;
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
  const map = document.getElementById("yard-map");
  map.hidden = false;
  if (map.open) renderYardMap();

  document.querySelectorAll(".yard-tab").forEach((btn, i) => {
    const active = i === state.yard;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
    btn.tabIndex = active ? 0 : -1;
  });
}

function renderYardMap() {
  const yard = YARDS[state.yard];
  const frame = document.getElementById("yard-map-frame");
  const url = `https://maps.google.com/maps?q=${encodeURIComponent(yard.addr)}&output=embed`;
  if (frame.getAttribute("src") !== url) frame.src = url;
  frame.title = `Map of Walrath Landscape Supply in ${yard.city}`;
}

function renderCalc() {
  if (!document.getElementById("cubic-yards")) return;
  const cy = cubicYards(state.len, state.wid, state.depth);
  document.getElementById("len-display").textContent = `${state.len} ft`;
  document.getElementById("wid-display").textContent = `${state.wid} ft`;
  document.getElementById("depth-display").textContent = `${state.depth} in`;
  document.getElementById("cubic-yards").textContent = cy.toFixed(2);
  document.getElementById("coverage").textContent =
    `${(state.len * state.wid).toLocaleString()} ft²`;
  document.getElementById("cubic-feet").textContent = Math.round(
    state.len * state.wid * (state.depth / 12)
  ).toLocaleString();
}

function setupCuts() {
  if (!window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      target.classList.add("cut-visible");
      observer.unobserve(target);
    });
  }, { threshold: 0.1 });
  document.querySelectorAll("[data-cut]").forEach((element) => observer.observe(element));
}

function bindTabs(tabs, select) {
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      select(index);
    });
    tab.addEventListener("keydown", (event) => {
      let next;
      switch (event.key) {
        case "ArrowRight": next = (index + 1) % tabs.length; break;
        case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
        case "Home": next = 0; break;
        case "End": next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      select(next);
      tabs[next].focus();
    });
  });
}

function setupFleet() {
  const list = document.querySelector(".fleet-tabs");
  if (!list) return;
  const tabs = [...list.querySelectorAll("a")];
  const panels = tabs.map((tab) => document.getElementById(tab.hash.slice(1)));
  list.setAttribute("role", "tablist");
  const select = (index) => {
    tabs.forEach((tab, position) => {
      const active = position === index;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[position].hidden = !active;
      panels[position].classList.toggle("is-current", active);
    });
  };
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.id = `fleet-tab-${panel.id}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
  });
  const syncHash = () => {
    const index = tabs.findIndex((tab) => tab.hash === location.hash);
    select(index < 0 ? 0 : index);
  };
  bindTabs(tabs, (index) => {
    history.replaceState(null, "", tabs[index].hash);
    select(index);
  });
  syncHash();
  window.addEventListener("hashchange", syncHash);
}

function setupInquiry() {
  const form = document.getElementById("haul-form");
  if (!form) return;
  form.hidden = false;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const details = new FormData(form);
    const fields = [
      ["name", "Contact"], ["company", "Company"], ["pickup", "Pickup"],
      ["delivery", "Delivery"], ["material", "Material or equipment"],
      ["date", "Target date"], ["notes", "Quantity, weight or site access"],
    ];
    const body = fields.flatMap(([name, label]) => {
      const value = details.get(name).trim();
      return value ? [`${label}: ${value}`] : [];
    }).join("\r\n");
    const href = `mailto:support@tewalrath.com?subject=Transportation%20inquiry&body=${encodeURIComponent(body)}`;
    openInquiryDraft(form, href);
  });
}

function openInquiryDraft(form, href) {
  const draft = document.createElement("a");
  draft.href = href;
  draft.textContent = "Open the draft again";
  form.querySelector('[role="status"]').replaceChildren("Review and send the draft in your email app. ", draft);
  draft.click();
}

function setupDepartmentInquiry() {
  const form = document.getElementById("department-form");
  if (!form) return;
  const department = form.elements.department;
  const recipients = {
    materials: "support@tewalrath.com",
    tacoma: YARDS[0].email,
    "gig-harbor": YARDS[1].email,
    olympia: YARDS[2].email,
    office: "support@tewalrath.com",
  };

  form.hidden = false;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const subject = encodeURIComponent(department.selectedOptions[0].textContent.trim() + " inquiry");
    const body = encodeURIComponent(`Contact: ${form.elements.name.value.trim()}\r\n\r\n${form.elements.message.value.trim()}`);
    openInquiryDraft(form, `mailto:${recipients[department.value]}?subject=${subject}&body=${body}`);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const nav = document.querySelector(".nav");
  const toggle = document.getElementById("nav-toggle");
  const panel = document.getElementById("nav-panel");

  const buyMenu = nav?.querySelector(".buy-menu");
  const buyToggle = buyMenu?.querySelector("summary");
  document.addEventListener("click", (event) => {
    if (buyMenu?.open && !buyMenu.contains(event.target)) buyMenu.open = false;
  });

  const closeNav = () => {
    if (buyMenu) buyMenu.open = false;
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

  nav?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (buyMenu?.open) {
      buyMenu.open = false;
      buyToggle.focus();
      return;
    }
    if (nav.classList.contains("is-open")) {
      closeNav();
      toggle.focus();
    }
  });

  const yardTabs = [...document.querySelectorAll(".yard-tab")];
  const yardPanel = document.getElementById("yard-panel");
  if (yardPanel) {
    yardPanel.setAttribute("role", "tabpanel");
    yardPanel.tabIndex = 0;
    const map = document.getElementById("yard-map");
    map.addEventListener("toggle", () => {
      if (map.open) renderYardMap();
    });
    yardTabs.forEach((tab, index) => {
      tab.id = `yard-tab-${index}`;
      tab.setAttribute("aria-controls", yardPanel.id);
    });
    bindTabs(yardTabs, (index) => {
      state.yard = index;
      renderYard();
    });
  }

  const bindSlider = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    const exact = document.getElementById(id + "-exact");
    el.addEventListener("input", () => {
      state[key] = Number(el.value);
      if (exact) exact.value = el.value;
      renderCalc();
    });
    exact?.addEventListener("input", () => {
      const value = exact.valueAsNumber;
      if (!Number.isFinite(value) || !exact.validity.valid) return;
      state[key] = value;
      el.value = value;
      renderCalc();
    });
    exact?.addEventListener("blur", () => { if (!exact.validity.valid || !exact.value) exact.value = state[key]; });
  };
  bindSlider("len", "len");
  bindSlider("wid", "wid");
  bindSlider("depth", "depth");

  updateClock();
  renderYard();
  renderCalc();
  setupCuts();
  setupFleet();
  setupInquiry();
  setupDepartmentInquiry();
  setupCatalog();
  setupApplication();

  const serviceMap = document.querySelector("[data-service-map]");
  serviceMap?.addEventListener("toggle", () => {
    if (!serviceMap.open || serviceMap.querySelector("iframe")) return;
    const frame = document.createElement("iframe");
    frame.title = "Western Washington and surrounding region";
    frame.src = "https://maps.google.com/maps?q=Western%20Washington&z=7&output=embed";
    serviceMap.append(frame);
  });
  if (document.getElementById("yard-clock")) setInterval(updateClock, 60000);
});

function setupCatalog() {
  const catalog = document.querySelector("[data-catalog]");
  if (!catalog) return;
  const search = catalog.querySelector("[data-catalog-search]");
  const status = catalog.querySelector("[data-catalog-status]");
  const groups = [...catalog.querySelectorAll("[data-catalog-group]")];
  const products = groups.flatMap((group) => [...group.querySelectorAll(".yard-product")]);
  catalog.querySelector(".catalog-controls").hidden = false;
  search.addEventListener("input", () => {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    let matches = 0;
    products.forEach((product) => {
      const label = product.querySelector("h3").textContent.toLowerCase();
      const visible = terms.every((term) => label.includes(term));
      product.hidden = !visible;
      if (visible) matches += 1;
    });
    groups.forEach((group) => {
      group.hidden = !group.querySelector(".yard-product:not([hidden])");
      const link = catalog.querySelector(`.catalog-jump a[href="#${group.id}"]`);
      link.hidden = group.hidden;
    });
    status.textContent = matches === 1 ? "1 material found" : `${matches} materials found`;
  });
}

function setupApplication() {
  const details = document.querySelector("[data-job-form]");
  if (!details) return;
  const frame = details.querySelector("iframe");
  details.addEventListener("toggle", () => {
    if (details.open && !frame.hasAttribute("src")) frame.src = frame.dataset.src;
  });
}
