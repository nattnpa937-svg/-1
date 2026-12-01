const STORE = window.TORAK_STORE;
const ADMIN_PIN = "151152";
const AUTH_KEY = "torak-studio-admin-session";
const ORDER_STATUSES = ["ใหม่", "กำลังเตรียม", "จัดส่งแล้ว", "ยกเลิก"];

const loginView = document.getElementById("loginView");
const adminApp = document.getElementById("adminApp");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminPin = document.getElementById("adminPin");
const loginError = document.getElementById("loginError");
const fabricDialog = document.getElementById("fabricDialog");
const fabricForm = document.getElementById("fabricForm");
const fabricFormError = document.getElementById("fabricFormError");
const fabricImageInput = document.getElementById("fabricImageInput");
const fabricImagePreview = document.getElementById("fabricImagePreview");
const removeFabricImage = document.getElementById("removeFabricImage");
let selectedFabricImage = "";
let selectedPopupImage = "";
const popupImageInput = document.getElementById("popupImageInput");
const popupImagePreview = document.getElementById("popupImagePreview");
const removePopupImage = document.getElementById("removePopupImage");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatBaht(value) {
  return `${Math.round(Number(value) || 0).toLocaleString("th-TH")} บาท`;
}

function readArray(key, fallback = []) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

function getFabrics() {
  const publishedFabrics = window.TORAK_PUBLISHED_DATA?.fabrics;
  const fallback = Array.isArray(publishedFabrics) && publishedFabrics.length
    ? publishedFabrics
    : STORE.defaultFabrics;
  const fabrics = readArray(STORE.fabricsKey, fallback);
  return fabrics.filter((fabric) => Array.isArray(fabric.colors) && fabric.colors.length)
    .map((fabric) => ({
      ...fabric,
      colors: fabric.colors.filter((color) => color && typeof color.name === "string" && /^#[0-9A-F]{6}$/i.test(color.hex))
    }))
    .filter((fabric) => fabric.colors.length);
}

function getOrders() {
  return readArray(STORE.ordersKey);
}

function getContacts() {
  const publishedContacts = window.TORAK_PUBLISHED_DATA?.contacts;
  const fallback = publishedContacts && typeof publishedContacts === "object"
    ? { ...STORE.defaultContacts, ...publishedContacts }
    : { ...STORE.defaultContacts };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE.contactsKey));
    return saved && typeof saved === "object" ? { ...fallback, ...saved } : fallback;
  } catch {
    return fallback;
  }
}

function getPopupSettings() {
  const publishedPopup = window.TORAK_PUBLISHED_DATA?.popup;
  const fallback = publishedPopup && typeof publishedPopup === "object"
    ? { enabled: false, image: "", alt: "", link: "", ...publishedPopup }
    : { enabled: false, image: "", alt: "", link: "" };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE.popupKey));
    return saved && typeof saved === "object" ? { ...fallback, ...saved } : fallback;
  } catch {
    return fallback;
  }
}

function renderContactsForm() {
  const contacts = getContacts();
  document.getElementById("contactPhone").value = contacts.phone || "";
  document.getElementById("contactLine").value = contacts.line || "";
  document.getElementById("contactFacebook").value = contacts.facebook || "";
  document.getElementById("contactInstagram").value = contacts.instagram || "";
}

function renderPopupPreview() {
  popupImagePreview.replaceChildren();
  if (!selectedPopupImage) {
    const emptyText = document.createElement("span");
    emptyText.textContent = "ยังไม่ได้เลือกรูป";
    popupImagePreview.appendChild(emptyText);
    removePopupImage.hidden = true;
    return;
  }
  const image = document.createElement("img");
  image.src = selectedPopupImage;
  image.alt = "ตัวอย่างรูปป๊อปอัป";
  popupImagePreview.appendChild(image);
  removePopupImage.hidden = false;
}

function renderPopupSettings() {
  const popup = getPopupSettings();
  selectedPopupImage = popup.image || "";
  document.getElementById("popupAlt").value = popup.alt || "";
  document.getElementById("popupLink").value = popup.link || "";
  document.getElementById("popupEnabled").checked = Boolean(popup.enabled);
  renderPopupPreview();
}

