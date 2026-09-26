import Head from "next/head";
import { Container, Typography, Paper, Box, Button } from "@mui/material";
import Link from "next/link";

export default function PrivacyPolicy() {
  return (
    <Container maxWidth="md" sx={{ py: 8 }} id="main-content" component="main">
      <Head>
        <title>Privacy - EquiViewer demo</title>
      </Head>
      <Paper sx={{ p: 4 }}>
        <Typography variant="h3" component="h1" gutterBottom>Privacy</Typography>
        <Typography variant="body1" paragraph>
          This page covers the EquiViewer portfolio demo at codea11y.dev.
        </Typography>

        <Typography variant="h5" component="h2" gutterBottom sx={{ mt: 4 }}>What the demo collects</Typography>
        <Typography variant="body1" paragraph>
          Nothing. The demo has no accounts, no database and no analytics. It
          doesn&apos;t send your descriptions, DIY steps or settings anywhere.
        </Typography>

        <Typography variant="h5" component="h2" gutterBottom sx={{ mt: 4 }}>What stays in your browser</Typography>
        <Typography variant="body1" paragraph>
          Your tracks, voice choice, voice commands and display preferences are
          saved in this browser&apos;s local storage so they are still there next
          time. Clearing your browser data removes them. Use Download track to
          keep a copy.
        </Typography>

        <Typography variant="h5" component="h2" gutterBottom sx={{ mt: 4 }}>Third parties</Typography>
        <Typography variant="body1" paragraph>
          Videos play through YouTube&apos;s embedded player, which is covered by
          Google&apos;s own privacy policy. Speech is produced by your
          browser&apos;s built-in text-to-speech and speech recognition; some
          browsers use an online service for these.
        </Typography>

        <Box sx={{ mt: 6 }}>
          <Button variant="outlined" component={Link} href="/video">Back to App</Button>
        </Box>
      </Paper>
    </Container>
  );
}
