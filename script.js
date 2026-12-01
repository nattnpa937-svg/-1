


const STORE = window.TORAK_STORE;
const PUBLISHED_DATA = window.TORAK_PUBLISHED_DATA || {};
const FABRICS = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE.fabricsKey));
    if (Array.isArray(saved) && saved.length) {
      return saved.map((fabric) => ({
        ...fabric,
        colors: Array.isArray(fabric.colors)
          ? fabric.colors.filter((color) => color && typeof color.name === "string" && /^#[0-9A-F]{6}$/i.test(color.hex))
          : []
      })).filter((fabric) => fabric.colors.length);
    }
    return Array.isArray(PUBLISHED_DATA.fabrics) && PUBLISHED_DATA.fabrics.length
      ? PUBLISHED_DATA.fabrics
      : STORE.defaultFabrics;
  } catch {
    return Array.isArray(PUBLISHED_DATA.fabrics) && PUBLISHED_DATA.fabrics.length
      ? PUBLISHED_DATA.fabrics
      : STORE.defaultFabrics;
  }
})();
const FREE_SHIPPING_THRESHOLD = 1200;
const SHIPPING_FEE = 50;

const state = {
  selectedCategory: "all",
  activeColorIndexByFabric: Object.fromEntries(FABRICS.map((f) => [f.id, 0])),
  calcFabricId: FABRICS[0].id,
  calcColorIndex: 0,
  calcMeters: 1,
  cart: []
};

const fabricGrid = document.getElementById("fabricGrid");
const categoryFilters = document.getElementById("categoryFilters");
const calcFabricSelect = document.getElementById("calcFabricSelect");
const calcColorSwatches = document.getElementById("calcColorSwatches");
const calcMetersInput = document.getElementById("calcMetersInput");
const quickMeters = document.getElementById("quickMeters");
const calcTotalPrice = document.getElementById("calcTotalPrice");
const calcSwatch = document.getElementById("calcSwatch");
const calcFabricName = document.getElementById("calcFabricName");
const calcFabricRate = document.getElementById("calcFabricRate");
const calculatorForm = document.getElementById("calculatorForm");

const heroSwatch = document.getElementById("heroSwatch");
const heroFabricTitle = document.getElementById("heroFabricTitle");
const heroFabricSub = document.getElementById("heroFabricSub");
const heroSwatches = document.getElementById("heroSwatches");

const cartDrawer = document.getElementById("cartDrawer");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const openCartBtn = document.getElementById("openCartBtn");
const closeCartBtn = document.getElementById("closeCartBtn");
const cartCount = document.getElementById("cartCount");
const cartItemsContainer = document.getElementById("cartItemsContainer");
const freeShipText = document.getElementById("freeShipText");
const freeShipBar = document.getElementById("freeShipBar");
const subtotalText = document.getElementById("subtotalText");
const shippingText = document.getElementById("shippingText");
const grandTotalText = document.getElementById("grandTotalText");

const openCheckoutBtn = document.getElementById("openCheckoutBtn");
const checkoutModal = document.getElementById("checkoutModal");
const closeCheckoutBtn = document.getElementById("closeCheckoutBtn");
const checkoutForm = document.getElementById("checkoutForm");
const modalGrandTotal = document.getElementById("modalGrandTotal");
const orderSuccessBox = document.getElementById("orderSuccessBox");
const orderSummaryText = document.getElementById("orderSummaryText");
const doneOrderBtn = document.getElementById("doneOrderBtn");

function renderFooterContacts() {
  const container = document.getElementById("footerContacts");
  if (!container) return;
  let contacts;
  try {
    contacts = {
      ...window.TORAK_STORE.defaultContacts,
      ...(PUBLISHED_DATA.contacts || {}),
      ...JSON.parse(localStorage.getItem(window.TORAK_STORE.contactsKey) || "{}")
    };
  } catch {
    contacts = { ...window.TORAK_STORE.defaultContacts, ...(PUBLISHED_DATA.contacts || {}) };
  }

  container.innerHTML = "";
  const entries = [
    { label: "โทร", value: contacts.phone, hrefPrefix: "tel:" },
    { label: "LINE", value: contacts.line, hrefPrefix: "https://line.me/ti/p/~" },
    { label: "Facebook", value: contacts.facebook, hrefPrefix: "https://facebook.com/" },
    { label: "Instagram", value: contacts.instagram, hrefPrefix: "https://instagram.com/" }
  ];

  entries.forEach((entry) => {
    if (!entry.value) return;
    const link = document.createElement("a");
    link.className = "footer-contact";
    if (entry.label === "โทร") {
      link.href = `tel:${entry.value.replace(/[^\d+]/g, "")}`;
    } else if (/^https?:\/\//i.test(entry.value)) {
      link.href = entry.value;
    } else {
      const value = entry.value.replace(/^@/, "");
      link.href = entry.hrefPrefix + value;
    }
    link.target = entry.label === "โทร" ? "_self" : "_blank";
    link.rel = "noopener";
    link.textContent = `${entry.label}: ${entry.value}`;
    container.appendChild(link);
  });
}

