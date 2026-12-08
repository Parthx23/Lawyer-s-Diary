<?php
require_once __DIR__ . '/auth/session.php';
require_once __DIR__ . '/auth/oauth.php';

$signedIn = isset($_SESSION['lawyer']);
$googleReady = googleConfig() !== null;
$openAfterSignIn = $signedIn && !empty($_SESSION['open_after_sign_in']);
$signInMessage = $_SESSION['sign_in_message'] ?? '';
$csrf = htmlspecialchars($_SESSION['csrf'], ENT_QUOTES, 'UTF-8');
unset($_SESSION['open_after_sign_in'], $_SESSION['sign_in_message']);
session_write_close();

function versionedAsset(string $path): string {
    return $path . '?v=' . filemtime(__DIR__ . '/' . $path);
}
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="csrf-token" content="<?= $csrf ?>">
  <meta name="theme-color" content="#301419">
  <meta name="description" content="Open Lawyer’s Diary to find cases, track court hearings, and review hearing notes.">
  <title>Lawyer’s Diary</title>
  <link rel="icon" href="assets/favicon.ico" sizes="16x16 32x32">
  <link rel="preload" href="assets/fonts/fraunces.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="assets/fonts/fraunces-italic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="<?= versionedAsset('assets/style.css') ?>">
  <link rel="stylesheet" href="<?= versionedAsset('assets/entrance.css') ?>">
  <link rel="stylesheet" href="<?= versionedAsset('assets/diary.css') ?>">
  <link rel="stylesheet" href="<?= versionedAsset('assets/workbench.css') ?>">
</head>
<body<?= $openAfterSignIn ? ' data-open-after-sign-in' : '' ?>>
<a class="skip-link" id="skipLink" href="#sign-in">Skip to sign in</a>
<header class="masthead" id="workspaceHeader" hidden>
  <div class="shell masthead-inner">
    <div class="brand"><span class="brand-mark" aria-hidden="true">&#9878;</span><span>Lawyer’s Diary</span></div>
    <div class="masthead-actions" id="diaryActions" hidden>
      <span class="lawyer-name" id="currentLawyerName"></span>
      <button class="button switch-button" id="changeLawyerBtn" type="button">Switch diary <span aria-hidden="true">&rarr;</span></button>
    </div>
  </div>
</header>

