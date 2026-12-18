# Mendoza CRM

A real-estate CRM in the style of Follow Up Boss. Plain HTML, CSS and JavaScript, no build step.

## Files

- `index.html` – page shell
- `styles.css` – light and dark themes, desktop and phone layouts
- `store.js` – data, saving and syncing (`window.CRM`)
- `app.js` – every screen and interaction

- `deadlines.js`: the date calculator for the Contract Timeline (calendar or business days, weekend and federal holiday rules).
- `vendor/pdf.min.js`, `vendor/pdf.worker.min.js`: pdf.js 3.11.174, used only to open a PDF in the browser for the automatic read.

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

## Contract Timeline

Open a deal from the Deals board to get its Contract Timeline. Dotloop stays the source of truth: the CRM keeps a link to the loop and never reads from or writes to Dotloop, sends a notice, or contacts anyone.

- Starting outlines for the Tennessee REALTORS RF401 (financed or cash) and RF404 Lot/Land agreements, or a blank list. Outlines say where each form puts a term; every number of days and date starts blank.
- Each deadline records who owes it, whether it is a fixed date or counted from an event (binding, a notice, a delivery, another deadline), the counting rule, the weekend and holiday rule, the source document, section and clause, and shows the calculation step by step in the deal's time zone.
- Dates start as Proposed. Only dates you confirm appear in Home, the calendar and the Deals badge. Waived items show as Waived.
- An amendment, counteroffer or notice proposes a change that sits beside the current date. It cannot be confirmed until you mark the document signed, and deadlines counted from a changed date are flagged, not moved.
- "Read a PDF" (only when opened in Claude) renders the pages in the browser and asks Claude to propose terms with the clause behind each. The PDF is not stored. Without Claude, add documents by hand and paste the clauses.
- The timeline is stored inside the deal record (`deal.ct`), so it syncs and is included in backups with the rest of the CRM.

This is a tracking aid, not legal advice. Check every date against the signed documents.

## Limits

- Texts are sent from your phone's messaging app; the CRM copies the message and logs it.
- Leads are not captured automatically. In Claude, the Lead Inbox lists recent Gmail messages and
  adds the ones you choose.
- Changes made to an appointment after it is created are not pushed to Google Calendar.
