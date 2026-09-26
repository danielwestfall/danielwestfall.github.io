import { useEffect } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";

/**
 * Static export has no server redirects, so the landing route forwards to
 * the app on the client and offers a plain link if scripts are slow.
 */
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/video");
  }, [router]);

  return (
    <main id="main-content" style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
      <Head>
        <title>EquiViewer demo</title>
      </Head>
      <p>
        Opening EquiViewer… <Link href="/video">Go to the app</Link>
      </p>
    </main>
  );
}
