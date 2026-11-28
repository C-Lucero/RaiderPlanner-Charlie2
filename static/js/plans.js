const PLAN_COLOR_PALETTE = ["#CC0000", "#003366", "#006633", "#660066", "#D97706", "#4B5563"];

document.addEventListener("DOMContentLoaded", () => {
    initializeDefaultPlans();
    renderPlansGrid();
});

// Structural schema for storage: { activePlanId: 'plan_1', plans: [ { id: 'plan_1', name: 'Plan A', schedule: [...] } ] }
function getPlansData() {
    const raw = localStorage.getItem("raider_plans_manager");
    if (!raw) {
        // Migrate legacy raider_schedule if exists
        const legacySchedule = JSON.parse(localStorage.getItem("raider_schedule") || "[]");
        const initialData = {
            activePlanId: "plan_default",
            plans: [
                { id: "plan_default", name: "Plan A (Primary)", schedule: legacySchedule }
            ]
        };
        localStorage.setItem("raider_plans_manager", JSON.stringify(initialData));
        return initialData;
    }
    return JSON.parse(raw);
}

function savePlansData(data, shouldReload = false) {
    localStorage.setItem("raider_plans_manager", JSON.stringify(data));
    // Keep raider_schedule in sync with active plan for calendar.js
    const activePlan = data.plans.find(p => p.id === data.activePlanId);
    if (activePlan) {
        localStorage.setItem("raider_schedule", JSON.stringify(activePlan.schedule));
    }
    renderPlansGrid();

    if (shouldReload) {
        window.location.reload();
    }
}

function initializeDefaultPlans() {
    getPlansData();
}

// Count only actual courses (exclude custom events like exams or personal blocks)
function calculateCourseCredits(schedule) {
    if (!Array.isArray(schedule)) return 0;
    return schedule
        .filter(item => item && item.type !== "custom")
        .reduce((acc, item) => acc + (parseInt(item.credits, 10) || 3), 0);
}

// Render Plan Cards
function renderPlansGrid() {
    const grid = document.getElementById("plansGrid");
    if (!grid) return;

    const data = getPlansData();
    grid.innerHTML = "";

    data.plans.forEach(plan => {
        const isActive = plan.id === data.activePlanId;
        const schedule = Array.isArray(plan.schedule) ? plan.schedule : [];
        const courseCount = schedule.filter(item => item && item.type !== "custom").length;
        const customCount = schedule.filter(item => item && item.type === "custom").length;
        const totalCredits = calculateCourseCredits(schedule);

        const summaryParts = [`${courseCount} ${courseCount === 1 ? "course" : "courses"}`, `${totalCredits} hrs`];
        if (customCount > 0) {
            summaryParts.push(`${customCount} custom ${customCount === 1 ? "event" : "events"}`);
        }

        const card = document.createElement("div");
        card.className = `plan-card ${isActive ? "active-plan" : ""}`;
        card.innerHTML = `
            <div class="plan-info">
                <h3>${escapeHtml(plan.name)} ${isActive ? '<span class="badge">Active</span>' : ""}</h3>
                <p>${summaryParts.join(" | ")}</p>
            </div>
            <div class="plan-actions">
                ${!isActive ? `<button class="btn-sm btn-primary" onclick="setActivePlan('${plan.id}')">Make Active</button>` : ""}
                <button class="btn-sm btn-secondary" onclick="renamePlan('${plan.id}')">Rename</button>
                <button class="btn-sm btn-secondary" onclick="duplicatePlan('${plan.id}')">Duplicate</button>
                ${data.plans.length > 1 ? `<button class="btn-sm btn-danger" onclick="deletePlan('${plan.id}')">Delete</button>` : ""}
            </div>
        `;
        grid.appendChild(card);
    });
}

// Switch Active Plan
function setActivePlan(planId) {
    const data = getPlansData();
    data.activePlanId = planId;
    savePlansData(data, true);
}

// Create New Blank Plan
function createNewPlan() {
    const name = prompt("Enter a name for this new plan draft:", "Plan B (Backup)");
    if (!name || !name.trim()) return;

    const data = getPlansData();
    const newId = "plan_" + Date.now();
    data.plans.push({ id: newId, name: name.trim(), schedule: [] });
    savePlansData(data);
}

