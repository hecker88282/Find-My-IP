
const $ = id => document.getElementById(id);

const locateBtn = $("locateBtn");
const searchBtn = $("searchBtn");
const copyBtn = $("copyBtn");
const status = $("status");

$("menuBtn").addEventListener("click", () => {
  $("settings").classList.toggle("hidden");
});

// Settings
$("snowToggle").addEventListener("change", event => {
  $("snow").style.display = event.target.checked ? "block" : "none";
});

$("lightsToggle").addEventListener("change", event => {
  $("lights").style.display = event.target.checked ? "flex" : "none";
});

$("motionToggle").addEventListener("change", event => {
  document.body.classList.toggle("reduce-motion", event.target.checked);
});

// Snowflakes
for (let i = 0; i < 45; i++) {
  const flake = document.createElement("span");
  flake.className = "flake";
  flake.textContent = "❄";
  flake.style.left = Math.random() * 100 + "%";
  flake.style.fontSize = (8 + Math.random() * 10) + "px";
  flake.style.animationDuration = (6 + Math.random() * 8) + "s";
  flake.style.animationDelay = -(Math.random() * 12) + "s";
  $("snow").appendChild(flake);
}

// Display lookup results safely
function showResults(data) {
  $("ip").textContent = data.ip || "Unavailable";

  const fields = [
    ["Country", data.country_name],
    ["Region", data.region],
    ["City", data.city],
    ["Postal code", data.postal],
    ["Timezone", data.timezone],
    ["ISP", data.org],
    ["Network", data.asn],
    ["IP version", data.version]
  ];

  $("details").replaceChildren();

  fields.forEach(([label, value]) => {
    if (!value) return;

    const card = document.createElement("div");
    card.className = "detail";

    const name = document.createElement("span");
    name.textContent = label;

    const content = document.createElement("strong");
    content.textContent = value;

    card.append(name, content);
    $("details").appendChild(card);
  });

  $("welcome").classList.add("hidden");
  $("result").classList.remove("hidden");
}

// API lookup
async function lookup(url) {
  status.textContent = "Looking up IP address...";
  locateBtn.disabled = true;
  searchBtn.disabled = true;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Lookup failed");
    }

    const data = await response.json();

    if (data.error || !data.ip) {
      throw new Error("Invalid response");
    }

    showResults(data);
    status.textContent = "Lookup complete.";
  } catch (error) {
    status.textContent =
      "Lookup failed. Check the IP address or try again.";
  } finally {
    locateBtn.disabled = false;
    searchBtn.disabled = false;
  }
}

// Only looks up the visitor's IP after their click
locateBtn.addEventListener("click", () => {
  lookup("https://ipapi.co/json/");
});

// Manual IP lookup
searchBtn.addEventListener("click", () => {
  const ip = $("manualIp").value.trim();

  if (!ip) {
    status.textContent = "Enter an IP address first.";
    return;
  }

  lookup(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
});

// Enter key support
$("manualIp").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchBtn.click();
  }
});

// Copy IP
copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("ip").textContent);
    status.textContent = "IP address copied.";
  } catch {
    status.textContent = "Clipboard unavailable in this browser.";
  }
});
