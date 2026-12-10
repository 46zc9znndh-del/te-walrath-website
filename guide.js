(() => {
const YARDS = {
  tacoma: {
    short: "Tacoma",
    name: "Walrath Landscape Supply — Tacoma",
    addr: "4810 Portland Ave E, Tacoma, WA 98404",
    phone: "(253) 472-1252",
    tel: "tel:2534721252",
    catalog: "https://tacoma.tewalrath.com/catalog",
    login: "https://tacoma.tewalrath.com",
    maps: "https://goo.gl/maps/d4XXSGqsRHw",
    host: "tacoma.tewalrath.com",
  },
  gig: {
    short: "Gig Harbor",
    name: "Walrath Landscape Supply — Gig Harbor",
    addr: "4521 56th St NW, Gig Harbor, WA 98335",
    phone: "(253) 858-8184",
    tel: "tel:2538588184",
    catalog: "https://gigharbor.tewalrath.com/catalog",
    login: "https://gigharbor.tewalrath.com",
    maps: "https://goo.gl/maps/4PNUB9agf6U2",
    host: "gigharbor.tewalrath.com",
  },
  olympia: {
    short: "Olympia",
    name: "Walrath Landscape Supply — Olympia",
    addr: "9418 Old Highway 99 SE, Olympia, WA 98501",
    phone: "(360) 754-3722",
    tel: "tel:3607543722",
    catalog: "https://olympia.tewalrath.com/catalog",
    login: "https://olympia.tewalrath.com",
    maps: "https://www.google.com/maps/place/Walrath+Landscape+Supply/@46.9514699,-122.8622127,553m",
    host: "olympia.tewalrath.com",
  },
};

const PROJECT = {
  lawn: {
    help: "Start with TURF Booster Mix for topdressing or a new lawn.",
    olympia: "olympia/turf-booster.html",
  },
  garden: {
    help: "Premium Garden Blend for beds. House Blend potting soil for pots.",
    olympia: "olympia/premium-garden-blend.html",
  },
  drive: {
    help: "Sand and gravel — drain rock, minus rock, or pea gravel for the job.",
    olympia: "olympia/sand-gravel.html",
  },
  mulch: {
    help: "Bark, chips, and ground cover for beds or a play area.",
    olympia: "olympia/mulch.html",
  },
  unsure: {
    help: "Browse the catalog — the yard can confirm the right product.",
    olympia: "olympia/index.html",
  },
};

const trail = [{ id: "start" }];

function choice(key) {
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const step = steps[trail[i].id];
    if (step && step.key === key && trail[i].choice) return trail[i].choice;
  }
  return null;
}

function choseFar() {
  return trail.some((entry) => entry.id === "area-delivery" && entry.choice?.id === "far");
}

function isDelivery() {
  return choice("fulfill")?.id === "delivery";
}

function yardId() {
  return choice("area")?.id || "tacoma";
}

function stepId() {
  return trail[trail.length - 1].id;
}

const steps = {
  start: {
    key: "start",
    kicker: "Start here",
    question: "What’s going on?",
    help: "Pick the closest one. You can always step back.",
    options: [
      { id: "yard", label: "I’m working on my yard", summary: "Yard project", next: "project" },
      { id: "plants", label: "I’m looking for plants", summary: "Plants", next: "nursery" },
      { id: "machine", label: "I need a machine for a few days", summary: "Equipment rental", next: "result-rental" },
      { id: "haul", label: "Something needs to be hauled", summary: "Hauling", next: "haul" },
      { id: "unsure", label: "Not sure yet", summary: "Not sure", next: "other" },
    ],
  },
  project: {
    key: "project",
    kicker: "Your yard",
    question: "What are you fixing up?",
    help: "No product names needed — just the job.",
    options: [
      { id: "lawn", label: "A lawn — new or patchy", summary: "Lawn", next: "fulfill" },
      { id: "garden", label: "Garden beds or pots", summary: "Beds or pots", next: "fulfill" },
      { id: "drive", label: "A path, driveway, or soggy spot", summary: "Path or driveway", next: "fulfill" },
      { id: "mulch", label: "Covering bare ground or a play area", summary: "Cover or play area", next: "fulfill" },
      { id: "unsure", label: "Not sure what it needs", summary: "Not sure", next: "fulfill" },
    ],
  },
  fulfill: {
    key: "fulfill",
    kicker: "Getting it home",
    question: "How do you want to get it?",
    help: "We deliver any size load. Pickup is fine too.",
    options: [
      { id: "delivery", label: "Bring it to me", summary: "Delivery", next: "area-delivery" },
      { id: "pickup", label: "I’ll come get it", summary: "Pickup", next: "area-pickup" },
    ],
  },
  "area-delivery": {
    key: "area",
    kicker: "Where",
    question: "Where’s the job?",
    help: "We’ll open that yard’s catalog. Zones live there.",
    options: [
      { id: "tacoma", label: "Around Tacoma", summary: "Tacoma", next: "result-bulk" },
      { id: "gig", label: "Around Gig Harbor", summary: "Gig Harbor", next: "result-bulk" },
      { id: "olympia", label: "Around Olympia", summary: "Olympia", next: "result-bulk" },
      { id: "far", label: "Somewhere farther out", summary: "Farther out", next: "area-far" },
    ],
  },
  "area-far": {
    key: "area",
    kicker: "Where",
    question: "Which yard is closest to you?",
    help: "The yard confirms your address is in its zone when you order.",
    options: [
      { id: "tacoma", label: "Tacoma", summary: "Tacoma", next: "result-bulk" },
      { id: "gig", label: "Gig Harbor", summary: "Gig Harbor", next: "result-bulk" },
      { id: "olympia", label: "Olympia", summary: "Olympia", next: "result-bulk" },
    ],
  },
  "area-pickup": {
    key: "area",
    kicker: "Where",
    question: "Which yard is closest?",
    help: "Grab directions and the catalog for that yard.",
    options: [
      { id: "tacoma", label: "Tacoma — Portland Ave E", summary: "Tacoma", next: "result-bulk" },
      { id: "gig", label: "Gig Harbor — 56th St NW", summary: "Gig Harbor", next: "result-bulk" },
      { id: "olympia", label: "Olympia — Old Hwy 99 SE", summary: "Olympia", next: "result-bulk" },
    ],
  },
  nursery: {
    key: "nursery",
    kicker: "Nursery",
    question: "Where are you shopping?",
    help: "Plants come from our nurseries, not the bulk yards.",
    options: [
      { id: "gig", label: "Gig Harbor", summary: "Gig Harbor", next: "result-nursery" },
      { id: "tacoma", label: "Tacoma", summary: "Tacoma", next: "result-nursery" },
      { id: "olympia", label: "Olympia", summary: "Olympia", next: "result-nursery" },
    ],
  },
  haul: {
    key: "haul",
    kicker: "Hauling",
    question: "What needs to move?",
    help: "Yard materials stay with Landscape Supply. Job-site loads go to Trucking.",
    options: [
      { id: "yard", label: "Dirt, rock, or bark for my yard", summary: "Yard materials", next: "project" },
      { id: "job", label: "Equipment, poles, logs, or a job-site load", summary: "Job-site load", next: "result-trucking" },
      { id: "else", label: "Something else", summary: "Something else", next: "result-trucking" },
    ],
  },
  other: {
    key: "other",
    kicker: "Not sure",
    question: "Which of these is closest?",
    help: "Pick one — you can step back anytime.",
    options: [
      { id: "bulk", label: "Dirt, bark, rock, or compost", summary: "Bulk material", next: "project" },
      { id: "soil", label: "A green roof, rain garden, or soil spec", summary: "Soil Technologies", next: "result-soil" },
      { id: "sand", label: "Sand for a golf course or ball field", summary: "Sand Products", next: "result-sand" },
      { id: "office", label: "Still not sure", summary: "Call the office", next: "result-office" },
    ],
  },
};

function bulkResult() {
  const yard = YARDS[yardId()] || YARDS.tacoma;
  const project = PROJECT[choice("project")?.id] || PROJECT.unsure;
  const delivery = isDelivery();
  const far = choseFar();
  const links = [];
  links.push('<a class="guide-calc" href="supply.html#calc">How much do I need?</a>');
  if (yardId() === "olympia") {
    links.push(`<a class="guide-calc" href="${project.olympia}">Olympia product pages</a>`);
  }
  return {
    kicker: delivery ? "Delivery" : "Pickup",
    question: delivery
      ? `${yard.short} can bring it to you.`
      : `Swing by the ${yard.short} yard.`,
    help: [
      project.help,
      delivery ? "We deliver any size load." : "",
      far ? "The yard confirms your address is in its zone when you order." : "",
    ]
      .filter(Boolean)
      .join(" "),
    place: yard.name,
    meta: delivery
      ? `${yard.addr}`
      : `${yard.addr} · <a href="${yard.tel}">${yard.phone}</a>`,
    links,
    note: `Ordering for a crew? Your account is at ${yard.host}.`,
    primary: {
      href: yard.catalog,
      label: delivery ? "Order delivery" : "View the catalog",
      external: true,
    },
    secondary: delivery
      ? { href: yard.tel, label: `Call ${yard.phone}` }
      : { href: yard.maps, label: "Directions", external: true },
  };
}

function nurseryResult() {
  const where = choice("nursery")?.id;
  if (where === "olympia") {
    return {
      kicker: "Nursery",
      question: "The Barn Nursery is ready for you.",
      help: "Olympia plants are at The Barn Nursery, at the Old Hwy 99 yard. Plants are not in the bulk catalog.",
      place: "The Barn Nursery — Olympia",
      meta: "thebarnnurseryolympia.com",
      primary: {
        href: "https://thebarnnurseryolympia.com/",
        label: "Open The Barn Nursery",
        external: true,
      },
      secondary: { href: YARDS.olympia.tel, label: `Call ${YARDS.olympia.phone}` },
    };
  }
  if (where === "tacoma") {
    return {
      kicker: "Nursery",
      question: "Portland Avenue Nursery has the plants.",
      help: "Tacoma plants are at Portland Avenue Nursery. Plants are not in the bulk catalog.",
      place: "Portland Avenue Nursery — Tacoma",
      meta: "portlandavenursery.com",
      primary: {
        href: "https://www.portlandavenursery.com/",
        label: "Open Portland Avenue Nursery",
        external: true,
      },
      secondary: { href: YARDS.tacoma.tel, label: `Call ${YARDS.tacoma.phone}` },
    };
  }
  return {
    kicker: "Nursery",
    question: "The Gig Harbor nursery is on site.",
    help: "One of three Walrath nursery locations. Plants are not in the bulk catalog.",
    place: YARDS.gig.name,
    meta: `${YARDS.gig.addr} · <a href="${YARDS.gig.tel}">${YARDS.gig.phone}</a>`,
    primary: { href: YARDS.gig.maps, label: "Directions", external: true },
    secondary: { href: YARDS.gig.tel, label: `Call ${YARDS.gig.phone}` },
  };
}

function results() {
  return {
    "result-bulk": bulkResult(),
    "result-nursery": nurseryResult(),
    "result-rental": {
      kicker: "Rental",
      question: "Rent from Gig Harbor.",
      help: "John Deere 17G from $240/day, 35G from $330/day, and 333G compact track loader — day, week, or month. Call Gig Harbor for current rates.",
      place: YARDS.gig.name,
      meta: YARDS.gig.addr,
      links: ['<a class="guide-calc" href="supply.html#rentals">See equipment rental</a>'],
      primary: { href: YARDS.gig.tel, label: "Call to reserve" },
      secondary: { href: YARDS.gig.maps, label: "Directions", external: true },
    },
    "result-trucking": {
      kicker: "Trucking",
      question: "This one’s for dispatch.",
      help: "Equipment, poles, logs, and job-site loads go to Walrath Trucking.",
      place: "Trucking",
      meta: "Main office · <a href=\"tel:2535317499\">(253) 531-7499</a>",
      primary: { href: "tel:2535317499", label: "Call dispatch" },
      secondary: { href: "trucking.html", label: "Trucking services" },
    },
    "result-soil": {
      kicker: "Soil Technologies",
      question: "That’s a Soil Technologies job.",
      help: "Green roof, rain garden, and custom soil specs. Walrath is a rooflite certified blender.",
      place: "Soil Technologies",
      meta: "Not a retail yard order",
      primary: { href: "soil.html", label: "Soil Technologies" },
      secondary: {
        href: "https://soiltech.tewalrath.com/",
        label: "soiltech.tewalrath.com",
        external: true,
      },
    },
    "result-sand": {
      kicker: "Sand Products",
      question: "Call the main office for sand.",
      help: "Golf course and sports-field sands — fairway, green, divot, and infield mixes.",
      place: "Sand Products",
      meta: "Main office · <a href=\"tel:2535317499\">(253) 531-7499</a> · <a href=\"mailto:support@tewalrath.com\">support@tewalrath.com</a>",
      primary: { href: "tel:2535317499", label: "Call the main office" },
      secondary: { href: "mailto:support@tewalrath.com", label: "Email support" },
    },
    "result-office": {
      kicker: "Talk to us",
      question: "We’ll point you the right way.",
      help: "Call the main office and someone will get you to the right yard or division.",
      place: "Main office",
      meta: "11405 24th Ave East, Tacoma, WA 98445",
      primary: { href: "tel:2535317499", label: "Call (253) 531-7499" },
      secondary: { href: "supply.html#yards", label: "Find a yard" },
    },
  };
}

function linkAttrs(action) {
  const ext = action.external ? ' target="_blank" rel="noopener"' : "";
  return `href="${action.href}"${ext}`;
}

const SCENES = {
  start: "img/hero/hero.jpg",
  project: "img/bands/supply.jpg",
  fulfill: "img/bands/supply.jpg",
  "area-delivery": "img/bands/trucking.jpg",
  "area-far": "img/bands/trucking.jpg",
  "area-pickup": "img/yards/gigharbor.jpg",
  nursery: "img/yards/gigharbor-storefront.jpg",
  haul: "img/bands/trucking.jpg",
  other: "img/hero/hero.jpg",
  "result-rental": "img/rentals/35g.jpg",
  "result-trucking": "img/bands/trucking.jpg",
  "result-soil": "img/bands/soil.jpg",
  "result-sand": "img/soil/production.jpg",
  "result-office": "img/yards/gigharbor-storefront.jpg",
};

const YARD_PHOTO = {
  tacoma: "img/yards/tacoma.jpg",
  gig: "img/yards/gigharbor.jpg",
  olympia: "img/yards/olympia.jpg",
};

const PROJECT_PHOTO = {
  lawn: "img/bulk/soil.jpg",
  garden: "img/bulk/soil.jpg",
  drive: "img/bulk/aggregates.jpg",
  mulch: "img/bulk/mulches.jpg",
  unsure: "img/bands/supply.jpg",
};

function sceneSrc() {
  const id = stepId();
  if (id === "fulfill") return PROJECT_PHOTO[choice("project")?.id] || SCENES.fulfill;
  if (id === "result-bulk") return YARD_PHOTO[yardId()] || "img/hero/hero.jpg";
  if (id === "result-nursery") return YARD_PHOTO[choice("nursery")?.id] || SCENES.nursery;
  return SCENES[id] || "img/hero/hero.jpg";
}

let shown = "a";
let sceneToken = 0;
let motion = "forward";
let busy = false;
let firstPaint = true;

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function setScene(src) {
  const current = document.getElementById(`hero-${shown}`);
  if (!current || current.dataset.src === src) return;
  if (reduceMotion()) {
    current.src = src;
    current.dataset.src = src;
    return;
  }
  const nextId = shown === "a" ? "b" : "a";
  const next = document.getElementById(`hero-${nextId}`);
  const photos = document.querySelector(".hero-photos");
  if (!next || !photos) return;
  const token = ++sceneToken;
  const from = getComputedStyle(current).transform;
  current.style.setProperty("--from", from === "none" ? "scale(1.04)" : from);
  next.src = src;
  next.dataset.src = src;
  next.classList.remove("is-settled", "is-leaving");
  current.classList.remove("is-settled");
  photos.classList.remove("is-forward", "is-back");
  void photos.offsetWidth;
  photos.classList.add(motion === "back" ? "is-back" : "is-forward");
  current.classList.add("is-leaving");
  current.classList.remove("is-on");
  next.classList.add("is-on");
  shown = nextId;
  window.setTimeout(() => {
    if (token !== sceneToken) return;
    current.classList.remove("is-leaving");
    current.style.removeProperty("--from");
    photos.classList.remove("is-forward", "is-back");
    next.classList.add("is-settled");
  }, 1100);
}

function preloadScenes() {
  const srcs = new Set([
    ...Object.values(SCENES),
    ...Object.values(YARD_PHOTO),
    ...Object.values(PROJECT_PHOTO),
  ]);
  srcs.forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

function optionButton(opt, i) {
  const n = String(i + 1).padStart(2, "0");
  return `<button type="button" class="guide-option" data-index="${i}" style="--i:${i}"><span class="guide-index">${n}</span><span class="guide-label">${opt.label}</span><span class="guide-go" aria-hidden="true">→</span></button>`;
}

function playStep() {
  if (firstPaint) {
    firstPaint = false;
    return;
  }
  const copy = document.getElementById("guide-copy");
  const options = document.getElementById("guide-options");
  [copy, options].forEach((el) => {
    if (!el) return;
    el.classList.remove("is-in", "is-back");
    void el.offsetWidth;
    el.classList.add(motion === "back" ? "is-back" : "is-in");
  });
}

function renderResult(result, options) {
  const links = (result.links || []).join("");
  const note = result.note ? `<p class="guide-note">${result.note}</p>` : "";
  options.innerHTML = `<div class="guide-result">
    <p class="guide-place">${result.place || ""}</p>
    <p class="guide-meta">${result.meta || ""}</p>
    <div class="guide-links">${links}</div>
    ${note}
    <div class="guide-buttons">
      <a class="btn btn-primary btn-sm" ${linkAttrs(result.primary)}>${result.primary.label}</a>
      <a class="btn btn-outline" ${linkAttrs(result.secondary)}>${result.secondary.label}</a>
    </div>
  </div>`;
}

function renderTrail(path) {
  const crumbs = [];
  trail.forEach((entry, i) => {
    if (!entry.choice || !steps[entry.id]) return;
    crumbs.push(
      `<li><button type="button" class="guide-crumb" data-depth="${i}">${entry.choice.summary}</button></li>`
    );
  });
  path.innerHTML = crumbs.join("");
}

function render() {
  const id = stepId();
  const question = document.getElementById("guide-question");
  const help = document.getElementById("guide-help");
  const options = document.getElementById("guide-options");
  const back = document.getElementById("guide-back");
  const reset = document.getElementById("guide-reset");
  const path = document.getElementById("guide-path");
  const kicker = document.getElementById("guide-kicker");
  if (!question || !options || !back) return;

  options.classList.remove("is-leaving");
  back.disabled = false;
  reset.hidden = trail.length <= 1;

  const result = results()[id];
  if (result) {
    if (kicker) kicker.textContent = result.kicker || "Next step";
    question.textContent = result.question;
    help.textContent = result.help;
    renderResult(result, options);
  } else {
    const step = steps[id];
    if (kicker) kicker.textContent = step.kicker || "Start here";
    question.textContent = step.question;
    help.textContent = step.help;
    options.innerHTML = step.options.map(optionButton).join("");
  }

  renderTrail(path);
  document.querySelector(".hero")?.classList.toggle("is-started", trail.length > 1);
  setScene(sceneSrc());
  playStep();
}

function jumpTo(depth) {
  if (busy) return;
  const n = Number(depth);
  if (Number.isNaN(n) || n < 0 || n >= trail.length) return;
  trail.length = n + 1;
  delete trail[n].choice;
  motion = "back";
  render();
  document.getElementById("guide-question")?.focus({ preventScroll: true });
}

function choose(index) {
  if (busy) return;
  const step = steps[stepId()];
  const opt = step?.options[index];
  if (!opt) return;
  const go = () => {
    render();
    busy = false;
    document.getElementById("guide-question")?.focus({ preventScroll: true });
  };
  const commit = () => {
    trail[trail.length - 1].choice = opt;
    trail.push({ id: opt.next });
    motion = "forward";
    setScene(sceneSrc());
  };
  const btn = document.querySelector(`#guide-options .guide-option[data-index="${index}"]`);
  if (btn && !reduceMotion()) {
    busy = true;
    document.getElementById("guide-options")?.classList.add("is-leaving");
    btn.classList.add("is-picked");
    commit();
    window.setTimeout(go, 260);
  } else {
    commit();
    go();
  }
}

function openGuide() {
  const hero = document.querySelector(".hero");
  if (!hero || hero.classList.contains("is-open") || hero.classList.contains("is-opening")) return;
  firstPaint = true;
  motion = "forward";
  trail.length = 0;
  trail.push({ id: "start" });
  if (reduceMotion()) {
    hero.classList.add("is-open");
    render();
    document.getElementById("guide-question")?.focus({ preventScroll: true });
    return;
  }
  hero.classList.add("is-opening");
  window.setTimeout(() => {
    hero.classList.remove("is-opening");
    hero.classList.add("is-open");
    render();
    document.getElementById("guide-question")?.focus({ preventScroll: true });
  }, 420);
}

function closeGuide() {
  busy = false;
  trail.length = 0;
  trail.push({ id: "start" });
  motion = "back";
  const hero = document.querySelector(".hero");
  hero?.classList.remove("is-open", "is-started", "is-opening");
  setScene("img/hero/hero.jpg");
  document.getElementById("guide-open")?.focus({ preventScroll: true });
}

function back() {
  if (busy) return;
  if (trail.length <= 1) {
    closeGuide();
    return;
  }
  trail.pop();
  motion = "back";
  render();
  document.getElementById("guide-question")?.focus({ preventScroll: true });
}

function reset() {
  if (busy) return;
  trail.length = 0;
  trail.push({ id: "start" });
  motion = "back";
  render();
  document.getElementById("guide-question")?.focus({ preventScroll: true });
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest("#guide-open")) {
    event.preventDefault();
    openGuide();
    return;
  }
  const crumb = target.closest(".guide-crumb");
  if (crumb) {
    event.preventDefault();
    jumpTo(crumb.dataset.depth);
    return;
  }
  const option = target.closest("#guide-options .guide-option");
  if (option) {
    event.preventDefault();
    choose(Number(option.dataset.index));
    return;
  }
  if (target.closest("#guide-back")) {
    event.preventDefault();
    back();
    return;
  }
  if (target.closest("#guide-reset")) {
    event.preventDefault();
    reset();
  }
});

document.addEventListener("keydown", (event) => {
  const hero = document.querySelector(".hero");
  if (!hero?.classList.contains("is-open")) return;
  if (event.key === "Escape") {
    event.preventDefault();
    back();
    return;
  }
  const options = document.getElementById("guide-options");
  if (!options) return;
  const buttons = [...options.querySelectorAll(".guide-option")];
  if (!buttons.length) return;
  const index = buttons.indexOf(document.activeElement);
  if (event.key === "ArrowDown" || event.key === "ArrowRight") {
    event.preventDefault();
    buttons[(Math.max(index, 0) + 1) % buttons.length].focus();
  }
  if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
    event.preventDefault();
    buttons[(index <= 0 ? buttons.length : index) - 1].focus();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  if (!document.getElementById("guide-options")) return;
  document.getElementById("guide-question")?.setAttribute("tabindex", "-1");
  preloadScenes();
});
})();
