
const $ = id => document.getElementById(id);

const API = {
  ip: "https://ipapi.co",
  dns: "https://dns.google/resolve",
  security: "https://api.ippriv.com/api/security"
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function loading(element, message = "Checking...") {
  element.className = "results empty-state";
  element.textContent = message;
}

function error(element, message) {
  element.className = "results empty-state";
  element.textContent = message;
}

async function getJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

function renderGrid(element, entries) {
  element.className = "results result-grid";
  element.innerHTML = entries.map(([label, value]) => `
    <div class="result-item">
      <span class="result-label">${escapeHTML(label)}</span>
      <span class="result-value">${escapeHTML(value || "Not available")}</span>
    </div>
  `).join("");
}

function renderRows(element, rows) {
  if (!rows.length) {
    error(element, "No records found.");
    return;
  }

  element.className = "results";
  element.innerHTML = rows.map(([label, value]) => `
    <div class="record-row">
      <strong>${escapeHTML(label)}</strong>
      <span>${escapeHTML(value)}</span>
    </div>
  `).join("");
}

function validIP(ip) {
  const ipv4 = ip.split(".");
  if (ipv4.length === 4 && ipv4.every(part =>
    /^\d{1,3}$/.test(part) && Number(part) <= 255
  )) return true;

  return ip.includes(":") &&
    /^[0-9a-fA-F:]+$/.test(ip) &&
    ip.length <= 45;
}

function validDomain(value) {
  const domain = value.trim().toLowerCase().replace(/\.$/, "");
  if (!domain || domain.length > 253 || domain.includes("://")) return false;

  const labels = domain.split(".");
  return labels.length >= 2 && labels.every(label =>
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
  );
}

// Navigation
document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item =>
      item.classList.toggle("active", item === button)
    );

    document.querySelectorAll(".page").forEach(page =>
      page.classList.toggle("active", page.id === "page-" + button.dataset.page)
    );
  });
});

// Settings
$("menuButton").onclick = () => $("settings").classList.toggle("open");
$("closeSettings").onclick = () => $("settings").classList.remove("open");

document.addEventListener("click", event => {
  if (!$("settings").contains(event.target) && !$("menuButton").contains(event.target)) {
    $("settings").classList.remove("open");
  }
});

// Christmas lights
for (let i = 0; i < 35; i++) {
  const bulb = document.createElement("span");
  bulb.className = "bulb";
  $("lights").appendChild(bulb);
}

// Snowfall - limited to 45 flakes
let snowInterval = null;

function createSnowflake() {
  if (!$("snowToggle").checked || $("motionToggle").checked) return;
  if ($("snowLayer").children.length >= 45) return;

  const flake = document.createElement("span");
  flake.className = "snowflake";

  const size = 2 + Math.random() * 3;
  flake.style.left = Math.random() * 100 + "%";
  flake.style.width = size + "px";
  flake.style.height = size + "px";
  flake.style.opacity = .3 + Math.random() * .6;
  flake.style.animationDuration = (7 + Math.random() * 7) + "s";

  $("snowLayer").appendChild(flake);
  setTimeout(() => flake.remove(), 15000);
}

function updateEffects() {
  $("snowLayer").style.display = $("snowToggle").checked ? "block" : "none";
  $("lights").style.display = $("lightsToggle").checked ? "flex" : "none";

  document.body.classList.toggle("reduced-motion", $("motionToggle").checked);

  clearInterval(snowInterval);
  snowInterval = null;

  if ($("snowToggle").checked && !$("motionToggle").checked) {
    snowInterval = setInterval(createSnowflake, 350);
  }

  if (!$("lightsToggle").checked) {
    $("lights").style.display = "none";
  }
}

["snowToggle", "lightsToggle", "motionToggle"].forEach(id => {
  $(id).addEventListener("change", updateEffects);
});

updateEffects();

// IP lookup
async function lookupIP(ip, output) {
  if (ip && !validIP(ip)) {
    error(output, "Enter a valid IP address.");
    return;
  }

  loading(output, "Looking up IP information...");

  try {
    const url = ip
      ? `${API.ip}/${encodeURIComponent(ip)}/json/`
      : `${API.ip}/json/`;

    const data = await getJSON(url);

    if (data.error) throw new Error(data.reason || "Lookup failed.");

    renderGrid(output, [
      ["Public IP", data.ip],
      ["IP version", data.version],
      ["Country", data.country_name || data.country],
      ["Region", data.region],
      ["City", data.city],
      ["Postal code", data.postal],
      ["Timezone", data.timezone],
      ["ISP / Organization", data.org],
      ["ASN", data.asn],
      ["Network", data.network],
      ["Latitude", data.latitude],
      ["Longitude", data.longitude]
    ]);
  } catch (e) {
    error(output, e.message || "IP lookup failed.");
  }
}

