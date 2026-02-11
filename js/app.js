"use strict";

/* =========================
   Helpers
========================= */
const $ = (selector) => document.querySelector(selector);

const formatCLP = (value) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(value);

const STORAGE_KEY = "pf_cart_v1";
const USER_KEY = "pf_user_v1";

const Status = {
  set(message) {
    $("#statusBox").textContent = message;
  },
};

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

/* =========================
   Modelos
========================= */
class Cart {
  constructor(items = []) {
    this.items = items; // [{id, qty}]
  }

  add(productId) {
    const found = this.items.find((i) => i.id === productId);
    if (found) found.qty += 1;
    else this.items.push({ id: productId, qty: 1 });
  }

  decrease(productId) {
    const found = this.items.find((i) => i.id === productId);
    if (!found) return;
    found.qty -= 1;
    if (found.qty <= 0) this.remove(productId);
  }

  remove(productId) {
    this.items = this.items.filter((i) => i.id !== productId);
  }

  clear() {
    this.items = [];
  }

  count() {
    return this.items.reduce((acc, i) => acc + i.qty, 0);
  }

  total(products) {
    return this.items.reduce((acc, i) => {
      const p = products.find((x) => x.id === i.id);
      if (!p) return acc;
      return acc + p.price * i.qty;
    }, 0);
  }
}

/* =========================
   Estado (in-memory)
========================= */
let products = [];
let cart = new Cart(loadFromStorage(STORAGE_KEY, []));
let userProfile = loadFromStorage(USER_KEY, {
  name: "Ignacio",
  email: "",
  address: "",
});

/* =========================
   Data (fetch JSON async)
========================= */
async function fetchProducts() {
  // Datos remotos simulados con JSON: se cargan de forma asíncrona con fetch (consigna)

  Status.set("Cargando productos…");
  const res = await fetch("data/products.json");
  if (!res.ok) throw new Error("No se pudo cargar products.json");
  const data = await res.json();
  return data;
}

/* =========================
   Render
========================= */
function renderProducts(list) {
  const grid = $("#productsGrid");
  grid.innerHTML = "";

  list.forEach((p) => {
    const card = document.createElement("article");
    card.className = "card";
    // HTML interactivo generado desde JavaScript (consigna)
    // No usamos imágenes porque no son requisito del proyecto.
    card.innerHTML = `
      <h3>${p.name}</h3>
      <p>${p.description}</p>
      <p class="price">${formatCLP(p.price)}</p>
      <button class="btn btn-primary" data-action="add" data-id="${p.id}">
        Agregar al carrito
      </button>
    `;
    grid.appendChild(card);
  });

  Status.set(`Mostrando ${list.length} productos.`);
}

function renderCart() {
  $("#cartCount").textContent = String(cart.count());
  $("#cartTotal").textContent = formatCLP(cart.total(products));

  const list = $("#cartList");
  list.innerHTML = "";

  if (cart.items.length === 0) {
    list.innerHTML = `<div class="status">Tu carrito está vacío.</div>`;
    return;
  }

  cart.items.forEach((item) => {
    const p = products.find((x) => x.id === item.id);
    if (!p) return;

    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML = `
      <div>
        <strong>${p.name}</strong>
        <small>${formatCLP(p.price)} c/u</small>
        <div><small>Subtotal: ${formatCLP(p.price * item.qty)}</small></div>
      </div>

      <div class="qty">
        <button class="btn btn-ghost" data-action="dec" data-id="${p.id}">-</button>
        <strong>${item.qty}</strong>
        <button class="btn btn-ghost" data-action="inc" data-id="${p.id}">+</button>
        <button class="btn btn-danger" data-action="rm" data-id="${p.id}">x</button>
      </div>
    `;
    list.appendChild(row);
  });
}

/* =========================
   UI Drawer
========================= */
function openCart() {
  const d = $("#cartDrawer");
  d.classList.remove("drawer-hidden");
  d.setAttribute("aria-hidden", "false");
}

function closeCart() {
  const d = $("#cartDrawer");
  d.classList.add("drawer-hidden");
  d.setAttribute("aria-hidden", "true");
}

/* =========================
   Flujos (compra completa)
========================= */
async function confirmClearCart() {
  const hasItems = cart.items.length > 0;
  if (!hasItems) {
    await Swal.fire({ icon: "info", title: "Carrito vacío", text: "No hay productos para vaciar." });
    return;
  }

  const result = await Swal.fire({
    icon: "warning",
    title: "¿Vaciar carrito?",
    text: "Se eliminarán todos los productos.",
    showCancelButton: true,
    confirmButtonText: "Sí, vaciar",
    cancelButtonText: "Cancelar",
  });

  if (result.isConfirmed) {
    cart.clear();
    persistCart();
    renderCart();
    await Swal.fire({ icon: "success", title: "Listo", text: "Carrito vaciado." });
  }
}