function saveContacts() {
  const contacts = {
    phone: document.getElementById("contactPhone").value.trim(),
    line: document.getElementById("contactLine").value.trim(),
    facebook: document.getElementById("contactFacebook").value.trim(),
    instagram: document.getElementById("contactInstagram").value.trim()
  };

  try {
    localStorage.setItem(STORE.contactsKey, JSON.stringify(contacts));
    document.getElementById("contactFormError").hidden = true;
    const success = document.getElementById("contactFormSuccess");
    success.hidden = false;
    window.setTimeout(() => { success.hidden = true; }, 3000);
  } catch {
    const error = document.getElementById("contactFormError");
    error.textContent = "บันทึกช่องทางติดต่อไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์";
    error.hidden = false;
  }
}
window.saveContacts = saveContacts;

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("กรุณาเลือกไฟล์รูปภาพ"));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error("ไฟล์รูปต้องมีขนาดไม่เกิน 12 MB"));
      return;
    }

    const sourceReader = new FileReader();
    sourceReader.onerror = () => reject(new Error("อ่านไฟล์รูปไม่สำเร็จ"));
    sourceReader.onload = () => {
      const sourceImage = new Image();
      sourceImage.onerror = () => reject(new Error("เปิดไฟล์รูปนี้ไม่ได้"));
      sourceImage.onload = () => {
        const scale = Math.min(1, 1280 / Math.max(sourceImage.width, sourceImage.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(sourceImage.width * scale));
        canvas.height = Math.max(1, Math.round(sourceImage.height * scale));
        canvas.getContext("2d").drawImage(sourceImage, 0, 0, canvas.width, canvas.height);

        const saveBlob = (type) => canvas.toBlob((blob) => {
          if (!blob) {
            if (type === "image/webp") saveBlob("image/jpeg");
            else reject(new Error("แปลงไฟล์รูปไม่สำเร็จ"));
            return;
          }
          const resultReader = new FileReader();
          resultReader.onerror = () => reject(new Error("เตรียมไฟล์รูปไม่สำเร็จ"));
          resultReader.onload = () => resolve(resultReader.result);
          resultReader.readAsDataURL(blob);
        }, type, 0.78);

        saveBlob("image/webp");
      };
      sourceImage.src = sourceReader.result;
    };
    sourceReader.readAsDataURL(file);
  });
}

function renderImagePreview() {
  fabricImagePreview.replaceChildren();
  if (!selectedFabricImage) {
    const emptyText = document.createElement("span");
    emptyText.textContent = "ยังไม่ได้เลือกรูป";
    fabricImagePreview.appendChild(emptyText);
    removeFabricImage.hidden = true;
    return;
  }

  const image = document.createElement("img");
  image.src = selectedFabricImage;
  image.alt = "ตัวอย่างรูปสินค้า";
  fabricImagePreview.appendChild(image);
  removeFabricImage.hidden = false;
}

function saveFabrics(fabrics) {
  try {
    localStorage.setItem(STORE.fabricsKey, JSON.stringify(fabrics));
    renderAll();
    return true;
  } catch {
    alert("บันทึกสินค้าไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์");
    return false;
  }
}

