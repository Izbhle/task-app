import { useState } from "react";
import {
  Button,
  Fade,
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

function Toast({
  notice,
  newest,
  actionable,
  permanentUndo,
  save,
  dismiss,
}: {
  notice: Notice;
  newest: boolean;
  actionable: boolean;
  permanentUndo: boolean;
  save: Save;
  dismiss: (key: number, undone?: boolean) => void;
}) {
  const locale = useLocale();
  const { text } = locale;
  const message = messageText(notice.text, locale);
  const [open, setOpen] = useState(true);
  const [undoing, setUndoing] = useState(false);
  return (
    <Snackbar
      open={open}
      autoHideDuration={
        undoing || (notice.undo && permanentUndo)
          ? null
          : notice.undo
            ? 10000
            : 3000
      }
      onClose={(_, reason) => {
        if (
          undoing ||
          reason === "clickaway" ||
          (reason === "escapeKeyDown" && !newest)
        )
          return;
        setOpen(false);
      }}
      slots={{ transition: Fade }}
      slotProps={{ transition: { onExited: () => dismiss(notice.key) } }}
      sx={{
        position: "static",
        transform: "none",
        zIndex: "auto",
        display: "block",
        flexShrink: 0,
        pointerEvents: open ? "auto" : "none",
      }}
    >
      <Paper
        role="group"
        aria-label={message}
        elevation={3}
        sx={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 0.5,
          px: 1.5,
          py: 0.5,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          color: "text.primary",
          backgroundImage: "none",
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
          {actionable && notice.undo && (
            <Button
              disabled={!open || undoing}
              onClick={async () => {
                if (!notice.undo || undoing) return;
                setUndoing(true);
                if (await save(notice.undo)) dismiss(notice.key, true);
                else setUndoing(false);
              }}
            >
              {text.undo}
            </Button>
          )}
          <IconButton
            color="inherit"
            aria-label={text.close}
            disabled={!open || undoing}
            onClick={() => setOpen(false)}
          >
            <X size={18} />
          </IconButton>
        </Stack>
      </Paper>
    </Snackbar>
  );
}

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
  const { text } = useLocale();
  // Only the newest pending inverse is safe to undo; informational toasts
  // neither hide that action nor restart its independent timeout.
  const undoKey = notices.find((notice) => notice.undo)?.key;
  return (
    <Stack
      component="section"
      aria-label={text.notifications}
      className="frame"
      gap={1}
      sx={{
        position: "absolute",
        insetInline: 0,
        top: 0,
        zIndex: (theme) => theme.zIndex.modal - 1,
        maxHeight: "min(45dvh, 100%)",
        overflowY: "auto",
        overscrollBehavior: "contain",
        pt: 0.5,
        pb: 1.5,
        pointerEvents: "none",
      }}
    >
      {notices.map((notice, index) => (
        <Toast
          key={notice.key}
          notice={notice}
          newest={index === 0}
          actionable={notice.key === undoKey}
          permanentUndo={permanentUndo}
          save={save}
          dismiss={dismiss}
        />
      ))}
    </Stack>
  );
}
