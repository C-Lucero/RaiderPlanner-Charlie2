const ROADMAP_STORAGE_KEY = "raider_degree_roadmap";
const ROADMAP_META_KEY = "raider_degree_roadmap_meta";
const ROADMAP_AUDIT_KEY = "raider_degree_audit_snapshot";
const ROADMAP_UNTAGGED_KEY = "raider_degree_untagged_credits";
const SCHEDULE_STORAGE_KEY = "raider_schedule";

const DEFAULT_ROADMAP_META = {
  degreeTitle: "B.S. Computer Science Progress",
  gradTerm: "Spring 2028",
  targetHours: 120,
  auditAppliedHours: null,
  auditRequiredHours: null,
  auditMode: "",
  major: "",
  minor: "",
  concentration: "",
  catalogYear: ""
};

const DEFAULT_ROADMAP = [
  {
    id: "sem_fall_2026",
    term: "Fall 2026",
    courses: [
      { code: "CS 2413", title: "Data Structures", credits: 4, status: "enrolled", appliesToDegree: true },
      { code: "MATH 2450", title: "Calculus III", credits: 4, status: "enrolled", appliesToDegree: true },
      { code: "PHYS 1408", title: "Principles of Physics I", credits: 4, status: "enrolled", appliesToDegree: true }
    ]
  },
  {
    id: "sem_spring_2027",
    term: "Spring 2027",
    courses: [
      { code: "CS 3364", title: "Design of Algorithms", credits: 3, status: "planned", appliesToDegree: true },
      { code: "PHYS 2401", title: "Principles of Physics II", credits: 4, status: "planned", appliesToDegree: true }
    ]
  }
];

const DEFAULT_AUDIT_SNAPSHOT = {
  updatedAt: null,
  stillNeeded: [],
  overLimit: [],
  prereqLinks: []
};

// Core CS chain evaluated live against roadmap + active calendar courses
const PREREQ_CHAIN = [
  { code: "CS 1412", label: "CS 1412: Prog II", prereqCode: null },
  { code: "CS 2413", label: "CS 2413: Data Structures", prereqCode: "CS 1412" },
  { code: "CS 3364", label: "CS 3364: Algorithms", prereqCode: "CS 2413" }
];

// Known foundational sequence pairs used to highlight prerequisites across courses
const KNOWN_PREREQ_PAIRS = [
  { course: "CS 2413", requires: ["CS 1412", "CS 1382"] },
  { course: "CS 3364", requires: ["CS 2413"] },
  { course: "CS 3350", requires: ["CS 1412", "CS 1382"] },
  { course: "CS 3361", requires: ["CS 2413"] },
  { course: "CS 3365", requires: ["CS 2413"] },
  { course: "CS 3375", requires: ["CS 2413", "CS 3350"] },
  { course: "CS 3383", requires: ["CS 1382", "CS 2413"] },
  { course: "CS 4352", requires: ["CS 2413", "CS 3350"] },
  { course: "CS 4354", requires: ["CS 2413"] },
  { course: "CS 4366", requires: ["CS 3365"] },
  { course: "MATH 1452", requires: ["MATH 1451"] },
  { course: "MATH 2450", requires: ["MATH 1452"] },
  { course: "MATH 3350", requires: ["MATH 2450"] },
  { course: "PHYS 1408", requires: ["MATH 1451"] },
  { course: "PHYS 2401", requires: ["PHYS 1408", "MATH 1452"] }
];

const SEASON_RANK = {
  spring: 1,
  summer: 2,
  fall: 3,
  winter: 4
};

const STATUS_ORDER = ["planned", "enrolled", "completed"];
let pendingAuditCourses = [];
let pendingAuditBundle = null;

document.addEventListener("DOMContentLoaded", () => {
  ensureRoadmapInitialized();
  renderRoadmap();
});

function ensureRoadmapInitialized() {
  if (!localStorage.getItem(ROADMAP_STORAGE_KEY)) {
    localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(DEFAULT_ROADMAP));
  }
  if (!localStorage.getItem(ROADMAP_META_KEY)) {
    localStorage.setItem(ROADMAP_META_KEY, JSON.stringify(DEFAULT_ROADMAP_META));
  }
  if (!localStorage.getItem(ROADMAP_AUDIT_KEY)) {
    localStorage.setItem(ROADMAP_AUDIT_KEY, JSON.stringify(DEFAULT_AUDIT_SNAPSHOT));
  }
  if (!localStorage.getItem(ROADMAP_UNTAGGED_KEY)) {
    localStorage.setItem(ROADMAP_UNTAGGED_KEY, JSON.stringify([]));
  }
}

function parseTermSortKey(termStr) {
  const match = String(termStr || "").match(/\b(Spring|Summer|Fall|Winter)\s+(\d{4})\b/i);
  if (!match) return null;
  const season = match[1].toLowerCase();
  const year = parseInt(match[2], 10);
  return { year, rank: SEASON_RANK[season] ?? 99 };
}

function isStandardSemesterTerm(termStr) {
  return Boolean(parseTermSortKey(termStr));
}

function sortSemestersChronologically(semesters) {
  return [...semesters].sort((a, b) => {
    const keyA = parseTermSortKey(a.term);
    const keyB = parseTermSortKey(b.term);

    if (keyA && keyB) {
      if (keyA.year !== keyB.year) return keyA.year - keyB.year;
      return keyA.rank - keyB.rank;
    }
    if (keyA && !keyB) return -1;
    if (!keyA && keyB) return 1;
    return String(a.term || "").localeCompare(String(b.term || ""));
  });
}

function getRoadmapData() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROADMAP_STORAGE_KEY) || "null");
    const list = Array.isArray(saved) ? saved : JSON.parse(JSON.stringify(DEFAULT_ROADMAP));
    return sortSemestersChronologically(list);
  } catch {
    return sortSemestersChronologically(JSON.parse(JSON.stringify(DEFAULT_ROADMAP)));
  }
}

