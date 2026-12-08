---
name: Опора
description: A private workspace for observing a bodyweight squat.
colors:
  ground: "#f0f2eb"
  paper: "#fbfcf7"
  forest: "#244b43"
  on-forest: "#f1f5ed"
  stage: "#29473e"
  accent: "#ead271"
  pale: "#e1ebd6"
  ink: "#243c34"
  muted: "#607166"
  line: "#d5ded2"
  focus: "#aa742b"
typography:
  display:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(28px, 3vw, 42px)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Manrope, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Manrope, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "Manrope, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Manrope, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.6
rounded:
  status: "4px"
  tag: "5px"
  icon: "7px"
  control: "8px"
  surface: "12px"
spacing:
  compact: "8px"
  small: "12px"
  medium: "16px"
  inset: "20px"
  section: "24px"
  workspace: "26px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  button-quiet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  button-secondary:
    backgroundColor: "{colors.forest}"
    textColor: "white"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  button-stop:
    backgroundColor: "#f0deda"
    textColor: "#783b31"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  button-stage:
    backgroundColor: "{colors.pale}"
    textColor: "{colors.forest}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  navigation-active:
    backgroundColor: "{colors.pale}"
    textColor: "{colors.forest}"
    rounded: "{rounded.control}"
    padding: "13px 10px"
  status-ready:
    backgroundColor: "#e4eddc"
    textColor: "#3b5f38"
    rounded: "{rounded.status}"
    padding: "3px 7px"
  insight-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "21px 22px 23px"
  playback-range:
    width: "100%"
  repetition:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 10px 8px"
---

# Design System: Опора

## Overview

**Creative North Star: "Movement-study workspace"**

This document records the implemented prototype, extracted from `src/tokens.css`, `src/styles.css`, `src/App.tsx`, and `src/Stage.tsx`. The working metaphor describes the current implementation; it is not a claim that the user approved a named aesthetic or a standing design workflow.

Deep eucalyptus navigation anchors a pale sage workspace. A dark movement stage holds the video or a clearly labelled synthetic diagram, with compact evidence and instructions beside it. Warm yellow marks the upload action; typography and selection carry the hierarchy with little decorative depth.

**Key Characteristics:**

- Eucalyptus navigation, sage ground, and a warm yellow action.
- Manrope throughout, with compact labels and prominent measured values.
- Video, repetitions, and observations form one reading sequence.
- Fine dividers and tonal surfaces provide structure.
- Synthetic examples and incomplete observations remain visibly labelled.

The frontmatter is the normative documentation snapshot of reusable values. Runtime CSS remains the implementation authority: update this snapshot and its sidecar together when the implementation changes. The sidecar extends these tokens with metadata and component previews; it does not create another primitive token scale.

## Colors

The palette is muted green with one warm action accent. The frontmatter preserves the exact CSS custom-property values and names.

Primary: `forest` anchors navigation, secondary actions, and active controls; `on-forest` provides its light text. `stage` creates a distinct dark field for movement.

Secondary: `accent` highlights upload and analysis actions, the brand mark, and text selection. `pale` marks active navigation and the stage upload control.

Neutral: `ground` is the overall canvas, `paper` the contextual card, `ink` the main text, `muted` supporting text, and `line` the fine divider system. `focus` is the warm keyboard-focus outline.

Status badges use subdued green for available data and warm amber for both partial results and rejected recordings. Error and stop controls use muted terracotta. These are state treatments, not technique or safety scores.

## Typography

Manrope with a sans-serif fallback is used throughout. The frontmatter captures the base hierarchy; individual components use smaller supporting text. Main headings are balanced, medium weight, and slightly tightly tracked. At phone widths the main heading becomes (31px).

Section headings use the headline role; card subheadings use the title role. Supporting copy is generally (10–13px), with longer guide paragraphs at (13px) and a (1.85) line height. Controls use the label role. There is no separate mono or display family.

Report values use (24px) medium-weight numerals, increasing to (26px) on phones. The live counter uses (65px). Time, metrics, and live counts use tabular numerals so updates do not shift their width. Russian labels remain in sentence case.

## Layout

The desktop shell pairs a sticky (224px) navigation rail with a flexible main region capped at (1700px). Main horizontal padding is fluid, from (22px) to (52px). The workspace pairs a flexible video column with a (292px) evidence column and the workspace spacing token.

