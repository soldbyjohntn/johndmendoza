# Mendoza CRM

A lightweight real-estate CRM modeled on the Follow Up Boss workflow. It's plain HTML/CSS/JS with no build step and no server. Open `crm/index.html` (or `/crm/` on the deployed site).

## Features
- **Dashboard**: speed-to-lead queue (uncontacted new leads), today's and overdue tasks, upcoming appointments, people needing follow-up, birthdays and home anniversaries, pipeline and closed GCI, recent activity.
- **People**: stages, sources, tags, built-in smart lists (New Leads, Hot, Need Follow Up…), custom saved Smart Lists, sortable table, bulk actions (stage, tag, action plan, trash), CSV import/export with duplicate detection.
- **Person profile**: one-click call/text/email (opens your phone or mail app), a composer that logs notes, calls (with outcome), texts and emails, a full timeline, tasks, appointments, deals and action plans. Logging contact moves a person from Lead to Attempted Contact, and a "Talked" call moves them to Hot Prospect.
- **Tasks**: grouped Overdue / Today / Next 7 days / Later.
- **Calendar**: month view of appointments and tasks.
- **Deals**: drag-and-drop pipeline with volume and GCI per stage. Moving a deal to Closed marks the person as a Past Client and sets their home anniversary.
- **Action Plans**: drip sequences (Day N → Call / Text / Email with a template) that schedule tasks automatically.
- **Templates**: text and email templates with merge fields like `{first_name}` and `{agent_name}`.
- **Settings**: your profile, editable stages, sources and deal stages, JSON backup and restore.

## Data
Everything is stored in your browser's `localStorage` on this device only. **Download a backup from Settings regularly.** The app ships with sample data. Use Settings → *Clear all data* to start fresh.
