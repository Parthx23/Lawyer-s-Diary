# Lawyer's Diary

A PHP and MySQL web app for managing court hearings, case notes, and documents. Sign in with Google to access a private diary, or open the demo to try the workflow with sample data.

## What the app looks like

![The Lawyer's Diary homepage paused on the exterior of the Supreme Court of India](docs/images/homepage.webp)

The homepage plays the opening of the Supreme Court animation and pauses on the exterior. Scroll to control the rest of the video and reveal sign-in. Visitors who prefer reduced motion see a finished still with an optional Play button.

![The demo diary showing the navigation rail, case filters, upcoming docket, and hearing calendar](docs/images/demo-diary.webp)

The open diary has views for **Cases**, **Calendar**, **Clients**, **Notes**, and **Documents**. Search and filters cover case numbers, names, courts, dates, statuses, and notes. Open a hearing to see related dates, schedule the next hearing, or manage case files. You can also print a daily docket from the calendar.

## Run it locally

**Requirements** PHP 8.1+ with PDO MySQL and cURL, plus MySQL or MariaDB. File uploads use Fileinfo. Word (.docx) validation also uses ZIP, which you can enable with `extension=zip` in XAMPP's `php.ini`.

1. Start MySQL in the XAMPP Control Panel. For phpMyAdmin in XAMPP, start Apache too.
2. For a fresh local database, import [database.sql](database.sql) through phpMyAdmin. This creates `lawyers_diary` and installs sample data.
3. Check the database host, port, name, username, and password in your local `config.php`. The project defaults to port `3307`. Use the port your local MySQL service is listening on.
4. From the project folder, run this in PowerShell:

   ```powershell
   $diarySessionDir = Join-Path $env:TEMP 'lawyers-diary-sessions'
   New-Item -ItemType Directory -Force $diarySessionDir | Out-Null
   & 'C:\xampp\php\php.exe' -d "session.save_path=$diarySessionDir" -S 127.0.0.1:8012
   ```

5. Open [the local site](http://127.0.0.1:8012/), select **Sign in** to skip the animation, then choose **Open demo diary**. Google credentials are optional for the demo.

If you prefer Apache, put the project in `C:\xampp\htdocs\lawyers-diary` and open `http://localhost/lawyers-diary/`.

### Try the demo

- Open the demo diary to load 12 sample hearings. Search **Mehta**, then apply a status or court filter.
- Pick a date in **Calendar** and use **View daily docket** to find the **Print docket** button.
- Open **CS 104/2026** to inspect its related hearings and try **Schedule next hearing**.
- Demo edits stay in the visitor's PHP session. If you delete every hearing, refresh and reopen the demo to restore the original 12. A partial deletion stays after refresh. Uploads require a signed-in diary.

### Enable Google sign-in

1. In [Google Auth Platform](https://console.cloud.google.com/auth/clients), create or select a **Web application** OAuth client. Add `http://127.0.0.1:8012/auth/callback.php` under **Authorized redirect URIs**. If the OAuth app is in testing, add your account as a test user.
2. Set the following variables in the same PowerShell session before starting PHP. If PHP is already running, restart it from that session.

   ```powershell
   $env:GOOGLE_CLIENT_ID = Read-Host 'Google OAuth client ID'
   $env:GOOGLE_CLIENT_SECRET = [System.Net.NetworkCredential]::new(
       '', (Read-Host 'Google OAuth client secret' -AsSecureString)
   ).Password
   $env:GOOGLE_REDIRECT_URI = 'http://127.0.0.1:8012/auth/callback.php'
   ```

For Apache or a different host, set the exact callback URL for that setup in both Google and the PHP configuration. Production uses HTTPS. Keep real OAuth secrets, database credentials, session files, and database exports private. [Google OAuth documentation](https://developers.google.com/identity/protocols/oauth2/web-server)

## How it works

```mermaid
flowchart LR
    Browser["Browser · PHP-rendered HTML, CSS, JavaScript"] <-->|"HTTPS · Fetch API"| App["PHP app · auth and diary API"]
    Browser -->|"Google consent screen"| Google["Google OAuth"]
    Google -->|"Redirect to auth/callback.php"| App
    App <-->|"PDO · prepared statements"| DB[("MySQL or MariaDB")]
    App <-->|"Signed-in diary ID and demo edits"| Session[("PHP session")]
```

PHP checks the session before reading or changing private data. It uses the signed-in diary ID to scope hearing and attachment queries. JavaScript handles search, filtering, sorting, and pagination in the browser. The demo starts from database-backed sample hearings and stores each visitor's changes in their session.

| Path | Role |
| --- | --- |
| [index.php](index.php) | Homepage, sign-in panel, and diary workspace |
| [auth/](auth/) | Google OAuth, session setup, and sign-out |
| [api/lawyers.php](api/lawyers.php) | Open a signed-in diary or initialize the demo |
| [api/entries.php](api/entries.php) | List, create, update, and delete hearings |
| [api/case-files.php](api/case-files.php) | List, upload, download, and remove attachments |
| [assets/](assets/) | Frontend code, styling, animation, and media |
| [database.sql](database.sql) | Schema and seed data for a fresh installation |

## Database schema

```mermaid
erDiagram
    LAWYERS ||--o| GOOGLE_ACCOUNTS : maps_to
    LAWYERS ||--o{ DIARY_ENTRIES : contains
    DIARY_ENTRIES ||--o{ CASE_FILES : has

    LAWYERS {
        int id PK
        varchar name UK
    }
    GOOGLE_ACCOUNTS {
        varbinary google_sub PK
        int lawyer_id FK, UK
    }
    DIARY_ENTRIES {
        int id PK
        int lawyer_id FK
        varchar case_number
        date hearing_date
        time hearing_time
        enum status
        text notes
    }
    CASE_FILES {
        int id PK
        int hearing_id FK
        varchar file_name
        int size_bytes
        mediumblob contents
    }
```

A diary can have many hearings. Each attachment is stored in MySQL with its original hearing and can be shown alongside related hearings in the same matter. Supported attachments are JPG, PNG, WebP, PDF, and DOCX up to 2 MB per file. Remove a hearing's directly attached files before deleting that hearing.

To inspect the installed schema, open your database in phpMyAdmin and choose **Structure** for columns and indexes, **Browse** for rows, or **SQL** to run:

```sql
SHOW TABLES;
SHOW CREATE TABLE diary_entries;
SHOW CREATE TABLE case_files;
```

## Deploy a branch to InfinityFree

1. Back up the existing site files and export the live database through phpMyAdmin.
2. Package the **committed** branch you want to deploy. This PowerShell command creates an archive without the local config, SQL files, or oversized source video:

   ```powershell
   $diaryBranch = 'LD2.0'  # Replace with the branch or commit you want
   $diaryZip = Join-Path $env:TEMP 'lawyers-diary-deploy.zip'
   git archive --format=zip --output="$diaryZip" $diaryBranch -- index.php api auth assets robots.txt sitemap.xml ':(exclude)assets/Supreme Court of India - Seamless Full Animation.mp4'
   ```

3. Extract the ZIP and upload the files to the target domain's `htdocs` folder. Keep the existing production `config.php` in place. Upload the smaller `assets/collage/court-animation-scroll.mp4` and its WebP stills with the assets for the current hero. [InfinityFree upload limits](https://forum.infinityfree.com/t/file-size-and-upload-limits/49308)
4. Keep the OAuth client ID and secret in the hosted config or environment. The original site's callback is `https://lawyersdiary.xo.je/auth/callback.php`.
5. Verify that the homepage and demo open. Sign in over HTTPS and confirm your own diary and case files load.

### Deploy a second UI alongside the original

Give the new domain its own `htdocs` directory and upload the alternate branch there. Copy the production config into the new directory if the two UIs are meant to share one database. In the new site's config, change `GOOGLE_REDIRECT_URI` to the new domain's `/auth/callback.php` and add it as a second authorized redirect URI on the existing Google OAuth client. Keep the original callback registered. Both versions see the same live records, so test edits and deletions in the demo. [InfinityFree domain setup](https://forum.infinityfree.com/t/what-does-subdomain-addon-domain-parked-domain-mean/49234)

### Upgrade an existing database

Back up the database first. In phpMyAdmin, select the database used by the existing site and apply only the migrations it still needs. Use [upgrade_multi_lawyer.sql](upgrade_multi_lawyer.sql) first if the schema predates multiple diaries and set its `USE` statement to the database you intend to upgrade. Then apply the missing migrations in order:

1. [Case numbers](upgrade_case_numbers.sql)
2. [Google account mapping](upgrade_google_auth.sql)
3. [Case file storage](upgrade_case_files.sql)

Use `database.sql` for fresh installations. If two sites share a database, check that both versions support the resulting schema before running a migration.
