# Mendoza CRM

A real-estate CRM in the style of Follow Up Boss. Plain HTML, CSS and JavaScript, no build step.

## Files

- `index.html` – page shell
- `styles.css` – light and dark themes, desktop and phone layouts
- `store.js` – data, saving and syncing (`window.CRM`)
- `app.js` – every screen and interaction
- `pack.js`: the English and Spanish template and action plan pack (readable copy in `TEMPLATES.md`)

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

## Follow-up, communication and relationships

- **Home** leads with who needs a response: new leads, tasks due, appointments today and open contacts with no next step. Each row has call, text, email, add task and start plan. Saved views: New leads today, No contact in 7 days, Active buyers, Past clients to check in with.
- **Next step** banner on every person shows the next task and why it is due (which plan step, a reply, a missed call).
- **Gmail on the timeline** (in Claude only): "Get emails from Gmail" on a person and "Check Gmail for replies" on Home log sent and received mail on the right person, without duplicates. A reply adds a "Reply to ..." task. It runs when you press the button, not in the background.
- **Calls:** outcomes include "Missed Their Call", which adds a call-back task.
- **Action plans** stop when the person replies or reaches a stage you choose, can be snoozed 7 days, and "Nurture" switches a person to the long-term plan.
- **Deals:** several people per deal with roles, one communication feed for everyone on the deal, and reusable Buyer, Seller, Land and STR investor checklists whose items link to Contract Timeline deadlines.
- **Household and related** people on each person, a preferred contact method, "Find duplicates" in Settings and a merge tool that keeps timelines, tasks and deals.
- **Safeguards:** a reminder when the last backup is over 7 days old, and "Test a backup file" to check a backup opens before you need it.
- **Phone:** the + button opens a short add-lead form.

## Next steps, permission, history and reporting

- **Next step:** after you log a call, text, email or note for someone with nothing scheduled, the CRM asks when you will follow up. Open deals show their next step (a task tied to the deal, a confirmed deadline, or a checklist target date); deals with none are listed on Home and tagged on the board.
- **Permission to contact:** each person has a record per channel (email, text, phone) of whether they gave permission or opted out, with the date and how you know. An opt-out blocks sending by that channel from the CRM and skips those action plan steps. An inbound email that looks like an unsubscribe request is flagged for review, never applied automatically. This is a record, not legal advice.
- **History:** each deal keeps a log of stage, price, closing date, contact and property changes, people added or removed, checklist owner, status, target date and document changes, alongside the Contract Timeline's own history.
- **Deal team:** buyer, co-buyer, seller, lender, title or closing, inspector and other agent can be added to one deal with roles, including contacts who are not in the CRM yet. They are tagged "Deal contact" and kept out of lead lists and reports.
- **Reports:** per lead source, the leads added in the period, share contacted, typical time to first contact, appointments, offers, under contract, closed, lead-to-closed rate and commission.
- **Sensitive details:** notes that look like they contain a Social Security, card, bank or ID number are stopped with a prompt to keep them in Dotloop or with the lender. Documents are tracked by name or link only.

## Properties, reminders and checklists

- **Properties** are their own records (and their own cloud collection): address, parcel, type, septic, permits, utilities, access, notes, linked people with a role, and every deal on that property. A new property, deal or quick lead is matched against existing records by parcel number or by street address (so "Ridge View Lane" and "Ridge View Ln" are the same place).
- **Deadline reminders** (in Claude, with Google Calendar connected): each confirmed contract deadline becomes an event on your own calendar with email and phone alerts. Confirming a new date moves the event; done and waived deadlines lose their alerts. Proposed dates are never sent and nobody is invited. A strip on every page shows overdue deadlines and those due within 48 hours.
- **Gmail** can be checked by itself while the CRM is open (about every 20 minutes and when you come back to it).
- **Calls:** after you tap Call and return, the CRM asks how the call went.
- **Checklists** are editable in Settings, and each item on a deal carries who is responsible, a status (to do, waiting, done, does not apply), a document and a note. Linked items show the source of their Contract Timeline deadline.
- **Sync check** in Settings reads every collection back from the cloud and compares it with the device. It also shows a short match code: the same code on two computers means they hold exactly the same records.
- **Reminder safety:** a new reminder is claimed in the cloud before the calendar is called, so two open devices do not both add it. A call that Google never answered is held as "not confirmed" until you check your calendar, not re-sent. Changes made while the calendar is unreachable are applied the next time the CRM is open with Google Calendar connected.

## Owner lists, lead intake and buyer matching

- **Import (CSV):** columns are recognized (DealMachine exports included) and shown for checking before anything is saved. Properties match by parcel, then address; people match by phone or email with a compatible name, or by name plus mailing address. Existing details are never replaced. Up to 1,000 rows at a time, with one-click undo right after the import.
- **Owner prospects:** imported owners stay out of new-lead counts, next-step lists and lead reports until there is real contact. Action plans skip text steps for them unless they agreed to texts.
- **Outreach files:** call list, mailing list and Meta ad audience, made from selected people. Anyone opted out, marked do not contact, or sharing contact details or an address with someone who opted out is left out. The app only makes the file.
- **Lead Inbox:** paste a Messenger chat, text, website form or Slack lead. It suggests the person, property and duplicate, and nothing is added until chosen. Gmail inquiries show in the same place. There is no automatic feed from Messenger, Slack, texts or website forms.
- **Properties:** structured land, cabin/rental and new-construction fields, asking price history, ownership facts from imports, and source links.
- **Buyer criteria:** "What fits this buyer?" and "Who should see this?" list what fits, what does not and what is not known. Must-haves and deal-breakers are word searches of the property's details.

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

