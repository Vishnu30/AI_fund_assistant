
let funds = [];

fetch("funds.json")
  .then((r) => r.json())
  .then((data) => (funds = data));

// helper to set default duration based on selected tab
function setDefaultDuration(tabId) {
  const slider = document.getElementById("yearSlider");
  const label = document.getElementById("yearLabel");
  let years = 5;
  if (tabId === "short") years = 2;
  else if (tabId === "medium") years = 5;
  else if (tabId === "long") years = 10;
  slider.value = years;
  label.innerText = years;
}


// Tab logic
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    const tabId = btn.dataset.tab;
    document.getElementById(tabId).classList.add("active");
    setDefaultDuration(tabId);
  });
});

setDefaultDuration("short");

// Goal chip interaction
document.querySelectorAll(".goal-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const years = chip.dataset.years;
    const risk = chip.dataset.risk;
    const text = `I want to save for "${chip.innerText}" in ${years} years with ${risk} risk.`;
    document.getElementById("goalInput").value = text;
    document.getElementById("yearSlider").value = years;
    document.getElementById("yearLabel").innerText = years;
    runEngine();
  });
});

document.getElementById("generateBtn").addEventListener("click", () => {
  runEngine();
});

// Core engine
function runEngine() {
  const text = document.getElementById("goalInput").value.trim();
  let amountRaw = document.getElementById("amountInput").value;
  let amount = parseFloat(amountRaw);
  if (!amountRaw || isNaN(amount) || amount <= 0) {
    amount = 50000;
    document.getElementById("amountInput").value = 50000;
  }
  if (!text) return;

  const chatWindow = document.getElementById("chatWindow");
  appendMessage("user", text);

  const yearsText = extractYears(text);
  const riskText = inferRisk(text);
  const riskOverride = document.getElementById("riskSelect").value;
  const finalRisk = riskOverride || riskText || "moderate";

  const yearsFromSlider = parseInt(document.getElementById("yearSlider").value, 10);
  const years = yearsText || yearsFromSlider || 5;
  document.getElementById("yearSlider").value = years;
  document.getElementById("yearLabel").innerText = years;

  const horizon = classifyHorizon(years);
  const result = recommendFunds(horizon, finalRisk);

  renderResults(result, horizon, finalRisk);
  updateProjection(amount, years, finalRisk);

  const summary = [
    years ? `${years} year horizon` : null,
    finalRisk ? `${finalRisk} risk` : null,
    `goal type: ${inferGoalType(text)}`
  ]
    .filter(Boolean)
    .join(" • ");

  appendMessage(
    "bot",
    `Here’s how I’m reading your goal: ${summary}.
Below are a few example funds and an illustrative projection.`
  );
}

// Parsing helpers
function extractYears(text) {
  const m = text.match(/(\d+\.?\d*)\s*(year|yr|years|yrs)/i);
  if (!m) return null;
  return parseFloat(m[1]);
}

function inferRisk(text) {
  const t = text.toLowerCase();
  if (t.includes("low")) return "low";
  if (t.includes("high") || t.includes("aggressive")) return "high";
  if (t.includes("moderate") || t.includes("medium")) return "moderate";
  return null;
}

function inferGoalType(text) {
  const t = text.toLowerCase();
  if (t.includes("car") || t.includes("bike") || t.includes("phone") || t.includes("laptop")) return "purchase";
  if (t.includes("house") || t.includes("home") || t.includes("property")) return "home";
  if (t.includes("wedding") || t.includes("marriage")) return "wedding";
  if (t.includes("education") || t.includes("college") || t.includes("school") || t.includes("masters"))
    return "education";
  if (t.includes("retire") || t.includes("retirement")) return "retirement";
  if (t.includes("emergency") || t.includes("buffer") || t.includes("medical")) return "emergency";
  if (t.includes("trip") || t.includes("vacation") || t.includes("travel")) return "travel";
  return "wealth";
}

function classifyHorizon(years) {
  if (!years) return "medium";
  if (years <= 3) return "short";
  if (years <= 7) return "medium";
  return "long";
}

