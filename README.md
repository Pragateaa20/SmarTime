SmarTime · Academic Planner

SmarTime brings a weekly timetable, exam countdowns, assignment deadlines and attendance records into one browser dashboard. Students can find time to study between classes, while faculty can compare teaching workloads across timetable profiles.

Built with HTML, CSS and vanilla JavaScript. No build step, backend or account is required.

<!-- Once GitHub Pages is live, paste the URL from Settings → Pages here as a Markdown link. -->

Plan a week

Add a class with its day and time. SmarTime checks for overlaps before saving.

Add an upcoming exam and an assignment, then open the calendar with C to review important dates.

Use the available slot finder to identify a gap in the timetable for revision.

Record attendance with T and use / to search the planner.

Features

Area

What you can do

Timetable

Colour-code classes, edit entries, undo deletions and save dated snapshots.

Study planning

Track assignments, count down to exams and browse the interactive calendar.

Attendance

Record classes attended and review attendance percentages.

Faculty tools

Switch timetable profiles and compare workloads.

Reminders

Use visual alerts, spoken reminders or desktop notifications with browser permission.

Study materials

Keep personal notes and store files in the browser.

Export

Print a timetable, download a CSV or import an exported .ics file into a calendar app.

Run locally

Download the repository using Code → Download ZIP, extract it and open index.html in a modern browser. Keep all three application files together.

File

Responsibility

index.html

Dashboard structure, forms and controls

style.css

Layout, themes and component styles

script.js

Scheduling, study tools, reminders, storage and exports

For development in VS Code, open the extracted folder and launch index.html with the Live Server extension.

Keyboard shortcuts

Use these shortcuts when the cursor is outside an input field.

Key

Action

/

Open search

C

Open calendar

E

View exams

A

View assignments

T

View attendance

?

Show shortcuts

Esc

Close the active panel

Data and backups

SmarTime uses browser storage (localStorage and IndexedDB). Records stay in the browser profile and site where you created them. Opening the hosted site will not automatically transfer data from a local copy.

Download a JSON backup before clearing browser data or switching devices. Restoring a backup replaces existing timetable profiles and snapshots.

Keep separate copies of attachments and study records. The timetable backup does not cover all browser data.

Keep the page open for scheduled reminders. Desktop alerts depend on browser permissions.

Deploy with GitHub Pages

Put index.html, style.css, script.js and README.md at the root of a public GitHub repository.

Open Settings → Pages and select Deploy from a branch.

Choose main and / (root), then click Save.

After deployment, click Visit site and test the calendar and search shortcuts.

[🚀 Live Demo]((https://pragateaa20.github.io/SmarTime/))

GitHub Pages setup guide

Author

Pragati Sharma · B.Tech, Computer Science and Engineering