function persistCart() {
  // Persistencia del carrito (localStorage) para mantener estado entre recargas

  saveToStorage(STORAGE_KEY, cart.items);
}

function persistUser() {
  saveToStorage(USER_KEY, userProfile);
}

async function checkoutFlow() {
  if (cart.items.length === 0) {
    await Swal.fire({ icon: "info", title: "Carrito vacío", text: "Agrega productos antes de comprar." });
    return;
  }

  // Form con datos precargados (sugerencia consigna)
  const total = cart.total(products);

  const { value: formValues } = await Swal.fire({
    title: "Finalizar compra",
    html: `
      <input id="swName" class="swal2-input" placeholder="Nombre" value="${escapeHtml(userProfile.name)}">
      <input id="swEmail" class="swal2-input" placeholder="Email" value="${escapeHtml(userProfile.email)}">
      <input id="swAddr" class="swal2-input" placeholder="Dirección" value="${escapeHtml(userProfile.address)}">
      <div style="margin-top:10px; font-weight:700;">Total: ${formatCLP(total)}</div>
    `,
    focusConfirm: false,
    showCancelButton: true,
    confirmButtonText: "Confirmar compra",
    cancelButtonText: "Cancelar",
    preConfirm: () => {
      const name = $("#swName").value.trim();
      const email = $("#swEmail").value.trim();
      const address = $("#swAddr").value.trim();

      if (!name || !email || !address) {
        Swal.showValidationMessage("Completa nombre, email y dirección.");
        return null;
      }
      return { name, email, address };
    },
  });

  if (!formValues) return;

  // Guardar perfil (precarga futura)
  userProfile = { ...userProfile, ...formValues };
  persistUser();

  // Simular procesamiento asíncrono (sincronía realista)
  Swal.fire({ title: "Procesando pago…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  await wait(900);

  // Ticket simple
  const ticket = buildTicket(formValues.name, total);

  // Vaciar carrito al final (feedback entrega 2)
  cart.clear();
  persistCart();
  renderCart();
  closeCart();

  await Swal.fire({
    icon: "success",
    title: "Compra realizada",
    html: `
      <div style="text-align:left">
        <p><strong>Gracias, ${escapeHtml(formValues.name)}.</strong></p>
        <p>${ticket}</p>
      </div>
    `,
  });
}

function buildTicket(customerName, total) {
  const lines = cart.items
    .map((i) => {
      const p = products.find((x) => x.id === i.id);
      if (!p) return "";
      return `${p.name} x${i.qty} — ${formatCLP(p.price * i.qty)}`;
    })
    .filter(Boolean);

  const body = lines.length ? `<ul>${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>` : "";
  return `
    ${body}
    <p><strong>Total:</strong> ${formatCLP(total)}</p>
    <p><small>Cliente: ${escapeHtml(customerName)}</small></p>
  `;
}

/* =========================
   Eventos
========================= */
function bindEvents() {
  // Interactividad: capturamos entradas con inputs + eventos y actualizamos el HTML (consigna)

  $("#openCartBtn").addEventListener("click", () => {
    renderCart();
    openCart();
  });

  $("#closeCartBtn").addEventListener("click", closeCart);

  $("#clearCartBtn").addEventListener("click", confirmClearCart);

  $("#checkoutBtn").addEventListener("click", checkoutFlow);

  $("#searchInput").addEventListener("input", (e) => {
    const term = e.target.value.trim().toLowerCase();
    const filtered = products.filter((p) => p.name.toLowerCase().includes(term));
    renderProducts(filtered);
  });

  // Delegación: botones de productos
  $("#productsGrid").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action='add']");
    if (!btn) return;

    const id = Number(btn.dataset.id);
    const p = products.find((x) => x.id === id);
    if (!p) return;

    cart.add(id);
    persistCart();
    renderCart();

    await Swal.fire({
      toast: true,
      position: "top-end",
      timer: 1200,
      showConfirmButton: false,
      icon: "success",
      title: "Agregado al carrito",
      text: p.name,
    });
  });

  // Delegación: controles dentro del carrito
  $("#cartList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    const id = Number(btn.dataset.id);

    if (action === "inc") cart.add(id);
    if (action === "dec") cart.decrease(id);
    if (action === "rm") cart.remove(id);

    persistCart();
    renderCart();
  });
}

/* =========================
   Utils
========================= */
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* =========================
   Init
========================= */
async function init() {
  try {
    bindEvents();
    renderCart();

    products = await fetchProducts();
    renderProducts(products);
  } catch {
    Status.set("Error al cargar productos. Revisa el archivo JSON y la ruta.");
    await Swal.fire({
      icon: "error",
      title: "Error",
      text: "No se pudieron cargar los productos (fetch JSON).",
    });
  }
}

init();
