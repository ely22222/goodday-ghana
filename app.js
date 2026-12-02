const STORAGE_KEY = "goodday-surplus-gh-v1";
const dealGrid = document.querySelector("#deal-grid");
const filterButtons = [...document.querySelectorAll(".filter-button")];
const toast = document.querySelector("#toast");
const dealDialog = document.querySelector("#deal-dialog");
const reservationDialog = document.querySelector("#reservation-dialog");
const paymentDialog = document.querySelector("#payment-dialog");
const dealForm = document.querySelector("#deal-form");
const paymentForm = document.querySelector("#payment-form");
const dealFormError = document.querySelector("#deal-form-error");
const paymentError = document.querySelector("#payment-error");
const regionFilter = document.querySelector("#region-filter");
const shopAuthPanel = document.querySelector("#shop-auth-panel");
const dashboardWrap = document.querySelector("#dashboard-wrap");
const shopAuthForm = document.querySelector("#shop-auth-form");
const shopAuthMessage = document.querySelector("#shop-auth-message");
const hasSupabaseConfig = window.GOODDAY_SUPABASE_URL &&
  window.GOODDAY_SUPABASE_PUBLISHABLE_KEY &&
  !window.GOODDAY_SUPABASE_URL.includes("YOUR_") &&
  !window.GOODDAY_SUPABASE_PUBLISHABLE_KEY.includes("YOUR_");
const supabaseClient = hasSupabaseConfig && window.supabase
  ? window.supabase.createClient(window.GOODDAY_SUPABASE_URL, window.GOODDAY_SUPABASE_PUBLISHABLE_KEY)
  : null;
const cloudMode = Boolean(supabaseClient);
const ghanaRegions = [
  "Ahafo Region",
  "Ashanti Region",
  "Bono Region",
  "Bono East Region",
  "Central Region",
  "Eastern Region",
  "Greater Accra Region",
  "North East Region",
  "Northern Region",
  "Oti Region",
  "Savannah Region",
  "Upper East Region",
  "Upper West Region",
  "Volta Region",
  "Western Region",
  "Western North Region"
];

const icons = {
  "Ghanaian Local": "🍲",
  Continental: "🍛",
  Bakery: "🥐",
  Produce: "🥑",
  Prepared: "🥗"
};

function localDateTime(hoursFromNow) {
  const date = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000).toISOString().slice(0, 16);
}

function makeSeedData() {
  return {
    deals: [
      {
        id: "seed-banku",
        title: "Banku & grilled tilapia",
        shop: "Osu Chop Bar",
        description: "Fresh banku with grilled tilapia, pepper and shito.",
        category: "Ghanaian Local",
        price: 45,
        originalPrice: 80,
        quantity: 6,
        reserved: 0,
        location: "Osu, Accra",
        region: "Greater Accra Region",
        pickupEnd: localDateTime(4),
        createdAt: new Date().toISOString()
      },
      {
        id: "seed-fufu",
        title: "Fufu with light soup",
        shop: "Kumasi Home Kitchen",
        description: "Pounded fufu served with a warm, spicy light soup.",
        category: "Ghanaian Local",
        price: 50,
        originalPrice: 85,
        quantity: 5,
        reserved: 0,
        location: "Kumasi",
        region: "Ashanti Region",
        pickupEnd: localDateTime(5),
        createdAt: new Date().toISOString()
      },
      {
        id: "seed-tz",
        title: "TZ with ayoyo soup",
        shop: "Tamale Supper Spot",
        description: "Northern-style tuo zaafi with ayoyo soup and dawadawa.",
        category: "Ghanaian Local",
        price: 40,
        originalPrice: 70,
        quantity: 7,
        reserved: 0,
        location: "Tamale",
        region: "Northern Region",
        pickupEnd: localDateTime(3),
        createdAt: new Date().toISOString()
      },
      {
        id: "seed-jollof",
        title: "Jollof rice & chicken",
        shop: "Accra Rice House",
        description: "Ghana-style jollof with grilled chicken and a fresh salad.",
        category: "Continental",
        price: 38,
        originalPrice: 65,
        quantity: 8,
        reserved: 0,
        location: "East Legon, Accra",
        region: "Greater Accra Region",
        pickupEnd: localDateTime(6),
        createdAt: new Date().toISOString()
      },
      {
        id: "seed-fried-rice",
        title: "Fried rice & grilled chicken",
        shop: "Cape Coast Grill",
        description: "Seasoned fried rice with grilled chicken and pepper sauce.",
        category: "Continental",
        price: 42,
        originalPrice: 72,
        quantity: 6,
        reserved: 0,
        location: "Cape Coast",
        region: "Central Region",
        pickupEnd: localDateTime(7),
        createdAt: new Date().toISOString()
      }
    ],
    reservations: []
  };
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return makeSeedData();
    const state = JSON.parse(saved);
    if (!Array.isArray(state.deals) || !Array.isArray(state.reservations)) {
      throw new Error("Saved app data has an unexpected format.");
    }
    state.deals = state.deals.map((deal) => ({
      ...deal,
      region: typeof deal.region === "string" ? deal.region : ""
    }));
    return state;
  } catch (error) {
    console.error("Could not load Goodday's saved data:", error);
    showToast("Saved data couldn't be loaded. Showing sample deals instead.");
    return makeSeedData();
  }
}