function getRoadmapMeta() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROADMAP_META_KEY) || "null");
    return {
      ...DEFAULT_ROADMAP_META,
      ...(saved && typeof saved === "object" ? saved : {})
    };
  } catch {
    return { ...DEFAULT_ROADMAP_META };
  }
}

function getAuditSnapshot() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROADMAP_AUDIT_KEY) || "null");
    return {
      ...DEFAULT_AUDIT_SNAPSHOT,
      ...(saved && typeof saved === "object" ? saved : {})
    };
  } catch {
    return { ...DEFAULT_AUDIT_SNAPSHOT };
  }
}

function getUntaggedCredits() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROADMAP_UNTAGGED_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveRoadmapState(data, nextMeta = null, nextAuditSnapshot = null, nextUntagged = null) {
  const sortedData = sortSemestersChronologically(data);
  localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(sortedData));
  if (nextMeta) {
    localStorage.setItem(ROADMAP_META_KEY, JSON.stringify(nextMeta));
  }
  if (nextAuditSnapshot) {
    localStorage.setItem(ROADMAP_AUDIT_KEY, JSON.stringify(nextAuditSnapshot));
  }
  if (Array.isArray(nextUntagged)) {
    localStorage.setItem(ROADMAP_UNTAGGED_KEY, JSON.stringify(nextUntagged));
  }
  renderRoadmap();
}

function normalizeCode(rawCode) {
  if (!rawCode) return "";
  const cleaned = String(rawCode)
    .replace(/\u039C/g, "M")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

  const wildcardMatch = cleaned.match(/^([A-Z]{2,4})\s*(\d{1,4}-{2,4})$/);
  if (wildcardMatch) {
    return `${wildcardMatch[1]} ${wildcardMatch[2]}`;
  }

  const standardMatch = cleaned.match(/^([A-Z]{2,4})\s*(\d{4})$/);
  if (standardMatch) {
    return `${standardMatch[1]} ${standardMatch[2]}`;
  }

  return cleaned;
}

function normalizeTermName(rawTerm) {
  if (!rawTerm) return "";
  const match = String(rawTerm).match(/\b(Fall|Spring|Summer|Winter)\s+(\d{4})\b/i);
  if (!match) return String(rawTerm).trim();
  const season = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
  return `${season} ${match[2]}`;
}

function getActiveCoursesOnly() {
  try {
    const schedule = JSON.parse(localStorage.getItem(SCHEDULE_STORAGE_KEY) || "[]");
    if (!Array.isArray(schedule)) return [];
    return schedule.filter(item => item && item.type !== "custom");
  } catch {
    return [];
  }
}

function computeDegreeProgressMetrics(roadmapData, meta) {
  let completedHours = 0;
  let enrolledHours = 0;
  let plannedHours = 0;
  let applyingCompletedHours = 0;
  let applyingEnrolledHours = 0;
  let applyingPlannedHours = 0;

  roadmapData.forEach(sem => {
    (sem.courses || []).forEach(c => {
      const hrs = Number(c.credits) || 0;
      const status = STATUS_ORDER.includes(c.status) ? c.status : "planned";
      const applies = c.appliesToDegree !== false;

      if (status === "completed") {
        completedHours += hrs;
        if (applies) applyingCompletedHours += hrs;
      } else if (status === "enrolled") {
        enrolledHours += hrs;
        if (applies) applyingEnrolledHours += hrs;
      } else {
        plannedHours += hrs;
        if (applies) applyingPlannedHours += hrs;
      }
    });
  });

  const baseApplied = Number.isFinite(Number(meta.auditAppliedHours))
    ? Math.max(Number(meta.auditAppliedHours), applyingCompletedHours + applyingEnrolledHours)
    : applyingCompletedHours + applyingEnrolledHours;

  return {
    completedHours,
    enrolledHours,
    plannedHours,
    applyingHours: baseApplied,
    applyingPlannedHours
  };
}

