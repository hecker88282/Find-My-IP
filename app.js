
const $ = id => document.getElementById(id);

const locateBtn = $("locateBtn");
const searchBtn = $("searchBtn");
const copyBtn = $("copyBtn");
const status = $("status");

// Settings menu
$("menuBtn").addEventListener("click", () => {
  $("settings").classList.toggle("hidden");
});

// Settings toggles
$("snowToggle").addEventListener("change", event => {
  $("snow").style.display = event.target.checked ? "block" : "none";
});

$("lightsToggle").addEventListener("change", event => {
  $("lights").style.display = event.target.checked ? "flex" : "none";
});

$("motionToggle").addEventListener("change", event => {
  document.body.classList.toggle("reduce-motion", event.target.checked);
});

// Snowfall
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

// Check whether the displayed IP is associated with a VPN/proxy
async function checkVPN(ip) {
  try {
    const url =
      `https://proxycheck.io/v2/${encodeURIComponent(ip)}?vpn=1&asn=1`;

    const response = await fetch(url);

    if (!response.ok) throw new Error("Detection unavailable");

    const data = await response.json();
    const info = data[ip];

    if (!info) return "Unable to determine";

    if (info.type === "VPN") return "VPN detected";
    if (info.proxy === "yes") return "Proxy detected";
    if (info.proxy === "no") return "No VPN / proxy detected";

    return "Unable to determine";
  } catch {
    return "Unable to determine";
  }
}

// Display results
function showResults(data, vpnStatus) {
  $("ip").textContent = data.ip || "Unavailable";

  const fields = [
    ["Country", data.country_name],
    ["Region", data.region],
    ["City", data.city],
    ["Postal code", data.postal],
    ["Timezone", data.timezone],
    ["ISP", data.org],
    ["Network", data.asn],
    ["IP version", data.version],
    ["VPN / Proxy status", vpnStatus]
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

// Perform lookup only after user action
async function lookup(url) {
  status.textContent = "Looking up public IP...";

  locateBtn.disabled = true;
  searchBtn.disabled = true;

  try {
    const response = await fetch(url);

    if (!response.ok) throw new Error("IP lookup failed");

    const data = await response.json();

    if (!data.ip || data.error) {
      throw new Error("Invalid IP response");
    }

    status.textContent = "Checking VPN / proxy status...";

    const vpnStatus = await checkVPN(data.ip);

    showResults(data, vpnStatus);

    status.textContent = "Lookup complete.";
  } catch (error) {
    status.textContent =
      "Lookup failed. Please try again.";
  } finally {
    locateBtn.disabled = false;
    searchBtn.disabled = false;
  }
}

// Visitor's public IP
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

  lookup(
    `https://ipapi.co/${encodeURIComponent(ip)}/json/`
  );
});

// Enter key support
$("manualIp").addEventListener("keydown", event => {
  if (event.key === "Enter") searchBtn.click();
});

// Copy IP
copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("ip").textContent);
    status.textContent = "IP address copied.";
  } catch {
    status.textContent = "Clipboard unavailable.";
  }
});
