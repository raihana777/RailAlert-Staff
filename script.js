
/* =========================================
   RAILALERT FRONTEND
   Local browser simulation pending backend
========================================= */

const ALERT_STORAGE_KEY = "railalert_train_alerts";
const READ_STORAGE_KEY = "railalert_stationmaster_read_alerts";

/* =========================================
   LOGIN
========================================= */

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", function(event) {
        event.preventDefault();

        const role = document.getElementById("role").value;
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        if (!role || !email || !password) {
            alert("Please fill in all fields.");
            return;
        }

        if (role === "station-master") {
            window.location.href = "stationmaster.html";
        } else if (role === "gate-operator") {
            window.location.href = "gateoperator.html";
        } else {
            alert("Please select a valid staff role.");
        }
    });
}


/* =========================================
   STORAGE HELPERS
========================================= */

function getAlerts() {
    try {
        return JSON.parse(localStorage.getItem(ALERT_STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function saveAlerts(alerts) {
    localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(alerts));
}

function getReadAlertIds() {
    try {
        return JSON.parse(localStorage.getItem(READ_STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function markStationMasterAlertsAsRead() {
    const alerts = getAlerts();
    const readIds = getReadAlertIds();

    alerts.forEach(function(alert) {
        if (!readIds.includes(alert.id)) {
            readIds.push(alert.id);
        }
    });

    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(readIds));

    renderStationMasterAlerts();
}

function createId() {
    return "alert-" + Date.now() + "-" +
        Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(character) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[character];
    });
}

function formatDateTime(value) {
    if (!value) return "Not specified";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function formatTime(value) {
    if (!value) return "--";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit"
    });
}


/* =========================================
   DASHBOARD NAVIGATION
========================================= */

function showSection(sectionId) {

    document.querySelectorAll(".staff-section").forEach(function(section) {
        section.style.display = "none";
    });

    const selectedSection = document.getElementById(sectionId);

    if (selectedSection) {
        selectedSection.style.display = "block";
    }

    document.querySelectorAll(".staff-nav").forEach(function(link) {
        link.classList.remove("active");
    });

    const activeLink = document.querySelector(
        '.staff-nav[href="#' + sectionId + '"]'
    );

    if (activeLink) {
        activeLink.classList.add("active");
    }

    // Mark Station Master notifications as read
    if (
        sectionId === "alerts" &&
        document.getElementById("trainAlertForm")
    ) {
        markStationMasterAlertsAsRead();
    }

    window.scrollTo(0, 0);
}


/* =========================================
   INITIALIZE DASHBOARD
========================================= */

if (document.querySelector(".staff-layout")) {

    showSection("dashboard");

    document.querySelectorAll(".staff-nav").forEach(function(link) {

        link.addEventListener("click", function(event) {
            event.preventDefault();

            const sectionId = this.getAttribute("href").substring(1);

            showSection(sectionId);
        });

    });

    const dateElement = document.getElementById("todayDate");

    if (dateElement) {
        dateElement.textContent = new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }
}


/* =========================================
   STATION MASTER: SEND ALERT
========================================= */

const trainAlertForm = document.getElementById("trainAlertForm");

if (trainAlertForm) {

    trainAlertForm.addEventListener("submit", function(event) {
        event.preventDefault();

        const trainNumber = document.getElementById("trainNumber").value.trim();
        const trainName = document.getElementById("trainName").value.trim();
        const crossing = document.getElementById("crossingName").value.trim();
        const operator = document.getElementById("gateOperator").value.trim();
        const arrivalTime = document.getElementById("arrivalTime").value;
        const instructions = document.getElementById("alertMessageInput").value.trim();

        if (!trainNumber || !trainName || !crossing || !operator || !arrivalTime) {
            alert("Please complete all required alert details.");
            return;
        }

        const alertRecord = {
            id: createId(),
            trainNumber,
            trainName,
            crossing,
            operator,
            arrivalTime,
            instructions,
            sentAt: new Date().toISOString(),
            deliveredAt: new Date().toISOString(),
            acknowledgedAt: null,
            readiness: "Awaiting update",
            issue: "",
            status: "Delivered"
        };

        const alerts = getAlerts();

        alerts.unshift(alertRecord);

        saveAlerts(alerts);

        trainAlertForm.reset();

        const message = document.getElementById("alertMessage");

        if (message) {
            message.textContent =
                "Alert saved in this browser's frontend simulation.";
        }

        renderAllAlerts();
    });

}


/* =========================================
   GATE OPERATOR: SOUND
========================================= */

let soundEnabled = false;
let audioContext = null;

let knownAlertIds = new Set(
    getAlerts().map(alert => alert.id)
);

function enableAlertSound() {

    const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
        alert("Audio is not supported by this browser.");
        return;
    }

    audioContext = audioContext || new AudioContextClass();

    if (audioContext.state === "suspended") {
        audioContext.resume();
    }

    soundEnabled = true;

    const button = document.getElementById("enableSoundBtn");

    if (button) {
        button.textContent = "🔔 Alert Sound Enabled";
    }

    playNotificationSound();
}

function playNotificationSound() {

    if (!soundEnabled || !audioContext) return;

    [0, 0.25, 0.5].forEach(function(delay) {

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.value = 880;

        gain.gain.setValueAtTime(
            0.0001,
            audioContext.currentTime + delay
        );

        gain.gain.exponentialRampToValueAtTime(
            0.18,
            audioContext.currentTime + delay + 0.03
        );

        gain.gain.exponentialRampToValueAtTime(
            0.0001,
            audioContext.currentTime + delay + 0.18
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start(audioContext.currentTime + delay);
        oscillator.stop(audioContext.currentTime + delay + 0.2);

    });
}

const enableSoundButton = document.getElementById("enableSoundBtn");

if (enableSoundButton) {
    enableSoundButton.addEventListener("click", enableAlertSound);
}


/* =========================================
   GATE OPERATOR: ACKNOWLEDGE
========================================= */

function acknowledgeAlert(alertId) {

    const alerts = getAlerts();

    const alertRecord = alerts.find(alert => alert.id === alertId);

    if (!alertRecord) return;

    if (alertRecord.acknowledgedAt) {
        alert("This alert has already been acknowledged.");
        return;
    }

    alertRecord.acknowledgedAt = new Date().toISOString();
    alertRecord.status = "Acknowledged";

    saveAlerts(alerts);

    renderAllAlerts();
}


/* =========================================
   GATE OPERATOR: READINESS UPDATE
========================================= */

function updateReadiness(alertId, readiness) {

    const alerts = getAlerts();

    const alertRecord = alerts.find(alert => alert.id === alertId);

    if (!alertRecord) return;

    if (readiness === "Issue reported") {

        const issue = prompt("Describe the issue you are reporting:");

        if (issue === null) return;

        alertRecord.issue = issue.trim();
    }

    alertRecord.readiness = readiness;

    saveAlerts(alerts);

    renderAllAlerts();
}


/* =========================================
   ALERT CARD RENDERING
========================================= */

function getStatusClass(status) {

    if (status === "Acknowledged") return "success";

    if (status === "Delivered") return "warning";

    return "info";
}


/* =========================================
   STATION MASTER ALERTS
========================================= */

function renderStationMasterAlerts() {

    const alerts = getAlerts();

    const list = document.getElementById("smAlertList");
    const recent = document.getElementById("smRecentAlerts");

    const activeCount = document.getElementById("smAlertCount");

    if (activeCount) {
        activeCount.textContent = alerts.length;
    }

    // Count unread notifications separately from acknowledgement
    const readIds = getReadAlertIds();

    const unreadCount = alerts.filter(function(alert) {
        return !readIds.includes(alert.id);
    }).length;

    const unreadElement = document.getElementById("smUnreadCount");
    const bellCount = document.getElementById("smBellCount");

    if (unreadElement) {
        unreadElement.textContent = unreadCount;
    }

    if (bellCount) {
        bellCount.textContent = unreadCount;
    }

    if (!list && !recent) return;

    const cards = alerts.map(function(alert) {

        return `
        <article class="alert-card">

            <div class="alert-card-header">
                <div>
                    <h3>Train ${escapeHTML(alert.trainNumber)} – ${escapeHTML(alert.trainName)}</h3>
                    <p>${escapeHTML(alert.crossing)}</p>
                </div>

                <span class="alert-status ${getStatusClass(alert.status)}">
                    ${escapeHTML(alert.status)}
                </span>
            </div>

            <div class="alert-details">
                <p><strong>Assigned operator:</strong> ${escapeHTML(alert.operator)}</p>

                <p><strong>Expected arrival:</strong>
                    ${formatDateTime(alert.arrivalTime)}
                </p>

                <p><strong>Sent:</strong>
                    ${formatDateTime(alert.sentAt)}
                </p>

                <p><strong>Acknowledged:</strong>
                    ${formatDateTime(alert.acknowledgedAt)}
                </p>

                <p><strong>Readiness update:</strong>
                    ${escapeHTML(alert.readiness)}
                </p>

                ${alert.issue
                    ? `<p><strong>Reported issue:</strong> ${escapeHTML(alert.issue)}</p>`
                    : ""
                }

            </div>

        </article>`;
    }).join("");

    if (list) {
        list.innerHTML = cards ||
            '<div class="empty-state">No notifications available yet.</div>';
    }

    if (recent) {
        recent.innerHTML = cards
            ? cards.slice(0, 1)
            : "No alerts available yet.";
    }
}


/* =========================================
   GATE OPERATOR ALERTS
========================================= */

function renderGateOperatorAlerts() {

    const alerts = getAlerts();

    const list = document.getElementById("goAlertList");
    const recent = document.getElementById("goRecentAlerts");

    const unread = alerts.filter(alert => !alert.acknowledgedAt).length;

    const unreadElement = document.getElementById("goUnreadCount");
    const bellCount = document.getElementById("goBellCount");
    const alertCount = document.getElementById("goAlertCount");
    const activityCount = document.getElementById("goActivityCount");

    if (unreadElement) unreadElement.textContent = unread;
    if (bellCount) bellCount.textContent = unread;
    if (alertCount) alertCount.textContent = alerts.length;
    if (activityCount) activityCount.textContent = alerts.length;

    if (!list && !recent) return;

    const cards = alerts.map(function(alert) {

        const acknowledgementButton = alert.acknowledgedAt

            ? `<p class="acknowledged-message">
                ✓ Acknowledged at ${formatDateTime(alert.acknowledgedAt)}
               </p>`

            : `<button class="acknowledge-btn"
                onclick="acknowledgeAlert('${alert.id}')">
                ✓ Acknowledge Alert
               </button>`;

        return `
        <article class="alert-card incoming-alert">

            <div class="alert-card-header">
                <div>
                    <h3>🚆 Train ${escapeHTML(alert.trainNumber)} – ${escapeHTML(alert.trainName)}</h3>
                    <p>${escapeHTML(alert.crossing)}</p>
                </div>

                <span class="alert-status ${getStatusClass(alert.status)}">
                    ${escapeHTML(alert.status)}
                </span>
            </div>

            <div class="alert-details">

                <p><strong>Expected arrival:</strong>
                    ${formatDateTime(alert.arrivalTime)}
                </p>

                <p><strong>Alert received:</strong>
                    ${formatDateTime(alert.deliveredAt)}
                </p>

                <p><strong>Instructions:</strong>
                    ${escapeHTML(alert.instructions || "No additional instructions")}
                </p>

            </div>

            ${acknowledgementButton}

            <div class="readiness-actions">

                <button class="ready-btn"
                    onclick="updateReadiness('${alert.id}', 'Ready reported')">
                    ✓ Report Ready
                </button>

                <button class="issue-btn"
                    onclick="updateReadiness('${alert.id}', 'Issue reported')">
                    ⚠ Report Issue
                </button>

            </div>

            ${alert.issue
                ? `<p class="reported-issue">
                    <strong>Issue:</strong> ${escapeHTML(alert.issue)}
                   </p>`
                : ""
            }

            <p class="readiness-label">
                Readiness: ${escapeHTML(alert.readiness)}
            </p>

        </article>`;
    }).join("");

    if (list) {
        list.innerHTML = cards ||
            '<div class="empty-state">No train alerts available yet.</div>';
    }

    if (recent) {
        recent.innerHTML = cards
            ? cards.slice(0, 1)
            : "No train alerts available yet.";
    }
}


/* =========================================
   OPERATION HISTORY
========================================= */

function renderHistory() {

    const alerts = getAlerts();

    const stationHistory = document.getElementById("smHistoryList");
    const gateHistory = document.getElementById("goHistoryList");

    const cards = alerts.map(function(alert) {

        return `
        <article class="alert-card">

            <h3>Train ${escapeHTML(alert.trainNumber)} – ${escapeHTML(alert.trainName)}</h3>

            <p><strong>Crossing:</strong> ${escapeHTML(alert.crossing)}</p>

            <p><strong>Sent:</strong>
                ${formatDateTime(alert.sentAt)}
            </p>

            <p><strong>Acknowledged:</strong>
                ${formatDateTime(alert.acknowledgedAt)}
            </p>

            <p><strong>Status:</strong>
                ${escapeHTML(alert.status)}
            </p>

            <p><strong>Readiness:</strong>
                ${escapeHTML(alert.readiness)}
            </p>

        </article>`;
    }).join("");

    if (stationHistory) {
        stationHistory.innerHTML = cards ||
            '<div class="empty-state">No operation history available yet.</div>';
    }

    if (gateHistory) {
        gateHistory.innerHTML = cards ||
            '<div class="empty-state">No operation history available yet.</div>';
    }
}


/* =========================================
   RENDER ALL ALERTS
========================================= */

function renderAllAlerts() {

    renderStationMasterAlerts();

    renderGateOperatorAlerts();

    renderHistory();
}


/* =========================================
   DETECT NEW ALERTS
========================================= */

function checkForNewAlerts() {

    const alerts = getAlerts();

    const currentIds = new Set(
        alerts.map(alert => alert.id)
    );

    alerts.forEach(function(alert) {

        if (
            !knownAlertIds.has(alert.id) &&
            document.getElementById("goAlertList")
        ) {

            if (soundEnabled) {
                playNotificationSound();
            }

            if (
                "Notification" in window &&
                Notification.permission === "granted"
            ) {

                new Notification("RailAlert: Incoming Train Alert", {
                    body: `Train ${alert.trainNumber} at ${alert.crossing}`
                });

            }
        }

    });

    knownAlertIds = currentIds;

    renderAllAlerts();
}


/* =========================================
   NOTIFICATION PERMISSION
========================================= */

if (
    "Notification" in window &&
    document.getElementById("enableSoundBtn")
) {

    document.getElementById("enableSoundBtn").addEventListener(
        "click",
        function() {

            if (Notification.permission === "default") {
                Notification.requestPermission();
            }

        }
    );
}


/* =========================================
   SIGN OUT
========================================= */

function logout() {

    window.location.href = "index.html";

}


/* =========================================
   INITIAL RENDER AND LOCAL TESTING
========================================= */

renderAllAlerts();

if (document.querySelector(".staff-layout")) {

    window.addEventListener("storage", function(event) {

        if (
            event.key === ALERT_STORAGE_KEY ||
            event.key === READ_STORAGE_KEY
        ) {
            checkForNewAlerts();
        }

    });

    window.addEventListener("focus", checkForNewAlerts);

    setInterval(checkForNewAlerts, 1500);

}
