
const $ = (id) => document.getElementById(id);

const API = {
  ip: "https://ipapi.co",
  dns: "https://dns.google/resolve",
  security: "https://api.ippriv.com/api/security"
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function setLoading(element, message = "Checking...") {
  element.className = "results empty-state";
  element.textContent = message;
}

function showError(element, message) {
  element.className = "results empty-state";
  element.textContent = message;
}

function renderGrid(element, entries) {
  element.className = "results result-grid";
  element.innerHTML = entries.map(([label, value, status = ""]) => `
    <div class="result-item">
      <span class="result-label">${escapeHTML(label)}</span>
      <span class="result-value ${escapeHTML(status)}">${escapeHTML(value || "Not available")}</span>
    </div>
  `).join("");
}

function renderRows(element, rows) {
  element.className = "results";
  if (!rows.length) {
    showError(element, "No records found.");
    return;
  }

  element.innerHTML = rows.map(([label, value]) => `
    <div class="record-row">
      <strong>${escapeHTML(label)}</strong>
      <span>${escapeHTML(value)}</span>
    </div>
  `).join("");
}

async function getJSON(url) {
  const response = await fetch(url, {
    headers: { "Accept": "application/json" }
  });

  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }

  return response.json();
}

function validIPv4(value) {
  const parts = value.split(".");
  return parts.length === 4 && parts.every(part =>
    /^\d{1,3}$/.test(part) &&
    Number(part) >= 0 &&
    Number(part) <= 255
  );
}

function validIPv6(value) {
  return value.includes(":") &&
    /^[0-9a-fA-F:]+$/.test(value) &&
    value.length <= 45;
}

function validIP(value) {
  return validIPv4(value) || validIPv6(value);
}

function cleanDomain(value) {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

function validDomain(value) {
  if (!value || value.length > 253 || value.includes("://")) return false;
  const domain = cleanDomain(value);
  const labels = domain.split(".");
  return labels.length >= 2 && labels.every(label =>
    label.length >= 1 &&
    label.length <= 63 &&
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
      page.classList.toggle("active", page.id === `page-${button.dataset.page}`)
    );
  });
});

// Settings menu
$("menuButton").addEventListener("click", () => {
  $("settings").classList.toggle("open");
});

$("closeSettings").addEventListener("click", () => {
  $("settings").classList.remove("open");
});

document.addEventListener("click", event => {
  if (
    !$("settings").contains(event.target) &&
    !$("menuButton").contains(event.target)
  ) {
    $("settings").classList.remove("open");
  }
});

// Settings
function applySettings() {
  $("snowLayer").style.display = $("snowToggle").checked ? "block" : "none";
  $("lights").style.display = $("lightsToggle").checked ? "flex" : "none";
  document.body.classList.toggle("reduced-motion", $("motionToggle").checked);
}

["snowToggle", "lightsToggle", "motionToggle"].forEach(id => {
  $(id).addEventListener("change", applySettings);
});

applySettings();

// Christmas lights
for (let i = 0; i < 35; i++) {
  const bulb = document.createElement("span");
  bulb.className = "bulb";
  $("lights").appendChild(bulb);
}

// Snowfall
function createSnowflake() {
  if (!$("snowToggle").checked || $("motionToggle").checked) return;

  const flake = document.createElement("span");
  flake.className = "snowflake";
  flake.style.left = `${Math.random() * 100}%`;
  flake.style.opacity = `${0.25 + Math.random() * 0.65}`;
  flake.style.width = `${2 + Math.random() * 4}px`;
  flake.style.height = flake.style.width;
  flake.style.animationDuration = `${6 + Math.random() * 9}s`;

  $("snowLayer").appendChild(flake);
  setTimeout(() => flake.remove(), 16000);
}

setInterval(createSnowflake, 180);

// Public IP lookup
async function lookupIP(ip, output) {
  if (ip && !validIP(ip)) {
    showError(output, "Enter a valid IPv4 or IPv6 address.");
    return;
  }

  setLoading(output, "Looking up IP information...");

  try {
    const url = ip
      ? `${API.ip}/${encodeURIComponent(ip)}/json/`
      : `${API.ip}/json/`;

    const data = await getJSON(url);

    if (data.error) throw new Error(data.reason || "IP lookup failed.");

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

  } catch (error) {
    showError(output, error.message || "Unable to complete the IP lookup.");
  }
}

$("myIpButton").addEventListener("click", () => {
  lookupIP("", $("ipResults"));
});

$("lookupIpButton").addEventListener("click", () => {
  lookupIP($("ipInput").value.trim(), $("ipResults"));
});

$("ipInput").addEventListener("keydown", event => {
  if (event.key === "Enter") $("lookupIpButton").click();
});

// DNS record lookup
const dnsTypes = ["A", "AAAA", "MX", "TXT", "NS", "CNAME"];

