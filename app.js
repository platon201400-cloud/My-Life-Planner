
"use strict";

const GOOGLE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyT5IrWxONsT8_b5eegtQJeP3EZFGszmlYHFE8oH5Yq0BO04WNN5D4blrKZ_h05ZnVK/exec";

const DAY_NAMES = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота"
];

const LESSON_TIMES = [
  ["09:00", "09:45"],
  ["10:05", "10:50"],
  ["11:10", "11:55"],
  ["12:15", "13:00"],
  ["13:20", "14:00"],
  ["14:15", "15:00"],
  ["15:05", "15:50"]
];

const WEEK_SCHEDULE = {
  1: [
    "География", "Украинский язык", "Геометрия",
    "Английский", "Информатика", "Физика",
    "Украинская литература"
  ],
  2: [
    "Английский", "Искусство", "Алгебра",
    "Физкультура", "Украинский язык", "География",
    "Биология"
  ],
  3: [
    "Украинский язык", "Химия", "Алгебра",
    "Физкультура", "Технологии", "Украинская литература"
  ],
  4: [
    "Алгебра", "Украинская литература", "Геометрия",
    "Биология", "Английский", "История Украины",
    "Гражданское образование"
  ],
  5: [
    "Физика", "Всемирная история", "Физкультура",
    "Английский", "Украинский язык", "ЗБТД"
  ]
};

const TUTORS = {
  0: [
    { name: "Репетитор по украинскому", start: "09:00", end: "10:00" }
  ],
  2: [
    { name: "Репетитор по математике", start: "19:00", end: "20:00" }
  ],
  3: [
    { name: "Репетитор по английскому", start: "18:20", end: "19:05" }
  ],
  6: [
    { name: "Репетитор по английскому", start: "10:00", end: "10:45" }
  ]
};

const TRAINING_TASKS = [
  "Разминка",
  "Механики",
  "Тренировка аима",
  "Редакты",
  "Практика 1 на 1",
  "Разбор ошибок"
];

let selectedDay = new Date().getDay();
let tournamentData = [];
const notifiedKeys = new Set();

function $(id) {
  return document.getElementById(id);
}

function minutes(time) {
  if (!time) return NaN;
  const parts = time.split(":").map(Number);
  return parts[0] * 60 + parts[1];
}

function nowMinutes() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

/* РАСПИСАНИЕ */

function getLessons(day) {
  return (WEEK_SCHEDULE[day] || []).map((name, i) => ({
    name,
    start: LESSON_TIMES[i][0],
    end: LESSON_TIMES[i][1],
    kind: "lesson"
  }));
}

function getEvents(day) {
  return [
    ...getLessons(day),
    ...(TUTORS[day] || []).map(t => ({
      ...t,
      kind: "tutor"
    }))
  ].sort((a, b) => minutes(a.start) - minutes(b.start));
}

function eventHTML(event) {
  const current = nowMinutes();
  const active =
    current >= minutes(event.start) &&
    current < minutes(event.end);

  return `
    <div class="schedule-item ${active ? "current" : ""}">
      <span>
        ${escapeHTML(event.name)}
        ${event.kind === "tutor"
          ? '<small class="event-tag">репетитор</small>'
          : ""}
      </span>
      <b>${event.start}–${event.end}</b>
    </div>
  `;
}

function renderHome() {
  const day = new Date().getDay();
  const events = getEvents(day);
  const current = nowMinutes();

  $("dayName").textContent = DAY_NAMES[day];

  $("homeSchedule").innerHTML =
    events.map(eventHTML).join("") ||
    '<p class="muted">Сегодня занятий нет.</p>';

  const next = events.find(e => minutes(e.end) > current);

  $("nextEvent").textContent = next
    ? `Следующее занятие: ${next.name}, ${next.start}`
    : "На сегодня занятия закончились.";

  if (day === 1 || day === 5) {
    $("nextEvent").textContent += " · Fortnite 16:00–18:00";
  }

  renderHomeTasks();
}

function renderWeek() {
  $("dayButtons").innerHTML = DAY_NAMES.map((name, day) => `
    <button
      type="button"
      class="${selectedDay === day ? "" : "secondary"}"
      data-day="${day}">
      ${name}
    </button>
  `).join("");

  let html = getEvents(selectedDay).map(eventHTML).join("");

  if (selectedDay === 1 || selectedDay === 5) {
    html += `
      <div class="schedule-item">
        <span>Fortnite — тренировка</span>
        <b>16:00–18:00</b>
      </div>
    `;
  }

  if (selectedDay === 6) {
    html += `
      <div class="schedule-item">
        <span>Разработка игр</span>
        <b>14:00–16:00</b>
      </div>
    `;
  }

  $("selectedSchedule").innerHTML =
    html || '<p class="muted">На этот день занятий нет.</p>';
}

