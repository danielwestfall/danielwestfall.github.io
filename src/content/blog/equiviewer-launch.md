---
title: 'Introducing EquiViewer: Audio Description for the Videos You Already Watch'
description: 'EquiViewer lets anyone add spoken audio descriptions to an existing YouTube video, or turn a how-to video into hands-free, voice-controlled steps. Try the proof-of-concept demo right here on codea11y.dev.'
pubDate: 'Sep 25 2026'
heroImage: '@assets/projects/equiviewer.png'
heroImageAlt: 'The EquiViewer About page in the codea11y.dev light theme, headed About EquiViewer: Bridging the gap in media accessibility and interactive learning.'
---

Audio description is one of the most important and most neglected parts of media accessibility. WCAG 2.2 asks for it at Level AA (1.2.5), yet almost none of the video people actually watch has it. The person who needs it can't add it, because they don't own the video. The person who owns the video usually doesn't know how, and doesn't have the budget to re-edit and re-upload.

**[EquiViewer](/equiviewer/video/)** takes the video out of that equation. It's an accessible player that sits on top of an existing YouTube video and lets *anyone* add a description track to it, with no video editing and no re-upload.

The version on this site is a **proof-of-concept demo**. It runs entirely in your browser: no account, no server, no database.

## Audio description, layered on top

In the **AD Editor**, you load a YouTube video, pause where something important happens on screen, and write what a viewer is missing. EquiViewer speaks your description at that moment using the browser's built-in text-to-speech.

For each description you choose how it plays:

- **Pause** the video while the description is read (extended audio description), or
- **Duck** the video's volume so the description mixes over it, for short cues that fit a natural gap.

You can choose the voice and speaking rate, and viewers can turn on on-screen captions of the description text if they want to read along.

Timing matters more than it sounds. A description that lands two seconds late describes the wrong shot. EquiViewer measures how long each description actually takes to speak on the viewer's device, rather than estimating from word count, and schedules around that.

## Hands-free DIY mode

The second mode came from a different problem: following a how-to video when your hands are covered in flour, sawdust or engine grease.

In the **DIY editor** you break a video into named steps (Step 1: 0:30–1:15, and so on). In the **DIY Player**, each step loops until you're ready, and you control it by voice: say "next step" to move on, or "pause" and "play". Commands are fully customisable, work in dozens of languages, and can be exported and imported as a settings file.

That's an accessibility feature for people with limited mobility and a convenience for everyone else, which is usually how the best accessibility features work.

## Your tracks stay with you

In the demo, everything you write is saved in your own browser as you go. Nothing is uploaded. To keep a track, move it to another device or hand it to someone else, download it as a JSON file and import it on the other end. You can also export descriptions as SSML or DAPT (the W3C's audio description profile) for use in other tools.

The demo's default video comes with a short sample track, so you can hear pause and duck playback straight away. It explains the two modes rather than describing the video, so it's a starting point, not an example of good description.

The full version of EquiViewer goes further, with accounts and a shared library. Anyone watching the same video can use a track someone else wrote, and vote the best ones up. That needs a server and a database, so the portfolio demo leaves it out.

## Helping low-vision viewers see the picture

Description helps people who can't see the screen. The newest features, included in the demo, are for people who can see it, but not well:

- **Adjust video for my vision:** whole-frame filters for specific needs such as low contrast sensitivity, remembered on your device.
- **Visual remediation cues:** an author can point at a region of the frame (the grey cat on the grey sofa) and have EquiViewer raise the contrast inside just that region, spotlight it, or overlay a marker.

Nothing here can analyse a YouTube frame automatically, because browsers rightly don't let a page read pixels from another site's video. So the author points and the engine amplifies. That keeps a human's judgement in the loop, which is where it belongs.

## A new look

EquiViewer used to have its own amber "cinema" theme. It now uses the same colours, type and focus styles as this site and [Tracking WCAG](https://codea11y.dev/trackingwcag3/), and it now lives on this site at [codea11y.dev/equiviewer](/equiviewer/video/), with a small bar at the top linking back to the rest of the site. The change also fixed a real problem: the old amber buttons carried white text at about 2.4:1 contrast, well under the 4.5:1 WCAG asks for. More on that in [Three Projects, One Accessible Home](/blog/unifying-codea11y/).

## Try it

Open the **[EquiViewer demo](/equiviewer/video/)**, paste a YouTube link, and describe the first thing a listener would miss. Download the track when you're done, because it lives only in your browser. If you use a screen reader or voice control and something gets in your way, I want to hear about it.
