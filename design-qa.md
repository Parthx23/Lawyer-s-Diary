# Sign-in card design QA

The source is the 1448 × 1086 sign-in card image attached to the redesign request. The reference fills its image with the card, so the comparison used a crop of the rendered card at the same state with the Google control enabled. The crop is 753 × 546 from a 1440 × 900 browser viewport at 1× density. The reference and crop were compared at the same displayed width without stretching either image.

## Comparison

- Typography and copy follow the reference's hierarchy. The existing Fraunces and DM Sans faces provide the editorial title and readable body text. The title, introductory copy, Google label, demo label, and reset note remain live text.
- The paper inset, burgundy frame, raised Google button, and two-column desktop layout match the reference's palette and proportions. The card measures 754 CSS pixels wide at the desktop capture. The smaller layout places the engraving beside the introduction.
- The courthouse illustration is a generated transparent engraving with the reference's sepia strokes and burgundy disk. The cropped image shows clean edges at the rendered size. The scales icon uses Tabler Icons, and the Google mark uses the published Google Identity asset. [Tabler Icons](https://tabler.io/icons) · [Google Identity](https://developers.google.com/identity/branding-guidelines)
- The card frame uses a simple inset line in place of the reference's fine corner flourishes. The illustration is a new rendering of the same design motif.

## Corrections and checks

- A narrow-screen test caught stale scroll dimensions when opening sign-in immediately after load. Refreshing Lenis dimensions before navigation restored the expected landing position.
- At 390 pixels, the enlarged statue extended beyond the viewport by four pixels. The final figure placement and clipping removed the horizontal overflow.
- At 320 pixels, the compact button spacing and constrained demo note keep both clear of the fixed sound control. The final capture and geometry checks confirmed the fit.
- The main local preview passed sign-in navigation, focus placement, back navigation, and opening the demo diary. The enabled Google state rendered with the original local OAuth route using an isolated test configuration. Live Google authentication was outside the test configuration. The browser reported no uncaught exceptions during the checks.

final result: passed
