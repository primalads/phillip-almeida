"use strict";

const WHATSAPP = "55XXXXXXXXXXX";
const GOOGLE_ADS = "AW-XXXXXXXXX";
const GOOGLE_ANALYTICS = "G-XXXXXXX";
const ADS_FORM_LABEL = "LABEL_FORMULARIO";
const ADS_WHATSAPP_LABEL = "LABEL_WHATSAPP";
const CONTACT_EMAIL = "";
const LINKS = { cifras: "", youtube: "" };

const consentKey = "phillip-consent-v1";
const attributionKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id", "gclid"];
const search = new URLSearchParams(location.search);
const locale = navigator.languages?.[0] || navigator.language || "pt-BR";
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const number = new Intl.NumberFormat("pt-BR");
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
const whatsappReady = /^[1-9]\d{7,14}$/.test(WHATSAPP);
const adsReady = /^AW-\d+$/.test(GOOGLE_ADS);
const analyticsReady = /^G-[A-Z0-9]+$/.test(GOOGLE_ANALYTICS) && GOOGLE_ANALYTICS !== "G-XXXXXXX";

function readStorage(storage, key) {
  try { return window[storage].getItem(key); } catch { return null; }
}

function saveStorage(storage, key, value) {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, value);
  } catch { /* Private browsing can block storage. */ }
}

let consent = readStorage("localStorage", consentKey);
let googleLoaded = false;
const cookie = document.querySelector("#cookie");
const notice = document.querySelector("#notice");
let noticeTimeout;
const campaign = Object.fromEntries(attributionKeys.flatMap(key => {
  const value = search.get(key)?.trim().slice(0, 180);
  return value ? [[key, value]] : [];
}));

window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }

gtag("consent", "default", {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied"
});

function applyConsent(value) {
  gtag("consent", "update", {
    analytics_storage: value,
    ad_storage: value,
    ad_user_data: value,
    ad_personalization: "denied"
  });
  if (value !== "granted" || googleLoaded || (!adsReady && !analyticsReady)) return;
  googleLoaded = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + (adsReady ? GOOGLE_ADS : GOOGLE_ANALYTICS);
  document.head.append(script);
  gtag("js", new Date());
  if (adsReady) gtag("config", GOOGLE_ADS, { allow_ad_personalization_signals: false });
  if (analyticsReady) gtag("config", GOOGLE_ANALYTICS, { allow_google_signals: false });
  // Meta Pixel opcional. Inicialize aqui após consentimento com o ID real.
  // Use somente eventos sem dados pessoais, junto de uma política atualizada.
}

function currentAttribution() {
  if (consent !== "granted") return {};
  let previous = {};
  try { previous = JSON.parse(readStorage("sessionStorage", "phillip-attribution") || "{}"); } catch { /* Ignore malformed storage. */ }
  if (!Object.keys(campaign).length) return previous || {};
  saveStorage("sessionStorage", "phillip-attribution", JSON.stringify(campaign));
  return campaign;
}

if (consent === "granted") {
  applyConsent(consent);
  currentAttribution();
}
cookie.hidden = consent === "granted" || consent === "denied";
document.querySelectorAll("[data-consent]").forEach(button => {
  button.addEventListener("click", () => {
    const revoked = consent === "granted" && button.dataset.consent === "denied";
    consent = button.dataset.consent;
    saveStorage("localStorage", consentKey, consent);
    if (consent === "granted") currentAttribution();
    else saveStorage("sessionStorage", "phillip-attribution", null);
    cookie.hidden = true;
    if (revoked && googleLoaded) { location.reload(); return; }
    applyConsent(consent);
    if (document.activeElement === button) document.activeElement.blur();
  });
});
document.querySelectorAll("[data-cookies]").forEach(button => {
  button.addEventListener("click", () => {
    cookie.hidden = false;
    cookie.querySelector("button")?.focus();
  });
});

function notify(message) {
  clearTimeout(noticeTimeout);
  notice.hidden = false;
  notice.textContent = message;
  noticeTimeout = setTimeout(() => { notice.hidden = true; }, 6000);
}