function renderStorePopup() {
  let popup;
  try {
    popup = {
      ...(PUBLISHED_DATA.popup || {}),
      ...JSON.parse(localStorage.getItem(STORE.popupKey) || "null")
    };
  } catch {
    popup = PUBLISHED_DATA.popup;
  }
  if (!popup?.enabled || !popup.image) return;
  if (sessionStorage.getItem("torak-store-popup-shown") === "true") return;

  const popupBackdrop = document.getElementById("storePopup");
  const popupImage = document.getElementById("storePopupImage");
  const popupLink = document.getElementById("storePopupLink");
  popupImage.src = popup.image;
  popupImage.alt = popup.alt || "ประกาศหน้าร้าน";

  if (popup.link) {
    popupLink.href = /^https?:\/\//i.test(popup.link) ? popup.link : `https://${popup.link.replace(/^\/+/, "")}`;
    popupLink.target = "_blank";
    popupLink.rel = "noopener";
    popupLink.tabIndex = 0;
  } else {
    popupLink.removeAttribute("href");
    popupLink.removeAttribute("target");
    popupLink.tabIndex = -1;
  }

  popupBackdrop.hidden = false;
  sessionStorage.setItem("torak-store-popup-shown", "true");
}

function formatBaht(amount) {
  return `${Math.round(amount).toLocaleString("th-TH")} บาท`;
}

function getFabricById(id) {
  return FABRICS.find((f) => f.id === id) || FABRICS[0];
}

function renderHeroShowcase() {
  const featured = FABRICS[0];
  const activeIdx = state.activeColorIndexByFabric[featured.id] || 0;
  const color = featured.colors[activeIdx] || featured.colors[0];

  heroSwatch.style.backgroundColor = color.hex;
  heroSwatch.replaceChildren();
  if (featured.image) {
    const image = document.createElement("img");
    image.className = "fabric-photo";
    image.src = featured.image;
    image.alt = featured.name;
    heroSwatch.appendChild(image);
  }
  heroFabricTitle.textContent = `${featured.name} — สี${color.name}`;
  heroFabricSub.textContent = `หน้ากว้าง ${featured.widthCm} ซม. • ${featured.pricePerMeter} บาท / เมตร`;

  heroSwatches.innerHTML = "";
  featured.colors.forEach((c, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `swatch-dot ${idx === activeIdx ? "active" : ""}`;
    btn.style.backgroundColor = c.hex;
    btn.title = c.name;
    btn.setAttribute("aria-label", `เลือกสี${c.name}`);
    btn.addEventListener("click", () => {
      state.activeColorIndexByFabric[featured.id] = idx;
      renderHeroShowcase();
      renderFabricGrid();
    });
    heroSwatches.appendChild(btn);
  });
}