function saveOrders(orders) {
  try {
    localStorage.setItem(STORE.ordersKey, JSON.stringify(orders));
    renderAll();
  } catch {
    alert("บันทึกสถานะไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์");
  }
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "ไม่ระบุวันที่";
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function getOrderItemsSummary(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  return items.map((item) => `${item.name} สี${item.colorName} ${item.meters} ม.`).join(", ");
}

function statusOptions(currentStatus) {
  const statuses = ORDER_STATUSES.includes(currentStatus) ? ORDER_STATUSES : [currentStatus, ...ORDER_STATUSES];
  return statuses.map((status) => `<option value="${escapeHtml(status)}" ${status === currentStatus ? "selected" : ""}>${escapeHtml(status)}</option>`).join("");
}

function orderRow(order, includeItems) {
  const customer = order.customer || {};
  const items = Array.isArray(order.items) ? order.items : [];
  const details = includeItems
    ? `<td class="order-items-cell"><details><summary>${items.length} รายการ</summary>${items.map((item) => `<p>${escapeHtml(item.name)} สี${escapeHtml(item.colorName)} · ${escapeHtml(item.meters)} ม.</p>`).join("")}<p>จัดส่ง: ${escapeHtml(customer.address || "ไม่ระบุ")}</p></details></td>`
    : "";
  const columns = includeItems
    ? `<td class="order-id">${escapeHtml(order.id)}</td><td class="customer-cell"><strong>${escapeHtml(customer.name || "ไม่ระบุ")}</strong><small>${escapeHtml(customer.phone || "")}</small></td>${details}<td>${formatBaht(order.grandTotal)}</td><td>${formatDate(order.createdAt)}</td>`
    : `<td class="order-id">${escapeHtml(order.id)}</td><td>${escapeHtml(customer.name || "ไม่ระบุ")}</td><td>${formatDate(order.createdAt)}</td><td>${formatBaht(order.grandTotal)}</td>`;
  return `<tr>${columns}<td><select class="status-select" data-order-id="${escapeHtml(order.id)}" data-status="${escapeHtml(order.status || "ใหม่")}" aria-label="เปลี่ยนสถานะ ${escapeHtml(order.id)}">${statusOptions(order.status || "ใหม่")}</select></td></tr>`;
}

function renderOrders() {
  const orders = getOrders().sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));
  const search = (document.getElementById("orderSearch")?.value || "").trim().toLocaleLowerCase("th-TH");
  const selectedStatus = document.getElementById("orderStatusFilter")?.value || "all";
  const filtered = orders.filter((order) => {
    const customer = order.customer || {};
    const matchesSearch = [order.id, customer.name, customer.phone].some((value) => String(value || "").toLocaleLowerCase("th-TH").includes(search));
    return matchesSearch && (selectedStatus === "all" || (order.status || "ใหม่") === selectedStatus);
  });

  document.getElementById("recentOrdersBody").innerHTML = orders.slice(0, 5).map((order) => orderRow(order, false)).join("");
  document.getElementById("ordersTableBody").innerHTML = filtered.map((order) => orderRow(order, true)).join("");
  document.getElementById("recentOrdersEmpty").hidden = orders.length > 0;
  document.getElementById("ordersEmpty").hidden = filtered.length > 0;
  document.getElementById("orderResultCount").textContent = `${filtered.length} รายการ`;
  document.getElementById("sidebarOrderCount").textContent = String(orders.filter((order) => ["ใหม่", "กำลังเตรียม"].includes(order.status || "ใหม่")).length);
}

function renderFabrics() {
  const fabrics = getFabrics();
  const categoryNames = { linen: "ลินิน & มัสลิน", print: "ลายพิมพ์น่ารัก", special: "เนื้อผ้าพิเศษ" };
  const rows = fabrics.map((fabric) => {
    const color = fabric.colors?.[0]?.hex || "#d9dfd9";
    const thumbnail = fabric.image
      ? `<img class="admin-fabric-thumb" src="${escapeHtml(fabric.image)}" alt="" />`
      : `<span class="fabric-swatch" style="background-color:${escapeHtml(color)}"></span>`;
    return `<tr>
      <td><div class="fabric-name-cell">${thumbnail}<span><strong>${escapeHtml(fabric.name)}</strong><small>${escapeHtml(fabric.sub)}</small></span></div></td>
      <td>${escapeHtml(categoryNames[fabric.category] || fabric.category)}</td>
      <td>${escapeHtml(fabric.widthCm)} ซม.</td>
      <td>${formatBaht(fabric.pricePerMeter)}</td>
      <td class="color-count">${fabric.colors?.length || 0} สี</td>
      <td><div class="row-actions"><button class="row-action" type="button" data-edit-fabric="${escapeHtml(fabric.id)}">แก้ไข</button><button class="row-action delete" type="button" data-delete-fabric="${escapeHtml(fabric.id)}">ลบ</button></div></td>
    </tr>`;
  });
  document.getElementById("fabricsTableBody").innerHTML = rows.join("");
  document.getElementById("fabricsEmpty").hidden = fabrics.length > 0;
  document.getElementById("fabricResultCount").textContent = `${fabrics.length} รายการ`;
}

function renderOverview() {
  const orders = getOrders();
  const fabrics = getFabrics();
  const activeOrders = orders.filter((order) => order.status !== "ยกเลิก");
  const pendingOrders = orders.filter((order) => ["ใหม่", "กำลังเตรียม"].includes(order.status || "ใหม่"));
  const revenue = activeOrders.reduce((total, order) => total + (Number(order.grandTotal) || 0), 0);

  document.getElementById("statOrders").textContent = orders.length.toLocaleString("th-TH");
  document.getElementById("statPending").textContent = pendingOrders.length.toLocaleString("th-TH");
  document.getElementById("statRevenue").textContent = formatBaht(revenue);
  document.getElementById("statFabrics").textContent = fabrics.length.toLocaleString("th-TH");
  document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("th-TH", { dateStyle: "full" }).format(new Date());
}

