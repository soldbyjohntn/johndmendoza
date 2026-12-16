# Mendoza CRM

A real-estate CRM in the style of Follow Up Boss. Plain HTML, CSS and JavaScript, no build step.

## Files

- `index.html` – page shell
- `styles.css` – light and dark themes, desktop and phone layouts
- `store.js` – data, saving and syncing (`window.CRM`)
- `app.js` – every screen and interaction

## Two ways it runs

**Inside Claude (as an artifact).** Data is saved to the artifact's private database, one record per
person, task, appointment, deal, plan and template, and syncs live between devices. Gmail powers the
Lead Inbox and "Send with Gmail"; Google Calendar receives new appointments; backups and CSV exports
save through Claude's download prompt.

**As a plain web page (`/crm/`).** Data is saved in that browser's local storage only. There is no
sync, Lead Inbox, Gmail sending or Google Calendar. Email and text buttons open the device's own apps.

## Features

Home dashboard, people with lists, filters and saved Smart Lists, a person page with a note / call /
text / email composer and timeline, tasks with snooze and undo, calendar, drag-and-drop deals board,
reports, action plans, templates, CSV import and export, JSON backup and restore, jump search and
keyboard shortcuts (`/`, `N`, `T`, `G` then a letter, `J` / `K`).

## Limits

- Texts are sent from your phone's messaging app; the CRM copies the message and logs it.
- Leads are not captured automatically. In Claude, the Lead Inbox lists recent Gmail messages and
  adds the ones you choose.
- Changes made to an appointment after it is created are not pushed to Google Calendar.
