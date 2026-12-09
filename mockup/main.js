const menu = document.querySelector(".mobile-menu");
const navigation = document.querySelector("#navigation");
const menuIcon = menu.querySelector("path");

function setMenu(open) {
  navigation.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  menuIcon.setAttribute("d", open ? "m6 6 12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16");
}

menu.addEventListener("click", () => setMenu(!navigation.classList.contains("open")));
navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navigation.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});

let count = 0;
const counter = document.querySelector("#cart-count");
for (const button of document.querySelectorAll("[data-add]")) {
  button.addEventListener("click", () => {
    count += Number(button.dataset.add);
    counter.textContent = String(count);
  });
}

const favorites = document.querySelectorAll(".favorite");
for (const button of favorites) {
  button.addEventListener("click", () => {
    const pressed = button.getAttribute("aria-pressed") !== "true";
    for (const favorite of favorites) {
      const active = pressed && favorite === button;
      favorite.classList.toggle("active", active);
      favorite.setAttribute("aria-pressed", String(active));
    }
  });
}

const searchButton = document.querySelector(".search-button");
const search = document.querySelector("#catalog-search");
const query = document.querySelector("#product-query");
const cards = document.querySelectorAll(".product-card");
const noResults = document.querySelector("#no-results");
const normalize = (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

function filterProducts() {
  const term = normalize(query.value);
  let matches = 0;
  for (const card of cards) {
    card.hidden = !normalize(card.querySelector(".product-info").textContent).includes(term);
    if (!card.hidden) matches++;
  }
  noResults.hidden = matches > 0;
}

query.addEventListener("input", filterProducts);
searchButton.addEventListener("click", () => {
  search.hidden = !search.hidden;
  searchButton.setAttribute("aria-expanded", String(!search.hidden));
  if (!search.hidden) query.focus();
  else {
    query.value = "";
    filterProducts();
  }
});

const form = document.querySelector("#newsletter-form");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  form.hidden = true;
  const status = document.querySelector("#newsletter-status");
  status.hidden = false;
  status.tabIndex = -1;
  status.focus();
});

for (const image of document.querySelectorAll(".hero-image img, .final-cta img")) {
  function showFallback() {
    const fallback = document.createElement("p");
    fallback.className = "image-fallback";
    fallback.textContent = image.alt || "Imagen de Santal Obscur no disponible.";
    image.replaceWith(fallback);
  }
  image.addEventListener("error", showFallback, { once: true });
  if (image.complete && !image.naturalWidth) showFallback();
}
