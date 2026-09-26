import { useCallback, useEffect } from "react";
import { saveLocalTracks, withBase } from "../lib/demoData";
import { exportAsSSML, exportAsDAPT, estimateDuration, generateId } from "../lib/utils";
import { sanitizeHotspot } from "../lib/visualRemediation";

/**
 * Handles all save, load, import, and export operations.
 */
export default function usePersistenceActions({
  ads,
  setAds,
  diySteps = [],
  videoId,
  videoMetadata,
  setHasUnsavedChanges,
  setToastMessage,
}) {
  // ── Save / Load ────────────────────────────────────────────────────

  const handleSaveLocally = useCallback(() => {
    if (saveLocalTracks(ads, diySteps)) {
      setHasUnsavedChanges(false);
      setToastMessage("Saved in this browser.");
    } else {
      setToastMessage(
        "This browser is blocking storage. Use Download track to keep a copy.",
      );
    }
  }, [ads, diySteps, setHasUnsavedChanges, setToastMessage]);

  // ── File Import / Export ───────────────────────────────────────────

  /**
   * Parse, validate and merge an AD set from raw JSON text.
   *
   * Split out of handleFileUpload so the same path can be driven without a
   * file picker. On iOS the picker means AirDropping fixtures to the device
   * and navigating the authoring UI on a phone screen, neither of which has
   * anything to do with what is being measured.
   *
   * @param {string} jsonText
   * @param {{replace?: boolean, quiet?: boolean}} [opts] - replace clears the
   *   timeline first. Import otherwise APPENDS, and two fixtures on one
   *   timeline silently measures both at once.
   * @returns {number} count of descriptions imported
   * @throws {Error} on invalid JSON or a set with no usable descriptions
   */
  const importAdsFromJson = useCallback(
    (jsonText, { replace = false, quiet = false } = {}) => {
      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (err) {
        void err;
        if (!quiet) setToastMessage("Invalid JSON file.");
        throw new Error("Invalid JSON.");
      }
      if (!Array.isArray(parsed)) {
        if (!quiet) setToastMessage("Invalid JSON file.");
        throw new Error("Expected an array of descriptions.");
      }

      const VALID_MODES = new Set(["pause", "duck", "fluid"]);
      const validAds = parsed
        .slice(0, 500)
        .filter(
          (ad) =>
            typeof ad.time === "number" &&
            isFinite(ad.time) &&
            ad.time >= 0 &&
            typeof ad.text === "string" &&
            ad.text.length > 0 &&
            ad.text.length <= 2000 &&
            VALID_MODES.has(ad.mode),
        )
        .map((ad) => ({
          ...ad,
          id: ad.id || generateId(),
          videoId: videoId,
          text: ad.text.trim(),
          voice: typeof ad.voice === "string" ? ad.voice.slice(0, 100) : "",
          // Carried through import so a description authored elsewhere can
          // still resolve to a sensible local voice when its exact name is
          // absent here. Sanitised rather than trusted: this arrives from a
          // file the user picked or a database row.
          voiceProfile:
            ad.voiceProfile && typeof ad.voiceProfile === "object"
              ? {
                  name:
                    typeof ad.voiceProfile.name === "string"
                      ? ad.voiceProfile.name.slice(0, 100)
                      : "",
                  lang:
                    typeof ad.voiceProfile.lang === "string"
                      ? ad.voiceProfile.lang.slice(0, 20)
                      : "",
                  gender:
                    ad.voiceProfile.gender === "male" ||
                    ad.voiceProfile.gender === "female"
                      ? ad.voiceProfile.gender
                      : null,
                  local: ad.voiceProfile.local !== false,
                }
              : null,
          rate:
            typeof ad.rate === "number"
              ? Math.min(Math.max(ad.rate, 0.1), 10)
              : 1,
          hotspot: sanitizeHotspot(ad.hotspot),
          votes: 0,
        }))
        .map((ad) => ({
          ...ad,
          // The timeline's overlap warning reads ad.duration, and neither
          // import nor the database round trip supplies it - so without this
          // the warning is silently disabled for every set that was not
          // authored in the current session.
          duration:
            typeof ad.duration === "number" && ad.duration > 0
              ? ad.duration
              : estimateDuration(ad.text, ad.rate),
        }));

      if (validAds.length === 0) {
        if (!quiet) setToastMessage("No valid audio descriptions found in the file.");
        throw new Error("No valid descriptions found.");
      }

      setAds((prev) =>
        (replace ? validAds : [...prev, ...validAds]).sort(
          (a, b) => a.time - b.time,
        ),
      );
      setHasUnsavedChanges(true);
      if (!quiet) {
        setToastMessage(
          `Successfully imported ${validAds.length} descriptions! Please review and save.`,
        );
      }
      return validAds.length;
    },
    [videoId, setAds, setHasUnsavedChanges, setToastMessage],
  );

  const handleFileUpload = useCallback(
    (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          importAdsFromJson(event.target.result);
        } catch (err) {
          void err; // importAdsFromJson has already surfaced a toast
        }
      };
      reader.readAsText(file);
      e.target.value = null;
    },
    [importAdsFromJson],
  );

  /**
   * Console loader for the standard test fixtures, e.g. evLoadFixture("02").
   *
   * Replaces the timeline rather than appending, because appending is the
   * single easiest way to invalidate a measurement run.
   */
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    window.evLoadFixture = async (key) => {
      const res = await fetch(withBase("/test-fixtures/index.json"));
      if (!res.ok) throw new Error(`Fixture index unavailable (${res.status}).`);
      const index = await res.json();

      if (!key) {
        console.table(
          index.map((f) => ({
            key: f.key,
            file: f.file,
            cues: f.cues,
            modes: f.modes.join("+"),
            span: `${f.span[0]}s - ${f.span[1]}s`,
          })),
        );
        return `Call evLoadFixture("01") ... evLoadFixture("06").`;
      }

      const wanted = String(key).trim();
      const entry =
        index.find((f) => f.key === wanted) ||
        index.find((f) => f.file.startsWith(wanted)) ||
        index.find((f) => f.file.includes(wanted));
      if (!entry) {
        throw new Error(
          `No fixture matching "${wanted}". Call evLoadFixture() to list them.`,
        );
      }

      const fileRes = await fetch(withBase(`/test-fixtures/${entry.file}`));
      if (!fileRes.ok) {
        throw new Error(`Could not fetch ${entry.file} (${fileRes.status}).`);
      }
      const count = importAdsFromJson(await fileRes.text(), { replace: true });
      return `Loaded ${entry.file}: ${count} cues, ${entry.span[0]}s - ${entry.span[1]}s. Timeline REPLACED.`;
    };

    return () => {
      delete window.evLoadFixture;
    };
  }, [importAdsFromJson]);

  const handleDownloadBackup = useCallback(() => {
    if (ads.length === 0) {
      setToastMessage("No descriptions to backup.");
      return;
    }
    const dataStr = JSON.stringify(ads, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeTitle =
      videoMetadata?.title?.replace(/[^a-z0-9]/gi, "_") || "Video";
    link.download = `AD_Backup_${safeTitle}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setToastMessage("Backup downloaded!");
  }, [ads, videoMetadata, setToastMessage]);

  const handleExportSSML = useCallback(() => {
    const ssml = exportAsSSML(ads);
    const blob = new Blob([ssml], { type: "application/ssml+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeTitle =
      videoMetadata?.title?.replace(/[^a-z0-9]/gi, "_") || "Video";
    link.download = `AD_${safeTitle}.ssml`;
    link.click();
    URL.revokeObjectURL(url);
    setToastMessage("SSML file exported!");
  }, [ads, videoMetadata, setToastMessage]);

  const handleExportDAPT = useCallback(() => {
    const dapt = exportAsDAPT(ads, diySteps, videoId, videoMetadata?.title);
    const blob = new Blob([dapt], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeTitle =
      videoMetadata?.title?.replace(/[^a-z0-9]/gi, "_") || "Video";
    link.download = `AD_${safeTitle}.dapt.json`;
    link.click();
    URL.revokeObjectURL(url);
    setToastMessage("DAPT (JSON-LD) file exported!");
  }, [ads, videoId, videoMetadata, setToastMessage]);

  return {
    handleSaveLocally,
    handleFileUpload,
    importAdsFromJson,
    handleDownloadBackup,
    handleExportSSML,
    handleExportDAPT,
  };
}