function renderRoadmap() {
  const grid = document.getElementById("semesterGrid");
  if (!grid) return;

  const data = sortSemestersChronologically(getRoadmapData());
  const meta = getRoadmapMeta();
  const auditSnapshot = getAuditSnapshot();
  const untaggedCredits = getUntaggedCredits();
  grid.innerHTML = "";

  data.forEach(sem => {
    const courses = Array.isArray(sem.courses) ? sem.courses : [];
    const semHours = courses.reduce((sum, c) => sum + (Number(c.credits) || 0), 0);

    const coursesHtml = courses.length > 0
      ? courses.map((c, courseIdx) => {
          const status = STATUS_ORDER.includes(c.status) ? c.status : "planned";
          const hrs = Number(c.credits) || 0;
          const applies = c.appliesToDegree !== false;
          return `
            <li class="roadmap-course-item">
              <div class="roadmap-course-info">
                <strong class="roadmap-course-code">${escapeHtml(normalizeCode(c.code))}</strong>
                <span class="roadmap-course-sub">
                  ${escapeHtml(c.title || "Course")} (${hrs} ${hrs === 1 ? "hr" : "hrs"})
                  ${!applies ? " · Non-degree / extra" : ""}
                </span>
              </div>
              <div class="roadmap-course-actions">
                <button
                  type="button"
                  class="status-pill status-${escapeHtml(status)}"
                  onclick="cycleCourseStatus('${escapeAttr(sem.id)}', ${courseIdx})"
                  title="Click to cycle status">
                  ${escapeHtml(status)}
                </button>
                <button
                  type="button"
                  class="remove-course-btn"
                  onclick="removeCourseFromSemester('${escapeAttr(sem.id)}', ${courseIdx})"
                  title="Remove course"
                  aria-label="Remove course">
                  &times;
                </button>
              </div>
            </li>
          `;
        }).join("")
      : `<p class="empty-semester-msg">No courses added yet.</p>`;

    const overLoadNote = semHours > 18
      ? `<span class="overload-badge" title="Above 18 credit hours">Heavy load (${semHours} hrs)</span>`
      : `<span class="sem-hours-text">${semHours} Hrs</span>`;

    const bucket = document.createElement("div");
    bucket.className = "semester-bucket";
    bucket.innerHTML = `
      <div class="semester-bucket-header">
        <h3 class="semester-title">${escapeHtml(sem.term)}</h3>
        <div class="semester-header-right">
          ${overLoadNote}
          <button type="button" class="btn-xs" onclick="renameSemesterBucket('${escapeAttr(sem.id)}')">Rename</button>
          ${data.length > 1
            ? `<button type="button" class="btn-xs btn-xs-danger" onclick="deleteSemesterBucket('${escapeAttr(sem.id)}')">Delete</button>`
            : ""}
        </div>
      </div>
      <ul class="course-list">${coursesHtml}</ul>
      <button type="button" class="add-course-btn" onclick="addCourseToSemester('${escapeAttr(sem.id)}')">
        + Add Course
      </button>
    `;

    grid.appendChild(bucket);
  });

  const metrics = computeDegreeProgressMetrics(data, meta);
  const targetHours = Math.max(1, Number(meta.targetHours) || 120);

  const degreeTitleEl = document.getElementById("degreeTitleText");
  const gradTermEl = document.getElementById("gradTermText");
  const targetHoursEl = document.getElementById("targetHoursText");
  const earnedHoursEl = document.getElementById("earnedHoursText");
  const breakdownEl = document.getElementById("hoursBreakdownText");
  const progressBarEl = document.getElementById("degreeProgressBar");
  const auditBadgeEl = document.getElementById("auditBadgePill");

  if (degreeTitleEl) degreeTitleEl.textContent = meta.degreeTitle;
  if (gradTermEl) gradTermEl.textContent = meta.gradTerm;
  if (targetHoursEl) targetHoursEl.textContent = targetHours;
  if (earnedHoursEl) earnedHoursEl.textContent = metrics.applyingHours;

  if (breakdownEl) {
    breakdownEl.textContent =
      `Applying toward degree: ${metrics.applyingHours} hrs · ` +
      `Completed: ${metrics.completedHours} hrs · ` +
      `Enrolled: ${metrics.enrolledHours} hrs · ` +
      `Planned: ${metrics.plannedHours} hrs`;
  }

  if (progressBarEl) {
    const pct = Math.min(100, Math.round((metrics.applyingHours / targetHours) * 100));
    progressBarEl.style.width = `${pct}%`;
  }

  if (auditBadgeEl) {
    const badgeParts = [meta.auditMode, meta.major, meta.concentration ? `Conc: ${meta.concentration}` : ""].filter(Boolean);
    if (badgeParts.length > 0) {
      auditBadgeEl.textContent = badgeParts.join(" · ");
      auditBadgeEl.classList.remove("hidden");
    } else {
      auditBadgeEl.textContent = "";
      auditBadgeEl.classList.add("hidden");
    }
  }

  renderPrereqChain(data, auditSnapshot);
  renderUntaggedCreditsSection(untaggedCredits);
  renderAuditSnapshotSection(meta, auditSnapshot);
}

function renderUntaggedCreditsSection(untaggedCredits) {
  const sec = document.getElementById("untaggedCreditsSection");
  const subtitle = document.getElementById("untaggedCreditsSubtitle");
  const body = document.getElementById("untaggedCreditsBody");
  if (!sec || !body) return;

  if (!Array.isArray(untaggedCredits) || untaggedCredits.length === 0) {
    sec.classList.add("hidden");
    return;
  }

  sec.classList.remove("hidden");
  const totalHrs = untaggedCredits.reduce((sum, item) => sum + (Number(item.credits) || 0), 0);
  if (subtitle) {
    subtitle.textContent = `${untaggedCredits.length} items (${totalHrs} hrs) without a detected semester`;
  }

  body.innerHTML = untaggedCredits.map((item, idx) => `
    <div class="audit-prereq-row">
      <div>
        <strong>${escapeHtml(normalizeCode(item.code))}</strong>
        <span class="muted-text"> — ${escapeHtml(item.title || "Course")} (${Number(item.credits) || 0} hrs)</span>
      </div>
      <div class="roadmap-course-actions">
        <span class="prereq-status-badge prereq-pending">${escapeHtml(item.term || "Untagged")}</span>
        <button type="button" class="btn-xs" onclick="moveUntaggedToSemester(${idx})">Assign Term</button>
        <button type="button" class="remove-course-btn" onclick="removeUntaggedCredit(${idx})" title="Remove">&times;</button>
      </div>
    </div>
  `).join("");
}

function toggleUntaggedDrawer() {
  const body = document.getElementById("untaggedCreditsBody");
  if (body) body.classList.toggle("hidden");
}

function moveUntaggedToSemester(idx) {
  const untagged = getUntaggedCredits();
  const item = untagged[idx];
  if (!item) return;

  const termInput = prompt("Assign to semester (e.g., Fall 2025, Spring 2027):", "Fall 2025");
  if (!termInput || !termInput.trim()) return;

  const termName = normalizeTermName(termInput);
  const data = getRoadmapData();
  let targetSem = data.find(s => s.term.toLowerCase() === termName.toLowerCase());
  if (!targetSem) {
    targetSem = {
      id: "sem_" + termName.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now(),
      term: termName,
      courses: []
    };
    data.push(targetSem);
  }

  targetSem.courses.push({
    code: normalizeCode(item.code),
    title: item.title || "Course",
    credits: Number(item.credits) || 3,
    status: item.status || "completed",
    appliesToDegree: item.appliesToDegree !== false
  });

  const nextUntagged = untagged.filter((_, i) => i !== idx);
  saveRoadmapState(data, null, null, nextUntagged);
}

