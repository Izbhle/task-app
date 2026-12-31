import {
  Button,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import { X } from "lucide-react";
import { useLocale } from "../i18n/LanguageProvider";
import { messageText } from "../i18n/locale";
import type { Notice, Save } from "./useWorkspace";

export function Notifications({
  notices,
  permanentUndo,
  save,
  dismiss,
}: {
  notices: Notice[];
  permanentUndo: boolean;
  save: Save;
  dismiss: (key: number, undone?: boolean) => void;
}) {
  const locale = useLocale();
  const { text } = locale;
  return (
    <Stack
      component="section"
      aria-label={text.notifications}
      className="frame"
      gap={1}
      sx={{
        flex: "0 1 auto",
        minHeight: 0,
        maxHeight: "45dvh",
        overflowY: "auto",
        pb: 1.5,
      }}
    >
      {notices.map((notice, index) => {
        const active = index === 0;
        const message = messageText(notice.text, locale);
        // Pending inverses remain visible, but only the newest is actionable.
        // Its Snackbar retains the existing timeout and focus/hover behavior;
        // queued notices do not start their timeout before reaching the head.
        const row = (
          <Paper
            key={notice.key}
            role="group"
            aria-label={message}
            variant="outlined"
            sx={{
              width: "100%",
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 0.5,
              px: 1.5,
              py: 0.5,
              borderRadius: 2,
              bgcolor: "background.paper",
              color: "text.primary",
            }}
          >
            <Typography
              component="span"
              role="status"
              variant="body2"
              sx={{ flex: "1 1 7rem", minWidth: 0, overflowWrap: "anywhere" }}
            >
              {message}
            </Typography>
            <Stack direction="row" sx={{ ml: "auto", flexShrink: 0 }}>
              {active && notice.undo && (
                <Button
                  onClick={async () => {
                    if (notice.undo && (await save(notice.undo))) {
                      dismiss(notice.key, true);
                    }
                  }}
                >
                  {text.undo}
                </Button>
              )}
              <IconButton
                color="inherit"
                aria-label={text.close}
                onClick={() => dismiss(notice.key)}
              >
                <X size={18} />
              </IconButton>
            </Stack>
          </Paper>
        );
        return active ? (
          <Snackbar
            key={notice.key}
            open
            autoHideDuration={
              notice.undo ? (permanentUndo ? null : 10000) : 3000
            }
            onClose={(_, reason) => {
              if (reason !== "clickaway") dismiss(notice.key);
            }}
            sx={{
              position: "static",
              transform: "none",
              zIndex: "auto",
              display: "block",
              flexShrink: 0,
            }}
          >
            {row}
          </Snackbar>
        ) : (
          row
        );
      })}
    </Stack>
  );
}