$("myIpButton").onclick = () => lookupIP("", $("ipResults"));
$("lookupIpButton").onclick = () => lookupIP($("ipInput").value.trim(), $("ipResults"));

$("ipInput").onkeydown = e => {
  if (e.key === "Enter") $("lookupIpButton").click();
};

// DNS checker
const dnsTypes = ["A", "AAAA", "MX", "TXT", "NS", "CNAME"];

async function lookupDNS(domain, output) {
  domain = domain.trim().toLowerCase().replace(/\.$/, "");

  if (!validDomain(domain)) {
    error(output, "Enter a valid domain.");
    return;
  }

  loading(output, "Checking DNS records...");

  try {
    const results = await Promise.all(dnsTypes.map(async type => {
      const data = await getJSON(
        `${API.dns}?name=${encodeURIComponent(domain)}&type=${type}`
      );

      return {
        type,
        answers: (data.Answer || []).map(item => item.data)
      };
    }));

    const rows = [];

    results.forEach(result => {
      if (result.answers.length) {
        result.answers.forEach(answer => rows.push([result.type, answer]));
      } else {
        rows.push([result.type, "No record returned"]);
      }
    });

    renderRows(output, rows);
  } catch (e) {
    error(output, "Unable to complete DNS lookup.");
  }
}

$("dnsButton").onclick = () => lookupDNS($("dnsInput").value, $("dnsResults"));
$("dnsInput").onkeydown = e => {
  if (e.key === "Enter") $("dnsButton").click();
};

// Reverse DNS
function reverseIPv4(ip) {
  return ip.split(".").reverse().join(".") + ".in-addr.arpa";
}

async function reverseDNS(ip, output) {
  ip = ip.trim();

  if (!validIP(ip) || ip.includes(":")) {
    error(output, "Reverse lookup currently supports IPv4 addresses only.");
    return;
  }

  loading(output, "Resolving hostname...");

  try {
    const name = reverseIPv4(ip);
    const data = await getJSON(
      `${API.dns}?name=${encodeURIComponent(name)}&type=PTR`
    );

    const answers = (data.Answer || []).map(item => item.data);

    if (!answers.length) {
      error(output, "No reverse DNS record found.");
      return;
    }

    renderRows(output, answers.map(answer => ["Hostname", answer]));
  } catch {
    error(output, "Reverse DNS lookup failed.");
  }
}

$("reverseButton").onclick = () =>
  reverseDNS($("reverseInput").value, $("reverseResults"));

$("reverseInput").onkeydown = e => {
  if (e.key === "Enter") $("reverseButton").click();
};

// Security checker
async function securityCheck(ip, output) {
  ip = ip.trim();

  if (!validIP(ip)) {
    error(output, "Enter a valid IP address.");
    return;
  }

  loading(output, "Checking security indicators...");

  try {
    const data = await getJSON(
      `${API.security}/${encodeURIComponent(ip)}`
    );

    const source = data.data || data.result || data;

    const get = (...keys) => {
      for (const key of keys) {
        if (source[key] !== undefined && source[key] !== null) {
          return source[key];
        }
      }
      return "Not reported";
    };

    renderGrid(output, [
      ["IP address", get("ip", "query")],
      ["VPN", get("vpn", "is_vpn")],
      ["Proxy", get("proxy", "is_proxy")],
      ["Tor", get("tor", "is_tor")],
      ["Hosting", get("hosting", "is_hosting", "datacenter")],
      ["ASN", get("asn", "as_number")],
      ["Organization", get("isp", "organization", "org")]
    ]);
  } catch {
    error(output, "Security service unavailable or API request unsuccessful.");
  }
}

$("securityButton").onclick = () =>
  securityCheck($("securityInput").value, $("securityResults"));

$("securityInput").onkeydown = e => {
  if (e.key === "Enter") $("securityButton").click();
};

// Domain lookup
async function domainLookup(domain, output) {
  domain = domain.trim().toLowerCase().replace(/\.$/, "");

  if (!validDomain(domain)) {
    error(output, "Enter a valid domain.");
    return;
  }

  loading(output, "Resolving domain...");

  try {
    const [a, aaaa] = await Promise.all([
      getJSON(`${API.dns}?name=${encodeURIComponent(domain)}&type=A`),
      getJSON(`${API.dns}?name=${encodeURIComponent(domain)}&type=AAAA`)
    ]);

    const ipv4 = (a.Answer || []).map(item => item.data).join(", ");
    const ipv6 = (aaaa.Answer || []).map(item => item.data).join(", ");

    renderRows(output, [
      ["Domain", domain],
      ["IPv4", ipv4 || "No A record"],
      ["IPv6", ipv6 || "No AAAA record"]
    ]);
  } catch {
    error(output, "Domain lookup failed.");
  }
}

$("domainButton").onclick = () =>
  domainLookup($("domainInput").value, $("domainResults"));

$("domainInput").onkeydown = e => {
  if (e.key === "Enter") $("domainButton").click();
};