function removeUntaggedCredit(idx) {
  const nextUntagged = getUntaggedCredits().filter((_, i) => i !== idx);
  saveRoadmapState(getRoadmapData(), null, null, nextUntagged);
}

function renderPrereqChain(roadmapData, auditSnapshot) {
  const container = document.getElementById("prereqFlowchart");
  const warningEl = document.getElementById("prereqWarningText");
  const prereqSec = document.getElementById("auditPrereqSection");
  const prereqList = document.getElementById("auditPrereqList");
  const prereqSummary = document.getElementById("auditPrereqSummary");
  if (!container) return;

  const statusMap = new Map();
  const semesterIndexMap = new Map();

  roadmapData.forEach((sem, semIdx) => {
    (sem.courses || []).forEach(c => {
      const code = normalizeCode(c.code);
      if (!code) return;
      const existingStatus = statusMap.get(code);
      if (
        !existingStatus ||
        c.status === "completed" ||
        (c.status === "enrolled" && existingStatus === "planned")
      ) {
        statusMap.set(code, c.status || "planned");
      }
      if (!semesterIndexMap.has(code)) {
        semesterIndexMap.set(code, semIdx);
      }
    });
  });

  getActiveCoursesOnly().forEach(item => {
    const code = normalizeCode(item.code);
    if (code && !statusMap.has(code)) {
      statusMap.set(code, "enrolled");
    }
  });

  const outOfOrderWarnings = [];
  const parts = [];

  PREREQ_CHAIN.forEach((node, idx) => {
    const status = statusMap.get(node.code);
    const prereqStatus = node.prereqCode ? statusMap.get(node.prereqCode) : "completed";
    const prereqCleared = !node.prereqCode || prereqStatus === "completed" || prereqStatus === "enrolled";

    if (node.prereqCode && semesterIndexMap.has(node.code) && semesterIndexMap.has(node.prereqCode)) {
      if (semesterIndexMap.get(node.code) < semesterIndexMap.get(node.prereqCode)) {
        outOfOrderWarnings.push(`${node.code} is placed before prerequisite ${node.prereqCode}.`);
      }
    }

    let nodeClass = "node-locked";
    let icon = "🔒";
    if (status === "completed") {
      nodeClass = "node-done";
      icon = "✔";
    } else if (status === "enrolled" || (prereqCleared && status === "planned")) {
      nodeClass = "node-active";
      icon = "⚡";
    }

    if (idx > 0) {
      parts.push(`<div class="arrow">➔</div>`);
    }
    parts.push(`<div class="node ${nodeClass}">${escapeHtml(node.label)} ${icon}</div>`);
  });

  container.innerHTML = parts.join("");

  if (warningEl) {
    if (outOfOrderWarnings.length > 0) {
      warningEl.textContent = `Sequence check: ${outOfOrderWarnings.join(" ")}`;
      warningEl.classList.remove("hidden");
    } else {
      warningEl.textContent = "";
      warningEl.classList.add("hidden");
    }
  }

  const activeCourseCodes = new Set([
    ...Array.from(statusMap.entries())
      .filter(([, st]) => st === "completed" || st === "enrolled")
      .map(([code]) => code)
  ]);

  const combinedLinks = [];
  const seenKeys = new Set();

  KNOWN_PREREQ_PAIRS.forEach(pair => {
    const key = `${pair.course}->${pair.requires.join(",")}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      combinedLinks.push({
        course: pair.course,
        requires: pair.requires,
        source: "Sequence"
      });
    }
  });

  (auditSnapshot.prereqLinks || []).forEach(link => {
    const key = `${link.course}->${link.requires.join(",")}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      combinedLinks.push(link);
    }
  });

  if (prereqSec && prereqList) {
    if (combinedLinks.length > 0 && (auditSnapshot.updatedAt || statusMap.size > 0)) {
      prereqSec.classList.remove("hidden");
      if (prereqSummary) {
        prereqSummary.textContent = `${combinedLinks.length} course prerequisite rules tracked`;
      }
      prereqList.innerHTML = combinedLinks.map(link => {
        const missing = link.requires.filter(reqCode => !activeCourseCodes.has(reqCode));
        const ready = missing.length === 0;
        const statusLabel = ready ? "Prereqs Met" : `Needs ${missing.join(", ")}`;
        const pillClass = ready ? "prereq-ok" : "prereq-pending";

        return `
          <div class="audit-prereq-row">
            <div>
              <strong>${escapeHtml(link.course)}</strong>
              <span class="muted-text"> requires ${escapeHtml(link.requires.join(" & "))}</span>
            </div>
            <span class="prereq-status-badge ${pillClass}">${escapeHtml(statusLabel)}</span>
          </div>
        `;
      }).join("");
    } else {
      prereqSec.classList.add("hidden");
    }
  }
}