function renderFabricGrid() {
  const filtered =
    state.selectedCategory === "all"
      ? FABRICS
      : FABRICS.filter((f) => f.category === state.selectedCategory);

  fabricGrid.innerHTML = "";

  filtered.forEach((fabric) => {
    const colorIdx = state.activeColorIndexByFabric[fabric.id] || 0;
    const activeColor = fabric.colors[colorIdx] || fabric.colors[0];

    const card = document.createElement("article");
    card.className = "fabric-card";

    const preview = document.createElement("div");
    preview.className = "fabric-preview";
    preview.style.backgroundColor = activeColor.hex;

    if (fabric.image) {
      const image = document.createElement("img");
      image.className = "fabric-photo";
      image.src = fabric.image;
      image.alt = fabric.name;
      preview.appendChild(image);
    }

    const tag = document.createElement("span");
    tag.className = "fabric-tag";
    tag.textContent = `สี${activeColor.name}`;
    preview.appendChild(tag);

    const titleRow = document.createElement("div");
    titleRow.className = "fabric-title-row";
    titleRow.innerHTML = `
      <h3>${fabric.name}</h3>
      <span class="fabric-price">${fabric.pricePerMeter} บ./ม.</span>
    `;

    const specs = document.createElement("p");
    specs.className = "fabric-specs";
    specs.textContent = `หน้ากว้าง ${fabric.widthCm} ซม. • น้ำหนัก ${fabric.gsm}`;

    const swatchRow = document.createElement("div");
    swatchRow.className = "swatch-row";
    fabric.colors.forEach((c, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = `swatch-dot ${idx === colorIdx ? "active" : ""}`;
      dot.style.backgroundColor = c.hex;
      dot.title = c.name;
      dot.setAttribute("aria-label", `${fabric.name} สี${c.name}`);
      dot.addEventListener("click", () => {
        state.activeColorIndexByFabric[fabric.id] = idx;
        if (fabric.id === FABRICS[0].id) {
          renderHeroShowcase();
        }
        renderFabricGrid();
      });
      swatchRow.appendChild(dot);
    });

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn-primary btn-sm";
    addBtn.textContent = "เพิ่ม 1 เมตร";
    addBtn.addEventListener("click", () => {
      addToCart(fabric, activeColor, 1);
      showOrderFeedback(addBtn);
      openCart();
    });

    const calcBtn = document.createElement("button");
    calcBtn.type = "button";
    calcBtn.className = "btn btn-ghost btn-sm";
    calcBtn.textContent = "คำนวณ";
    calcBtn.addEventListener("click", () => {
      state.calcFabricId = fabric.id;
      state.calcColorIndex = colorIdx;
      calcFabricSelect.value = fabric.id;
      renderCalculator();
      document.getElementById("calculator").scrollIntoView({ behavior: "smooth" });
    });

    actions.appendChild(addBtn);
    actions.appendChild(calcBtn);

    card.appendChild(preview);
    card.appendChild(titleRow);
    card.appendChild(specs);
    card.appendChild(swatchRow);
    card.appendChild(actions);

    fabricGrid.appendChild(card);
  });
}

function initCalculatorSelect() {
  calcFabricSelect.innerHTML = "";
  FABRICS.forEach((f) => {
    const opt = document.createElement("option");
    opt.value = f.id;
    opt.textContent = `${f.name} (${f.pricePerMeter} บ./ม.)`;
    calcFabricSelect.appendChild(opt);
  });

  calcFabricSelect.addEventListener("change", (e) => {
    state.calcFabricId = e.target.value;
    state.calcColorIndex = 0;
    renderCalculator();
  });

  calcMetersInput.addEventListener("input", () => {
    const val = parseFloat(calcMetersInput.value);
    state.calcMeters = Number.isFinite(val) && val >= 0.5 ? val : 0.5;
    syncQuickMeterChips();
    updateCalculatorPrice();
  });

  quickMeters.querySelectorAll(".meter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const m = parseFloat(chip.dataset.meters);
      state.calcMeters = m;
      calcMetersInput.value = m;
      syncQuickMeterChips();
      updateCalculatorPrice();
    });
  });

  calculatorForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const rawMeters = parseFloat(calcMetersInput.value);
    const meters = Number.isFinite(rawMeters) && rawMeters >= 0.5 ? rawMeters : 0.5;
    const fabric = getFabricById(state.calcFabricId);
    const color = fabric.colors[state.calcColorIndex] || fabric.colors[0];
    addToCart(fabric, color, meters);
    showOrderFeedback(calculatorForm.querySelector('button[type="submit"]'));
    openCart();
  });
}

function syncQuickMeterChips() {
  quickMeters.querySelectorAll(".meter-chip").forEach((chip) => {
    const m = parseFloat(chip.dataset.meters);
    chip.classList.toggle("active", Math.abs(m - state.calcMeters) < 0.001);
  });
}

function updateCalculatorPrice() {
  const fabric = getFabricById(state.calcFabricId);
  const total = fabric.pricePerMeter * state.calcMeters;
  calcTotalPrice.textContent = formatBaht(total);
}