function convert(kind, navigate) {
  if (consent !== "granted") { navigate(); return; }
  const form = kind === "form";
  const event = form ? "generate_lead" : "whatsapp_click";
  const label = form ? ADS_FORM_LABEL : ADS_WHATSAPP_LABEL;
  if (analyticsReady) gtag("event", event, { send_to: GOOGLE_ANALYTICS });
  if (!adsReady || label.startsWith("LABEL_") || !label) { navigate(); return; }

  let navigated = false;
  function finish() {
    if (navigated) return;
    navigated = true;
    navigate();
  }
  const fallback = setTimeout(finish, 550);
  gtag("event", "conversion", {
    send_to: GOOGLE_ADS + "/" + label,
    event_timeout: 500,
    event_callback: () => { clearTimeout(fallback); finish(); }
  });
}

function whatsappURL(message) {
  return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(message);
}

function attributionLine(bio = false) {
  const data = currentAttribution();
  if (bio) Object.assign(data, { utm_source: "instagram", utm_medium: "bio" });
  return Object.entries(data).map(([key, value]) => key + "=" + value).join(" | ");
}

document.querySelectorAll("[data-whatsapp]").forEach(link => {
  const message = "Oi, Phillip! Quero saber mais sobre a aula experimental.";
  const bio = link.hasAttribute("data-bio");
  if (whatsappReady) link.href = whatsappURL(message + (bio ? "\nOrigem: utm_source=instagram | utm_medium=bio" : ""));
  link.addEventListener("click", event => {
    if (!whatsappReady && !bio) return;
    if (whatsappReady && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    if (!whatsappReady) { notify("O WhatsApp de atendimento ainda está sendo configurado."); return; }
    const origin = attributionLine(bio);
    const url = whatsappURL(message + (origin ? "\nOrigem: " + origin : ""));
    convert("whatsapp", () => location.assign(url));
  });
});

document.querySelectorAll("[data-email]").forEach(node => {
  if (!CONTACT_EMAIL) return;
  const link = document.createElement("a");
  link.href = "mailto:" + CONTACT_EMAIL;
  link.textContent = CONTACT_EMAIL;
  node.replaceWith(link);
});
document.querySelectorAll("[data-config-link]").forEach(link => {
  const configured = LINKS[link.dataset.configLink];
  if (!configured) {
    if (link.hasAttribute("data-bio")) link.addEventListener("click", event => {
      event.preventDefault();
      notify("Este link ainda está sendo configurado.");
    });
    return;
  }
  const url = new URL(configured);
  if (link.hasAttribute("data-bio")) {
    url.searchParams.set("utm_source", "instagram");
    url.searchParams.set("utm_medium", "bio");
  }
  link.href = url.href;
});

const timezoneCities = {
  "America/Sao_Paulo": "São Paulo", "America/New_York": "Nova York", "America/Chicago": "Chicago",
  "America/Denver": "Denver", "America/Los_Angeles": "Los Angeles", "America/Toronto": "Toronto",
  "America/Vancouver": "Vancouver", "Europe/Lisbon": "Lisboa", "Europe/London": "Londres",
  "Europe/Dublin": "Dublin", "Asia/Tokyo": "Tóquio", "Australia/Sydney": "Sydney"
};
const zoneCity = timezoneCities[timezone] || timezone.split("/").at(-1)?.replaceAll("_", " ");
const timezoneMessage = document.querySelector("#timezone-message");
if (timezoneMessage && zoneCity) {
  timezoneMessage.textContent = "Temos horários disponíveis para " + zoneCity + ". Confirme a agenda no WhatsApp.";
  const clock = document.querySelector("#local-time");
  const formatter = new Intl.DateTimeFormat("pt-BR", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  const updateClock = () => { clock.textContent = formatter.format(); };
  updateClock();
  setInterval(updateClock, 30000);
}

const countryDials = { BR: "55", US: "1", PT: "351", GB: "44", CA: "1", IE: "353", JP: "81", AU: "61" };
const zones = {
  BR: /America\/(Sao_Paulo|Manaus|Belem|Fortaleza|Recife|Bahia|Maceio|Cuiaba|Porto_Velho|Boa_Vista|Rio_Branco|Campo_Grande|Santarem|Araguaina|Eirunepe|Noronha)/,
  US: /America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Kentucky|Boise|Juneau)|Pacific\/Honolulu/,
  CA: /America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Montreal|Regina|St_Johns|Moncton|Whitehorse|Yellowknife|Iqaluit|Glace_Bay)/,
  PT: /Europe\/Lisbon|Atlantic\/(Madeira|Azores)/, GB: /Europe\/London/, IE: /Europe\/Dublin/,
  JP: /Asia\/Tokyo/, AU: /Australia\//
};
function detectCountry() {
  const match = Object.keys(zones).find(code => zones[code].test(timezone));
  if (match) return match;
  try {
    const region = new Intl.Locale(locale).region;
    return region ? (countryDials[region] ? region : "OTHER") : "";
  } catch { return ""; }
}