let currentUser = null;
let authMode = "sign-in";
let toastTimer;
let pendingPaymentDealId = null;
let state = cloudMode
  ? { deals: [], shopDeals: [], reservations: [] }
  : loadState();
let activeFilter = "All";

function populateRegionOptions() {
  const formRegion = dealForm.elements.region;
  for (const region of ghanaRegions) {
    regionFilter.add(new Option(region, region));
    formRegion.add(new Option(region, region));
  }
  regionFilter.add(new Option("Region not specified", "unspecified"));
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save Goodday's data:", error);
    showToast("Couldn't save changes on this device. Check browser storage settings.");
    return false;
  }
  return true;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function money(amount) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(amount);
}

function isExpired(deal) {
  return new Date(deal.pickupEnd).getTime() <= Date.now();
}

function remaining(deal) {
  return Math.max(0, Number(deal.quantity) - Number(deal.reserved));
}

function pickupTime(deal) {
  const date = new Date(deal.pickupEnd);
  if (Number.isNaN(date.getTime())) return "Check with shop";
  return `Pick up by ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

function formatLocation(deal) {
  const region = deal.region || "Region not specified";
  return deal.location ? `${deal.location}, ${region}` : region;
}

function categoryClass(category) {
  return String(category).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function renderDeals() {
  const deals = state.deals
    .filter((deal) => !isExpired(deal))
    .filter((deal) => activeFilter === "All" || deal.category === activeFilter)
    .filter((deal) => regionFilter.value === "All" ||
      (regionFilter.value === "unspecified" ? !deal.region : deal.region === regionFilter.value))
    .sort((a, b) => new Date(a.pickupEnd) - new Date(b.pickupEnd));

  document.querySelector("#deal-count").textContent = `${deals.length} ${deals.length === 1 ? "good find" : "good finds"} today`;
  document.querySelector("#empty-deals").hidden = deals.length > 0;

  dealGrid.innerHTML = deals.map((deal) => {
    const available = remaining(deal);
    const percentOff = Math.max(0, Math.round((1 - deal.price / deal.originalPrice) * 100));
    const unavailable = available === 0;
    return `
      <article class="deal-card">
        <div class="deal-image ${escapeHtml(categoryClass(deal.category))}">
          <span class="deal-illustration" aria-hidden="true">${icons[deal.category] || "✳"}</span>
          <span class="deal-badge">${escapeHtml(deal.category)}</span>
          <span class="deal-discount">${percentOff}%<span>OFF</span></span>
        </div>
        <div class="deal-body">
          <p class="shop-line">${escapeHtml(deal.shop)}</p>
          <h3>${escapeHtml(deal.title)}</h3>
          <p class="deal-description">${escapeHtml(deal.description)}</p>
          <div class="deal-meta">
            <span class="deal-location"><span aria-hidden="true">⌖</span>${escapeHtml(formatLocation(deal))}</span>
            <span class="deal-stock">${unavailable ? "All reserved" : `${available} left`}</span>
          </div>
          <div class="price-line"><strong class="price-now">${money(deal.price)}</strong><span class="price-was">${money(deal.originalPrice)}</span></div>
          <button class="reserve-button" type="button" data-reserve="${escapeHtml(deal.id)}" ${unavailable ? "disabled" : ""}>
            ${unavailable ? "All gone for today" : `Reserve a bundle · ${pickupTime(deal)}`}
          </button>
        </div>
      </article>`;
  }).join("");
}

function renderDashboard() {
  const dashboardDeals = cloudMode ? state.shopDeals : state.deals;
  const activeDeals = dashboardDeals.filter((deal) => !isExpired(deal));
  const todayReservations = state.reservations.filter((reservation) => {
    const date = new Date(reservation.createdAt);
    const now = new Date();
    return date.toDateString() === now.toDateString();
  });
  const pendingReservations = todayReservations.filter((reservation) => reservation.status === "reserved");
  const sales = todayReservations.reduce((total, reservation) => total + Number(reservation.price), 0);

  document.querySelector("#stat-reserved").textContent = todayReservations.length;
  document.querySelector("#stat-sales").textContent = money(sales);
  document.querySelector("#stat-pickups").textContent = pendingReservations.length;
  document.querySelector("#live-count").textContent = `${activeDeals.length} ${activeDeals.length === 1 ? "deal" : "deals"}`;
  document.querySelector("#empty-inventory").hidden = activeDeals.length > 0;

  document.querySelector("#inventory-body").innerHTML = activeDeals.map((deal) => {
    const available = remaining(deal);
    const percentage = Math.max(0, Math.min(100, available / Number(deal.quantity) * 100));
    return `
      <tr>
        <td><span class="inventory-title">${escapeHtml(deal.title)}</span><span class="inventory-shop">${escapeHtml(deal.shop)} · ${escapeHtml(formatLocation(deal))}</span></td>
        <td>${money(deal.price)} <span class="price-was">${money(deal.originalPrice)}</span></td>
        <td><span class="availability"><span class="availability-bar"><span class="availability-fill" style="display:block;width:${percentage}%"></span></span>${available} / ${escapeHtml(deal.quantity)}</span></td>
        <td><span class="table-status ${available === 0 ? "sold-out" : ""}">${available === 0 ? "Fully reserved" : "Live"}</span></td>
      </tr>`;
  }).join("");

  const reservations = [...state.reservations].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  document.querySelector("#reservation-count").textContent = `${reservations.length} total`;
  document.querySelector("#empty-reservations").hidden = reservations.length > 0;
  document.querySelector("#reservation-list").innerHTML = reservations.slice(0, 8).map((reservation) => `
    <article class="reservation-card">
      <div class="reservation-name">${escapeHtml(reservation.dealTitle)}<span class="reservation-sub">${escapeHtml(reservation.shop)} · ${escapeHtml(formatLocation(reservation))} · ${new Date(reservation.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></div>
      <div class="reservation-code">Pickup code <strong>${escapeHtml(reservation.code)}</strong></div>
      <span class="reservation-status ${reservation.status === "picked-up" ? "picked-up" : ""}">${reservation.status === "picked-up" ? "Picked up" : `${reservation.paymentStatus === "paid" ? "Paid" : "Pay at pickup"} · awaiting pickup`}</span>
      <button class="pickup-button" type="button" data-pickup="${escapeHtml(reservation.id)}" ${reservation.status === "picked-up" ? "disabled" : ""}>${reservation.status === "picked-up" ? "Collected" : "Mark picked up"}</button>
    </article>`).join("");
}

function render() {
  renderDeals();
  renderDashboard();
}

function updateShopAccess() {
  const signedIn = Boolean(currentUser);
  shopAuthPanel.hidden = !cloudMode || signedIn;
  dashboardWrap.hidden = cloudMode && !signedIn;
  document.querySelector("#shop-sign-out").hidden = !cloudMode || !signedIn;
  document.querySelector("#connection-title").textContent = cloudMode
    ? "Shared Ghana listings are connected."
    : "You're looking at the pilot version.";
  document.querySelector("#connection-message").textContent = cloudMode
    ? "Deals and reservations sync through your separate Goodday Supabase project."
    : "Only this browser sees these deals. A shared backend is needed before people in different regions can browse and reserve the same listings.";
}

function mapDealRow(row) {
  return {
    id: row.id,
    shop: row.shop_name,
    title: row.title,
    description: row.description,
    category: row.category,
    price: Number(row.price_ghs),
    originalPrice: Number(row.usual_price_ghs),
    quantity: Number(row.quantity),
    reserved: Number(row.reserved_count),
    location: row.location,
    region: row.region,
    pickupEnd: row.pickup_ends_at,
    createdAt: row.created_at
  };
}

function mapReservationRow(row) {
  const deal = row.deal;
  return {
    id: row.id,
    dealId: row.deal_id,
    dealTitle: deal.title,
    shop: deal.shop_name,
    location: deal.location,
    region: deal.region,
    price: Number(row.price_ghs),
    code: row.pickup_code,
    createdAt: row.created_at,
    paymentStatus: row.payment_status === "paid" ? "paid" : "cash_due",
    status: row.status === "picked_up" ? "picked-up" : "reserved"
  };
}

async function refreshCloudData() {
  if (!supabaseClient) return;

  try {
    const { error: expiryError } = await supabaseClient.functions.invoke("expire-payment-holds", {
      body: {}
    });
    if (expiryError) {
      console.error("Could not release expired payment holds:", expiryError);
      showToast("Availability may be out of date. Reload the page if a bundle looks unavailable.");
    }

    const { data: dealRows, error: dealsError } = await supabaseClient
      .from("goodday_deals")
      .select("id, shop_name, title, description, category, price_ghs, usual_price_ghs, quantity, reserved_count, location, region, pickup_ends_at, created_at, active")
      .eq("active", true)
      .gt("pickup_ends_at", new Date().toISOString())
      .order("pickup_ends_at", { ascending: true });

    if (dealsError) throw dealsError;

    let shopDeals = [];
    let reservations = [];
    if (currentUser) {
      const { data: shopDealRows, error: shopDealsError } = await supabaseClient
        .from("goodday_deals")
        .select("id, shop_name, title, description, category, price_ghs, usual_price_ghs, quantity, reserved_count, location, region, pickup_ends_at, created_at, active")
        .eq("shop_user_id", currentUser.id)
        .order("created_at", { ascending: false });

      if (shopDealsError) throw shopDealsError;

      const { data: reservationRows, error: reservationsError } = await supabaseClient
        .from("goodday_reservations")
        .select("id, deal_id, pickup_code, payment_status, status, price_ghs, created_at, deal:goodday_deals!inner(title, shop_name, location, region)")
        .order("created_at", { ascending: false })
        .limit(100);

      if (reservationsError) throw reservationsError;
      shopDeals = shopDealRows.map(mapDealRow);
      reservations = reservationRows.map(mapReservationRow);
    }

    state.deals = dealRows.map(mapDealRow);
    state.shopDeals = shopDeals;
    state.reservations = reservations;
    render();
    return true;
  } catch (error) {
    console.error("Could not sync Goodday with Supabase:", error);
    showToast("Couldn't load shared deals. Check the Supabase setup and your connection.");
    return false;
  }
}

async function initializeCloud() {
  if (!cloudMode) {
    updateShopAccess();
    render();
    if (hasSupabaseConfig) {
      showToast("The Supabase client could not load. The local demo is active.");
    }
    return;
  }

  updateShopAccess();
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    currentUser = data.session ? data.session.user : null;
    updateShopAccess();
    await refreshCloudData();
    window.setInterval(() => {
      if (!document.hidden) refreshCloudData();
    }, 30000);
  } catch (error) {
    console.error("Could not initialize Goodday's shared backend:", error);
    showToast("Couldn't connect to Goodday's shared backend. Check the project settings.");
  }
}

function showAuthMessage(message, isError) {
  shopAuthMessage.textContent = message;
  shopAuthMessage.classList.toggle("error", isError);
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignUp = mode === "sign-up";
  document.querySelector("#shop-auth-title").textContent = isSignUp
    ? "Create your shop account."
    : "Sign in to your shop.";
  document.querySelector("#shop-auth-intro").textContent = isSignUp
    ? "Create an account to post deals and manage reservations for your shop."
    : "Sign in to post deals and manage your shop's reservations.";
  document.querySelector("#shop-auth-submit").textContent = isSignUp ? "Create account" : "Sign in";
  document.querySelector("#shop-auth-toggle").textContent = isSignUp
    ? "Already have an account? Sign in"
    : "New here? Create a shop account";
  document.querySelector("#shop-password").autocomplete = isSignUp ? "new-password" : "current-password";
  showAuthMessage("", false);
}

async function submitShopAuth(event) {
  event.preventDefault();
  if (!supabaseClient || !shopAuthForm.reportValidity()) return;

  const values = new FormData(shopAuthForm);
  const submitButton = document.querySelector("#shop-auth-submit");
  submitButton.disabled = true;
  showAuthMessage(authMode === "sign-up" ? "Creating your account…" : "Signing in…", false);

  try {
    const result = authMode === "sign-up"
      ? await supabaseClient.auth.signUp({
        email: values.get("email").trim(),
        password: values.get("password")
      })
      : await supabaseClient.auth.signInWithPassword({
        email: values.get("email").trim(),
        password: values.get("password")
      });

    if (result.error) {
      console.error("Shop authentication failed:", result.error);
      showAuthMessage(
        authMode === "sign-up"
          ? "We couldn't create that account. Check the email and password, then try again."
          : "Sign-in failed. Check your email and password, then try again.",
        true
      );
      return;
    }

    if (!result.data.session) {
      setAuthMode("sign-in");
      showAuthMessage("Account created. Confirm your email, then sign in.", false);
      return;
    }

    currentUser = result.data.user;
    shopAuthForm.reset();
    showAuthMessage("", false);
    updateShopAccess();
    await refreshCloudData();
    setView("shop");
    showToast("You're signed in to your shop.");
  } catch (error) {
    console.error("Shop authentication request failed:", error);
    showAuthMessage("We couldn't reach the sign-in service. Check your connection and try again.", true);
  } finally {
    submitButton.disabled = false;
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function setView(view) {
  document.querySelector("#discover-view").hidden = view !== "discover";
  document.querySelector("#shop-view").hidden = view !== "shop";
  document.querySelectorAll(".view-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === view);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function reserveDeal(id) {
  const deal = state.deals.find((item) => item.id === id);
  if (!deal || isExpired(deal) || remaining(deal) <= 0) {
    showToast("Sorry, that bundle is no longer available.");
    render();
    return;
  }

  if (cloudMode) {
    pendingPaymentDealId = id;
    paymentError.textContent = "";
    paymentForm.reset();
    document.querySelector("#payment-description").textContent =
      `${deal.title} at ${deal.shop} · ${money(deal.price)}. ${formatLocation(deal)}.`;
    paymentDialog.showModal();
    return;
  }

  const reservation = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    dealId: deal.id,
    dealTitle: deal.title,
    shop: deal.shop,
    location: deal.location,
    region: deal.region,
    price: Number(deal.price),
    code: Math.random().toString(36).slice(2, 6).toUpperCase(),
    createdAt: new Date().toISOString(),
    status: "reserved"
  };
  deal.reserved = Number(deal.reserved) + 1;
  state.reservations.push(reservation);
  if (!saveState()) {
    deal.reserved -= 1;
    state.reservations.pop();
    render();
    return;
  }
  document.querySelector("#reservation-title").textContent = "It's yours.";
  document.querySelector("#reservation-details").textContent = `${deal.title} at ${deal.shop} · ${money(deal.price)}. ${formatLocation(deal)}. ${pickupTime(deal)}.`;
  document.querySelector("#pickup-code").textContent = reservation.code;
  document.querySelector("#reservation-reminder").textContent = "Show this code at the counter when you arrive. Pay in person at pickup.";
  render();
  reservationDialog.showModal();
}

function showPaidReservation(reservation) {
  document.querySelector("#reservation-title").textContent = "Payment confirmed.";
  document.querySelector("#reservation-details").textContent =
    `${reservation.deal_title} at ${reservation.shop_name} · ${money(reservation.price_ghs)}. ${formatLocation({ location: reservation.location, region: reservation.region })}. ${pickupTime({ pickupEnd: reservation.pickup_ends_at })}.`;
  document.querySelector("#pickup-code").textContent = reservation.pickup_code;
  document.querySelector("#reservation-reminder").textContent = "Your payment is confirmed. Show this pickup code at the counter when you arrive.";
  reservationDialog.showModal();
}

async function verifyPaystackReturn() {
  if (!cloudMode) return;

  const query = new URLSearchParams(window.location.search);
  const reference = query.get("reference") || query.get("trxref") ||
    sessionStorage.getItem("goodday-pending-payment");
  if (!reference) return;
  if (!/^goodday-[0-9a-f-]{36}$/.test(reference)) {
    sessionStorage.removeItem("goodday-pending-payment");
    showToast("That payment reference is not valid.");
    return;
  }

  sessionStorage.setItem("goodday-pending-payment", reference);
  if (query.has("reference") || query.has("trxref")) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const { data, error } = await supabaseClient.functions.invoke("verify-paystack-payment", {
        body: { reference }
      });
      if (error) throw error;

      if (data?.status === "paid" && data.reservation) {
        sessionStorage.removeItem("goodday-pending-payment");
        showPaidReservation(data.reservation);
        return;
      }
      if (data?.status === "refund_pending") {
        sessionStorage.removeItem("goodday-pending-payment");
        showToast("The bundle could not be confirmed. If you were charged, a refund request is being processed.");
        return;
      }
      if (data?.status === "failed" || data?.status === "expired") {
        sessionStorage.removeItem("goodday-pending-payment");
        showToast("Payment did not complete, so no reservation was made.");
        return;
      }
      if (attempt < 7) await new Promise((resolve) => setTimeout(resolve, 2500));
    } catch (error) {
      console.error("Could not confirm the Paystack payment:", error);
      showToast("Payment status is not confirmed yet. Reload this page in a moment to check again.");
      return;
    }
  }

  showToast("Payment is still processing. Reload this page in a moment to check again.");
}

function setDefaultPickupTime() {
  const input = dealForm.elements.pickupEnd;
  input.min = localDateTime(0);
  input.value = localDateTime(4);
}

document.querySelectorAll(".view-button").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

regionFilter.addEventListener("change", renderDeals);

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    renderDeals();
  });
});

dealGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-reserve]");
  if (!button) return;
  button.disabled = true;
  reserveDeal(button.dataset.reserve).finally(() => {
    if (button.isConnected) button.disabled = false;
  });
});

document.querySelector("#reservation-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-pickup]");
  if (!button) return;
  const reservation = state.reservations.find((item) => item.id === button.dataset.pickup);
  if (!reservation || reservation.status === "picked-up") return;

  if (cloudMode) {
    button.disabled = true;
    supabaseClient
      .from("goodday_reservations")
      .update({ status: "picked_up" })
      .eq("id", reservation.id)
      .eq("status", "reserved")
      .select("id")
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (error || !data) {
          if (error) console.error("Could not mark reservation as picked up:", error);
          showToast("Couldn't update this pickup. Refresh and try again.");
          button.disabled = false;
          return;
        }
        const refreshed = await refreshCloudData();
        showToast(refreshed
          ? "Pickup marked as collected. Nice one!"
          : "Pickup was updated, but the dashboard couldn't refresh. Reload to check it.");
      })
      .catch((error) => {
        console.error("Pickup update failed:", error);
        showToast("Couldn't update this pickup. Check your connection and try again.");
        button.disabled = false;
      });
    return;
  }

  const previousStatus = reservation.status;
  reservation.status = "picked-up";
  if (saveState()) {
    renderDashboard();
    showToast("Pickup marked as collected. Nice one!");
  } else {
    reservation.status = previousStatus;
  }
});

shopAuthForm.addEventListener("submit", submitShopAuth);
document.querySelector("#shop-auth-toggle").addEventListener("click", () => {
  setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in");
});
document.querySelector("#shop-sign-out").addEventListener("click", async () => {
  if (!supabaseClient) return;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    currentUser = null;
    state.shopDeals = [];
    state.reservations = [];
    updateShopAccess();
    renderDashboard();
    setView("shop");
  } catch (error) {
    console.error("Shop sign-out failed:", error);
    showToast("Couldn't sign you out. Try again.");
  }
});

document.querySelector("#show-deal-form").addEventListener("click", () => {
  dealFormError.textContent = "";
  setDefaultPickupTime();
  dealDialog.showModal();
});

document.querySelector("#empty-inventory").addEventListener("click", (event) => {
  if (!event.target.closest("[data-open-form]")) return;
  setDefaultPickupTime();
  dealDialog.showModal();
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => dealDialog.close());
});
document.querySelectorAll("[data-close-reservation]").forEach((button) => {
  button.addEventListener("click", () => reservationDialog.close());
});
document.querySelectorAll("[data-close-payment]").forEach((button) => {
  button.addEventListener("click", () => paymentDialog.close());
});
paymentDialog.addEventListener("close", () => {
  pendingPaymentDealId = null;
});

dealDialog.addEventListener("click", (event) => {
  if (event.target === dealDialog) dealDialog.close();
});
reservationDialog.addEventListener("click", (event) => {
  if (event.target === reservationDialog) reservationDialog.close();
});
paymentDialog.addEventListener("click", (event) => {
  if (event.target === paymentDialog) paymentDialog.close();
});

paymentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!cloudMode || !pendingPaymentDealId || !supabaseClient) {
    paymentError.textContent = "Checkout is unavailable right now. Please reload and try again.";
    return;
  }

  const submitButton = document.querySelector("#payment-submit");
  submitButton.disabled = true;
  paymentError.textContent = "";
  try {
    const email = String(new FormData(paymentForm).get("email") || "").trim();
    const { data, error } = await supabaseClient.functions.invoke("create-paystack-checkout", {
      body: {
        deal_id: pendingPaymentDealId,
        customer_email: email
      }
    });
    if (error) throw error;
    if (!data || !data.authorization_url) throw new Error("Paystack did not return a checkout link.");
    if (typeof data.reference === "string") {
      sessionStorage.setItem("goodday-pending-payment", data.reference);
    }

    const checkoutUrl = new URL(data.authorization_url);
    if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.paystack.com") {
      throw new Error("Paystack returned an unexpected checkout link.");
    }
    window.location.assign(checkoutUrl.toString());
  } catch (error) {
    console.error("Could not start Paystack checkout:", error);
    paymentError.textContent = "Checkout couldn't start. Payments may not be configured yet; try again later.";
  } finally {
    submitButton.disabled = false;
  }
});

dealForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!dealForm.reportValidity()) return;
  const values = new FormData(dealForm);
  const price = Number(values.get("price"));
  const originalPrice = Number(values.get("originalPrice"));
  const quantity = Number(values.get("quantity"));
  const pickupEnd = new Date(values.get("pickupEnd"));
  if (price >= originalPrice) {
    dealFormError.textContent = "The usual price should be higher than the deal price.";
    return;
  }
  if (!Number.isFinite(quantity) || quantity < 1 || !Number.isInteger(quantity)) {
    dealFormError.textContent = "Enter a whole number of bundles, at least one.";
    return;
  }
  if (Number.isNaN(pickupEnd.getTime()) || pickupEnd <= new Date()) {
    dealFormError.textContent = "Choose a pickup deadline in the future.";
    return;
  }

  const deal = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: values.get("title").trim(),
    shop: values.get("shop").trim(),
    description: values.get("description").trim(),
    category: values.get("category"),
    price,
    originalPrice,
    quantity,
    reserved: 0,
    location: values.get("location").trim(),
    region: values.get("region"),
    pickupEnd: pickupEnd.toISOString(),
    createdAt: new Date().toISOString()
  };

  if (cloudMode) {
    if (!currentUser) {
      dealFormError.textContent = "Sign in to your shop account before posting deals.";
      return;
    }

    const submitButton = dealForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    let error;
    try {
      ({ error } = await supabaseClient.from("goodday_deals").insert({
        shop_user_id: currentUser.id,
        shop_name: deal.shop,
        title: deal.title,
        description: deal.description,
        category: deal.category,
        price_ghs: deal.price,
        usual_price_ghs: deal.originalPrice,
        quantity: deal.quantity,
        location: deal.location,
        region: deal.region,
        pickup_ends_at: deal.pickupEnd,
        active: true
      }));
    } catch (requestError) {
      console.error("Could not publish the shop deal:", requestError);
      dealFormError.textContent = "We couldn't reach the service. Check your connection and try again.";
      return;
    } finally {
      submitButton.disabled = false;
    }
    if (error) {
      console.error("Could not publish the shop deal:", error);
      dealFormError.textContent = "We couldn't post this deal. Check your connection and try again.";
      return;
    }
    const refreshed = await refreshCloudData();
    if (!refreshed) {
      dealForm.reset();
      dealDialog.close();
      showToast("Deal posted, but the list couldn't refresh. Reload to check it.");
      return;
    }
  } else {
    state.deals.unshift(deal);
    if (!saveState()) {
      state.deals.shift();
      return;
    }
  }
  dealForm.reset();
  dealDialog.close();
  render();
  setView("shop");
  showToast("Your deal is live. Let the neighborhood know!");
});

populateRegionOptions();
setAuthMode("sign-in");
updateShopAccess();
render();
initializeCloud().then(verifyPaystackReturn);
