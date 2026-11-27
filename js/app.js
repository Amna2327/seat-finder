const STALE_MINUTES = 30;
let labs = [];

let csrfToken = "";

async function loadCsrfToken() {
  const response = await fetch("api/csrf.php");
  const data = await response.json();
  csrfToken = data.token;
}

async function loadLabs() {
  await loadCsrfToken();
  const response = await fetch("api/labs.php");
  labs = await response.json();
  populateLabSelect();
  syncOccupiedMax();
  renderLabs();
}

// Returns true if the lab's last update is older than STALE_MINUTES
function isStale(lab) {
  const ageMs = Date.now() - new Date(lab.updatedAt).getTime();
  return ageMs > STALE_MINUTES * 60 * 1000;
}

// Accessible seats that are free: can't exceed the total free seats in the lab
function accessibleFree(lab) {
  return Math.min(lab.accessible_seats, lab.capacity - lab.occupied);
}

// Reads the checkboxes and returns a new array of labs that pass every checked filter
function filterLabs() {
  const wantAccessible = document.getElementById("filter-accessible").checked;
  const wantGpu = document.getElementById("filter-gpu").checked;
  const wantPrinter = document.getElementById("filter-printer").checked;
  const freshOnly = document.getElementById("filter-fresh").checked;

  // Copy the array so the original labs data is never changed
  let result = [...labs];

  if (wantAccessible) {
    result = result.filter(lab => accessibleFree(lab) > 0);
  }
  if (wantGpu) {
    result = result.filter(lab => lab.equipment.includes("GPU"));
  }
  if (wantPrinter) {
    result = result.filter(lab => lab.equipment.includes("Printer"));
  }
  if (freshOnly) {
    result = result.filter(lab => !isStale(lab));
  }

  return result;
}

// Draws the lab cards, the summary, and the empty message based on current filters
function renderLabs() {
  const list = document.getElementById("lab-list");
  const summary = document.getElementById("summary");
  const emptyMsg = document.getElementById("empty-message");
  const shown = filterLabs();

  list.innerHTML = "";
  emptyMsg.hidden = shown.length > 0;

  let totalFree = 0;
  shown.forEach(lab => {
    const free = lab.capacity - lab.occupied;
    totalFree += free;

    const card = document.createElement("article");
    card.className = "lab-card";

    const title = document.createElement("h3");
    title.textContent = lab.name;
    card.appendChild(title);

    const details = [
      lab.building,
      `${free} of ${lab.capacity} seats free`,
      `Accessible seats free: ${accessibleFree(lab)} of ${lab.accessible_seats}`,
      `Equipment: ${lab.equipment.length ? lab.equipment.join(", ") : "None"}`
    ];
    details.forEach(text => {
      const p = document.createElement("p");
      p.textContent = text;
      card.appendChild(p);
    });

    if (isStale(lab)) {
      const stale = document.createElement("p");
      stale.className = "stale";
      stale.textContent = "Stale data";
      card.appendChild(stale);
    }

    if (lab.is_mine) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "delete-btn";
      button.dataset.id = lab.id;
      button.textContent = `Delete ${lab.name}`;
      card.appendChild(button);
    }

    list.appendChild(card);
  });

  summary.textContent = `${shown.length} labs shown, ${totalFree} free seats in total.`;
}

// Re-render whenever any filter checkbox changes
document.querySelectorAll('.filters input[type="checkbox"]').forEach(box => {
  box.addEventListener("change", renderLabs);
});

// Draw the labs on first load
renderLabs();

// Fill the lab dropdown from the labs array
function populateLabSelect() {
  const select = document.getElementById("lab-select");
  select.innerHTML = "";
  labs.forEach(lab => {
    const option = document.createElement("option");
    option.value = lab.id;
    option.textContent = lab.name;
    select.appendChild(option);
  });
}

// Returns an error message, or an empty string if the value is valid
function validateOccupied(value, lab) {
  if (value.trim() === "") return "Enter the number of occupied seats.";
  const num = Number(value);
  if (!Number.isInteger(num)) return "Enter a whole number.";
  if (num < 0) return "Occupied seats can't be negative.";
  if (num > lab.capacity) return `This lab only has ${lab.capacity} seats.`;
  return "";
}

// Handle the occupancy report form
document.getElementById("report-form").addEventListener("submit", async event => {
  event.preventDefault();
  const select = document.getElementById("lab-select");
  const input = document.getElementById("occupied");
  const error = document.getElementById("occupied-error");

  const message = validateOccupied(input.value, labs.find(l => l.id === Number(select.value)));
  error.textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
  if (message) {
    input.focus();
    return;
  }

  const body = new FormData();
  body.append("lab_id", select.value);
  body.append("occupied", input.value);
  body.append("csrf_token", csrfToken);

  const response = await fetch("api/update_occupancy.php", { method: "POST", body });
  const result = await response.json();

  if (!response.ok) {
    error.textContent = result.error;
    input.focus();
    return;
  }

  input.value = "";
  await loadLabs();
});


document.getElementById("create-form").addEventListener("submit", async event => {
  event.preventDefault();

  const form = event.target;
  const error = document.getElementById("create-error");
  error.textContent = "";

  const body = new FormData(form);
  body.append("csrf_token", csrfToken);
  const response = await fetch("api/create_lab.php", { method: "POST", body });
  const result = await response.json();

  if (!response.ok) {
    error.textContent = result.error;
    return;
  }

  form.reset();
  document.getElementById("new-accessible").value = "0";
  await loadLabs();
});

document.getElementById("lab-list").addEventListener("click", async event => {
  const button = event.target.closest(".delete-btn");
  if (!button) return;

  if (!confirm("Delete this lab? This cannot be undone.")) return;

  const body = new FormData();
  body.append("csrf_token", csrfToken);
  body.append("lab_id", button.dataset.id);

  const response = await fetch("api/delete_lab.php", { method: "POST", body });
  const result = await response.json();

  if (!response.ok) {
    alert(result.error);
    return;
  }
  await loadLabs();
});

const freshBox = document.getElementById("filter-fresh");

// Restore the saved choice, if there is one
const savedFresh = localStorage.getItem("filterFresh");
if (savedFresh !== null) {
  freshBox.checked = savedFresh === "true";
}

// Save the choice whenever it changes
freshBox.addEventListener("change", () => {
  localStorage.setItem("filterFresh", freshBox.checked);
});

// Keep the number box's max in sync with the selected lab's capacity
function syncOccupiedMax() {
  const lab = labs.find(l => l.id === Number(document.getElementById("lab-select").value));
  document.getElementById("occupied").max = lab.capacity;
}

document.getElementById("lab-select").addEventListener("change", syncOccupiedMax);
loadLabs()