<main id="landing">
  <div class="entrance-stage" id="entranceStage">
  <section class="court-cover" id="cover" aria-labelledby="coverTitle">
    <div class="court-poster" id="courtPoster" tabindex="-1">
      <div class="cover-top">
        <div class="cover-brand"><span class="cover-seal" aria-hidden="true">&#9878;</span> Lawyer’s Diary</div>
        <a class="cover-link" href="#sign-in">Sign in <span aria-hidden="true">&darr;</span></a>
      </div>
      <div class="cover-collage" aria-hidden="true">
        <img class="cutout newsprint-top" src="assets/collage/newsprint.webp" srcset="assets/collage/newsprint-small.webp 320w, assets/collage/newsprint.webp 660w" sizes="(max-width: 720px) 53vw, 32vw" alt="" width="660" height="419" fetchpriority="low" decoding="async">
        <img class="cutout law-books" src="assets/collage/books.webp" srcset="assets/collage/books-small.webp 320w, assets/collage/books.webp 656w" sizes="(max-width: 720px) 37vw, 27vw" alt="" width="656" height="474" fetchpriority="low" decoding="async">
        <img class="cutout judge-gavel" src="assets/collage/gavel.webp" srcset="assets/collage/gavel-small.webp 320w, assets/collage/gavel.webp 660w" sizes="(max-width: 720px) 46vw, 32vw" alt="" width="660" height="477" fetchpriority="low" decoding="async">
        <img class="cutout justice-scales" src="assets/collage/scales.webp" srcset="assets/collage/scales-small.webp 320w, assets/collage/scales.webp 543w" sizes="(max-width: 720px) 43vw, 25vw" alt="" width="543" height="500" fetchpriority="low" decoding="async">
        <img class="cutout newsprint-bottom" src="assets/collage/newsprint.webp" srcset="assets/collage/newsprint-small.webp 320w, assets/collage/newsprint.webp 660w" sizes="(max-width: 720px) 53vw, 32vw" alt="" width="660" height="419" fetchpriority="low" decoding="async">
      </div>
      <div class="cover-type">
        <h1 id="coverTitle">Lawyer’s <em>Diary</em></h1>
        <p>The court hearing register</p>
      </div>
      <div class="cover-statue" aria-hidden="true">
        <img src="<?= versionedAsset('assets/collage/lady-justice-cutout.webp') ?>" alt="" width="584" height="1000" decoding="async">
      </div>
      <a class="cover-scroll" href="#sign-in"><span>Scroll to enter</span><span class="scroll-arrow" aria-hidden="true">&darr;</span></a>
    </div>
  </section>

  <section class="entry-chapter" id="sign-in" aria-labelledby="signInTitle" tabindex="-1">
    <div class="entry-backdrop" aria-hidden="true"></div>
    <div class="shell">
      <a class="back-cover" href="#cover"><span aria-hidden="true">&uarr;</span> Back to cover</a>
      <div class="entry-spread">
        <div class="entry-cover" aria-hidden="true">
          <div class="entry-cover-frame">
            <span class="cover-seal">&#9878;</span>
            <p>Hearing<br><em>register</em></p>
            <img src="assets/collage/books.webp" srcset="assets/collage/books-small.webp 320w, assets/collage/books.webp 656w" sizes="(max-width: 560px) 50vw, 36vw" alt="" width="656" height="474" loading="lazy" decoding="async">
          </div>
        </div>
        <div class="entry-page">
          <h2 id="signInTitle">Sign in,<br><em>Your Honor.</em></h2>
          <p class="landing-intro"><?= $signedIn ? 'Your private hearing diary is ready.' : 'Use your Google account to open your private hearing diary.' ?></p>
          <div class="sign-in-actions">
            <?php if ($signedIn): ?>
              <button class="button primary" id="openDiaryButton" type="button">Open my diary <span aria-hidden="true">&rarr;</span></button>
              <form action="auth/logout.php" method="post">
                <input type="hidden" name="csrf" value="<?= $csrf ?>">
                <button class="text-button" type="submit">Sign out</button>
              </form>
            <?php elseif ($googleReady): ?>
              <a class="button google-sign-in" id="googleSignIn" href="auth/google.php">Continue with Google <span aria-hidden="true">&rarr;</span></a>
            <?php else: ?>
              <button class="button google-sign-in" type="button" disabled>Continue with Google</button>
              <p class="landing-help">Google sign-in needs an OAuth client. The demo is available below.</p>
            <?php endif; ?>
          </div>
          <div class="demo-access">
            <button class="text-button" id="openDemoButton" type="button">Open demo diary <span aria-hidden="true">&nearr;</span></button>
            <span>Practice with sample hearings in this browser session.</span>
          </div>
          <p class="error" id="lawyerError" role="alert"<?= $signInMessage === '' ? ' hidden' : '' ?>><?= htmlspecialchars($signInMessage, ENT_QUOTES, 'UTF-8') ?></p>
          <noscript><p class="error">Enable JavaScript to open a diary.</p></noscript>
        </div>
      </div>
    </div>
  </section>
  </div>
</main>

