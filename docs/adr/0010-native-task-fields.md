# 0010 · Native optional task fields

Accepted · 2026-12-29. Supersedes ADR 0009.

## Context

The custom calendar changed the platform experience and left optional time unaddressed. The previous description of iOS reset was incomplete. [WebKit](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKDateTimeInputControl.mm) resets the picker display and also requests an empty input value.

## Decision and consequences

Use native date and time inputs. Write saved values to the live input property and leave the default empty. Read the field on input, change and blur. Keep a localized clear action for each optional field because a web app cannot intercept a system button that leaves the DOM unchanged. Profile times remain required for timed profiles.

This preserves platform controls and avoids maintaining a calendar. Browser tests can simulate DOM changes. Device testing is needed to verify what a given iOS version sends.