function renderAuditSnapshotSection(meta, auditSnapshot) {
  const sec = document.getElementById("auditSnapshotSection");
  const subtitle = document.getElementById("auditSnapshotSubtitle");
  const metaGrid = document.getElementById("auditMetaGrid");
  const stillNeededList = document.getElementById("auditStillNeededList");
  const overLimitList = document.getElementById("auditOverLimitList");
  if (!sec) return;

  const hasDetails = Boolean(
    auditSnapshot.updatedAt ||
    meta.major ||
    meta.minor ||
    meta.concentration ||
    (auditSnapshot.stillNeeded && auditSnapshot.stillNeeded.length > 0) ||
    (auditSnapshot.overLimit && auditSnapshot.overLimit.length > 0)
  );

  if (!hasDetails) {
    sec.classList.add("hidden");
    return;
  }

  sec.classList.remove("hidden");
  if (subtitle) {
    subtitle.textContent = auditSnapshot.updatedAt
      ? `Last scanned: ${new Date(auditSnapshot.updatedAt).toLocaleString()}`
      : "Degree metadata summary";
  }

  if (metaGrid) {
    const items = [
      { label: "Audit Type", value: meta.auditMode || "Standard" },
      { label: "Major", value: meta.major || "—" },
      { label: "Minor", value: meta.minor || "—" },
      { label: "Concentration", value: meta.concentration || "—" },
      { label: "Catalog Year", value: meta.catalogYear || "—" },
      { label: "Hours Applied / Req", value: `${meta.auditAppliedHours ?? "—"} / ${meta.targetHours}` }
    ];
    metaGrid.innerHTML = items.map(item => `
      <div class="audit-meta-cell">
        <span class="audit-meta-label">${escapeHtml(item.label)}</span>
        <strong class="audit-meta-value">${escapeHtml(String(item.value))}</strong>
      </div>
    `).join("");
  }

  if (stillNeededList) {
    const needed = auditSnapshot.stillNeeded || [];
    stillNeededList.innerHTML = needed.length > 0
      ? needed.map(entry => `<li>${escapeHtml(entry)}</li>`).join("")
      : `<li class="muted-text">No open requirements recorded.</li>`;
  }

  if (overLimitList) {
    const over = auditSnapshot.overLimit || [];
    overLimitList.innerHTML = over.length > 0
      ? over.map(entry => `<li>${escapeHtml(entry)}</li>`).join("")
      : `<li class="muted-text">No over-limit or exception items recorded.</li>`;
  }
}

function toggleAuditDetailsDrawer() {
  const body = document.getElementById("auditSnapshotBody");
  if (body) body.classList.toggle("hidden");
}

function editDegreeMeta() {
  const meta = getRoadmapMeta();
  const degreeTitle = prompt("Degree / Progress label:", meta.degreeTitle);
  if (degreeTitle === null) return;

  const gradTerm = prompt("Estimated Graduation Term:", meta.gradTerm);
  if (gradTerm === null) return;

  const targetRaw = prompt("Target Degree Credit Hours:", String(meta.targetHours));
  if (targetRaw === null) return;

  const appliedRaw = prompt(
    "Degree-Applying Hours (leave blank to compute from courses):",
    meta.auditAppliedHours != null ? String(meta.auditAppliedHours) : ""
  );
  if (appliedRaw === null) return;

  const parsedTarget = parseInt(targetRaw, 10);
  const parsedApplied = appliedRaw.trim() === "" ? null : parseInt(appliedRaw, 10);

  const updatedMeta = {
    ...meta,
    degreeTitle: degreeTitle.trim() || DEFAULT_ROADMAP_META.degreeTitle,
    gradTerm: gradTerm.trim() || DEFAULT_ROADMAP_META.gradTerm,
    targetHours: Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : DEFAULT_ROADMAP_META.targetHours,
    auditAppliedHours: Number.isFinite(parsedApplied) && parsedApplied >= 0 ? parsedApplied : null
  };

  saveRoadmapState(getRoadmapData(), updatedMeta);
}

// Semester CRUD (kept chronologically ordered)
function addSemesterBucket() {
  const termName = prompt("Enter semester name (e.g., Fall 2027, Summer 2027):");
  if (!termName || !termName.trim()) return;

  const normalized = normalizeTermName(termName);
  const data = getRoadmapData();
  const existing = data.find(s => s.term.toLowerCase() === normalized.toLowerCase());
  if (existing) {
    alert(`"${existing.term}" already exists in your roadmap.`);
    return;
  }

  data.push({
    id: "sem_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    term: normalized,
    courses: []
  });
  saveRoadmapState(data);
}

function renameSemesterBucket(semId) {
  const data = getRoadmapData();
  const target = data.find(s => s.id === semId);
  if (!target) return;

  const nextName = prompt("Rename semester:", target.term);
  if (!nextName || !nextName.trim()) return;

  target.term = normalizeTermName(nextName);
  saveRoadmapState(data);
}

function deleteSemesterBucket(semId) {
  const data = getRoadmapData();
  if (data.length <= 1) {
    alert("Keep at least one semester bucket in your roadmap.");
    return;
  }
  const target = data.find(s => s.id === semId);
  if (!target) return;

  if (!confirm(`Delete "${target.term}" and its courses from your roadmap?`)) return;
  saveRoadmapState(data.filter(s => s.id !== semId));
}

// Course CRUD & status cycling
function addCourseToSemester(semId) {
  const code = prompt("Course Code (e.g., CS 3375):");
  if (!code || !code.trim()) return;

  const title = prompt("Course Title (e.g., Computer Organization):", "Elective");
  if (title === null) return;

  const creditsRaw = prompt("Credit Hours:", "3");
  if (creditsRaw === null) return;

  const credits = parseInt(creditsRaw, 10);
  const data = getRoadmapData();
  const targetSem = data.find(s => s.id === semId);
  if (!targetSem) return;

  if (!Array.isArray(targetSem.courses)) targetSem.courses = [];
  targetSem.courses.push({
    code: normalizeCode(code),
    title: title.trim() || "Elective",
    credits: Number.isFinite(credits) && credits >= 0 ? credits : 3,
    status: "planned",
    appliesToDegree: true
  });
  saveRoadmapState(data);
}