function renderAll() {
  renderOrders();
  renderFabrics();
  renderOverview();
  renderContactsForm();
  renderPopupSettings();
}

function showAdmin() {
  loginView.hidden = true;
  adminApp.hidden = false;
  renderAll();
}

function openFabricDialog(fabric = null) {
  fabricForm.reset();
  fabricFormError.hidden = true;
  document.getElementById("fabricDialogTitle").textContent = fabric ? "แก้ไขสินค้า" : "เพิ่มสินค้า";
  document.getElementById("fabricId").value = fabric?.id || "";
  document.getElementById("fabricName").value = fabric?.name || "";
  document.getElementById("fabricSub").value = fabric?.sub || "";
  document.getElementById("fabricCategory").value = fabric?.category || "linen";
  document.getElementById("fabricPrice").value = fabric?.pricePerMeter ?? "";
  document.getElementById("fabricWidth").value = fabric?.widthCm ?? "";
  document.getElementById("fabricGsm").value = fabric?.gsm || "";
  document.getElementById("fabricColors").value = (fabric?.colors || []).map((color) => `${color.name}, ${color.hex}`).join("\n");
  fabricImageInput.value = "";
  selectedFabricImage = fabric?.image || "";
  renderImagePreview();
  fabricDialog.showModal();
}

function parseColors(value) {
  const lines = value.split("\n").map((line) => line.trim()).filter(Boolean);
  return lines.map((line) => {
    const separator = line.lastIndexOf(",");
    if (separator < 1) return null;
    const name = line.slice(0, separator).trim();
    const hex = line.slice(separator + 1).trim().toUpperCase();
    return name && /^#[0-9A-F]{6}$/.test(hex) ? { name, hex } : null;
  });
}

adminLoginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (adminPin.value.trim() !== ADMIN_PIN) {
    loginError.hidden = false;
    adminPin.select();
    return;
  }
  sessionStorage.setItem(AUTH_KEY, "true");
  loginError.hidden = true;
  showAdmin();
});

adminPin.addEventListener("input", () => {
  loginError.hidden = true;
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  sessionStorage.removeItem(AUTH_KEY);
  adminApp.hidden = true;
  loginView.hidden = false;
  adminLoginForm.reset();
  adminPin.focus();
});

document.querySelectorAll("[data-view-target]").forEach((button) => {
  button.addEventListener("click", () => {
    const targetId = button.dataset.viewTarget;
    document.querySelectorAll(".admin-view").forEach((view) => {
      view.hidden = view.id !== targetId;
    });
    document.querySelectorAll(".sidebar-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.viewTarget === targetId);
    });
    if (targetId === "ordersView") renderOrders();
  });
});

document.getElementById("orderSearch").addEventListener("input", renderOrders);
document.getElementById("orderStatusFilter").addEventListener("change", renderOrders);

document.getElementById("saveContactsBtn").addEventListener("click", saveContacts);
document.getElementById("contactSettingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  saveContacts();
});

popupImageInput.addEventListener("change", async () => {
  const file = popupImageInput.files?.[0];
  if (!file) return;
  try {
    selectedPopupImage = await compressImage(file);
    renderPopupPreview();
    document.getElementById("popupFormError").hidden = true;
  } catch (error) {
    popupImageInput.value = "";
    document.getElementById("popupFormError").textContent = error.message;
    document.getElementById("popupFormError").hidden = false;
  }
});

removePopupImage.addEventListener("click", () => {
  selectedPopupImage = "";
  popupImageInput.value = "";
  renderPopupPreview();
});

document.getElementById("savePopupBtn").addEventListener("click", () => {
  const popup = {
    enabled: document.getElementById("popupEnabled").checked,
    image: selectedPopupImage,
    alt: document.getElementById("popupAlt").value.trim(),
    link: document.getElementById("popupLink").value.trim()
  };
  if (popup.enabled && !popup.image) {
    document.getElementById("popupFormError").textContent = "กรุณาเลือกรูปป๊อปอัปก่อนเปิดใช้งาน";
    document.getElementById("popupFormError").hidden = false;
    return;
  }
  try {
    localStorage.setItem(STORE.popupKey, JSON.stringify(popup));
    document.getElementById("popupFormError").hidden = true;
    document.getElementById("popupFormSuccess").hidden = false;
  } catch {
    document.getElementById("popupFormError").textContent = "บันทึกป๊อปอัปไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์";
    document.getElementById("popupFormError").hidden = false;
  }
});