<main class="shell workspace" id="workspace" hidden>
  <section class="hero" aria-labelledby="workspaceTitle">
    <div class="hero-content">
      <p class="eyebrow" id="todayLabel"></p>
      <h1 id="workspaceTitle" tabindex="-1">Hearing diary</h1>
    </div>
    <button class="button primary add-button" id="addEntryBtn" type="button"><span aria-hidden="true">+</span> Add hearing</button>
  </section>

  <section class="metrics" aria-label="Hearing totals">
    <div class="metric"><span>All hearings</span><strong id="totalCount">–</strong></div>
    <div class="metric metric-upcoming"><span>Upcoming</span><strong id="upcomingCount">–</strong></div>
    <div class="metric metric-completed"><span>Completed</span><strong id="completedCount">–</strong></div>
    <div class="metric metric-adjourned"><span>Adjourned</span><strong id="adjournedCount">–</strong></div>
  </section>

  <div class="workspace-grid">
    <section class="register panel" aria-labelledby="registerTitle">
      <div class="register-head">
        <h2 id="registerTitle">Case register</h2>
        <div class="register-tools">
          <button class="text-button" id="clearFilters" type="button" hidden>Clear filters</button>
          <div class="view-switch" role="group" aria-label="Hearing view">
            <button id="showRegister" type="button" aria-pressed="true">Register</button>
            <button id="showCalendar" type="button" aria-pressed="false">Calendar</button>
          </div>
        </div>
      </div>
      <div class="filters">
        <label class="search-field">
          <span>Search hearings</span>
          <span class="search-input">
            <img src="assets/collage/desk-glass.webp" alt="" width="24" height="17" loading="lazy" decoding="async">
            <input id="searchInput" type="search" placeholder="Case, client, or notes">
          </span>
        </label>
        <label><span id="statusFilterLabel">Status</span><select id="statusFilter" aria-labelledby="statusFilterLabel"><option value="">All statuses</option><option>Upcoming</option><option>Completed</option><option>Adjourned</option></select></label>
        <label><span id="courtFilterLabel">Court</span><select id="courtFilter" aria-labelledby="courtFilterLabel"><option value="">All courts</option></select></label>
        <details class="date-filter" id="dateFilterMenu">
          <summary>Date range</summary>
          <div class="date-fields">
            <label>From<input id="startDate" type="date" aria-describedby="dateError"></label>
            <label>Through<input id="endDate" type="date" aria-describedby="dateError"></label>
            <p class="error" id="dateError" hidden></p>
          </div>
        </details>
      </div>
      <div class="active-filters" id="activeFilters" aria-label="Active filters" hidden></div>
      <div class="results-bar">
        <p id="resultCount" role="status">Loading hearings…</p>
        <label class="sort-control">Sort by <select id="sortOrder"><option value="asc">Earliest date</option><option value="desc">Latest date</option><option value="client">Client name</option></select></label>
      </div>
      <section class="hearing-calendar" id="hearingCalendar" aria-labelledby="calendarMonth" hidden>
        <div class="calendar-header">
          <h3 id="calendarMonth" aria-live="polite"></h3>
          <div class="calendar-navigation">
            <button class="button secondary" id="previousMonth" type="button" aria-label="Previous month">&larr;</button>
            <button class="button secondary" id="currentMonth" type="button">This month</button>
            <button class="button secondary" id="nextMonth" type="button" aria-label="Next month">&rarr;</button>
          </div>
        </div>
        <table class="calendar-table" aria-labelledby="calendarMonth">
          <thead><tr><th scope="col" abbr="Monday">Mon</th><th scope="col" abbr="Tuesday">Tue</th><th scope="col" abbr="Wednesday">Wed</th><th scope="col" abbr="Thursday">Thu</th><th scope="col" abbr="Friday">Fri</th><th scope="col" abbr="Saturday">Sat</th><th scope="col" abbr="Sunday">Sun</th></tr></thead>
          <tbody id="calendarDays"></tbody>
        </table>
      </section>
      <div class="daily-docket" id="dailyDocket" hidden>
        <h3 id="docketDate" tabindex="-1"></h3>
        <button class="button secondary" type="button" id="printDocket">Print docket</button>
      </div>
      <div class="table-wrap" id="registerTable">
        <table role="table" aria-label="Hearing records">
          <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Hearing date</th><th scope="col" role="columnheader">Case / client</th><th scope="col" role="columnheader">Court</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Details</th></tr></thead>
          <tbody id="entriesBody" role="rowgroup"></tbody>
        </table>
      </div>
      <div class="empty-state" id="registerMessage" hidden>
        <strong id="messageTitle"></strong>
        <p id="messageText"></p>
        <button class="button secondary" id="messageAction" type="button" hidden></button>
      </div>
      <nav class="pagination" id="pagination" aria-label="Register pages" hidden>
        <span id="pageLabel"></span>
        <div><button class="button secondary" id="previousPage" type="button" aria-label="Previous page">&larr;</button><button class="button secondary" id="nextPage" type="button" aria-label="Next page">&rarr;</button></div>
      </nav>
    </section>

    <aside>
      <section class="agenda panel" aria-labelledby="agendaTitle">
        <h2 id="agendaTitle">Next on the docket</h2>
        <ul id="nextHearings" class="agenda-list"></ul>
      </section>
      <section class="agenda court-overview panel" id="courtOverview" aria-labelledby="courtOverviewTitle" hidden>
        <h2 id="courtOverviewTitle">Busiest courts</h2>
        <ul id="courtOverviewList" class="agenda-list"></ul>
      </section>
    </aside>
  </div>
</main>

<div class="folio-transition" id="folioTransition" aria-hidden="true" hidden>
  <div class="folio-stage">
    <div class="folio-scrim"></div>
    <div class="folio-light"></div>
    <div class="folio-shadow"></div>
    <div class="folio-model">
      <div class="folio-pages"><span>Hearing diary</span><i></i></div>
      <div class="folio-ribbon"></div>
      <div class="folio-sheet"></div>
      <div class="folio-sheet"></div>
      <div class="folio-sheet"></div>
      <div class="folio-leaf">
        <div class="folio-front"><span class="folio-seal">&#9878;</span><span>Lawyer’s<br><em>Diary</em></span></div>
        <div class="folio-back"><span class="folio-seal">&#9878;</span></div>
      </div>
    </div>
  </div>
  <div class="folio-wipe"></div>
</div>
<section id="printSheet" aria-label="Printable daily docket" hidden></section>

