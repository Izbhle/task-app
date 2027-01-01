import { useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { useLocale } from "../i18n/LanguageProvider";
import {
  compareVersions,
  isVersion,
  notesThrough,
  releaseNotes,
  updateNotes,
  type ReleaseNote,
} from "../domain/releaseNotes";
import { useEnvironment } from "./EnvironmentProvider";

function acknowledge(key: string, current: string) {
  try {
    const saved = localStorage.getItem(key);
    if (!isVersion(saved) || compareVersions(saved, current) < 0)
      localStorage.setItem(key, current);
  } catch {
    // The local preference may be unavailable. Never block the app.
  }
}

export function useWhatsNew(
  existingWorkspace: boolean | undefined,
  suppressAutomatic = false,
) {
  const { environment } = useEnvironment();
  const { version, whatsNewKey } = environment;
  const [notes, setNotes] = useState<ReleaseNote[]>();
  const initialized = useRef(false);
  useEffect(() => {
    if (
      existingWorkspace === undefined ||
      initialized.current ||
      !isVersion(version)
    )
      return;
    initialized.current = true;
    // An interrupted first-start journey is still onboarding, even if an
    // earlier version preference already exists. Establish the latest baseline
    // without stacking a release-notes dialog over Welcome.
    if (suppressAutomatic) {
      acknowledge(whatsNewKey, version);
      return;
    }
    try {
      const previous = localStorage.getItem(whatsNewKey);
      const next = updateNotes(
        releaseNotes,
        version,
        previous,
        existingWorkspace,
      );
      if (next.length) setNotes(next);
      else acknowledge(whatsNewKey, version);
    } catch {
      // Do not guess whether this is an update when preference reads fail.
    }
  }, [existingWorkspace, suppressAutomatic, version, whatsNewKey]);
  function close() {
    if (isVersion(version)) acknowledge(whatsNewKey, version);
    setNotes(undefined);
  }
  function reopen() {
    if (isVersion(version)) setNotes(notesThrough(releaseNotes, version));
  }
  return { notes, close, reopen, version };
}

export function WhatsNewDialog({
  notes,
  close,
  version,
}: {
  notes: ReleaseNote[];
  close: () => void;
  version: string;
}) {
  const { text, language } = useLocale();
  return (
    <Dialog open onClose={close} aria-labelledby="whats-new-title">
      <DialogTitle id="whats-new-title">
        {text.whatsNewTitle(version)}
      </DialogTitle>
      <DialogContent>
        <Stack gap={2}>
          {notes.length === 0 && <Typography>{text.whatsNewEmpty}</Typography>}
          {notes.map((note) => (
            <section key={note.version}>
              <Typography component="h2" fontWeight={650}>
                {note.version}
              </Typography>
              <Stack component="ul" gap={1} sx={{ pl: 2.5, my: 1 }}>
                {note.changes[language].map((change) => (
                  <Typography component="li" key={change}>
                    {change}
                  </Typography>
                ))}
              </Stack>
            </section>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button autoFocus variant="contained" onClick={close}>
          {text.whatsNewDone}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
