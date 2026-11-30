# Raider Planner

**Team:** Charlie2
**App Type:** Academic Calendar / Planner

## About

Raider Planner combines many academic tools into one website. It targets common pain points college students run into with planning, attending, understanding, and remembering what they need to do to be successful in college. Instead of jumping between separate sites for schedules, course searches, study groups, and degree plans, students can manage all of it in one place.

## Pages

| Page | File | Description |
|------|------|-------------|
| Calendar | `index.html` | Main calendar page where you can add any TTU course by CRN, as well as any custom event of your choosing. |
| Course Search | `search.html` | Search for TTU courses by term, department, or keyword. |
| Class Connect | `social.html` | Social page used to connect with other students and form study groups. |
| Plans & Export | `plans.html` | Manage multiple schedule variations, export your calendar to external apps, or batch-import registration CRNs. |
| Degree Roadmap | `roadmap.html` | Map your degree plan across all four years. Visualizes your course load across your academic career and shows the prerequisites you need to take. |

## Key Interactive Features

1. **Interactive calendar:** A calendar (loaded from a CDN) that displays your courses and custom events.
2. **Course search:** Filter TTU courses by term and department to find classes.
3. **Social profiles:** Create and save your social profile to share with other students.
4. **Batch CRN import:** Paste a comma-separated list of CRNs to add multiple courses to your calendar at once.
5. **Plan ahead:** Import different courses into separate schedule plans and plan future semesters.

## Project Structure

```
RaiderPlanner-Charlie2/
├── templates/
    └── index.html
    └── search.html
    └── social.html
    └── plans.html
    └── roadmap.html
├── static/
    └── images/
        └── ttu-logo.png
    └── css/
        └── style.css
    └── js/
        └── calendar.js
        └── search.js
        └── social.js
        └── plans.js
        └── roadmap.js
        └── ai-widget.js
├── main.py


```

## Built With

- **HTML5:** Semantic elements (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`)
- **CSS3:** One shared external stylesheet (`static/css/style.css`) using Flexbox, CSS Grid, and media queries for responsive design
- **Git & GitHub:** Version control, with each team member working on their own branch and merging through pull requests

## How to View

1. Clone the repo:
   ```bash
   git clone https://github.com/C-Lucero/RaiderPlanner-Charlie2.git
   ```
2. Open `index.html` in your browser.
3. Use the nav bar to move between pages.

## Team Members

| Name | Page |
|------|------|
| Zeke Garcia | Calendar (`index.html`) |
| Phoenix | Course Search (`search.html`) |
| Huddy | Class Connect (`social.html`) |
| Christopher Lucero | Plans & Export (`plans.html`) |
| Noah | Degree Roadmap (`roadmap.html`) |

## Running Locally

Raider Planner is currently set up to run **locally** on your machine (not deployed to a live production server).

1. **Install dependencies:**
   * pip install fastapi uvicorn requests
2. **Start Server**
   * uvicorn main:app --reload --port 8000
   * **NOTE** replace main:app with the name of your file (if not main.py)
3. **Deploy**
   * Open new browser and type 127.0.0.1:8000 **ONLY WORKS IF YOU DO PORT 8000**

* Everything runs via localstorage.

### **AI AGENT SETUP**
* Ensure the production url in /static/js/ai-widget.js is swapped with the actual production url of the agent workflow
* If running n8n through browser then you must bypass it by downloading ngrok and typing "ngrok http 8000" in terminal

### Resetting Local Demo Data
To clear test schedules, roadmaps, or cached local state before a fresh demo:
- Open browser DevTools (`F12`) → **Application** (or **Storage**) → **Local Storage**, then clear entries for your local host (such as `raider_schedule` and `raider_plans_manager`), or launch an incognito/private browser window.
   
