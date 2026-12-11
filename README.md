# Lawyer's Diary

![Lawyer's Diary banner](assets/lawyers-diary-banner.png)

A small PHP and MySQL project for keeping court hearings in a diary. Google sign-in opens a private diary for each account. The demo can be used without signing in.

## Features

- Google sign-in and a separate hearing list for each account
- Add, edit, and delete hearings
- Search clients, cases, courts, and hearing notes
- Combine status, court, and date-range filters, then sort or page through matches
- View hearing notes and the next three scheduled hearings
- Browse a monthly hearing calendar and print a selected day’s docket
- Search by case number, view other hearings in the matter, and schedule its next date
- Attach, download, and remove private JPG, PNG, WebP, PDF, and Word (.docx) files up to 2 MB per file
- Open a demo diary with 12 sample records from MySQL. Refresh the page to restore the sample records.
- Prepared MySQL queries with PDO

## Technology

PHP 8.1+, MySQL or MariaDB, HTML5, CSS3, Fetch API, GSAP, and Lenis. File uploads use PHP Fileinfo, and Word documents also use the PHP ZIP extension. In XAMPP, enable `extension=zip` in `php.ini` and restart the server if needed.

## Restart the bundled local server on Windows

In the parent workspace, `Lawyer-s-Diary` holds the app and `.diary-runtime` holds PHP, MariaDB, and the existing database. Open [the local diary](http://127.0.0.1:8012/) and choose **Open demo diary**. A fresh demo session reads the sample hearings from MariaDB.

If the diary fails to open, check for listeners on ports `3307` and `8012` in PowerShell:

```powershell
Test-NetConnection 127.0.0.1 -Port 3307 -InformationLevel Quiet
Test-NetConnection 127.0.0.1 -Port 8012 -InformationLevel Quiet
```

If port `3307` returns `False`, run this from PowerShell in the parent workspace and wait for MariaDB to be ready for connections. Keep the window open.

```powershell
$diaryRuntime = (Resolve-Path -LiteralPath '.diary-runtime').Path
$diaryMariaDb = Join-Path $diaryRuntime 'mariadb-11.4.9-winx64'
& "$diaryMariaDb\bin\mariadbd.exe" "--defaults-file=$diaryRuntime\db\my.ini" "--basedir=$diaryMariaDb" --bind-address=127.0.0.1 --console
```

If port `8012` returns `False`, run this in a second PowerShell window in the same parent workspace and keep it open while using the diary:

```powershell
$diaryRuntime = (Resolve-Path -LiteralPath '.diary-runtime').Path
$diaryApp = (Resolve-Path -LiteralPath 'Lawyer-s-Diary').Path
& "$diaryRuntime\php.exe" -d "extension_dir=$diaryRuntime\ext" -d extension=pdo_mysql `
  -d extension=mbstring -d extension=fileinfo -d extension=zip -d extension=curl `
  -d "session.save_path=$diaryRuntime\sessions" -S 127.0.0.1:8012 -t $diaryApp
```

Restarting MariaDB uses the existing data directory. Reserve `database/database.sql` for a new installation. If both ports respond and the diary still reports a connection error, compare the database host, port, name, and credentials in `config.php` with the running instance. If the demo opens and Google sign-in is disabled, follow [Enable Google sign-in locally](#enable-google-sign-in-locally).

## Run with XAMPP

### New installation

1. Start Apache and MySQL in the XAMPP Control Panel.
2. Copy this folder to `C:\xampp\htdocs\lawyers-diary`.
3. In phpMyAdmin, import `database/database.sql`.
4. Check the database host, port, user, and password in `config.php`.
5. Open `http://localhost/lawyers-diary/`.

### Upgrade an existing installation

To keep existing diary entries, do this once:

1. Copy the updated project files into `C:\xampp\htdocs\lawyers-diary`.
2. Open phpMyAdmin and select the `lawyers_diary` database.
3. In `database/migrations/`, apply the upgrades the database is missing. Start with `upgrade_multi_lawyer.sql` if it predates the `lawyers` table.
4. Import `upgrade_case_numbers.sql` if the database predates case numbers.
5. Import `upgrade_google_auth.sql` if the `google_accounts` table is missing.
6. Import `upgrade_case_files.sql` if the `case_files` table is missing.

`config.php` currently uses port `3307`. Set `DB_PORT` to the port shown for MySQL in your XAMPP Control Panel and keep the database credentials that work on your computer.

The Google upgrade leaves all existing hearing rows in place. An account’s first Google sign-in creates a new diary. To give a verified owner access to an existing name-based diary, an administrator can point that account’s `google_accounts.lawyer_id` to the verified legacy diary ID. Check both diaries for records before changing the association.

## Enable Google sign-in locally

1. In [Google Auth Platform](https://console.cloud.google.com/auth/clients), configure your app and create an OAuth client of type **Web application**. Add `http://127.0.0.1:8012/auth/callback.php` as an authorized redirect URI. If using a testing configuration, add your Google account as a test user where required.
2. Start MySQL. Open PowerShell in this project folder and set the OAuth credentials for the PHP process. If PHP is already running on port 8012, stop that instance first and start it from this PowerShell window.

   ```powershell
   $env:GOOGLE_CLIENT_ID = Read-Host "Google OAuth client ID"
   $env:GOOGLE_CLIENT_SECRET = [System.Net.NetworkCredential]::new('', (Read-Host "Google OAuth client secret" -AsSecureString)).Password
   $diarySessionDir = Join-Path $env:TEMP "lawyers-diary-sessions"
   New-Item -ItemType Directory -Force $diarySessionDir | Out-Null
   & "C:\xampp\php\php.exe" -d "session.save_path=$diarySessionDir" -S 127.0.0.1:8012
   ```

3. Open `http://127.0.0.1:8012/` and select **Continue with Google**. For a different host, port or XAMPP path, set `GOOGLE_REDIRECT_URI` in the PHP process environment and register that exact callback URL in Google. Use an HTTPS callback for a deployed site.

## Update the InfinityFree site

1. In the InfinityFree dashboard, select the hosting account for `lawyersdiary.xo.je`. Download a copy of the live files and export the live database in phpMyAdmin.
2. In phpMyAdmin, select the existing database used by the live site. In `database/migrations/`, apply any missing upgrades in order with `upgrade_case_numbers.sql`, `upgrade_google_auth.sql`, and `upgrade_case_files.sql`. These scripts apply to the database currently selected. If the database still predates multiple diaries, apply `upgrade_multi_lawyer.sql` first with its `USE` statement set to the live database name.
3. Upload `index.php` and the `api/`, `auth/`, and `assets/` folders into the site's `htdocs`. Keep the existing hosted `config.php`, which contains the live database connection. Keep SQL and backup files on your computer.
4. In Google Auth Platform, add `https://lawyersdiary.xo.je/auth/callback.php` to the web client's authorized redirect URIs. In the hosted `config.php`, add the constants below inside the existing PHP block. Enter the actual client ID and secret only in the host's configuration.

   ```php
   const GOOGLE_CLIENT_ID = 'YOUR_CLIENT_ID';
   const GOOGLE_CLIENT_SECRET = 'YOUR_CLIENT_SECRET';
   const GOOGLE_REDIRECT_URI = 'https://lawyersdiary.xo.je/auth/callback.php';
   ```

5. Verify the demo and Google sign-in on the HTTPS production URL. In a signed-in diary, open a hearing and use **Case files** to upload and download a sample file.

## Project files

- `index.php` — closed diary cover and hearing dashboard
- `config.php` — PDO connection settings
- `database/database.sql` — database schema and sample data for a new installation
- `database/migrations/` — upgrades for existing installations
- `auth/` — Google sign-in, callback and sign-out
- `api/lawyers.php` — open the signed-in diary or initialize the session’s demo
- `api/entries.php` — list and change entries in the authorized diary
- `api/case-files.php` — list, upload, download, and remove attachments in the authorized diary
- `assets/app.js` — page animation, Ajax, form, search, and filters
- `assets/style.css` — diary look and responsive layout

## Database design

There are four tables:

- `lawyers`: one row for each diary.
- `google_accounts`: maps a stable Google account ID to a diary.
- `diary_entries`: hearing details, linked to a lawyer by `lawyer_id`.
- `case_files`: attachment metadata and file contents, linked to the hearing where they were added.

The server reads the authorized diary’s ID from its PHP session and scopes private hearing and file requests to that ID. Open a hearing to find **Case files**. The panel includes attachments shared across related hearings in the diary. To delete a hearing, first remove any files attached directly to it.

## How it works

1. Select **Continue with Google** on the sign-in page.
2. PHP verifies the Google callback and starts a session for the associated diary.
3. `api/entries.php` loads that lawyer's hearing rows from MySQL and returns them as JSON.
4. The browser keeps those rows in memory. Each row must pass every selected filter. Search is case-insensitive and each word must appear in the client, case, case number, court, or notes. The date range includes both endpoints.
5. JavaScript sorts the matches and displays up to six per page. The match count updates as you change filters.
6. Add, edit, or delete actions send JSON with Fetch. PHP writes private hearings to MySQL. Demo changes live in the current page until it is refreshed.

## Presentation walkthrough

1. Scroll through the courtroom collage to **Sign in, Your Honor**, then click **Open demo diary**. The app copies 12 sample hearings from MySQL into the browser’s session.
2. Search for **Mehta** to show 3 of 12 hearings. Select **Upcoming** to narrow that to 1 of 12, then select **City Civil Court**. The active filters are visible above the table and can be removed individually.
3. Open the matching record to show its hearing date and notes. Try searching for **survey report** to demonstrate that the search also checks notes.
4. Change the search and watch the match count update. MySQL selects the active lawyer's records, PHP returns them in one JSON response, and the browser applies the filters without another database request.
5. Clear the filters and add a hearing. Refresh and open the demo again to see the original sample hearings.
6. Open **Calendar** and choose a date with a hearing count. Show the daily docket and **Print docket**, then open a hearing in case **CS 104/2026** to show the matter history and **Schedule next hearing**.

## Viva points

- `lawyers.id` and `diary_entries.id` are primary keys.
- `diary_entries.lawyer_id` is a foreign key to `lawyers.id`.
- The app demonstrates CRUD operations with MySQL.
- PDO prepared statements keep user values separate from SQL.
- Fetch API sends Ajax requests without reloading the page.