function cycleCourseStatus(semId, courseIdx) {
  const data = getRoadmapData();
  const targetSem = data.find(s => s.id === semId);
  if (!targetSem || !targetSem.courses || !targetSem.courses[courseIdx]) return;

  const current = targetSem.courses[courseIdx].status || "planned";
  const nextIdx = (STATUS_ORDER.indexOf(current) + 1) % STATUS_ORDER.length;
  targetSem.courses[courseIdx].status = STATUS_ORDER[nextIdx];
  saveRoadmapState(data);
}

function removeCourseFromSemester(semId, courseIdx) {
  const data = getRoadmapData();
  const targetSem = data.find(s => s.id === semId);
  if (!targetSem || !targetSem.courses || targetSem.courses[courseIdx] === undefined) return;

  targetSem.courses.splice(courseIdx, 1);
  saveRoadmapState(data);
}

function syncFromActiveCalendar() {
  const activeCourses = getActiveCoursesOnly();
  if (activeCourses.length === 0) {
    alert("No active courses found in your current calendar schedule (custom events are ignored).");
    return;
  }

  const data = getRoadmapData();
  if (data.length === 0) {
    data.push({ id: "sem_" + Date.now(), term: "Fall 2026", courses: [] });
  }

  const existingByCode = new Map();
  data.forEach(sem => {
    (sem.courses || []).forEach(c => {
      existingByCode.set(normalizeCode(c.code), c);
    });
  });

  let upgradedCount = 0;
  let addedCount = 0;
  const fallbackSem = data.find(s => /fall\s+2026/i.test(s.term)) || data[0];

  activeCourses.forEach(item => {
    const code = normalizeCode(item.code);
    if (!code) return;

    const existing = existingByCode.get(code);
    if (existing) {
      if (existing.status === "planned") {
        existing.status = "enrolled";
        upgradedCount++;
      }
    } else {
      const credits = Number.isFinite(Number(item.credits)) ? Number(item.credits) : 3;
      const newCourse = {
        code,
        title: item.title || item.name || "Enrolled Course",
        credits,
        status: "enrolled",
        appliesToDegree: true
      };
      if (!Array.isArray(fallbackSem.courses)) fallbackSem.courses = [];
      fallbackSem.courses.push(newCourse);
      existingByCode.set(code, newCourse);
      addedCount++;
    }
  });

  saveRoadmapState(data);
  alert(`Calendar sync complete: ${addedCount} added as enrolled, ${upgradedCount} upgraded from planned to enrolled.`);
}

// DegreeWorks Audit Parser + Non-Destructive Semester Merge
function openAuditModal() {
  pendingAuditCourses = [];
  pendingAuditBundle = null;
  const previewSec = document.getElementById("auditPreviewSection");
  const previewList = document.getElementById("auditPreviewList");
  const metaDet = document.getElementById("auditMetaDetected");
  if (previewSec) previewSec.classList.add("hidden");
  if (previewList) previewList.innerHTML = "";
  if (metaDet) metaDet.textContent = "";
  document.getElementById("auditModal").classList.remove("hidden");
}

function closeAuditModal() {
  document.getElementById("auditModal").classList.add("hidden");
}