const form = document.querySelector("#booking-form");
if (form) {
  const country = form.elements.pais;
  const dial = form.elements.ddi;
  const customCountry = form.elements.pais_alternativo;
  const otherCountry = document.querySelector("#other-country");
  const custom = form.elements.ddi_alternativo;
  const phone = form.elements.telefone;
  const instrument = form.elements.instrumento;
  const otherDial = document.querySelector("#other-dial");
  const formStatus = document.querySelector("#form-status");
  const syncCustom = () => {
    const other = dial.value === "OTHER";
    otherDial.hidden = !other;
    custom.disabled = !other;
    custom.required = other;
    phone.setCustomValidity("");
  };
  const syncCountry = () => {
    const other = country.value === "OTHER";
    otherCountry.hidden = !other;
    customCountry.disabled = !other;
    customCountry.required = other;
    dial.value = countryDials[country.value] || "OTHER";
    syncCustom();
  };
  country.value = detectCountry();
  if (country.value) syncCountry();
  country.addEventListener("change", syncCountry);
  dial.addEventListener("change", syncCustom);
  phone.addEventListener("input", () => phone.setCustomValidity(""));
  custom.addEventListener("input", () => phone.setCustomValidity(""));

  document.querySelectorAll("[data-instrument]").forEach(button => {
    button.addEventListener("click", () => {
      instrument.value = button.dataset.instrument;
      document.querySelector("#agendar").scrollIntoView({ behavior: motion.matches ? "instant" : "smooth" });
      form.elements.nome.focus({ preventScroll: true });
    });
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = form.elements.nome;
    const availability = form.elements.horario;
    if (!name.value.trim()) { name.value = ""; name.reportValidity(); return; }
    if (!availability.value.trim()) { availability.value = ""; availability.reportValidity(); return; }
    if (country.value === "OTHER" && !customCountry.value.trim()) { customCountry.value = ""; customCountry.reportValidity(); return; }
    const prefix = dial.value === "OTHER" ? custom.value.replace(/\D/g, "") : dial.value;
    const rawPhone = phone.value.trim();
    let digits = rawPhone.replace(/\D/g, "");
    if (rawPhone.startsWith("+") && digits.startsWith(prefix)) digits = digits.slice(prefix.length);
    if (!/^[0-9 +().-]+$/.test(rawPhone) || (rawPhone.startsWith("+") && !rawPhone.replace(/\D/g, "").startsWith(prefix)) || digits.length < 6 || (prefix + digits).length > 15) {
      phone.setCustomValidity("Confira o DDI e informe um número de telefone válido.");
      phone.reportValidity();
      return;
    }
    if (!whatsappReady) {
      formStatus.hidden = false;
      formStatus.textContent = "O WhatsApp de atendimento ainda está sendo configurado.";
      return;
    }

    const attribution = currentAttribution();
    for (const field of form.querySelectorAll("[data-attribution]")) field.remove();
    for (const [key, value] of Object.entries(attribution)) {
      const field = document.createElement("input");
      field.type = "hidden";
      field.name = key;
      field.value = value;
      field.dataset.attribution = "";
      form.append(field);
    }
    const data = new FormData(form);
    const origin = [...data].filter(([key]) => attributionKeys.includes(key)).map(([key, value]) => key + "=" + value).join(" | ");
    const message = [
      "Oi, Phillip! Quero agendar minha aula experimental.",
      "Nome: " + String(data.get("nome")).trim(),
      "WhatsApp: +" + prefix + digits,
      "País: " + (country.value === "OTHER" ? customCountry.value.trim() : country.selectedOptions[0].textContent),
      "Modalidade: " + data.get("instrumento"),
      "Nível: " + data.get("nivel"),
      "Melhor horário local: " + String(data.get("horario")).trim(),
      timezone && "Fuso: " + timezone,
      origin && "Origem: " + origin
    ].filter(Boolean).join("\n");
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    addEventListener("pageshow", () => { submit.disabled = false; }, { once: true });
    const url = whatsappURL(message);
    convert("form", () => location.assign(url));
  });
}