// Rename Existing Plan
function renamePlan(planId) {
    const data = getPlansData();
    const target = data.plans.find(p => p.id === planId);
    if (!target) return;

    const updatedName = prompt("Enter a new name for this plan:", target.name);
    if (!updatedName || !updatedName.trim()) return;

    target.name = updatedName.trim();
    savePlansData(data);
}

// Duplicate Plan
function duplicatePlan(planId) {
    const data = getPlansData();
    const target = data.plans.find(p => p.id === planId);
    if (!target) return;

    const newPlan = {
        id: "plan_" + Date.now(),
        name: `${target.name} (Copy)`,
        schedule: JSON.parse(JSON.stringify(target.schedule || []))
    };
    data.plans.push(newPlan);
    savePlansData(data);
}

// Delete Plan
function deletePlan(planId) {
    const data = getPlansData();
    if (data.activePlanId === planId) {
        alert("You cannot delete the currently active plan.");
        return;
    }
    if (confirm("Are you sure you want to delete this plan?")) {
        data.plans = data.plans.filter(p => p.id !== planId);
        savePlansData(data);
    }
}

// Copy CRNs to Clipboard (Pulls from active plan explicitly, skipping custom events)
function copyCrnList() {
    const data = getPlansData();
    const activePlan = data.plans.find(p => p.id === data.activePlanId);
    const schedule = activePlan && Array.isArray(activePlan.schedule) ? activePlan.schedule : [];

    const crns = schedule
        .filter(item => item && item.type !== "custom")
        .map(item => item.crn || item.courseReferenceNumber)
        .filter(Boolean);

    if (crns.length === 0) {
        alert("No course CRNs found in active schedule.");
        return;
    }

    navigator.clipboard.writeText(crns.join(", "));
    alert(`Copied ${crns.length} CRNs to clipboard: ${crns.join(", ")}`);
}

// Batch Import CRNs (Robust property matching, palette color assignment, & error reporting)
async function importCrnBatch() {
    const textarea = document.getElementById("importCrnText");
    const text = textarea ? textarea.value.trim() : "";
    if (!text) {
        alert("Please paste at least one CRN.");
        return;
    }

    const rawCrns = [...new Set(
        text
            .split(/[\s,]+/)
            .map(s => s.trim())
            .filter(s => s.length === 5 && !isNaN(s))
    )];

    if (rawCrns.length === 0) {
        alert("No valid 5-digit CRNs detected.");
        return;
    }

    const data = getPlansData();
    const activePlan = data.plans.find(p => p.id === data.activePlanId);
    if (!activePlan) return;
    if (!Array.isArray(activePlan.schedule)) activePlan.schedule = [];

    let colorIndex = activePlan.schedule.filter(item => item && item.type !== "custom").length;
    let addedCount = 0;
    const failedCrns = [];

    for (const crn of rawCrns) {
        const alreadyExists = activePlan.schedule.some(item =>
            String(item.crn) === String(crn) || String(item.courseReferenceNumber) === String(crn)
        );

        if (!alreadyExists) {
            try {
                const res = await fetch(`/api/search?q=${encodeURIComponent(crn)}`);
                const result = await res.json();

                if (result.courses && result.courses.length > 0) {
                    const course = result.courses.find(c =>
                        String(c.crn) === String(crn) || String(c.courseReferenceNumber) === String(crn)
                    ) || result.courses[0];

                    if (!course.crn && course.courseReferenceNumber) {
                        course.crn = course.courseReferenceNumber;
                    }

                    if (!course.color) {
                        course.color = PLAN_COLOR_PALETTE[colorIndex % PLAN_COLOR_PALETTE.length];
                    }
                    colorIndex++;

                    activePlan.schedule.push(course);
                    addedCount++;
                } else {
                    failedCrns.push(crn);
                }
            } catch (err) {
                console.error(`Failed to fetch CRN ${crn}`, err);
                failedCrns.push(crn);
            }
        }
    }

    savePlansData(data);
    if (textarea) textarea.value = "";

    let message = `Successfully added ${addedCount} new ${addedCount === 1 ? "course" : "courses"} to your active plan!`;
    if (failedCrns.length > 0) {
        message += `\nNote: Could not find or fetch the following CRNs: ${failedCrns.join(", ")}`;
    }
    alert(message);
}

