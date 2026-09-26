import { useRef } from "react";
import { Box, Button, Typography } from "@mui/material";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DownloadIcon from "@mui/icons-material/Download";

export default function VideoMetadataBar({
  videoMetadata,
  hasUnsavedChanges,
  onFileUpload,
  onDownloadBackup,
}) {
  const fileUploadRef = useRef(null);

  if (!videoMetadata) return null;

  return (
    <Box
      sx={{
        p: "10px",
        backgroundColor: "background.paper",
        borderRadius: "4px",
        display: "flex",
        flexDirection: { xs: "column", sm: "row" },
        justifyContent: "space-between",
        alignItems: { xs: "flex-start", sm: "center" },
        gap: 1.5,
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <div>
        <Typography
          variant="subtitle1"
          sx={{ color: "text.primary", fontWeight: 700 }}
        >
          <strong>Title:</strong> {videoMetadata.title}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          <strong>Author:</strong> {videoMetadata.author} •{" "}
          <strong>ID:</strong> {videoMetadata.videoId}
        </Typography>
      </div>

      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          width: { xs: "100%", sm: "auto" },
        }}
      >
        <input
          type="file"
          accept="application/json"
          style={{ display: "none" }}
          ref={fileUploadRef}
          onChange={onFileUpload}
        />
        <Button
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<CloudUploadIcon />}
          onClick={() => fileUploadRef.current.click()}
          fullWidth
        >
          Import track (JSON)
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<DownloadIcon />}
          onClick={onDownloadBackup}
          fullWidth
        >
          Download track (JSON)
        </Button>

        <Typography
          variant="caption"
          role="status"
          sx={{ color: "text.secondary", textAlign: "center" }}
        >
          {hasUnsavedChanges ? "Saving…" : "Saved in this browser"}
        </Typography>
      </Box>
    </Box>
  );
}
