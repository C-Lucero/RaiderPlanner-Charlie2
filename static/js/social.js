const URL_PLATFORMS = ["Discord", "GroupMe", "WhatsApp"];

document.addEventListener("DOMContentLoaded", () => {
  prefillEnrolledCourse();
  loadUserOptInState();
  loadGroupChats();
  loadPeerDirectory();
});

// Pull ONLY real courses from raider_schedule (ignore custom events like "Pickleball")
function getEnrolledCoursesFromSchedule() {
  try {
    const schedule = JSON.parse(localStorage.getItem("raider_schedule") || "[]");
    const courses = schedule
      .filter((item) => item && item.type !== "custom" && (item.code || item.crn))
      .map((item) => (item.code || item.title || "").trim())
      .filter(Boolean);

    return [...new Set(courses)];
  } catch (err) {
    return [];
  }
}

function prefillEnrolledCourse() {
  const courseInput = document.getElementById("userCourse");
  if (!courseInput || courseInput.value.trim()) return;

  const enrolled = getEnrolledCoursesFromSchedule();
  if (enrolled.length > 0) {
    courseInput.value = enrolled[0];
  }
}

// 1. Profile Opt-In & Custom Academic Need Logic
function toggleCustomNeedInput() {
  const statusSelect = document.getElementById("userStatus");
  const customInput = document.getElementById("customNeedInput");
  if (!statusSelect || !customInput) return;

  if (statusSelect.value === "custom") {
    customInput.classList.remove("hidden");
    customInput.focus();
  } else {
    customInput.classList.add("hidden");
    customInput.value = "";
  }
}

function saveSocialProfile() {
  const name = document.getElementById("userDisplayName").value.trim();
  const contact = document.getElementById("userContact").value.trim();
  const typedCourse = document.getElementById("userCourse").value.trim().toUpperCase();
  const statusSelect = document.getElementById("userStatus").value;
  const customNeed = document.getElementById("customNeedInput").value.trim();

  const finalStatus = statusSelect === "custom" ? customNeed : statusSelect;

  if (!name || !contact) {
    alert("Please enter your name and preferred contact method.");
    return;
  }

  if (statusSelect === "custom" && !customNeed) {
    alert("Please describe what you need help with.");
    return;
  }

  const enrolledCourses = getEnrolledCoursesFromSchedule();
  const courseList = typedCourse
    ? [...new Set([typedCourse, ...enrolledCourses])]
    : enrolledCourses.length > 0
      ? enrolledCourses
      : ["General"];

  // Reuse existing profile ID if updating, otherwise create a unique one
  const existingProfile = JSON.parse(localStorage.getItem("raider_social_profile") || "null");
  const profileId = existingProfile?.id || `user_${Date.now()}`;

  const profileData = {
    id: profileId,
    name,
    contact,
    primaryCourse: typedCourse || courseList[0],
    status: finalStatus,
    courses: courseList,
    timestamp: new Date().toLocaleDateString()
  };

  localStorage.setItem("raider_social_profile", JSON.stringify(profileData));

  let directory = JSON.parse(localStorage.getItem("raider_peer_directory") || "[]");
  directory = directory.filter((p) => p.id !== profileId);
  directory.unshift(profileData);
  localStorage.setItem("raider_peer_directory", JSON.stringify(directory));

  loadUserOptInState();
  loadPeerDirectory();
}

function loadUserOptInState() {
  const saved = localStorage.getItem("raider_social_profile");
  const formContainer = document.getElementById("optInFormContainer");
  const banner = document.getElementById("profileActiveBanner");
  const statusDisplay = document.getElementById("currentStatusDisplay");

  if (saved) {
    const profile = JSON.parse(saved);
    if (formContainer) formContainer.style.display = "none";
    if (banner) banner.style.display = "flex";
    if (statusDisplay) {
      statusDisplay.textContent = `${profile.status} (${profile.primaryCourse}) — ${profile.contact}`;
    }
  } else {
    if (formContainer) formContainer.style.display = "grid";
    if (banner) banner.style.display = "none";
  }
}

function optOutProfile() {
  const saved = JSON.parse(localStorage.getItem("raider_social_profile") || "null");

  // Remove the user's card from the peer directory too
  if (saved) {
    let directory = JSON.parse(localStorage.getItem("raider_peer_directory") || "[]");
    directory = directory.filter((p) => p.id !== saved.id && p.name !== saved.name);
    localStorage.setItem("raider_peer_directory", JSON.stringify(directory));
  }

  localStorage.removeItem("raider_social_profile");
  loadUserOptInState();
  loadPeerDirectory();
}

// 2. Group Chats Logic (URL vs Handle-based platforms)
function toggleGroupBox() {
  const box = document.getElementById("addGroupBox");
  if (!box) return;
  const isHidden = window.getComputedStyle(box).display === "none";
  box.style.display = isHidden ? "block" : "none";
}

function updateGroupInputMode() {
  const platform = document.getElementById("groupPlatform").value;
  const input = document.getElementById("groupLinkUrl");
  if (!input) return;

  if (URL_PLATFORMS.includes(platform)) {
    input.placeholder = "Invite Link (https://...)";
  } else {
    input.placeholder = `${platform} Handle or Group Name (e.g. @ttu_cs2413)`;
  }
}