/* FORTNITE TRAINING */

function taskState() {
  const today = new Date().toDateString();

  if (localStorage.getItem("plannerTaskDate") !== today) {
    localStorage.setItem("plannerTaskDate", today);
    localStorage.setItem("plannerTaskState", "{}");
  }

  try {
    return JSON.parse(
      localStorage.getItem("plannerTaskState") || "{}"
    );
  } catch {
    return {};
  }
}

function renderTaskList(target, limit = TRAINING_TASKS.length) {
  const state = taskState();

  $(target).innerHTML = TRAINING_TASKS.slice(0, limit)
    .map((task, i) => `
      <label class="task ${state[i] ? "done" : ""}">
        <input
          type="checkbox"
          data-task="${i}"
          ${state[i] ? "checked" : ""}>
        <span>${escapeHTML(task)}</span>
      </label>
    `).join("");
}

function renderTraining() {
  renderTaskList("trainingTasks");
}

function renderHomeTasks() {
  renderTaskList("homeTasks", 3);
}

/* ЧАСЫ */

function updateClock() {
  const d = new Date();

  $("clock").textContent =
    new Intl.DateTimeFormat("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(d);

  $("todayDate").textContent =
    new Intl.DateTimeFormat("ru-RU", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(d);
}

/* УВЕДОМЛЕНИЯ */

function sendReminder(key, title, body) {
  if (notifiedKeys.has(key)) return;

  notifiedKeys.add(key);

  if (
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    new Notification(title, { body });
  }
}

function checkReminders() {
  const d = new Date();
  const day = d.getDay();
  const current = nowMinutes();
  const today = d.toDateString();

  getEvents(day).forEach(event => {
    const lead = event.kind === "tutor" ? 20 : 3;

    if (current === minutes(event.start) - lead) {
      sendReminder(
        `${today}-${event.name}-${event.start}`,
        "Скоро занятие",
        `${event.name} начнётся через ${lead} минут.`
      );
    }
  });

  const departure = localStorage.getItem("plannerDeparture");

  if (
    day >= 1 &&
    day <= 6 &&
    departure &&
    current === minutes(departure) - 20
  ) {
    sendReminder(
      `${today}-departure`,
      "Пора собираться",
      "До выхода в школу осталось 20 минут."
    );
  }

  if (
    (day === 1 || day === 5) &&
    current === 950
  ) {
    sendReminder(
      `${today}-fortnite`,
      "Fortnite",
      "Через 10 минут начнётся тренировка."
    );
  }
}

/* ТУРНИРЫ FORTNITE */

function parseDate(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value === "number" ||
      (typeof value === "string" && /^\d{10,13}$/.test(value))) {
    const n = Number(value);
    const date = new Date(n < 1e12 ? n * 1000 : n);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getByPaths(object, paths) {
  for (const path of paths) {
    let value = object;

    for (const key of path.split(".")) {
      value = value && typeof value === "object"
        ? value[key]
        : undefined;
    }

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return null;
}

function extractTournamentArray(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];

  for (const key of ["tournaments", "events", "items", "results"]) {
    if (Array.isArray(data[key])) return data[key];
  }

  if (data.data) {
    const nested = extractTournamentArray(data.data);
    if (nested.length) return nested;
  }

  for (const value of Object.values(data)) {
    if (Array.isArray(value) &&
        value.some(item =>
          item && typeof item === "object" &&
          (item.eventWindows || item.displayData || item.eventId)
        )) {
      return value;
    }
  }

  return [];
}

function getTournamentWindows(tournament) {
  const windows = Array.isArray(tournament.eventWindows)
    ? tournament.eventWindows
    : [];

  return windows.map(window => ({
    tournament,
    start: parseDate(window.beginTime),
    end: parseDate(window.endTime)
  })).filter(item => item.start && item.end);
}

function getTournamentTitle(tournament) {
  const display = tournament.displayData || {};

  return display.longFormatTitle ||
    display.titleLine1 ||
    tournament.eventId ||
    "Fortnite Tournament";
}

function getTournamentImage(tournament) {
  const display = tournament.displayData || {};

  return display.playlistTileImage ||
    display.squarePosterImage ||
    display.tournamentViewBackgroundImage ||
    "";
}

function isRankedCup(tournament) {
  const text = [
    tournament.eventId,
    tournament.eventGroup,
    tournament.displayData?.titleLine1,
    tournament.displayData?.longFormatTitle
  ].join(" ").toLowerCase();

  return /ranked[\s_-]*cups?/i.test(text);
}

function isEU(tournament) {
  const regions = tournament.regions || [];

  if (Array.isArray(regions)) {
    return regions.some(region =>
      String(region).toUpperCase() === "EU"
    );
  }

  return String(regions).toUpperCase() === "EU";
}

function formatKyiv(date) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Kyiv",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

function countdownText(milliseconds) {
  if (milliseconds <= 0) return "0 минут";

  const total = Math.floor(milliseconds / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (days > 0) return `${days} д. ${hours} ч. ${mins} мин.`;
  return `${hours} ч. ${mins} мин. ${seconds} сек.`;
}

function renderTournaments() {
  const list = $("tournamentList");
  const status = $("tournamentStatus");

  list.innerHTML = "";

  const now = Date.now();

  const sorted = tournamentData
    .filter(item => item.end.getTime() > now)
    .sort((a, b) => a.start - b.start);

  if (!sorted.length) {
    status.textContent = "Будущих турниров пока нет.";
    return;
  }

  sorted.slice(0, 6).forEach(item => {
    const tournament = item.tournament;
    const card = document.createElement("article");
    card.className = "tournament-item";

    const image = getTournamentImage(tournament);

    if (image) {
      const img = document.createElement("img");
      img.className = "tournament-image";
      img.src = image;
      img.alt = getTournamentTitle(tournament);
      img.loading = "lazy";
      img.onerror = () => img.remove();
      card.appendChild(img);
    }

    const content = document.createElement("div");
    content.className = "tournament-content";

    const state = document.createElement("div");
    state.className = "tournament-status";

    const title = document.createElement("div");
    title.className = "tournament-title";
    title.textContent = getTournamentTitle(tournament);

    const times = document.createElement("div");
    times.className = "tournament-time";
    times.textContent =
      `Начало: ${formatKyiv(item.start)}\n` +
      `Конец: ${formatKyiv(item.end)}`;

    const countdown = document.createElement("div");
    countdown.className = "tournament-countdown";

    const update = () => {
      const current = Date.now();

      if (current >= item.start.getTime() &&
          current <= item.end.getTime()) {
        state.textContent = "● ТУРНИР ИДЁТ";
        countdown.textContent =
          "До окончания: " +
          countdownText(item.end.getTime() - current);
      } else {
        state.textContent = "● СКОРО";
        countdown.textContent =
          "До начала: " +
          countdownText(item.start.getTime() - current);
      }
    };

    update();

    content.append(state, title, times, countdown);
    card.appendChild(content);
    list.appendChild(card);
  });

  status.textContent =
    "EU · Обновлено: " +
    new Date().toLocaleTimeString("ru-RU");
}

function loadTournaments() {
  const status = $("tournamentStatus");
  status.textContent = "Загружаем турниры Fortnite...";

  const callbackName = "plannerTournamentCallback";
  const old = document.getElementById("tournamentJsonp");

  if (old) old.remove();
  delete window[callbackName];

  let finished = false;

  const script = document.createElement("script");
  script.id = "tournamentJsonp";

  const timeout = setTimeout(() => {
    if (finished) return;

    finished = true;
    delete window[callbackName];
    script.remove();

    status.textContent =
      "Не удалось получить ответ от Google Apps Script.";
  }, 20000);

  window[callbackName] = result => {
    if (finished) return;

    finished = true;
    clearTimeout(timeout);
    script.remove();
    delete window[callbackName];

    if (!result || result.success === false) {
      status.textContent =
        "Ошибка загрузки турниров: " +
        (result?.error || "неизвестная ошибка");
      return;
    }

    const tournaments = extractTournamentArray(result.data);

    if (!tournaments.length) {
      status.textContent =
        "Список турниров не найден в ответе Osirion.";
      return;
    }

    const windows = [];

    tournaments.forEach(tournament => {
      if (!isEU(tournament)) return;
      if (isRankedCup(tournament)) return;

      windows.push(...getTournamentWindows(tournament));
    });

    tournamentData = windows;
    renderTournaments();
  };

  script.onerror = () => {
    if (finished) return;

    finished = true;
    clearTimeout(timeout);
    delete window[callbackName];

    status.textContent = "Ошибка соединения с Google Apps Script.";
  };

  script.src =
    GOOGLE_SCRIPT_URL +
    "?callback=" + encodeURIComponent(callbackName) +
    "&_=" + Date.now();

  document.body.appendChild(script);
}

/* НАСТРОЙКИ */

function applyBackground(data) {
  document.body.style.backgroundImage =
    `linear-gradient(#10152266,#10152266),url("${data}")`;

  document.body.style.backgroundSize = "cover";
  document.body.style.backgroundAttachment = "fixed";
}

function restoreSettings() {
  const accent = localStorage.getItem("plannerAccent");

  if (accent) {
    document.documentElement.style.setProperty("--accent", accent);
    $("accent").value = accent;
  }

  const font = localStorage.getItem("plannerFont");

  if (font) {
    document.body.style.fontFamily = font;
    $("fontChoice").value = font;
  }

  const background = localStorage.getItem("plannerBackground");

  if (background) applyBackground(background);

  $("departure").value =
    localStorage.getItem("plannerDeparture") || "";
}

function setupPWA() {
  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" ||
       location.hostname === "localhost")) {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.error(error));
  }
}

/* КНОПКИ И СОБЫТИЯ */

document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");

  if (pageButton) {
    showPage(pageButton.dataset.page);
    return;
  }

  const dayButton = event.target.closest("[data-day]");

  if (dayButton) {
    selectedDay = Number(dayButton.dataset.day);
    renderWeek();
  }
});