// Recommendation engine
function recommendFunds(horizon, risk) {
  if (!funds.length) return [];
  let candidates = funds.filter(
    (f) => (f.horizon === horizon || f.horizon === "all") && (f.risk === risk || f.risk === "moderate")
  );
  candidates.sort((a, b) => (b.score || 0) - (a.score || 0));
  return candidates.slice(0, 4);
}

// Results rendering
function renderResults(picks, horizon, risk) {
  const list = document.getElementById("resultsList");
  const hint = document.getElementById("resultsHint");
  list.innerHTML = "";

  if (!picks.length) {
    hint.innerText =
      "No example funds matched this combination in the demo dataset. In a real product this would query a larger universe.";
    return;
  }

  hint.innerText = `Showing a few sample funds for a ${horizon} term, ${risk} risk goal (demo data only).`;

  picks.forEach((f) => {
    const card = document.createElement("div");
    card.className = "result-card";

    const header = document.createElement("div");
    header.className = "result-header";

    const name = document.createElement("div");
    name.className = "result-name";
    name.innerText = f.name;

    const meta = document.createElement("div");
    meta.className = "result-meta";
    meta.innerText =
      f.category +
      (f.returns3Y ? ` • 3Y CAGR: ${f.returns3Y}%` : "") +
      (f.returns5Y ? ` • 5Y CAGR: ${f.returns5Y}%` : "");

    header.appendChild(name);
    header.appendChild(meta);

    const tags = document.createElement("div");
    tags.className = "result-tags";

    const horizonTag = document.createElement("span");
    horizonTag.className = "tag";
    horizonTag.innerText = f.horizonLabel;
    tags.appendChild(horizonTag);

    const riskTag = document.createElement("span");
    riskTag.className = "tag";
    riskTag.innerText = `Risk: ${f.risk.toUpperCase()}`;
    tags.appendChild(riskTag);

    const goalTag = document.createElement("span");
    goalTag.className = "tag";
    goalTag.innerText = `Goal fit: ${f.goalFitLabel}`;
    tags.appendChild(goalTag);

    const body = document.createElement("div");
    body.className = "result-body";
    body.innerText = f.reason;

    card.appendChild(header);
    card.appendChild(tags);
    card.appendChild(body);
    list.appendChild(card);
  });
}

// Projection logic
function getAssumedRate(risk) {
  if (risk === "low") return 0.06;
  if (risk === "high") return 0.14;
  return 0.10;
}

function updateProjection(amount, years, risk) {
  const valueEl = document.getElementById("projectionValue");
  const rateEl = document.getElementById("projectionRate");
  const metaEl = document.getElementById("projMeta");

  if (!amount || amount <= 0) {
    amount = 50000;
    valueEl.innerText = "–";
    rateEl.innerText = "";
    metaEl.innerText = "Set a target amount to see an approximate future value.";
    return;
  }

  const r = getAssumedRate(risk);
  const final = Math.round(amount * Math.pow(1 + r, years));
  valueEl.innerText = "₹" + final.toLocaleString("en-IN");
  rateEl.innerText = `(Assumed ${Math.round(r * 100)}% p.a., demo only)`;
  metaEl.innerText = "This is a rough projection assuming constant growth. Markets are volatile in reality.";
}

// Chat helpers
function appendMessage(sender, text) {
  const chat = document.getElementById("chatWindow");
  const msg = document.createElement("div");
  msg.className = "chat-message " + sender;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerText = text;
  msg.appendChild(bubble);
  chat.appendChild(msg);
  chat.scrollTop = chat.scrollHeight;
}

// Keep slider + projection in sync when user drags
document.getElementById("yearSlider").addEventListener("input", (e) => {
  const years = e.target.value;
  document.getElementById("yearLabel").innerText = years;
  let amountRaw = document.getElementById("amountInput").value;
  let amount = parseFloat(amountRaw);
  if (!amountRaw || isNaN(amount) || amount <= 0) {
    amount = 50000;
    document.getElementById("amountInput").value = 50000;
  }
  const riskOverride = document.getElementById("riskSelect").value || "moderate";
  updateProjection(amount, years, riskOverride);
});
