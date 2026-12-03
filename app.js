const state = { listings: [], selectedListing: null, messages: [] };
const $ = (selector) => document.querySelector(selector);
const listingGrid = $("#listing-grid");

function money(value) { return `$${Number(value).toFixed(2)}`; }
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char])); }

async function api(url, options = {}) {
  const response = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went sideways.");
  return data;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3600);
}

function addPopup(title, text) {
  const stack = $("#popup-stack");
  const popup = document.createElement("div");
  popup.className = "annoying-popup";
  popup.innerHTML = `<button class="popup-x" aria-label="close popup">×</button><b>${escapeHtml(title)}</b>${escapeHtml(text)}`;
  popup.querySelector(".popup-x").addEventListener("click", () => popup.remove());
  stack.append(popup);
  window.setTimeout(() => popup.remove(), 9000);
}

function listingTemplate(listing) {
  return `<article class="listing-card" data-id="${escapeHtml(listing.id)}">
    <div class="card-art">${escapeHtml(listing.emoji || "📦")}</div>
    <div class="card-body">
      <span class="category-tag">${escapeHtml(listing.category)}</span>
      <h3>${escapeHtml(listing.title)}</h3>
      <p>${escapeHtml(listing.description)}</p>
      <div class="seller-line">📍 ${escapeHtml(listing.location)} · posted by <strong>${escapeHtml(listing.seller)}</strong></div>
      <div class="price-row"><div class="price-box"><small>CURRENT BID</small><strong>${money(listing.currentBid)}</strong><small>⚡ ${listing.bids} bids</small></div><div class="price-box"><small>BUY NOW</small><strong>${money(listing.buyNow)}</strong><small>take it home!</small></div></div>
      <div class="card-actions"><button class="bid-button" data-id="${escapeHtml(listing.id)}">BID NOW</button><button class="buy-button" data-id="${escapeHtml(listing.id)}">BUY NOW</button><button class="message-link" data-id="${escapeHtml(listing.id)}">💬 MESSAGE ${escapeHtml(listing.seller)}</button></div>
    </div>
  </article>`;
}

async function loadListings() {
  const params = new URLSearchParams({ search: $("#search-input").value, category: $("#category-filter").value, sort: $("#sort-filter").value });
  try {
    const data = await api(`/api/listings?${params}`);
    state.listings = data.listings;
    listingGrid.innerHTML = data.listings.length ? data.listings.map(listingTemplate).join("") : `<div class="empty-state">NO MATCHES!!! Try searching for something less specific.</div>`;
    $("#result-count").textContent = `${data.total} LOUD DEAL${data.total === 1 ? "" : "S"} FOUND!!!`;
    bindListingButtons();
  } catch (error) { showToast(error.message); }
}

function bindListingButtons() {
  document.querySelectorAll(".bid-button").forEach((button) => button.addEventListener("click", () => openBid(button.dataset.id)));
  document.querySelectorAll(".buy-button").forEach((button) => button.addEventListener("click", () => buyListing(button.dataset.id)));
  document.querySelectorAll(".message-link").forEach((button) => button.addEventListener("click", () => openMessages(button.dataset.id)));
}

function openBid(id) {
  const listing = state.listings.find((item) => item.id === id);
  if (!listing) return;
  state.selectedListing = listing;
  const form = $("#bid-form");
  form.listingId.value = id;
  form.amount.min = listing.currentBid + 0.01;
  form.amount.placeholder = `more than ${listing.currentBid.toFixed(2)}`;
  $("#bid-item-name").textContent = `${listing.title} currently has a ${money(listing.currentBid)} bid. Make your move (under ${money(listing.buyNow)}).`;
  $("#bid-dialog").showModal();
}

async function buyListing(id) {
  const listing = state.listings.find((item) => item.id === id);
  if (!listing || !confirm(`Buy “${listing.title}” for ${money(listing.buyNow)}?`)) return;
  try { const data = await api(`/api/listings/${id}/buy`, { method: "POST", body: JSON.stringify({}) }); showToast(`🎉 ${data.message}`); addPopup("SOLD!!!", "Your new campus treasure is secured."); await loadListings(); } catch (error) { showToast(error.message); }
}

