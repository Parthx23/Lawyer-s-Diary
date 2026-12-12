<?php
if (!empty($_SERVER['PATH_INFO'])) {
    http_response_code(404);
    $directory = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME']));
    $home = htmlspecialchars(rtrim($directory, '/') . '/', ENT_QUOTES, 'UTF-8');
    ?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Page not found | Lawyer’s Diary</title>
  <link rel="icon" href="<?= $home ?>assets/favicon.ico" sizes="16x16 32x32">
  <link rel="stylesheet" href="<?= $home ?>assets/style.css">
  <link rel="stylesheet" href="<?= $home ?>assets/entrance.css">
</head>
<body>
  <main class="shell missing-page">
    <p>Lawyer’s Diary</p>
    <h1>Page not found</h1>
    <a class="cover-link" href="<?= $home ?>"><span aria-hidden="true">&larr;</span> Back to the diary</a>
  </main>
</body>
</html>
    <?php
    exit;
}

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
  <link rel="canonical" href="https://lawyersdiary.xo.je/">
  <meta name="twitter:card" content="summary_large_image">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Lawyer’s Diary">
  <meta property="og:description" content="A private register for cases and court hearings.">
  <meta property="og:url" content="https://lawyersdiary.xo.je/">
  <meta property="og:image" content="https://lawyersdiary.xo.je/assets/lawyers-diary-banner.png">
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
<main id="landing">
  <svg width="0" height="0" aria-hidden="true" style="position: absolute">
    <filter id="justice-detail" color-interpolation-filters="sRGB">
      <feConvolveMatrix order="3" kernelMatrix="0 -.16 0 -.16 1.64 -.16 0 -.16 0" preserveAlpha="true"/>
    </filter>
  </svg>
  <div class="landing-backdrop" aria-hidden="true">
    <div class="cover-art">
      <div class="postcard-canvas">
        <div class="postcard-assemblage">
          <?php foreach ([
              ['townhouse', -5, -2, 23, -14, 0.20, -4],
              ['cathedral', 33, -1, 32, -8, 0.27, -4],
              ['clocktower', 69, 10, 20, 10, 0.26, 4],
              ['mansard', 13, -1, 30, 12, 0.23, 4],
              ['brick-tower', 58, -3, 22, -12, 0.19, -5],
              ['portico', 77, -4, 28, 9, 0.24, 4],
          ] as [$fragment, $x, $bottom, $width, $drift, $rise, $tilt]): ?>
            <img class="postcard-piece" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
              data-src="<?= versionedAsset('assets/collage/postcard-' . $fragment . '.webp') ?>"
              alt="" decoding="async" fetchpriority="low"
              style="--fragment-x: <?= $x ?>%; --fragment-bottom: <?= $bottom ?>%; --fragment-width: <?= $width ?>%;"
              data-drift="<?= $drift ?>" data-rise="<?= $rise ?>" data-tilt="<?= $tilt ?>">
          <?php endforeach; ?>
        </div>
      </div>
    </div>
    <div class="entry-art"></div>
    <div class="landing-shade"></div>
  </div>
  <div class="justice-rail" aria-hidden="true">
    <div class="justice-media">
      <img src="<?= versionedAsset('assets/collage/justice-tripo-front.webp') ?>" alt="" width="384" height="504" decoding="async" fetchpriority="low">
      <canvas width="384" height="504" data-sheets="<?= implode(' ', array_map(
          static fn (int $sheet): string => versionedAsset('assets/collage/justice-tripo-' . $sheet . '.webp'),
          range(1, 10)
      )) ?>"></canvas>
    </div>
  </div>
  <section class="court-cover" id="cover" aria-labelledby="coverTitle">
    <div class="court-poster" id="courtPoster" tabindex="-1">
      <div class="cover-top">
        <div class="cover-brand"><span class="cover-seal" aria-hidden="true">&#9878;</span> Lawyer’s Diary</div>
        <a class="cover-link" href="#sign-in"><?= $signedIn ? 'Open diary' : 'Sign in' ?> <span aria-hidden="true">&nearr;</span></a>
      </div>
      <div class="court-scene">
        <div class="film-layer" aria-hidden="true">
          <video class="court-film" id="courtFilm" muted playsinline preload="none"
            poster="<?= versionedAsset('assets/media/court-to-chamber.webp') ?>"
            data-src="<?= versionedAsset('assets/media/court-to-chamber.mp4') ?>"<?= PHP_SAPI === 'cli-server' ? ' data-buffer-film' : '' ?>></video>
          <div class="film-progress"></div>
        </div>
        <div class="cover-type">
          <p class="court-session">Court in session</p>
          <h1 id="coverTitle" aria-label="Lawyer’s Diary"><span class="cover-title-line">Lawyer’s</span> <em class="cover-title-line">Diary</em></h1>
          <p class="cover-description">A private register for cases and court hearings.</p>
        </div>
        <div class="cover-bottom">
          <p class="film-scroll-hint" aria-hidden="true">Scroll to explore</p>
          <a class="cover-scroll" href="#sign-in"><span>Continue to the diary</span><span class="scroll-arrow" aria-hidden="true">&darr;</span></a>
        </div>
      </div>
    </div>
    <div class="film-track" id="filmTrack" aria-hidden="true"></div>
  </section>

  <button class="cover-link sound-toggle" id="landingSound" type="button" aria-pressed="false" title="Enable ambient audio"><span aria-hidden="true">&#9834;</span> Sound</button>
  <audio id="landingAudio" src="<?= versionedAsset('assets/collage/diary-ambience.mp3') ?>" preload="none" loop></audio>
  <section class="entry-chapter" id="sign-in" aria-labelledby="signInTitle" tabindex="-1">
    <div class="shell">
      <a class="back-cover" href="#cover"><span aria-hidden="true">&uarr;</span> Back to cover</a>
      <div class="entry-spread">
        <div class="entry-page">
          <p class="entry-kicker"><img src="<?= versionedAsset('assets/collage/scale.svg') ?>" alt="" width="24" height="24"> Hearing Diary</p>
          <h2 id="signInTitle">Sign in,<br><em>Your <span>Honor.</span></em></h2>
          <p class="landing-intro"><?= $signedIn ? 'Your private hearing diary is ready.' : 'Use your Google account to open your private hearing diary.' ?></p>
          <img class="entry-engraving" src="<?= versionedAsset('assets/collage/sign-in-engraving.webp') ?>" alt="" width="720" height="720" loading="lazy" decoding="async">
          <div class="sign-in-actions">
            <?php if ($signedIn): ?>
              <button class="button primary" id="openDiaryButton" type="button">Open my diary <span aria-hidden="true">&rarr;</span></button>
              <form action="auth/logout.php" method="post" id="signOutForm">
                <input type="hidden" name="csrf" value="<?= $csrf ?>">
                <button class="text-button" type="submit">Sign out</button>
              </form>
            <?php elseif ($googleReady): ?>
              <a class="button google-sign-in" id="googleSignIn" href="auth/google.php">
                <span class="google-sign-in-mark"><img src="<?= versionedAsset('assets/collage/google-g.png') ?>" alt="" width="20" height="20"></span>
                <span class="google-sign-in-label">Continue with Google</span>
                <span class="google-sign-in-arrow" aria-hidden="true">&rarr;</span>
              </a>
            <?php else: ?>
              <button class="button google-sign-in" type="button" aria-describedby="googleSignInHelp" disabled>
                <span class="google-sign-in-mark"><img src="<?= versionedAsset('assets/collage/google-g.png') ?>" alt="" width="20" height="20"></span>
                <span class="google-sign-in-label">Continue with Google</span>
                <span class="google-sign-in-arrow" aria-hidden="true">&rarr;</span>
              </button>
              <p class="landing-help" id="googleSignInHelp">Google sign-in needs an OAuth client. The demo is available below.</p>
            <?php endif; ?>
          </div>
          <div class="demo-access">
            <button class="text-button" id="openDemoButton" type="button">Open demo diary <span aria-hidden="true">&nearr;</span></button>
            <span>Demo changes reset when you refresh the page.</span>
          </div>
          <p class="error" id="lawyerError" role="alert"<?= $signInMessage === '' ? ' hidden' : '' ?>><?= htmlspecialchars($signInMessage, ENT_QUOTES, 'UTF-8') ?></p>
          <noscript><p class="error">Enable JavaScript to open a diary.</p></noscript>
        </div>
      </div>
    </div>
  </section>