function cleanAuditSummaryLine(rawStr, maxLen = 110) {
  return String(rawStr || "")
    .replace(/\s*\|\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function parseDegreeWorksAuditBundle(rawText, fallbackTerm) {
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\u039C/g, "M")
    .replace(/\b([A-Z]{2,4})\s*\n+\s*(\d{4})\b/g, "$1 $2")
    .replace(/\b(Fall|Spring|Summer|Winter)\s*\n+\s*(\d{4})\b/gi, "$1 $2");

  const lines = normalized.split("\n").map(l => l.trim()).filter(Boolean);

  const hoursReqMatch = normalized.match(/Hours required:\s*(\d+)/i);
  const hoursAppMatch = normalized.match(/Hours applied:\s*(\d+)/i);
  const gradTermMatch = normalized.match(/Expected Grad Term:\s*([^\r\n]+?)(?=\s+TTU Campus:|\n|$)/i);
  const majorMatch = normalized.match(/Major:\s*([^\r\n]+?)(?=\s+Minor:|\s+Concentration:|\s+College:|\n|$)/i);
  const minorMatch = normalized.match(/Minor:\s*([^\r\n]+?)(?=\s+Concentration:|\s+College:|\n|$)/i);
  const concMatch = normalized.match(/Concentration:\s*([^\r\n]+?)(?=\s+College:|\n|$)/i);
  const catalogMatch = normalized.match(/Catalog year:\s*([0-9\-]+)/i);
  const isWhatIf = /What-If Audit/i.test(normalized);

  const metaPatch = {
    auditMode: isWhatIf ? "What-If Audit" : "",
    major: majorMatch ? cleanAuditSummaryLine(majorMatch[1], 60) : "",
    minor: minorMatch ? cleanAuditSummaryLine(minorMatch[1], 60) : "",
    concentration: concMatch ? cleanAuditSummaryLine(concMatch[1], 60) : "",
    catalogYear: catalogMatch ? catalogMatch[1].trim() : "",
    auditRequiredHours: hoursReqMatch ? parseInt(hoursReqMatch[1], 10) : null,
    auditAppliedHours: hoursAppMatch ? parseInt(hoursAppMatch[1], 10) : null,
    gradTerm: gradTermMatch ? cleanAuditSummaryLine(gradTermMatch[1], 30) : null
  };

  const stillNeeded = [];
  const overLimit = [];
  const prereqLinks = [];
  const courses = [];
  const seenCodes = new Set();

  let inOverTheLimit = false;
  let inLegendFooter = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const contextWindow = [
      lines[i - 2] || "",
      lines[i - 1] || "",
      line,
      lines[i + 1] || "",
      lines[i + 2] || "",
      lines[i + 3] || ""
    ].join(" ");

    if (/^Over The Limit\b/i.test(line)) {
      inOverTheLimit = true;
      continue;
    }
    if (/^(Legend|Ellucian Degree Works)\b/i.test(line)) {
      inLegendFooter = true;
      continue;
    }
    if (inLegendFooter) continue;
    if (/^In-progress and Preregistered\b/i.test(line)) {
      inOverTheLimit = false;
      continue;
    }

    // Format Still Needed items cleanly without raw pipe/fragment noise
    if (/^Still needed:/i.test(line) || /\bStill needed\b/i.test(line)) {
      const afterLabel = line.replace(/^.*?Still needed:\s*/i, "").trim();
      const nextLine = (lines[i + 1] || "").trim();
      const combined = cleanAuditSummaryLine(
        afterLabel && !/^see\s+/i.test(afterLabel)
          ? afterLabel
          : `${lines[i - 1] || ""} ${nextLine}`,
        110
      );

      if (combined && !stillNeeded.includes(combined)) {
        stillNeeded.push(combined);
      }

      const reqCourseMatches = [...combined.matchAll(/\b([A-Z]{2,4}\s+\d{4})\b/g)].map(m => normalizeCode(m[1]));
      reqCourseMatches.forEach(reqCode => {
        const known = KNOWN_PREREQ_PAIRS.find(p => p.course === reqCode);
        if (known) {
          prereqLinks.push({
            course: known.course,
            requires: known.requires,
            source: "Audit Requirement"
          });
        }
      });
      continue;
    }

    // Format Over The Limit items cleanly as "CODE — Reason (Term, Hrs)"
    if (inOverTheLimit || /\bMaximum classes exceeded\b/i.test(line)) {
      const codeInLine = line.match(/\b([A-Z]{2,4}\s+\d{4})\b/);
      if (codeInLine) {
        const codeStr = normalizeCode(codeInLine[1]);
        const termInWindow = (contextWindow.match(/\b(Fall|Spring|Summer|Winter)\s+\d{4}\b/i) || [])[0] || "";
        const hrsInWindow = (contextWindow.match(/\b([1-9])\b(?=\s+(?:Fall|Spring|Summer|Winter)\s+\d{4}|\s*$)/) || [])[1] || "";
        const metaBits = [termInWindow ? normalizeTermName(termInWindow) : "", hrsInWindow ? `${hrsInWindow} hrs` : ""].filter(Boolean);
        const formatted = `${codeStr} — Maximum classes exceeded${metaBits.length ? ` (${metaBits.join(", ")})` : ""}`;
        if (!overLimit.includes(formatted)) overLimit.push(formatted);
      }
      continue;
    }

    // Skip transfer-source lines or repeated headers
    if (
      /\bSatisfied by:\b/i.test(line) ||
      /^(Texas Tech University|Garcia,\s*Zeke|Course\s+Title|Hours\s+Term|Catalog year:|Degree in )/i.test(line) ||
      /^\s*or\s+\d{4}\b/i.test(line)
    ) {
      continue;
    }

    const codeMatch = line.match(/\b([A-Z]{2,4}\s*(?:\d{4}|\d{1}-{2,4}))\b/);
    if (!codeMatch) continue;

    const code = normalizeCode(codeMatch[1]);
    if (!code || seenCodes.has(code)) continue;

    // Only treat real Season YYYY as a semester; otherwise mark as untagged
    const termMatch = contextWindow.match(/\b(Fall|Spring|Summer|Winter)\s+\d{4}\b/i);
    const detectedTerm = termMatch ? normalizeTermName(termMatch[0]) : (fallbackTerm || "Untagged");

    let status = "completed";
    if (/\bIP\b/.test(contextWindow)) {
      status = "enrolled";
    } else if (/\bPR\b/.test(contextWindow)) {
      status = "planned";
    }

    let credits = 3;
    const parenHours = contextWindow.match(/\((\d+)\)/);
    if (parenHours) {
      credits = parseInt(parenHours[1], 10);
    } else {
      const nearbySingleNum = [lines[i + 1], lines[i + 2], lines[i + 3]]
        .find(s => s && /^\d{1,2}$/.test(s.trim()));
      if (nearbySingleNum) {
        credits = parseInt(nearbySingleNum.trim(), 10);
      }
    }

    const titleCandidate = [lines[i + 1], lines[i + 2]]
      .map(s => (s || "").replace(/^\|\s*/, "").trim())
      .find(s =>
        s &&
        !/^(IP|PR|TA|TB|TB-|TA-|TC|TCR|AP|Satisfied by:|Still needed|\(\d+\)|\d{1,2}|Fall\s+\d{4}|Spring\s+\d{4}|Summer\s+\d{4}|Winter\s+\d{4})\b/i.test(s) &&
        !/\b[A-Z]{2,4}\s*\d{4}\b/.test(s)
      );

    const isWildcardTransfer = /-/.test(code);
    const appliesToDegree = !isWildcardTransfer && credits > 0;

    seenCodes.add(code);
    courses.push({
      code,
      title: titleCandidate ? cleanAuditSummaryLine(titleCandidate, 48) : "Imported Course",
      credits: Number.isFinite(credits) ? credits : 3,
      status,
      term: detectedTerm,
      appliesToDegree,
      selected: true
    });
  }

  return {
    metaPatch,
    courses,
    stillNeeded,
    overLimit,
    prereqLinks
  };
}