async function openMessages(id = null) {
  const listing = id ? state.listings.find((item) => item.id === id) : state.selectedListing || state.listings[0];
  if (!listing) return showToast("There are no listings to message about yet!");
  state.selectedListing = listing;
  const form = $("#message-form");
  form.to.value = listing.sellerId;
  form.toName.value = listing.seller;
  form.listingId.value = listing.id;
  $("#message-title").textContent = `CHAT WITH ${listing.seller.toUpperCase()}`;
  $("#message-dialog").showModal();
  await loadMessages();
}

async function loadMessages() {
  if (!state.selectedListing) return;
  try {
    const data = await api(`/api/messages?with=${encodeURIComponent(state.selectedListing.sellerId)}&listingId=${encodeURIComponent(state.selectedListing.id)}`);
    $("#chat-window").innerHTML = data.messages.length ? data.messages.map((message) => `<div class="chat-bubble ${message.from === "owen" ? "mine" : ""}"><strong>${escapeHtml(message.fromName)}</strong><br />${escapeHtml(message.text)}<small>${new Date(message.createdAt).toLocaleString()}</small></div>`).join("") : `<p>No messages yet. Break the ice!!!</p>`;
    const chat = $("#chat-window"); chat.scrollTop = chat.scrollHeight;
  } catch (error) { showToast(error.message); }
}

$("#listing-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = Object.fromEntries(new FormData(form));
  try { await api("/api/listings", { method: "POST", body: JSON.stringify(payload) }); form.reset(); form.closest("dialog").close(); showToast("🚀 Listing launched into the bazaar!"); addPopup("NEW ITEM ALERT", "Your thing is now everyone’s problem."); await loadListings(); } catch (error) { showToast(error.message); }
});

$("#bid-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try { const data = await api(`/api/listings/${form.listingId.value}/bids`, { method: "POST", body: JSON.stringify({ amount: form.amount.value }) }); form.closest("dialog").close(); showToast(`⚡ ${data.message}`); addPopup("BID RECEIVED", "May the highest bidder win."); await loadListings(); } catch (error) { showToast(error.message); }
});

$("#message-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = Object.fromEntries(new FormData(form));
  try { await api("/api/messages", { method: "POST", body: JSON.stringify(payload) }); form.text.value = ""; await loadMessages(); $("#message-badge").textContent = Number($("#message-badge").textContent || 0) + 1; showToast("💬 Message sent into the void (and to their inbox)."); } catch (error) { showToast(error.message); }
});

$("#open-sell").addEventListener("click", () => $("#listing-dialog").showModal());
$("#open-messages").addEventListener("click", () => openMessages());
$("#search-input").addEventListener("input", loadListings);
$("#category-filter").addEventListener("change", loadListings);
$("#sort-filter").addEventListener("change", loadListings);
$("#calm-toggle").addEventListener("click", () => { document.body.classList.toggle("calm-mode"); showToast(document.body.classList.contains("calm-mode") ? "🧘 Calm mode activated. Boooring..." : "☢ CHAOS RESTORED!!!"); });
$("#surprise-button").addEventListener("click", () => { const random = state.listings[Math.floor(Math.random() * state.listings.length)]; if (random) { $("#search-input").value = random.category; $("#category-filter").value = "all"; loadListings(); showToast(`🎰 The bazaar has chosen: ${random.title}`); document.querySelector(".listing-grid").scrollIntoView({ behavior: "smooth" }); } });
$("#logo-box").addEventListener("click", () => { addPopup("YOU CLICKED THE LOGO", "This action has been logged and celebrated."); addPopup("FLASH SALE???", "No, sorry. That was just a popup."); });
document.querySelectorAll("[data-scroll]").forEach((button) => button.addEventListener("click", () => document.getElementById(button.dataset.scroll)?.scrollIntoView({ behavior: "smooth" })));

const popupMessages = [["CAMPUS ALERT", "Someone just posted a very normal lamp."], ["DEAL OF THE MINUTE", "A deal is happening somewhere. Probably."], ["HEY YOU!!!", "Have you considered buying a thing?"], ["IMPORTANT", "This popup is extremely important."]];
window.setTimeout(() => addPopup(...popupMessages[0]), 1800);
window.setInterval(() => { if (!document.body.classList.contains("calm-mode")) addPopup(...popupMessages[Math.floor(Math.random() * popupMessages.length)]); }, 14500);
$("#visitor-counter").textContent = String(420 + Math.floor(Math.random() * 80)).padStart(7, "0");
loadListings();