</main>

<main class="workspace" id="workspace" hidden>
  <div class="diary-volume book-spread">
  <div class="diary-cover-edge" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="diary-dashboard" id="diaryDashboard">
    <section class="hero" aria-labelledby="workspaceTitle">
      <div class="hero-content">
        <p class="eyebrow" id="todayLabel"></p>
        <h2 class="workspace-title" id="workspaceTitle" tabindex="-1">Hearing <em>diary</em></h2>
        <p class="diary-owner" id="welcomeName"></p>
      </div>
      <button class="button primary add-button" id="addEntryBtn" type="button"><span aria-hidden="true">+</span> Add hearing</button>
    </section>
    <section class="diary-index" aria-labelledby="registerTitle">
      <div class="diary-index-header">
        <div class="brand"><span class="brand-mark" aria-hidden="true">&#9878;</span><span>Lawyer’s Diary</span></div>
        <button class="button secondary" id="signOutBtn" type="button">Sign out <span aria-hidden="true">&rarr;</span></button>
      </div>
      <div class="register-head">
        <h2 id="registerTitle">Case register</h2>
        <div class="register-tools">
          <button class="text-button" id="clearFilters" type="button" hidden>Clear filters</button>
          <div class="view-switch" role="group" aria-label="Hearing view">
            <button id="showCalendar" type="button" aria-pressed="true">Calendar</button>
            <button id="showRegister" type="button" aria-pressed="false">Register</button>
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
        <label><span id="statusFilterLabel">Status</span><select id="statusFilter" aria-labelledby="statusFilterLabel"><option value="">All statuses</option><option value="active">Active (upcoming and adjourned)</option><option>Upcoming</option><option>Completed</option><option>Adjourned</option></select></label>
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
    </section>
    <section class="register" aria-labelledby="registerTitle">
      <div class="results-bar">
        <p id="resultCount" role="status">Loading hearings…</p>
        <label class="sort-control">Sort by <select id="sortOrder"><option value="asc">Earliest date</option><option value="desc">Latest date</option><option value="client">Client name</option></select></label>
      </div>
      <section class="hearing-calendar" id="hearingCalendar" aria-labelledby="calendarMonth" hidden>
        <div class="calendar-header">
          <div>
            <h3 id="calendarMonth" aria-live="polite"></h3>
            <p id="calendarSummary" role="status"></p>
          </div>
          <div class="calendar-navigation">
            <button class="button secondary" id="previousMonth" type="button" aria-label="Previous month">&larr;</button>
            <button class="button secondary" id="currentMonth" type="button">This month</button>
            <button class="button secondary" id="nextMonth" type="button" aria-label="Next month">&rarr;</button>
          </div>
        </div>
        <p class="calendar-mobile-hint">Tap a date to see full case names.</p>
        <table class="calendar-table" aria-labelledby="calendarMonth">
          <thead><tr><th scope="col" abbr="Monday">Mon</th><th scope="col" abbr="Tuesday">Tue</th><th scope="col" abbr="Wednesday">Wed</th><th scope="col" abbr="Thursday">Thu</th><th scope="col" abbr="Friday">Fri</th><th scope="col" abbr="Saturday">Sat</th><th scope="col" abbr="Sunday">Sun</th></tr></thead>
          <tbody id="calendarDays"></tbody>
        </table>
        <section class="calendar-day-sheet" id="calendarDaySheet" aria-labelledby="calendarDayTitle" hidden>
          <div class="calendar-header">
            <h4 id="calendarDayTitle" tabindex="-1"></h4>
            <button class="button secondary" id="openCalendarDocket" type="button">View daily docket</button>
          </div>
          <ul id="calendarDayHearings"></ul>
          <p id="calendarDayEmpty" hidden>No hearings scheduled for this date.</p>
        </section>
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
        <button class="button secondary" id="messageAction" type="button" hidden>Try again</button>
      </div>
      <nav class="pagination" id="pagination" aria-label="Register pages" hidden>
        <span id="pageLabel"></span>
        <div><button class="button secondary" id="previousPage" type="button" aria-label="Previous page">&larr;</button><button class="button secondary" id="nextPage" type="button" aria-label="Next page">&rarr;</button></div>
      </nav>
    </section>

    <aside class="diary-summary">
      <section class="metrics" aria-label="Hearing totals">
        <div class="metric"><span>All hearings</span><strong id="totalCount">…</strong></div>
        <div class="metric metric-upcoming"><span>Upcoming</span><strong id="upcomingCount">…</strong></div>
        <div class="metric metric-completed"><span>Completed</span><strong id="completedCount">…</strong></div>
        <div class="metric metric-adjourned"><span>Adjourned</span><strong id="adjournedCount">…</strong></div>
      </section>
      <section class="agenda" aria-labelledby="agendaTitle">
        <h2 id="agendaTitle">Next on the docket</h2>
        <ul id="nextHearings" class="agenda-list"></ul>
      </section>
    </aside>
  </div>
    <section class="record-frame" id="recordView" aria-labelledby="recordTitle" hidden>
          <div class="record-toolbar">
            <button class="button secondary" type="button" id="closeRecord"><span aria-hidden="true">&larr;</span> <span id="recordBackLabel">Back to diary</span></button>
          </div>
          <div class="record-book">
            <section class="record-page record-page-left" aria-labelledby="recordTitle">
              <span class="record-folio" id="recordLeftPage"></span>
              <p class="eyebrow record-number" id="recordNumber"></p>
              <h2 class="record-title" id="recordTitle" tabindex="-1"></h2>
              <h3 class="record-section-title">Case overview</h3>
              <dl id="recordDetails" class="record-details"></dl>
              <section class="matter-history" id="matterHistory" aria-labelledby="historyTitle" hidden>
                <h3 class="record-section-title" id="historyTitle">Other hearing dates</h3>
                <ul id="historyList"></ul>
              </section>
              <button class="record-arrow" id="previousRecord" type="button" aria-label="Previous hearing pages" aria-keyshortcuts="ArrowLeft">&larr;</button>
            </section>
            <section class="record-page record-page-right" aria-labelledby="recordNotesTitle">
              <span class="record-folio" id="recordRightPage"></span>
              <div class="record-notes"><h3 class="record-section-title" id="recordNotesTitle">Hearing notes</h3><p id="recordNotes"></p></div>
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
              <p class="error" id="recordError" role="alert" hidden></p>
              <div class="modal-actions">
                <button class="button primary" id="editRecord" type="button">Edit hearing</button>
                <button class="button secondary" id="scheduleNext" type="button">Schedule next hearing</button>
                <button class="button danger" id="deleteRecord" type="button">Delete hearing</button>
              </div>
              <button class="record-arrow" id="nextRecord" type="button" aria-label="Next hearing pages" aria-keyshortcuts="ArrowRight">&rarr;</button>
            </section>
            <div class="record-turn" id="recordTurn" aria-hidden="true" inert hidden>
              <div class="record-underpage"></div>
              <div class="record-turn-shadow"></div>
              <?php $leafSections = 16; ?>
              <div class="record-leaf" style="--leaf-sections: <?= $leafSections ?>">
                <?php for ($section = 0; $section < $leafSections; $section++): ?>
                  <div class="record-leaf-section" style="--leaf-index: <?= $section ?>">
                    <div class="record-leaf-face record-leaf-front"></div>
                    <div class="record-leaf-face record-leaf-back"></div>
                  </div>
                <?php endfor; ?>
              </div>
            </div>
          </div>
    </section>
  </div>
</main>

<audio id="pageTurnSound" src="<?= versionedAsset('assets/collage/page-turn.mp3') ?>" preload="auto"></audio>
<div class="folio-transition" id="folioTransition" aria-hidden="true" hidden>
  <div class="folio-stage">
    <div class="folio-scrim"></div>
    <div class="folio-light"></div>
    <div class="folio-shadow"></div>
    <div class="folio-model">
      <div class="folio-pages"><span id="folioGreeting">Hearing diary</span><i></i></div>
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
<script src="<?= versionedAsset('assets/calendar.js') ?>" defer></script>
<script src="<?= versionedAsset('assets/case-files.js') ?>" defer></script>
<script src="<?= versionedAsset('assets/app.js') ?>" defer></script>
</body>
</html>