function previewAuditText() {
  const textarea = document.getElementById("auditText");
  const fallbackInput = document.getElementById("auditFallbackSemester");
  const text = textarea ? textarea.value : "";
  if (!text.trim()) {
    alert("Please paste text from your DegreeWorks audit first.");
    return;
  }

  const fallbackTerm = (fallbackInput && fallbackInput.value.trim()) || "Untagged";
  pendingAuditBundle = parseDegreeWorksAuditBundle(text, fallbackTerm);
  pendingAuditCourses = pendingAuditBundle.courses;

  const previewSec = document.getElementById("auditPreviewSection");
  const previewList = document.getElementById("auditPreviewList");
  const countEl = document.getElementById("auditPreviewCount");
  const metaEl = document.getElementById("auditMetaDetected");

  if (metaEl) {
    const p = pendingAuditBundle.metaPatch;
    const tags = [
      p.auditMode,
      p.major,
      p.auditAppliedHours != null && p.auditRequiredHours != null
        ? `${p.auditAppliedHours}/${p.auditRequiredHours} hrs`
        : "",
      p.gradTerm ? `Grad: ${p.gradTerm}` : ""
    ].filter(Boolean);
    metaEl.textContent = tags.join(" · ");
  }

  if (countEl) {
    const termsFound = [...new Set(pendingAuditCourses.map(c => c.term))];
    countEl.textContent = `${pendingAuditCourses.length} courses across ${termsFound.length} ${termsFound.length === 1 ? "group" : "groups"}`;
  }

  if (previewList) {
    if (pendingAuditCourses.length === 0) {
      previewList.innerHTML = `<p class="empty-semester-msg">No qualifying course rows detected in pasted text.</p>`;
    } else {
      previewList.innerHTML = pendingAuditCourses.map((c, idx) => `
        <label class="audit-preview-row">
          <input type="checkbox" ${c.selected ? "checked" : ""} onchange="toggleAuditPreviewItem(${idx}, this.checked)">
          <span class="audit-code">${escapeHtml(c.code)}</span>
          <span class="audit-title">${escapeHtml(c.title)}</span>
          <span class="audit-term-tag">${escapeHtml(c.term)}</span>
          <span class="audit-hrs">${c.credits} hrs</span>
          <span class="status-pill status-${escapeHtml(c.status)}">${escapeHtml(c.status)}</span>
        </label>
      `).join("");
    }
  }

  if (previewSec) previewSec.classList.remove("hidden");
}

function toggleAuditPreviewItem(idx, isChecked) {
  if (pendingAuditCourses[idx]) {
    pendingAuditCourses[idx].selected = Boolean(isChecked);
  }
}

function confirmAuditImport() {
  const textarea = document.getElementById("auditText");
  const fallbackInput = document.getElementById("auditFallbackSemester");
  const fallbackTerm = (fallbackInput && fallbackInput.value.trim()) || "Untagged";

  if (!pendingAuditBundle && textarea && textarea.value.trim()) {
    pendingAuditBundle = parseDegreeWorksAuditBundle(textarea.value, fallbackTerm);
    pendingAuditCourses = pendingAuditBundle.courses;
  }

  const chosen = pendingAuditCourses.filter(c => c.selected);
  if (chosen.length === 0) {
    alert("No courses selected to import.");
    return;
  }

  const data = getRoadmapData();
  const currentMeta = getRoadmapMeta();
  const nextUntagged = [...getUntaggedCredits()];
  const patch = pendingAuditBundle ? pendingAuditBundle.metaPatch : {};

  const existingCodes = new Set([
    ...data.flatMap(sem => (sem.courses || []).map(c => normalizeCode(c.code))),
    ...nextUntagged.map(c => normalizeCode(c.code))
  ]);

  let addedSemesterCourses = 0;
  let addedUntagged = 0;
  let skippedDuplicates = 0;

  chosen.forEach(item => {
    const normCode = normalizeCode(item.code);
    if (!normCode) return;

    if (existingCodes.has(normCode)) {
      skippedDuplicates++;
      return;
    }

    const candidateTerm = normalizeTermName(item.term || "");
    const courseObj = {
      code: normCode,
      title: item.title,
      credits: item.credits,
      status: item.status,
      appliesToDegree: item.appliesToDegree !== false
    };

    if (isStandardSemesterTerm(candidateTerm)) {
      let targetSem = data.find(s => s.term.toLowerCase() === candidateTerm.toLowerCase());
      if (!targetSem) {
        targetSem = {
          id: "sem_" + candidateTerm.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
          term: candidateTerm,
          courses: []
        };
        data.push(targetSem);
      }
      if (!Array.isArray(targetSem.courses)) targetSem.courses = [];
      targetSem.courses.push(courseObj);
      addedSemesterCourses++;
    } else {
      nextUntagged.push({
        ...courseObj,
        term: candidateTerm || fallbackTerm
      });
      addedUntagged++;
    }

    existingCodes.add(normCode);
  });

  const nextMeta = {
    ...currentMeta,
    auditMode: patch.auditMode || currentMeta.auditMode,
    major: patch.major || currentMeta.major,
    minor: patch.minor || currentMeta.minor,
    concentration: patch.concentration || currentMeta.concentration,
    catalogYear: patch.catalogYear || currentMeta.catalogYear,
    targetHours: patch.auditRequiredHours || currentMeta.targetHours,
    auditRequiredHours: patch.auditRequiredHours ?? currentMeta.auditRequiredHours,
    auditAppliedHours: patch.auditAppliedHours ?? currentMeta.auditAppliedHours,
    gradTerm: patch.gradTerm || currentMeta.gradTerm
  };

  const nextAuditSnapshot = {
    updatedAt: new Date().toISOString(),
    stillNeeded: pendingAuditBundle ? pendingAuditBundle.stillNeeded : [],
    overLimit: pendingAuditBundle ? pendingAuditBundle.overLimit : [],
    prereqLinks: pendingAuditBundle ? pendingAuditBundle.prereqLinks : []
  };

  saveRoadmapState(data, nextMeta, nextAuditSnapshot, nextUntagged);
  closeAuditModal();

  alert(
    `Audit merge complete: ${addedSemesterCourses} added to semesters, ` +
    `${addedUntagged} placed in Untagged Credits (${skippedDuplicates} duplicates skipped).`
  );
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, "&#39;");
}