function saveGroupChat() {
  const course = document.getElementById("groupCourse").value.trim().toUpperCase();
  const platform = document.getElementById("groupPlatform").value;
  const value = document.getElementById("groupLinkUrl").value.trim();

  if (!course || !value) {
    alert("Please fill out the course name and invite link or handle.");
    return;
  }

  const requiresUrl = URL_PLATFORMS.includes(platform);
  if (requiresUrl && !/^https?:\/\//i.test(value)) {
    alert(`Please enter a valid URL starting with https:// for ${platform}.`);
    return;
  }

  const newChat = {
    id: `chat_${Date.now()}`,
    course,
    platform,
    value,
    isUrl: requiresUrl
  };

  const chats = getStoredGroupChats();
  chats.unshift(newChat);
  localStorage.setItem("raider_group_chats", JSON.stringify(chats));

  document.getElementById("groupCourse").value = "";
  document.getElementById("groupLinkUrl").value = "";
  toggleGroupBox();
  loadGroupChats();
}

function getStoredGroupChats() {
  const raw = localStorage.getItem("raider_group_chats");
  if (raw) {
    return JSON.parse(raw);
  }

  const defaults = [
    { id: "chat_default_1", course: "CS 2413", platform: "Discord", value: "https://discord.gg", isUrl: true },
    { id: "chat_default_2", course: "MATH 2360", platform: "Instagram", value: "@ttu_math2360_study", isUrl: false }
  ];
  localStorage.setItem("raider_group_chats", JSON.stringify(defaults));
  return defaults;
}

function loadGroupChats() {
  const container = document.getElementById("groupChatsList");
  if (!container) return;

  const chats = getStoredGroupChats();
  container.innerHTML = "";

  chats.forEach((chat) => {
    // Support legacy saved items that used `chat.link`
    const contactValue = chat.value || chat.link || "";
    const isUrl = typeof chat.isUrl === "boolean" ? chat.isUrl : /^https?:\/\//i.test(contactValue);

    const card = document.createElement("div");
    card.className = "chat-card";

    const title = document.createElement("h3");
    title.textContent = chat.course;

    const platformText = document.createElement("p");
    platformText.className = "muted-text";
    platformText.innerHTML = `<strong>Platform:</strong> ${escapeHtml(chat.platform)}`;

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "Study Group";

    card.append(title, platformText, badge);

    if (isUrl) {
      const linkEl = document.createElement("a");
      linkEl.href = contactValue;
      linkEl.target = "_blank";
      linkEl.rel = "noopener noreferrer";
      linkEl.className = "join-btn";
      linkEl.textContent = "Join Chat";
      card.appendChild(linkEl);
    } else {
      const handleBox = document.createElement("div");
      handleBox.className = "handle-copy-box";
      handleBox.textContent = contactValue;
      handleBox.title = "Click to copy handle";
      handleBox.onclick = () => {
        navigator.clipboard?.writeText(contactValue);
        handleBox.textContent = `Copied: ${contactValue}`;
        setTimeout(() => (handleBox.textContent = contactValue), 1500);
      };
      card.appendChild(handleBox);
    }

    container.appendChild(card);
  });
}

// 3. Peer Directory & Filtering Logic
function loadPeerDirectory() {
  let directory = JSON.parse(localStorage.getItem("raider_peer_directory") || "[]");
  if (directory.length === 0) {
    directory = [
      {
        id: "mock_1",
        name: "Jordan Smith",
        contact: "Discord: jordan#9999",
        primaryCourse: "CS 2413",
        status: "Looking for Lab Partner",
        courses: ["CS 2413", "MATH 2360"]
      },
      {
        id: "mock_2",
        name: "Taylor Davis",
        contact: "Snapchat: @taylor_d",
        primaryCourse: "CS 1412",
        status: "Studying for Midterms",
        courses: ["CS 1412", "ENGL 1302"]
      }
    ];
    localStorage.setItem("raider_peer_directory", JSON.stringify(directory));
  }

  filterClassmates();
}

function renderDirectoryCards(cards) {
  const container = document.getElementById("classmatesList");
  if (!container) return;

  container.innerHTML = "";

  if (cards.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-grid-msg";
    empty.textContent = "No classmates found matching your filter.";
    container.appendChild(empty);
    return;
  }

  cards.forEach((peer) => {
    const card = document.createElement("div");
    card.className = "peer-card";

    const header = document.createElement("div");
    header.className = "peer-card-header";

    const nameEl = document.createElement("h3");
    nameEl.textContent = peer.name;

    const statusBadge = document.createElement("span");
    statusBadge.className = "badge badge-need";
    statusBadge.textContent = peer.status;

    header.append(nameEl, statusBadge);

    const contactEl = document.createElement("p");
    contactEl.className = "peer-contact";
    contactEl.innerHTML = `<strong>Contact:</strong> ${escapeHtml(peer.contact)}`;

    const coursesArr = Array.isArray(peer.courses) ? peer.courses : [peer.courses].filter(Boolean);
    const coursesEl = document.createElement("div");
    coursesEl.className = "peer-courses";
    coursesEl.innerHTML = `<strong>Courses:</strong> ${escapeHtml(coursesArr.join(", "))}`;

    card.append(header, contactEl, coursesEl);
    container.appendChild(card);
  });
}

function filterClassmates() {
  const query = (document.getElementById("directorySearch")?.value || "").trim().toLowerCase();
  const directory = JSON.parse(localStorage.getItem("raider_peer_directory") || "[]");

  const filtered = directory.filter((peer) => {
    const coursesArr = Array.isArray(peer.courses) ? peer.courses : [peer.courses].filter(Boolean);
    const nameMatch = (peer.name || "").toLowerCase().includes(query);
    const statusMatch = (peer.status || "").toLowerCase().includes(query);
    const primaryCourseMatch = (peer.primaryCourse || "").toLowerCase().includes(query);
    const courseMatch = coursesArr.some((c) => c.toLowerCase().includes(query));
    return nameMatch || statusMatch || primaryCourseMatch || courseMatch;
  });

  renderDirectoryCards(filtered);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
