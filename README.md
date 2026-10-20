# ApplicationTracker

A clean web application for tracking job applications built with HTML, CSS, JavaScript, Node.js, Express, and MongoDB (Mongoose).

## Features
- Add job applications (company, role, status, applied date, location, notes)
- View summary counts and all tracked applications
- Update application details or status inline
- Delete applications
- Search and filter by status
- Chrome Extension (`extension/`) to extract job details from LinkedIn, Internshala, Naukri, and Indeed and save directly to the tracker

## Quick Start
```bash
cp .env.example .env
npm install
npm start
```
Open `http://localhost:3001` in your browser.

## Chrome Extension
1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Open any job posting and click the extension icon to open the sidebar and save it.