function showOrderFeedback(button) {
  if (!button) return;
  if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent;
  if (button.dataset.feedbackTimeout) {
    window.clearTimeout(Number(button.dataset.feedbackTimeout));
  }

  button.textContent = "เพิ่มแล้ว ✓";
  button.classList.remove("order-success");
  void button.offsetWidth;
  button.classList.add("order-success");
  button.dataset.feedbackTimeout = String(window.setTimeout(() => {
    button.textContent = button.dataset.idleLabel;
    button.classList.remove("order-success");
    delete button.dataset.feedbackTimeout;
  }, 900));
}

function pulseCartCount() {
  cartCount.classList.remove("cart-count-pop");
  void cartCount.offsetWidth;
  cartCount.classList.add("cart-count-pop");
}

function renderCalculator() {
  const fabric = getFabricById(state.calcFabricId);
  const color = fabric.colors[state.calcColorIndex] || fabric.colors[0];

  calcSwatch.style.backgroundColor = color.hex;
  calcSwatch.replaceChildren();
  if (fabric.image) {
    const image = document.createElement("img");
    image.className = "fabric-photo";
    image.src = fabric.image;
    image.alt = fabric.name;
    calcSwatch.appendChild(image);
  }
  calcFabricName.textContent = `${fabric.name} — สี${color.name}`;
  calcFabricRate.textContent = `${fabric.pricePerMeter} บาท / เมตร • หน้ากว้าง ${fabric.widthCm} ซม.`;

  calcColorSwatches.innerHTML = "";
  fabric.colors.forEach((c, idx) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = `swatch-dot ${idx === state.calcColorIndex ? "active" : ""}`;
    dot.style.backgroundColor = c.hex;
    dot.title = c.name;
    dot.addEventListener("click", () => {
      state.calcColorIndex = idx;
      renderCalculator();
    });
    calcColorSwatches.appendChild(dot);
  });

  updateCalculatorPrice();
}

function addToCart(fabric, color, meters) {
  const key = `${fabric.id}__${color.name}`;
  const existing = state.cart.find((item) => item.key === key);
  if (existing) {
    existing.meters = Number((existing.meters + meters).toFixed(2));
  } else {
    state.cart.push({
      key,
      fabricId: fabric.id,
      name: fabric.name,
      colorName: color.name,
      hex: color.hex,
      pricePerMeter: fabric.pricePerMeter,
      meters: Number(meters.toFixed(2))
    });
  }
  renderCart();
  pulseCartCount();
}

function changeCartMeters(key, delta) {
  const item = state.cart.find((i) => i.key === key);
  if (!item) return;
  const nextMeters = Number((item.meters + delta).toFixed(2));
  if (nextMeters < 0.5) {
    state.cart = state.cart.filter((i) => i.key !== key);
  } else {
    item.meters = nextMeters;
  }
  renderCart();
}