async function lookupDNS(domain, output) {
  domain = cleanDomain(domain);

  if (!validDomain(domain)) {
    showError(output, "Enter a valid domain, such as example.com.");
    return;
  }

  setLoading(output, "Querying DNS records...");

  try {
    const results = await Promise.all(dnsTypes.map(async type => {
      try {
        const data = await getJSON(
          `${API.dns}?name=${encodeURIComponent(domain)}&type=${type}`
        );

        return {
          type,
          answers: (data.Answer || []).map(answer => answer.data)
        };
      } catch {
        return { type, answers: [] };
      }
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
  } catch (error) {
    showError(output, error.message || "DNS lookup failed.");
  }
}

$("dnsButton").addEventListener("click", () => {
  lookupDNS($("dnsInput").value, $("dnsResults"));
});

$("dnsInput").addEventListener("keydown", event => {
  if (event.key === "Enter") $("dnsButton").click();
});

// Reverse DNS / PTR lookup
function reverseIPv4(ip) {
  return ip.split(".").reverse().join(".") + ".in-addr.arpa";
}

function reverseIPv6(ip) {
  const expanded = expandIPv6(ip);
  if (!expanded) return null;

  return expanded
    .replace(/:/g, "")
    .split("")
    .reverse()
    .join(".") + ".ip6.arpa";
}

function expandIPv6(ip) {
  if (!validIPv6(ip)) return null;

  let halves = ip.split("::");
  if (halves.length > 2) return null;

  let left = halves[0] ? halves[0].split(":") : [];
  let right = halves.length === 2 && halves[1]
    ? halves[1].split(":")
    : [];

  let missing = 8 - left.length - right.length;

  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 1) return null;

  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8) return null;

  return groups.map(group => group.padStart(4, "0")).join(":");
}

async function lookupReverse(ip, output) {
  ip = ip.trim();

  if (!validIP(ip)) {
    showError(output, "Enter a valid IP address.");
    return;
  }

  setLoading(output, "Resolving reverse DNS...");

  try {
    const reverseName = validIPv4(ip)
      ? reverseIPv4(ip)
      : reverseIPv6(ip);

    if (!reverseName) throw new Error("Unable to parse this IP address.");

    const data = await getJSON(
      `${API.dns}?name=${encodeURIComponent(reverseName)}&type=PTR`
    );

    const answers = (data.Answer || []).map(item => item.data);

    if (!answers.length) {
      showError(output, "No PTR record was returned for this IP.");
      return;
    }

    renderRows(output, answers.map(answer => ["Hostname", answer]));
  } catch (error) {
    showError(output, error.message || "Reverse DNS lookup failed.");
  }
}

$("reverseButton").addEventListener("click", () => {
  lookupReverse($("reverseInput").value, $("reverseResults"));
});

$("reverseInput").addEventListener("keydown", event => {
  if (event.key === "Enter") $("reverseButton").click();
});

// Security indicators
async function lookupSecurity(ip, output) {
  ip = ip.trim();

  if (!validIP(ip)) {
    showError(output, "Enter a valid IP address.");
    return;
  }

  setLoading(output, "Checking available security indicators...");

  try {
    const data = await getJSON(
      `${API.security}/${encodeURIComponent(ip)}`
    );

    const source = data.data || data.result || data;
    const entries = [];

    function findValue(keys) {
      for (const key of keys) {
        if (source[key] !== undefined && source[key] !== null) {
          return source[key];
        }
        if (data[key] !== undefined && data[key] !== null) {
          return data[key];
        }
      }
      return "Not reported";
    }

    function displayFlag(value) {
      if (typeof value === "boolean") return value ? "Detected" : "Not detected";
      if (typeof value === "string") return value;
      if (typeof value === "number") return String(value);
      return "Not reported";
    }

    entries.push(
      ["IP address", findValue(["ip", "query"])],
      ["VPN", displayFlag(findValue(["vpn", "is_vpn"]))],
      ["Proxy", displayFlag(findValue(["proxy", "is_proxy"]))],
      ["Tor", displayFlag(findValue(["tor", "is_tor"]))],
      ["Hosting / Datacenter", displayFlag(findValue(["hosting", "is_hosting", "datacenter"]))],
      ["ASN", findValue(["asn", "as_number"])],
      ["Provider", findValue(["isp", "organization", "org"])]
    );

    renderGrid(output, entries);
  } catch (error) {
    showError(
      output,
      "The security provider did not return usable data. Its service may be unavailable or may require an API key."
    );
  }
}

$("securityButton").addEventListener("click", () => {
  lookupSecurity($("securityInput").value, $("securityResults"));
});

$("securityInput").addEventListener("keydown", event => {
  if (event.key === "Enter") $("securityButton").click();
});

// Domain resolution
async function resolveDomain(domain, output) {
  domain = cleanDomain(domain);

  if (!validDomain(domain)) {
    showError(output, "Enter a valid domain, such as example.com.");
    return;
  }

  setLoading(output, "Resolving domain...");

  try {
    const [a, aaaa] = await Promise.all([
      getJSON(`${API.dns}?name=${encodeURIComponent(domain)}&type=A`),
      getJSON(`${API.dns}?name=${encodeURIComponent(domain)}&type=AAAA`)
    ]);

    const ipv4 = (a.Answer || [])
      .filter(item => item.type === 1)
      .map(item => item.data);

    const ipv6 = (aaaa.Answer || [])
      .filter(item => item.type === 28)
      .map(item => item.data);

    const rows = [
      ["Domain", domain],
      ["IPv4 addresses", ipv4.join(", ") || "No A record returned"],
      ["IPv6 addresses", ipv6.join(", ") || "No AAAA record returned"]
    ];

    renderRows(output, rows);
  } catch (error) {
    showError(output, error.message || "Domain resolution failed.");
  }
}

$("domainButton").addEventListener("click", () => {
  resolveDomain($("domainInput").value, $("domainResults"));
});

$("domainInput").addEventListener("keydown", event => {
  if (event.key === "Enter") $("domainButton").click();
});
