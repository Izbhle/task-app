# 2026-12-29 · 04 · Native task fields

## Base and scope

From a800704 on origin/main. Restore native optional task pickers (T05–T06, T19) and retain the Settings version.

## Changes and evidence

Removed DateField and its calendar-only styles, translations and domain bounds exports. Editors shares the native field implementation for both dates and deadline time. README and ADR 0010 describe clearing. No data migration. See the PR Actions run for check and browser results. tests/app.spec.ts uses native fields again. tests/date-reset.spec.ts covers empty defaults, clearing, blur and save/reopen.

## Risk and next task

The precise iPhone event sequence is unconfirmed. Verify Reset on all three populated fields on a physical iPhone, save and reopen. If a picker leaves its DOM value unchanged, use the field's clear action and capture the iOS version.