function getCartTotals() {
  const subtotal = state.cart.reduce((sum, item) => sum + item.pricePerMeter * item.meters, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const grandTotal = subtotal + shipping;
  return { subtotal, shipping, grandTotal };
}

function renderCart() {
  const totalCount = state.cart.length;
  cartCount.textContent = String(totalCount);

  const { subtotal, shipping, grandTotal } = getCartTotals();
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const pct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  freeShipBar.style.width = `${pct}%`;
  if (subtotal >= FREE_SHIPPING_THRESHOLD) {
    freeShipText.textContent = "ยินดีด้วย! คุณได้รับสิทธิ์ส่งฟรีทั่วไทยแล้ว";
  } else {
    freeShipText.textContent = `ซื้อเพิ่มอีก ${formatBaht(remaining)} เพื่อรับสิทธิ์ส่งฟรีทั่วไทย`;
  }

  subtotalText.textContent = formatBaht(subtotal);
  shippingText.textContent = subtotal === 0 ? "0 บาท" : shipping === 0 ? "ฟรี" : formatBaht(shipping);
  grandTotalText.textContent = formatBaht(grandTotal);
  modalGrandTotal.textContent = formatBaht(grandTotal);

  if (state.cart.length === 0) {
    cartItemsContainer.innerHTML = `<p class="empty-cart">ยังไม่มีผ้าในตะกร้า ลองเลือกสีหรือคำนวณความยาวผ้าที่ชอบได้เลย</p>`;
    openCheckoutBtn.disabled = true;
    return;
  }

  openCheckoutBtn.disabled = false;
  cartItemsContainer.innerHTML = "";

  state.cart.forEach((item) => {
    const row = document.createElement("div");
    row.className = "cart-item";

    const swatch = document.createElement("div");
    swatch.className = "cart-item-swatch";
    swatch.style.backgroundColor = item.hex;

    const info = document.createElement("div");
    info.innerHTML = `
      <div class="cart-item-title">${item.name}</div>
      <div class="cart-item-sub">สี${item.colorName} • ${item.meters} ม. • ${formatBaht(item.pricePerMeter * item.meters)}</div>
    `;

    const controls = document.createElement("div");
    controls.className = "qty-controls";

    const minusBtn = document.createElement("button");
    minusBtn.type = "button";
    minusBtn.className = "qty-btn";
    minusBtn.textContent = "−";
    minusBtn.setAttribute("aria-label", "ลดความยาว 0.5 เมตร");
    minusBtn.addEventListener("click", () => changeCartMeters(item.key, -0.5));

    const plusBtn = document.createElement("button");
    plusBtn.type = "button";
    plusBtn.className = "qty-btn";
    plusBtn.textContent = "+";
    plusBtn.setAttribute("aria-label", "เพิ่มความยาว 0.5 เมตร");
    plusBtn.addEventListener("click", () => changeCartMeters(item.key, 0.5));

    controls.appendChild(minusBtn);
    controls.appendChild(plusBtn);

    row.appendChild(swatch);
    row.appendChild(info);
    row.appendChild(controls);
    cartItemsContainer.appendChild(row);
  });
}

function openCart() {
  cartDrawer.hidden = false;
  drawerBackdrop.hidden = false;
}

function closeCart() {
  cartDrawer.hidden = true;
  drawerBackdrop.hidden = true;
}

function openCheckout() {
  if (state.cart.length === 0) return;
  orderSuccessBox.hidden = true;
  checkoutForm.hidden = false;
  checkoutModal.hidden = false;
}

function closeCheckout() {
  checkoutModal.hidden = true;
}

categoryFilters.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    categoryFilters.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.selectedCategory = btn.dataset.category;
    renderFabricGrid();
  });
});

openCartBtn.addEventListener("click", openCart);
closeCartBtn.addEventListener("click", closeCart);
drawerBackdrop.addEventListener("click", closeCart);

openCheckoutBtn.addEventListener("click", openCheckout);
closeCheckoutBtn.addEventListener("click", closeCheckout);

checkoutForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("customerName").value.trim();
  const phone = document.getElementById("customerPhone").value.trim();
  const address = document.getElementById("customerAddress").value.trim();
  const totals = getCartTotals();
  const { grandTotal } = totals;
  const itemCount = state.cart.length;
  const orders = JSON.parse(localStorage.getItem(STORE.ordersKey) || "[]");
  const order = {
    id: `TR-${Date.now()}`,
    createdAt: new Date().toISOString(),
    customer: { name, phone, address },
    items: state.cart.map((item) => ({ ...item })),
    ...totals,
    status: "ใหม่"
  };

  try {
    localStorage.setItem(STORE.ordersKey, JSON.stringify([order, ...orders]));
  } catch {
    alert("บันทึกคำสั่งซื้อไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์แล้วลองอีกครั้ง");
    return;
  }

  orderSummaryText.textContent = `ขอบคุณคุณ ${name} สำหรับคำสั่งซื้อผ้า ${itemCount} รายการ ยอดชำระสุทธิ ${formatBaht(grandTotal)} ทางสตูดิโอจะรีบตัดแบ่งและจัดส่งให้โดยเร็วที่สุดค่ะ`;
  checkoutForm.hidden = true;
  orderSuccessBox.hidden = false;

  state.cart = [];
  renderCart();
  checkoutForm.reset();
});

doneOrderBtn.addEventListener("click", () => {
  closeCheckout();
  closeCart();
});

renderHeroShowcase();
renderFabricGrid();
initCalculatorSelect();
renderCalculator();
renderCart();
renderFooterContacts();
renderStorePopup();

document.getElementById("closeStorePopup").addEventListener("click", () => {
  document.getElementById("storePopup").hidden = true;
});

document.getElementById("storePopup").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) {
    event.currentTarget.hidden = true;
  }
});

window.addEventListener("storage", (event) => {
  if (event.key === STORE.fabricsKey || event.key === STORE.contactsKey || event.key === STORE.popupKey) {
    window.location.reload();
  }
});