function revealWords(heading) {
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  heading.setAttribute("aria-label", heading.textContent.replace(/\s+/g, " ").trim());
  let index = 0;
  for (const node of nodes) {
    const fragment = document.createDocumentFragment();
    for (const part of node.data.split(/(\s+)/)) {
      if (!part || /^\s+$/.test(part)) { fragment.append(part); continue; }
      const mask = document.createElement("span");
      const word = document.createElement("span");
      mask.className = "word-mask";
      word.className = "word";
      word.style.setProperty("--word", index++);
      word.textContent = part;
      mask.append(word);
      fragment.append(mask);
    }
    node.replaceWith(fragment);
  }
}

if (!motion.matches && "IntersectionObserver" in window) {
  const heading = document.querySelector(".hero h1");
  if (heading) revealWords(heading);
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("visible");
      reveal.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px 8% 0px" });
  document.documentElement.classList.add("motion");
  document.querySelectorAll(".reveal").forEach(node => reveal.observe(node));

  const count = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      count.unobserve(target);
      const end = Number(target.dataset.count);
      const start = performance.now();
      function frame(now) {
        if (motion.matches) { target.textContent = number.format(end); return; }
        const progress = Math.min((now - start) / 700, 1);
        target.textContent = number.format(Math.round(end * (1 - (1 - progress) ** 3)));
        if (progress < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
  }, { threshold: .35 });
  document.querySelectorAll("[data-count]").forEach(node => count.observe(node));
}

const header = document.querySelector(".header");
const wave = document.querySelector(".soundwave");
if (header || wave) {
  let queued = false;
  const update = () => {
    queued = false;
    header?.classList.toggle("scrolled", scrollY > 18);
    if (!wave || motion.matches) return;
    const top = wave.getBoundingClientRect().top;
    if (top < innerHeight && top > -wave.clientHeight) {
      const progress = Math.min(1, Math.max(0, (innerHeight - top) / (innerHeight * .52)));
      wave.style.setProperty("--wave", (1 - progress) * 100);
    }
  };
  if (wave && !motion.matches) wave.style.setProperty("--wave", "100");
  addEventListener("scroll", () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }, { passive: true });
  update();
}

if (matchMedia("(hover: hover) and (pointer: fine)").matches && !motion.matches) {
  document.querySelectorAll(".button, [data-glow]").forEach(node => {
    const button = node.classList.contains("button");
    node.addEventListener("pointermove", event => {
      const rect = node.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (button) {
        node.style.setProperty("--mx", (x - rect.width / 2) * .09 + "px");
        node.style.setProperty("--my", (y - rect.height / 2) * .13 + "px");
      } else {
        node.style.setProperty("--x", x + "px");
        node.style.setProperty("--y", y + "px");
      }
    });
    if (button) node.addEventListener("pointerleave", () => {
      node.style.removeProperty("--mx");
      node.style.removeProperty("--my");
    });
  });
}

const motionToggle = document.querySelector('#motion-toggle');
if (motionToggle && !motion.matches) {
  motionToggle.hidden = false;
  motionToggle.addEventListener('click', () => {
    const paused = document.documentElement.classList.toggle('motion-paused');
    motionToggle.textContent = paused ? 'Retomar movimento' : 'Pausar movimento';
    motionToggle.setAttribute('aria-pressed', String(paused));
  });
}