document.getElementById("downloadPublishedDataBtn").addEventListener("click", () => {
  const publishedData = {
    version: new Date().toISOString(),
    fabrics: getFabrics(),
    contacts: getContacts(),
    popup: getPopupSettings()
  };

  try {
    const contents = `window.TORAK_PUBLISHED_DATA = ${JSON.stringify(publishedData, null, 2)};\n`;
    const file = new Blob([contents], { type: "text/javascript;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const downloadLink = document.createElement("a");
    downloadLink.href = url;
    downloadLink.download = "published-data.js";
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    document.getElementById("publishFormError").hidden = true;
    document.getElementById("publishFormSuccess").hidden = false;
  } catch {
    const error = document.getElementById("publishFormError");
    error.textContent = "ส่งออกไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
    error.hidden = false;
    document.getElementById("publishFormSuccess").hidden = true;
  }
});

document.addEventListener("change", (event) => {
  const select = event.target.closest(".status-select");
  if (!select) return;
  const orders = getOrders();
  const order = orders.find((item) => item.id === select.dataset.orderId);
  if (!order) return;
  order.status = select.value;
  saveOrders(orders);
});

document.getElementById("addFabricBtn").addEventListener("click", () => openFabricDialog());
document.getElementById("closeFabricDialog").addEventListener("click", () => fabricDialog.close());
document.getElementById("cancelFabricBtn").addEventListener("click", () => fabricDialog.close());

fabricImageInput.addEventListener("change", async () => {
  const file = fabricImageInput.files?.[0];
  if (!file) return;
  try {
    selectedFabricImage = await compressImage(file);
    renderImagePreview();
    fabricFormError.hidden = true;
  } catch (error) {
    fabricImageInput.value = "";
    fabricFormError.textContent = error.message;
    fabricFormError.hidden = false;
  }
});

removeFabricImage.addEventListener("click", () => {
  selectedFabricImage = "";
  fabricImageInput.value = "";
  renderImagePreview();
});

document.getElementById("fabricsTableBody").addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-fabric]");
  if (editButton) {
    const fabric = getFabrics().find((item) => item.id === editButton.dataset.editFabric);
    if (fabric) openFabricDialog(fabric);
    return;
  }

  const deleteButton = event.target.closest("[data-delete-fabric]");
  if (!deleteButton) return;
  const fabrics = getFabrics();
  if (fabrics.length <= 1) {
    alert("ต้องมีสินค้าอย่างน้อย 1 รายการในหน้าร้าน");
    return;
  }
  const fabric = fabrics.find((item) => item.id === deleteButton.dataset.deleteFabric);
  if (fabric && confirm(`ลบสินค้า “${fabric.name}” ออกจากร้านหรือไม่`)) {
    saveFabrics(fabrics.filter((item) => item.id !== fabric.id));
  }
});

fabricForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const colors = parseColors(document.getElementById("fabricColors").value);
  const colorLines = document.getElementById("fabricColors").value.split("\n").filter((line) => line.trim());
  if (!colors.length || colors.length !== colorLines.length) {
    fabricFormError.textContent = "กรุณาระบุสีอย่างน้อย 1 สี ตามรูปแบบ ชื่อสี, #HEX";
    fabricFormError.hidden = false;
    return;
  }

  const id = document.getElementById("fabricId").value || `fabric-${Date.now()}`;
  const fabric = {
    id,
    name: document.getElementById("fabricName").value.trim(),
    sub: document.getElementById("fabricSub").value.trim(),
    category: document.getElementById("fabricCategory").value,
    pricePerMeter: Number(document.getElementById("fabricPrice").value),
    widthCm: Number(document.getElementById("fabricWidth").value),
    gsm: document.getElementById("fabricGsm").value.trim(),
    colors,
    image: selectedFabricImage
  };
  const fabrics = getFabrics();
  const existingIndex = fabrics.findIndex((item) => item.id === id);
  if (existingIndex < 0) fabrics.push(fabric);
  else fabrics[existingIndex] = fabric;
  if (saveFabrics(fabrics)) fabricDialog.close();
});

if (sessionStorage.getItem(AUTH_KEY) === "true") showAdmin();