<dialog id="recordDialog" aria-labelledby="recordTitle" data-lenis-prevent>
  <div class="record-viewport">
  <div class="record-spread">
    <section class="record-page record-page-summary" aria-labelledby="recordTitle">
      <header class="record-heading">
        <p class="eyebrow" id="recordNumber"></p>
        <h2 id="recordTitle" tabindex="-1"></h2>
      </header>
      <dl id="recordDetails" class="record-details"></dl>
    </section>
    <div class="record-page record-page-notes">
      <button class="button icon-button" type="button" id="closeRecord" aria-label="Close hearing details">&times;</button>
      <section class="record-notes" aria-labelledby="recordNotesTitle">
        <h3 id="recordNotesTitle">Hearing notes</h3>
        <p id="recordNotes"></p>
      </section>
      <section class="case-files" aria-labelledby="caseFilesTitle">
        <div class="case-files-heading">
          <h3 id="caseFilesTitle">Case files</h3>
          <span id="caseFilesCount" hidden></span>
        </div>
        <p class="case-files-hint" id="caseFilesHint"></p>
        <form class="case-file-form" id="caseFileForm" hidden>
          <label for="caseFileInput">Attach an image or document</label>
          <input id="caseFileInput" type="file" name="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.docx" aria-describedby="caseFilesHint" required>
          <button class="button secondary" id="caseFileUpload" type="submit">Upload file</button>
        </form>
        <p class="case-file-status" id="caseFilesStatus" role="status" hidden></p>
        <ul class="case-file-list" id="caseFilesList" aria-label="Attached case files"></ul>
      </section>
      <section class="matter-history" id="matterHistory" aria-labelledby="historyTitle" hidden>
        <h3 id="historyTitle">Other hearings in this matter</h3>
        <ul id="historyList"></ul>
      </section>
      <p class="error" id="recordError" role="alert" hidden></p>
      <div class="modal-actions">
        <button class="button danger" id="deleteRecord" type="button">Delete hearing</button>
        <button class="button primary" id="editRecord" type="button">Edit hearing</button>
        <button class="button secondary" id="scheduleNext" type="button">Schedule next hearing</button>
      </div>
    </div>
  </div>
  </div>
  <nav class="record-navigation" aria-label="Browse hearings">
    <button class="button secondary" id="previousRecord" type="button"><span aria-hidden="true">&larr;</span> Previous</button>
    <span id="recordPosition" role="status"></span>
    <button class="button secondary" id="nextRecord" type="button">Next <span aria-hidden="true">&rarr;</span></button>
  </nav>
  <audio id="pageTurnSound" src="<?= versionedAsset('assets/page-turn.mp3') ?>" preload="auto"></audio>
</dialog>

<dialog id="entryDialog" aria-labelledby="modalTitle" data-lenis-prevent>
  <div class="modal-head">
    <h2 id="modalTitle">Add hearing</h2>
    <button class="button icon-button" type="button" id="closeModal" aria-label="Close form">&times;</button>
  </div>
  <form id="entryForm">
    <input type="hidden" name="id">
    <div class="form-grid">
      <label>Client<input name="client_name" required maxlength="120" placeholder="Client name"></label>
      <label>Case<input name="case_title" required maxlength="180" placeholder="Case or matter"></label>
        <label>Court<input name="court_name" required maxlength="160" placeholder="Court name and number"></label>
        <label>Case number (optional)<input name="case_number" maxlength="60" placeholder="e.g. CS 104/2026"></label>
      <label>Hearing date<input name="hearing_date" type="date" required></label>
      <label>Hearing time<input name="hearing_time" type="time" required></label>
      <label>Status<select name="status"><option>Upcoming</option><option>Completed</option><option>Adjourned</option></select></label>
      <label class="full">Notes (optional)<textarea name="notes" rows="3" placeholder="Reminder or next step"></textarea></label>
      <div class="full hearing-attachment" id="hearingAttachment" hidden>
        <label for="hearingFile">Attach a file (optional)</label>
        <input id="hearingFile" type="file" name="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.docx" aria-describedby="hearingFileHint">
        <p class="case-files-hint" id="hearingFileHint"></p>
      </div>
    </div>
    <p class="error" id="formError" role="alert" hidden></p>
    <div class="modal-actions"><button type="button" class="button secondary" id="cancelModal">Cancel</button><button class="button primary" type="submit" id="saveButton">Save hearing</button></div>
  </form>
</dialog>
<div class="toast" id="toast" role="status"></div>
<script src="assets/vendor/gsap.min.js" defer></script>
<script src="assets/vendor/ScrollTrigger.min.js" defer></script>
<script src="assets/vendor/lenis.min.js" defer></script>
<script src="<?= versionedAsset('assets/entrance.js') ?>" defer></script>
<script src="<?= versionedAsset('assets/folio.js') ?>" defer></script>
<script src="assets/calendar.js" defer></script>
<script src="<?= versionedAsset('assets/case-files.js') ?>" defer></script>
<script src="<?= versionedAsset('assets/app.js') ?>" defer></script>
</body>
</html>
