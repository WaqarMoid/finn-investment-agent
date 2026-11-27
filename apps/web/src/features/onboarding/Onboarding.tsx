import { useMemo, useState } from "react";
import { Holding, SAMPLE_HOLDINGS, parseHoldings, saveHoldings, setDemoMode, setOnboarded, weights, formatINR, holdingValue } from "../../product/holdings";
import { apiUrl } from "../../api/baseUrl";

type Step = "welcome" | "import" | "digest";

const EXAMPLE = `Instrument,Qty.,Avg. cost
INFY,40,1650
RELIANCE,35,2700
HDFCBANK,40,1600
ITC,150,440`;

async function syncWatchlist(holdings: Holding[]) {
  // Best effort: make the server-side watchlist match what the user owns, so the
  // live briefing covers their stocks and not the 18-stock starter list.
  const added = new Set<string>();
  await Promise.all(holdings.map(async h => {
    try {
      const r = await fetch(apiUrl(`/api/v1/companies?q=${encodeURIComponent(h.symbol)}`));
      const j = await r.json();
      const id = j?.data?.company?.id;
      if (!id) return;
      await fetch(apiUrl("/api/v1/watchlist"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company_id: id }),
      });
      added.add(id);
    } catch { /* offline: holdings still work locally */ }
  }));
  if (!added.size) return; // never empty the list if nothing resolved
  try {
    const current = await (await fetch(apiUrl("/api/v1/watchlist"))).json();
    await Promise.all((current?.data || [])
      .filter((c: { company_id: string }) => !added.has(c.company_id))
      .map((c: { company_id: string }) => fetch(apiUrl(`/api/v1/watchlist/${encodeURIComponent(c.company_id)}`), { method: "DELETE" })));
  } catch { /* ignore */ }
}

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>("welcome");
  const [text, setText] = useState("");
  const [time, setTime] = useState("08:30");
  const [channel, setChannel] = useState("app");
  const [useSample, setUseSample] = useState(false);
  const parsed = useMemo(() => (useSample ? SAMPLE_HOLDINGS : parseHoldings(text)), [text, useSample]);
  const w = useMemo(() => weights(parsed), [parsed]);
  const total = parsed.reduce((s, h) => s + holdingValue(h), 0);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setUseSample(false);
    setText(await f.text());
  };

  const finish = () => {
    saveHoldings(parsed);
    setDemoMode(useSample);
    try { localStorage.setItem("finn-digest", JSON.stringify({ time, channel })); } catch { /* ignore */ }
    setOnboarded(true);
    if (!useSample) syncWatchlist(parsed);
    onDone();
  };

  return (
    <div className="onboard" role="dialog" aria-label="Get started with FINN">
      <div className="onboard-card">
        <div className="onboard-steps" aria-hidden>
          {(["welcome", "import", "digest"] as Step[]).map(s => <span key={s} className={s === step ? "on" : ""} />)}
        </div>

        {step === "welcome" && (
          <>
            <span className="brand-mark onboard-logo">F</span>
            <h1 className="onboard-title">Know what changed in your stocks. In plain words. With proof.</h1>
            <p className="onboard-sub">Your companies file 100s of notices on NSE. FINN reads them every day and tells you only what matters for your money.</p>
            <ol className="onboard-points">
              <li><b>What changed?</b> Filings and big price moves, ranked by priority.</li>
              <li><b>Does it matter to me?</b> Ranked by how much of your money it touches, explained simply.</li>
              <li><b>Where's the proof?</b> Every line links to the official filing. No tips, no guesses.</li>
            </ol>
            <button className="button accent onboard-cta" onClick={() => setStep("import")}>Add my holdings</button>
            <button className="button secondary onboard-cta" onClick={() => { setUseSample(true); setStep("import"); }}>Explore with a sample portfolio</button>
          </>
        )}

        {step === "import" && (
          <>
            <div className="screen-kicker">Step 2 of 3</div>
            <h2 className="onboard-title small">Bring your portfolio</h2>
            <p className="onboard-sub">Upload the holdings CSV from Zerodha Console or Groww, or just type symbols. It stays on your phone; we never ask for broker login.</p>
            {!useSample && (
              <>
                <label className="upload-box">
                  <input type="file" accept=".csv,.txt" onChange={e => onFile(e.target.files?.[0])} />
                  <span>Upload holdings CSV</span>
                </label>
                <textarea className="paste-box" rows={4} placeholder={"or paste here, e.g.\nINFY 40 1650\nRELIANCE 35 2700"} value={text} onChange={e => setText(e.target.value)} />
                {!text && <button className="link-button" onClick={() => setText(EXAMPLE)}>Fill an example</button>}
              </>
            )}
            {useSample && <div className="notice">Using a sample portfolio of 8 large-cap stocks. You can switch to your own anytime from Watchlist.</div>}

            {parsed.length > 0 && (
              <div className="holdings-preview">
                <div className="holdings-head"><span>{parsed.length} stocks found</span>{total > 0 && <span>{formatINR(total)} invested</span>}</div>
                {parsed.slice(0, 8).map(h => (
                  <div className="holding-row" key={h.symbol}>
                    <span className="holding-sym">{h.symbol}</span>
                    <span className="weight-track"><span style={{ width: `${Math.max(3, (w[h.symbol] || 0) * 100)}%` }} /></span>
                    <span className="holding-pct">{Math.round((w[h.symbol] || 0) * 100)}%</span>
                  </div>
                ))}
              </div>
            )}
            <div className="onboard-row">
              <button className="button secondary" onClick={() => { setUseSample(false); setStep("welcome"); }}>Back</button>
              <button className="button accent" disabled={!parsed.length} onClick={() => setStep("digest")}>Continue</button>
            </div>
          </>
        )}

        {step === "digest" && (
          <>
            <div className="screen-kicker">Step 3 of 3</div>
            <h2 className="onboard-title small">When should we brief you?</h2>
            <p className="onboard-sub">One short digest a day. Red-flag filings (auditor exit, insolvency, SEBI order) come instantly.</p>
            <div className="segmented" aria-label="Digest time">
              {[["08:30", "8:30 AM · before market"], ["18:30", "6:30 PM · after close"]].map(([v, l]) => (
                <button key={v} className={time === v ? "active" : ""} onClick={() => setTime(v)}>{l}</button>
              ))}
            </div>
            <div className="channel-list">
              {[["app", "In-app + push", "Free"], ["whatsapp", "WhatsApp", "Pro"], ["email", "Email", "Free"]].map(([v, l, tag]) => (
                <button key={v} className={`channel ${channel === v ? "active" : ""}`} onClick={() => setChannel(v)}>
                  <span>{l}</span><span className={`badge ${tag === "Pro" ? "badge-worth-a-look" : "badge-routine"}`}>{tag}</span>
                </button>
              ))}
            </div>
            <div className="onboard-row">
              <button className="button secondary" onClick={() => setStep("import")}>Back</button>
              <button className="button accent" onClick={finish}>See my briefing</button>
            </div>
          </>
        )}
        <p className="onboard-fine">Information, not investment advice. FINN never tells you to buy or sell.</p>
      </div>
    </div>
  );
}