function showPage(page) {
  document.querySelectorAll(".page").forEach(section => {
    section.classList.toggle("hidden", section.id !== page);
  });

  document.querySelectorAll(".nav-button").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  if (page === "schedule") renderWeek();
  if (page === "fortnite") renderTraining();
}

document.addEventListener("change", event => {
  if (event.target.matches("[data-task]")) {
    const state = taskState();
    state[event.target.dataset.task] = event.target.checked;

    localStorage.setItem("plannerTaskState", JSON.stringify(state));

    renderTraining();
    renderHomeTasks();
  }
});

$("refreshTournaments").addEventListener("click", loadTournaments);

$("resetTasks").addEventListener("click", () => {
  localStorage.setItem("plannerTaskState", "{}");
  renderTraining();
  renderHomeTasks();
});

$("saveDeparture").addEventListener("click", () => {
  const value = $("departure").value;

  if (!value) {
    alert("Укажи время выхода из дома.");
    return;
  }

  localStorage.setItem("plannerDeparture", value);
  $("notificationStatus").textContent = "Время выхода сохранено.";
});

$("enableNotifications").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    $("notificationStatus").textContent =
      "Браузер не поддерживает уведомления.";
    return;
  }

  const permission = await Notification.requestPermission();

  $("notificationStatus").textContent =
    permission === "granted"
      ? "Уведомления разрешены, пока приложение открыто."
      : "Разрешение не предоставлено.";
});

$("accent").addEventListener("input", event => {
  const color = event.target.value;

  document.documentElement.style.setProperty("--accent", color);
  localStorage.setItem("plannerAccent", color);
});

$("fontChoice").addEventListener("change", event => {
  document.body.style.fontFamily = event.target.value;
  localStorage.setItem("plannerFont", event.target.value);
});

$("removeBackground").addEventListener("click", () => {
  localStorage.removeItem("plannerBackground");
  document.body.style.backgroundImage = "";
});

$("backgroundFile").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (file.size > 3 * 1024 * 1024) {
    alert("Изображение должно быть меньше 3 МБ.");
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    try {
      localStorage.setItem("plannerBackground", reader.result);
      applyBackground(reader.result);
    } catch {
      alert("Не удалось сохранить изображение.");
    }
  };

  reader.readAsDataURL(file);
});

/* ЗАПУСК */

function init() {
  restoreSettings();
  renderHome();
  renderWeek();
  renderTraining();
  updateClock();
  setupPWA();

  setInterval(() => {
    updateClock();
    renderHome();
    checkReminders();
    renderTournaments();
  }, 1000);

  loadTournaments();

  setInterval(loadTournaments, 15 * 60 * 1000);
}

init();
