# Lawyer’s Diary

The December 12 presentation needs a memorable opening and a reliable path to the hearing register. The reference supplies the oxblood paper, torn newsprint, and courtroom objects. “Sign in, Your Honor” opens Google sign-in or the sample diary. The PHP, MySQL, and vanilla JavaScript stack keeps the app runnable on the existing local server.

| Concept | Signature moment and anchor | Originality | Fit | Feasibility | Portability |
| --- | --- | ---: | ---: | ---: | ---: |
| The docket collage | Scrolling assembles objects around the title like a cut-paper cover. The objects come from the supplied courtroom reference. | 5 | 5 | 5 | 2 |
| Call to order | A raised gavel lands and reveals the name field like a courtroom opening. The greeting supplies the ritual. | 4 | 4 | 4 | 3 |
| The bound register | A page turn reveals the name field inside a leather cover. The existing diary supplies the structure. | 3 | 5 | 4 | 3 |

The docket collage gives the reference an active role and leaves the name form in a predictable place.

- **Idea** — Open a courtroom collage, then step into the working diary.
- **Metaphor** — A hand-assembled court register.
- **Signature** — The paper and courtroom objects settle into the cover as a single scroll timeline progresses.
- **Emotion** — Formal at first glance, tactile on scroll.
- **Motion** — Cutouts slide in and settle. The scene stays still between gestures, like a laid-out print.
- **Frame** — An ivory masthead surrounded by books, a raised gavel, scales, and torn paper against oxblood.

## Art direction

Oxblood `#552127` grounds the cover, dark oxblood `#301419` frames the diary, linen `#f3ead8` carries the title, `#351e21` is the ink, `#d9cabc` draws rules, and `#a34a48` marks the diary binding. Fraunces does the display work and DM Sans carries form and register text. Both come from Google Fonts with local system fallbacks.

```text
Cover, full bleed         Name entry, asymmetric split        Diary, ledger grid
[mark]        [Sign in]   ┌────────────┬───────────────┐     [diary]     [switch]
 papers       gavel      │ oxblood    │ Your Honor    │     ┌ hearing diary ────┐
     Lawyer’s           │ cover      │ name + open   │     ├ hearing totals ───┤
       Diary            │ book stack │ demo diary    │     ├ register ──┬──────┤
 scales       paper      └────────────┴───────────────┘     │ filters    │docket│
      [scroll]                                                └────────────┴──────┘
```

The cover uses generous outer gutters and near-square controls. The entry spread aligns to the diary gutters, with a straight book seam. On phones the cover cutouts move in the corners and the entry spread stacks. Reduced-motion users see the assembled print and can jump straight to sign-in. Local GSAP and Lenis assets drive the scroll timeline. During a diary switch, the camera tracks the book as the cover moves and the pages follow in succession. The camera pushes into the ruled paper on open and the leather on close, using that surface to reveal the next screen. The close restores the top of the sign-in chapter and focuses the available diary action. The motion skips under reduced motion.

The register and calendar share the ledger’s ruled lines and paper. The month grid presents hearing counts by date. Selecting a date opens that day’s printable hearing list. Case numbers appear with the client, while related hearing dates sit under the notes in the record detail.

The sign-in spread uses a single book-stack cutout. A small magnifier marks the register search field. Lenis smooths wheel scrolling across the landing page and diary, with native scrolling for dialogs and reduced motion. The Case files panel uses ruled list rows and puts the filename, download link, and remove action together inside the hearing details.
