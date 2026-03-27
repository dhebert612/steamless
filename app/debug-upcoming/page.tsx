"use client";
import { useEffect, useState } from "react";

type DebugEnrichSample = {
  appid?: number;
  name?: string;
  predicted?: number;
  confidence?: string;
};
type DebugEnrichResponse = {
  success?: boolean;
  testDataCount?: number;
  enrichedCount?: number;
  enrichedSample?: DebugEnrichSample[];
};
type DebugUpcomingGame = {
  appid?: number;
  name?: string;
  predicted2WeekPeak?: number;
  confidenceLevel?: string;
};
type DebugUpcomingResponse = {
  error?: string;
  totalCount?: number;
  games?: DebugUpcomingGame[];
  page?: number;
  pageSize?: number;
};

export default function DebugUpcomingPage() {
  const [aboutApiData, setAboutApiData] = useState<DebugEnrichResponse | null>(null);
  const [gameApiData, setGameApiData] = useState<DebugUpcomingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    async function fetchApis() {
      setLoading(true);
      const newErrors: Record<string, string> = {};

      try {
        console.log("[DEBUG] Fetching /api/debug-enrich...");
        const aboutResp = await fetch("/api/debug-enrich", { cache: "no-store" });
        if (!aboutResp.ok) {
          throw new Error(`Status ${aboutResp.status}`);
        }
        const aboutData = await aboutResp.json();
        console.log("[DEBUG] /api/debug-enrich:", aboutData);
        setAboutApiData(aboutData);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("[DEBUG] /api/debug-enrich error:", msg);
        newErrors.about = msg;
      }

      try {
        console.log("[DEBUG] Fetching /api/game/upcoming...");
        const gameResp = await fetch("/api/game/upcoming?pageSize=100", {
          cache: "no-store",
        });
        if (!gameResp.ok) {
          throw new Error(`Status ${gameResp.status}`);
        }
        const gameData = await gameResp.json();
        console.log("[DEBUG] /api/game/upcoming:", gameData);
        setGameApiData(gameData);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("[DEBUG] /api/game/upcoming error:", msg);
        newErrors.game = msg;
      }

      setErrors(newErrors);
      setLoading(false);
    }

    fetchApis();
  }, []);

  if (loading) return <div style={{ padding: "20px" }}>Loading...</div>;

  return (
    <div style={{ padding: "20px", fontFamily: "monospace", maxWidth: "1200px" }}>
      <h1>🔍 Debug: API Endpoints</h1>

      {/* DEBUG ENRICH API */}
      <section style={{ marginBottom: "40px" }}>
        <h2>/api/debug-enrich</h2>
        {errors.about ? (
          <div style={{ color: "red", padding: "10px", backgroundColor: "#ffeeee" }}>
            ❌ Error: {errors.about}
          </div>
        ) : aboutApiData ? (
          <div style={{ backgroundColor: "#f5f5f5", padding: "12px", borderRadius: "4px" }}>
            <p style={{ margin: "8px 0" }}>
              <strong>Success:</strong> {aboutApiData.success ? "✅" : "❌"}
            </p>
            <p style={{ margin: "8px 0" }}>
              <strong>Test Data:</strong> {aboutApiData.testDataCount} games
            </p>
            <p style={{ margin: "8px 0" }}>
              <strong>Enriched:</strong> {aboutApiData.enrichedCount} games
            </p>
            {aboutApiData.enrichedSample && aboutApiData.enrichedSample.length > 0 && (
              <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid #ddd" }}>
                <p>
                  <strong>Sample (first 2):</strong>
                </p>
                {(aboutApiData.enrichedSample || []).map((g) => (
                  <div key={g.appid ?? g.name} style={{ marginLeft: "12px", fontSize: "12px", marginTop: "6px" }}>
                    {g.name ?? "Unknown"} - predicted: {g.predicted ?? "N/A"}, confidence: {g.confidence ?? "N/A"}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* GAME UPCOMING API */}
      <section>
        <h2>/api/game/upcoming</h2>
        {errors.game ? (
          <div style={{ color: "red", padding: "10px", backgroundColor: "#ffeeee" }}>
            ❌ Error: {errors.game}
          </div>
        ) : gameApiData ? (
          <div style={{ backgroundColor: "#f5f5f5", padding: "12px", borderRadius: "4px" }}>
            <p style={{ margin: "8px 0" }}>
              <strong>Status:</strong> {gameApiData.error ? "❌ Error: " + gameApiData.error : "✅ OK"}
            </p>
            <p style={{ margin: "8px 0" }}>
              <strong>Total Count:</strong> {gameApiData.totalCount ?? "N/A"}
            </p>
            <p style={{ margin: "8px 0" }}>
              <strong>Returned Games:</strong> {(gameApiData.games || []).length}
            </p>
            <p style={{ margin: "8px 0" }}>
              <strong>Page:</strong> {gameApiData.page ?? "N/A"} | <strong>Page Size:</strong> {gameApiData.pageSize ?? "N/A"}
            </p>

            {gameApiData.games && gameApiData.games.length > 0 ? (
              <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid #ddd" }}>
                <p>
                  <strong>Games (showing first 3):</strong>
                </p>
                {(gameApiData.games || []).slice(0, 3).map((g) => (
                  <div
                    key={g.appid ?? g.name}
                    style={{
                      marginLeft: "12px",
                      fontSize: "12px",
                      marginTop: "6px",
                      padding: "6px",
                      backgroundColor: "#fff",
                      borderLeft: "2px solid #007bff",
                      paddingLeft: "8px",
                    }}
                  >
                    <div>
                      <strong>{g.name ?? "Unknown"}</strong>
                    </div>
                    <div>appid: {g.appid ?? "N/A"}</div>
                    <div>Predicted: {g.predicted2WeekPeak ?? "N/A"}</div>
                    <div>Confidence: {g.confidenceLevel ?? "N/A"}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ marginTop: "12px", color: "red", fontWeight: "bold" }}>
                ❌ NO GAMES RETURNED!
              </div>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