- Calls and texts made on your phone are not logged automatically; there is no phone or texting integration.
- Texts are sent from your phone's messaging app; the CRM copies the message and logs it.
- Leads are not captured automatically. In Claude, the Lead Inbox lists recent Gmail messages and
  adds the ones you choose.
- Changes made to an appointment after it is created are not pushed to Google Calendar (contract deadline reminders are).
- Reminders and automatic Gmail checks run only while the CRM is open in a browser; the alerts themselves come from Google Calendar.

## Campaigns, listings, tours, documents, nurture and Spanish

- **Campaigns**: `campaigns` records hold spend, reach, audience and dates. People link by campaign name (`person.campaign`); leads, conversations, appointments, listings, contracts, closings and net commission are counted from existing records. First campaign wins.
- **Response goal**: `settings.replyGoal` (minutes) and `settings.staleBy` (quiet days per stage).
- **Listings**: `property.listing`, `property.showings` and `property.mkt` (marketing log). Seller updates are drafted only from logged activity and leave out buyer names.
- **Tours**: appointments carry `propertyId`, `tourId` and `fb` (feedback). Feedback updates `property.shown`.
- **Documents to chase**: `deal.docs` tracks names, owners, dates and links. Files stay in Dotloop or Drive.
- **Spanish**: templates carry `subjectEs` and `bodyEs`; people whose `lang` is Spanish get them by default.

### Import contract for promoted owner lists

Settings has "Import template (CSV)". Recognized headers include Segment Name, Campaign, Source File, Source Date, Parcel Number (or APN), Property Address, Owner 1 Name, Contact 1 Phone, Contact 1 Email, Mailing Street, City, State and Zip, Tags, Suppression Status, DealMachine Link and Notes.

- People match by phone, email, or name plus mailing address or property; properties match by parcel, then address.
- Existing notes, stage, opt-outs, do-not-contact, tasks and typed-in facts are never replaced. The list's segment, file and date are added to `person.prov`.
- Suppression Status: blank or Clear means none. Values naming a channel (such as "Do not mail") opt that channel out. Anything else, such as DNC, marks the person do not contact.
- First-touch plans start for at most 50 new people per import, skipping anyone who cannot be contacted.

## Storage, sync and backups

- **Storage line** (Home and the menu): "Claude cloud" with last sync and changes waiting, or "This browser only". Settings has the full panel. A warning strip appears when changes have waited 2 minutes, the cloud is unavailable, or a record cannot be saved.
- **Full backup** (Settings, Download backup): one JSON file with every record and settings. `_meta` holds the date, storage mode and counts for people, deals, properties, tasks, appointments, campaigns, templates, plans, intake, timeline events and saved lists. The backup date is recorded only after the file saves. Older files without `_meta` still restore.
- **Restore** shows counts now and after, flags damaged files, offers a current backup first, and replaces everything on every device. It does not merge. Restore and erase are refused until the cloud has answered.
- **Backup age**: Home warns when there is none, or it is 7 or more days old.
- **Template checks**: a template can carry `channel`, `when`, `gate` and `next`. Any `{blank}` left in a message blocks sending, and a `gate` must be ticked each time. Nothing is sent by itself.

## Private GitHub checklist

1. **Private repo.** The website repo was public when checked on 2026-12-22, and GitHub Pages serves its `main` branch. Merging `crm/` into `main` would put the empty app at a public address. Prefer a separate private repo for the CRM. Making the website repo private can take the site offline on a free GitHub plan.
2. **Two-factor authentication** on GitHub, Google and Claude, with recovery codes stored off the computer.
3. **`.gitignore`** at the repo root covers backups, exports, spreadsheets, PDFs, client folders, secrets and `.env`. Copy it into any new repo. It does not affect files already committed.
4. **Never commit real CRM data**: backups, spreadsheets, contracts, screenshots with names, keys or passwords. If it happens, treat it as exposed: change the password or key, and remove it from history, because deleting the file leaves it there.

### GitHub Pages and Netlify

Both serve files to anyone with the address. A private repo does not make the page private, and a hidden address or a password written in the page is not security. The hosted copy has no login, sync, Gmail or Calendar; records stay in each visitor's own browser. Use it for the demo only.

### If the CRM moves out of Claude

It needs a real login, a server database, and access rules enforced on the server for every record (Supabase or Firebase can do all three). Order: login with two-factor; access rules; prove a second account sees nothing; import a backup of fictional data and compare counts; then real data. `store.js` is the only file that reads and writes storage, so that is the file to replace. Gmail and Calendar need their own connection there, with keys kept on the server.