At widths of at least (1500px), the evidence column becomes (320px). At or below (1180px), navigation narrows to (190px), the evidence column to (260px), and header actions move below the title. At or below (900px), the rail becomes (160px), the workspace becomes one column, and metrics run horizontally. At or below (640px), the rail becomes a compact top bar with icon navigation and main padding uses the inset token. Accessible names remain on controls whose visible text is hidden.

The movement stage uses an aspect ratio of (1.48), widening to (1.7) on large screens and (1.5) on intermediate screens. Phone layouts allow content-driven stage height. The final media override gives video stages a (360px) minimum height at every width. Video uses contained fitting, and the SVG landmark overlay uses the same dimensions and centred containment.

The repetition strip scrolls horizontally when needed. Selecting a repetition synchronizes its selected button, phase detail, and playback position. Comparison presents two selectable repetitions in two equal columns, preceded by a table of group medians. Defaults are representative repetitions from the first and last groups. Shared playback preserves original speed and freezes the shorter fragment at its end. History uses divided rows; the methodology page uses two text columns that become one at the intermediate breakpoint.

## Elevation & Depth

Depth comes from contrasting surfaces and fine borders. Cards and navigation do not have ambient drop shadows. The selected repetition uses a (1px) outline-like box shadow to strengthen its border. Stage tags and live feedback use translucent fills over the movement field; processing uses a pale scrim over that field. There is no backdrop blur.

## Shapes

Large panels use the surface radius; buttons, repetition controls, and comparison frames use the control radius. Smaller status and overlay tags use the status and tag radii. Icon controls have their own compact radius. Circular dots indicate local analysis or live framing state; text accompanies their meaning.

Icons are restrained line SVGs. Movement landmarks are vector strokes and joint circles; synthetic diagrams include a head circle and a floor line. The interface contains no photographic decoration or generated raster artwork.

## Components

- **Action buttons:** yellow for upload or analysis, paper with a border for camera or cancellation, eucalyptus for saving or completing a session, pale green inside the stage, and terracotta for stop or deletion. Standard controls have a minimum height of (44px). Hover changes fill; disabled controls have reduced opacity and a blocked cursor. All interactive controls have a (3px) focus outline offset by (4px).
- **Navigation:** stacked labelled controls on desktop, with pale active fill; compact icons on phones. Active state remains visible independently of hover.
- **Insight card:** a paper surface with a fine border. It switches among setup instructions, live state, and measured results rather than changing its visual language.
- **Status badge:** compact text identifies available, partial, or unusable data. The separate synthetic-example notice explains that its values were generated programmatically.
- **Playback range:** a native range input with forest accent, bounded width, and an accessible Russian name. The file input is visually hidden and activated by labelled upload controls; there is no visible text-entry field.
- **Repetition button:** small paper tile with a relative duration bar and seconds. Selected state changes fill, border, and meter tone and exposes `aria-pressed`.
- **Movement stage:** contains upload, video, synthetic demo, progress, and live feedback states. The landmark toggle preserves an accessible name even when its visible label disappears on phones.

Button fills transition over (180ms) with ease-out. The loading icon rotates over (1.1s) linearly. Reduced-motion mode removes animation and transitions. There are no decorative entrance animations.

## Do's and Don'ts

These are continuity checks derived from the implementation, not additional user preferences.

- Do keep the video, selected repetition, and corresponding measurements synchronized.
- Do keep synthetic examples explicitly labelled in both the stage and the report.
- Do preserve keyboard focus and accessible names on compact mobile controls.
- Do use measured values and text labels together with status color.
- Don't imply that green status means safe or correct technique.
- Don't add ambient card shadows to the current flat surface hierarchy.
- Don't substitute decorative imagery for the user's video or the labelled diagram.
- Don't turn the prototype's limitations into fine print disconnected from the report.

## Camera preparation and evidence update

The camera header becomes compact during setup and recording. A single status
message sits immediately above the image, including on phones. A dashed accent
frame provides a placement guide; named visibility checks remain in the side
panel. Two seconds of continuous usable standing frames precede a three-second
countdown. A missing frame restarts preparation. Preparation is never recorded.
The countdown uses large tabular numerals on a solid forest surface; green
visibility means observable landmarks, not safe technique.

Comparison uses native labelled selects, a semantic measurements table and one
shared transport. On phones the play button takes the full row. Audio is optional,
synthesized locally and described beside its checkbox. No new palette or typeface
was introduced. Runtime additions are in App.tsx, Comparison.tsx and styles.css.