// Helpers for .ICS formatting
function formatLocalIcsDateTime(dateInput) {
    if (!dateInput) return "";
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return "";

    const pad = n => String(n).padStart(2, "0");
    return (
        `${parsed.getFullYear()}${pad(parsed.getMonth() + 1)}${pad(parsed.getDate())}` +
        `T${pad(parsed.getHours())}${pad(parsed.getMinutes())}${pad(parsed.getSeconds())}`
    );
}

function mapDaysToByDay(dayStr) {
    if (!dayStr || dayStr === "TBA") return "";
    const map = { M: "MO", T: "TU", W: "WE", R: "TH", F: "FR", S: "SA", U: "SU" };
    const days = [];
    for (const ch of dayStr) {
        if (map[ch] && !days.includes(map[ch])) {
            days.push(map[ch]);
        }
    }
    return days.join(",");
}

function parse12HourRange(timeStr) {
    if (!timeStr || timeStr === "TBA" || !timeStr.includes("-")) return null;
    const [startRaw, endRaw] = timeStr.split("-").map(s => s.trim());

    const to24 = raw => {
        const match = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!match) return null;
        let hours = parseInt(match[1], 10);
        const minutes = match[2];
        const mer = match[3].toUpperCase();
        if (mer === "PM" && hours < 12) hours += 12;
        if (mer === "AM" && hours === 12) hours = 0;
        return `${String(hours).padStart(2, "0")}${minutes}00`;
    };

    const start = to24(startRaw);
    const end = to24(endRaw);
    return start && end ? { start, end } : null;
}

function escapeIcsText(val) {
    return String(val || "")
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\r?\n/g, "\\n");
}

function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// Export Schedule to standard .ICS File
function exportIcsFile() {
    const data = getPlansData();
    const activePlan = data.plans.find(p => p.id === data.activePlanId);
    const activeSchedule = activePlan && Array.isArray(activePlan.schedule) ? activePlan.schedule : [];

    if (activeSchedule.length === 0) {
        alert("Your active schedule is empty.");
        return;
    }

    const calendarName = activePlan ? activePlan.name.replace(/[^a-zA-Z0-9]/g, "_") : "Schedule";
    const dtStamp = formatLocalIcsDateTime(new Date());

    const icsContent = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Raider Planner//TTU Schedule Builder//EN",
        `X-WR-CALNAME:${escapeIcsText(activePlan ? activePlan.name : "Raider Planner")}`
    ];

    activeSchedule.forEach((item, idx) => {
        if (!item) return;

        if (item.type === "custom") {
            const dtStart = formatLocalIcsDateTime(item.start);
            const dtEnd = formatLocalIcsDateTime(item.end);
            icsContent.push("BEGIN:VEVENT");
            icsContent.push(`UID:custom-${item.id || idx}@raiderplanner.local`);
            if (dtStamp) icsContent.push(`DTSTAMP:${dtStamp}`);
            icsContent.push(`SUMMARY:${escapeIcsText(item.title || "Custom Event")}`);
            if (dtStart) icsContent.push(`DTSTART:${dtStart}`);
            if (dtEnd) icsContent.push(`DTEND:${dtEnd}`);
            icsContent.push("END:VEVENT");
        } else {
            const location = item.location
                || (item.meetings && item.meetings[0] && item.meetings[0].location)
                || "TTU Campus";
            const byDay = mapDaysToByDay(item.days);
            const timeRange = parse12HourRange(item.time);

            icsContent.push("BEGIN:VEVENT");
            icsContent.push(`UID:course-${item.crn || idx}@raiderplanner.local`);
            if (dtStamp) icsContent.push(`DTSTAMP:${dtStamp}`);
            icsContent.push(`SUMMARY:${escapeIcsText(`${item.code || "Course"} - ${item.title || ""}`)}`);
            icsContent.push(`DESCRIPTION:${escapeIcsText(`CRN: ${item.crn || "N/A"} | Instructor: ${item.instructor || "TBA"}`)}`);
            icsContent.push(`LOCATION:${escapeIcsText(location)}`);

            if (byDay && timeRange) {
                // Local floating date-time for recurring semester block
                icsContent.push(`DTSTART:20260824T${timeRange.start}`);
                icsContent.push(`DTEND:20260824T${timeRange.end}`);
                icsContent.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay};UNTIL=20261215T235959`);
            }

            icsContent.push("END:VEVENT");
        }
    });

    icsContent.push("END:VCALENDAR");

    const blob = new Blob([icsContent.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const link = document.createElement("a");
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute("download", `${calendarName}_Schedule.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(link.href), 1000);
}
