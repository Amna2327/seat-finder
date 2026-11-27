# Computer Lab Seat Finder

**Assignment 2: Server-side Web Application (PHP 8.5, PDO, SQLite)**
**Student:** [Your Name], CMS ID: [Your CMS ID]
**Assigned idea:** #34, Computer Lab Seat Finder
**Extra rule or data variant:** None assigned [update this if your instructor sends one]

A web app that helps a student find a free computer lab seat between classes. Students can filter labs by accessible seats, GPU, and printer, hide labs with outdated occupancy data, see total free seats, report occupancy, add labs, and delete labs they created.

## Important: Run Locally

This app needs PHP, so it must run on your own computer. GitHub Pages only serves static files and cannot run PHP. If a Pages link is shown, it displays the page only and the labs will not load.

## Requirements

- PHP 8.5 (with the `pdo_sqlite` extension enabled)
- A terminal such as Command Prompt, PowerShell, or Terminal on macOS/Linux

Check PHP and SQLite with:

```bash
php -v
php -m | findstr -i sqlite
```

## Setup

1. Clone or download this repository and open a terminal in the `seat-finder` folder.
2. Create the database and seed the six sample labs:

   ```bash
   php setup_db.php
   ```

   This creates `labs.db`. Running it again does not duplicate the labs.

3. Start the local server from the same folder:

   ```bash
   php -S localhost:8000
   ```

4. Open http://localhost:8000/ in your browser.

Keep the terminal open while you use the app. Press Ctrl+C to stop the server.

## Project Structure

```
seat-finder/
├── index.html          Page structure and forms
├── setup_db.php        Creates the labs table and seeds six labs
├── labs.db             SQLite database (created by setup_db.php, not committed)
├── api/
│   ├── labs.php        GET: returns all labs as JSON
│   ├── create_lab.php  POST: validates and adds a lab owned by this session
│   ├── update_occupancy.php  POST: validates and saves an occupancy report
│   ├── delete_lab.php  POST: deletes a lab, only if this session owns it
│   └── csrf.php        Returns the session's CSRF token
├── css/
│   └── style.css       Layout, colours, responsive breakpoints
├── js/
│   └── app.js          Fetches data, filtering, rendering, forms, validation
├── screenshots/        Mobile, tablet, and desktop screenshots
└── README.md
```

## Features

- **Database:** Labs are stored in SQLite and read through PDO. Every query that includes user input uses a prepared statement.
- **JSON endpoint:** `api/labs.php` is called from the page with Fetch and async/await. Loading, empty, and error states are shown without reloading the page.
- **Filters:** Accessible seat available, GPU, Printer, and "Show fresh data only."
- **Live summary:** Number of labs shown and total free seats across them.
- **Occupancy report:** Anyone can report occupancy. The server checks that the lab exists, that the value is a whole number, and that it does not exceed the lab's capacity.
- **Add a lab:** Anyone can add a lab. The new lab is owned by the creator's session.
- **Delete a lab:** Only the owner's session can delete a lab. The button appears only on labs you created, and a confirmation is shown first. The server also checks ownership, so requests sent directly are refused with 403.
- **Stale data:** Labs whose last update is more than 30 minutes old are marked "Stale data." The threshold is set by `STALE_MINUTES` in `js/app.js`.
- **Accessible seat calculation:** Free accessible seats are the smaller of the lab's accessible seats and its free seats, since individual seats aren't tracked.
- **CSRF protection:** Every write request sends a token from the session. The server refuses requests with a missing or wrong token.

## Ownership Rules

| Action | Who can do it |
|---|---|
| View labs | Everyone |
| Report occupancy | Everyone |
| Add a lab | Everyone (the creator becomes the owner) |
| Delete a lab | Only the owner's session |

Seeded labs have the owner `seed`, so no visitor can delete them.

## Screenshots

- `screenshots/mobile.png`: phone width (about 375px)
- `screenshots/tablet.png`: tablet width (about 768px)
- `screenshots/desktop.png`: desktop width (about 1280px)

## Limitations

- Ownership is tied to the browser session. Clearing cookies or using another browser means you no longer own your labs.
- Individual seats are not tracked, so accessible seat counts are estimated.
- There is no login or admin account.
- The app runs locally with PHP and is not hosted publicly.

## Testing

These cases were run in the browser against the local server:

| Test | Input | Expected result |
|---|---|---|
| Invalid occupancy | Negative value sent to the server | 422 error: "Occupied seats can't be negative." |
| Over capacity | 54 for Lab B-204 (capacity 40) | 422 error: "This lab only has 40 seats." |
| Successful update | 10 for Lab B-210 | Saved, and the value remains after a refresh |
| Successful create | Valid new lab | Lab appears in the list with your session as owner |
| Unauthorized delete | Delete a seeded lab (owner `seed`) | 403 error, and the lab is not deleted |
| Missing token | Form posted without `csrf_token` | 403 error: "Invalid or missing security token." |

The browser-side checks (empty input, negative values, the accessible filter, stale labs, and the empty-results message) and responsive layout were also tested in the browser.

## AI Assistance and Attribution

I used an AI assistant to help plan the project steps and explain PHP, PDO, and JavaScript concepts, and to draft parts of the code. I read each file, ran it locally, tested each feature, and changed the code and wording myself where needed. [Adjust this to describe exactly what you used AI for.]

No external code, fonts, icons, or images were reused. [If this is not true, list each item and its source.]
