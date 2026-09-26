import Head from "next/head";
import { Container, Typography, Paper, Box, Button } from "@mui/material";
import Link from "next/link";

export default function Terms() {
  return (
    <Container maxWidth="md" sx={{ py: 8 }} id="main-content" component="main">
      <Head>
        <title>Terms - EquiViewer demo</title>
      </Head>
      <Paper sx={{ p: 4 }}>
        <Typography variant="h3" component="h1" gutterBottom>Terms</Typography>

        <Typography variant="h5" component="h2" gutterBottom sx={{ mt: 4 }}>A demo, not a service</Typography>
        <Typography variant="body1" paragraph>
          This EquiViewer build is a proof-of-concept portfolio piece. It is
          provided &quot;as is&quot;, without warranty, and may change or go away.
          Keep your own copy of anything you write.
        </Typography>

        <Typography variant="h5" component="h2" gutterBottom sx={{ mt: 4 }}>Your content</Typography>
        <Typography variant="body1" paragraph>
          What you write stays on your device and is yours. EquiViewer is not
          affiliated with YouTube or Google.
        </Typography>

        <Typography variant="h5" component="h2" gutterBottom sx={{ mt: 4 }}>The software</Typography>
        <Typography variant="body1" paragraph>
          EquiViewer is proprietary software by Daniel Westfall. Its source is
          published for viewing and evaluation only; see the LICENSE file.
        </Typography>

        <Box sx={{ mt: 6 }}>
          <Button variant="outlined" component={Link} href="/video">Back to App</Button>
        </Box>
      </Paper>
    </Container>
  );
}
