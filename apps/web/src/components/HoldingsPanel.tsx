import { useEffect, useState } from "react";
import { Holding, SAMPLE_HOLDINGS, formatINR, holdingValue, isDemoMode, loadHoldings, setOnboarded, weights } from "../product/holdings";

export default function HoldingsPanel() {
  const read = () => (isDemoMode() ? SAMPLE_HOLDINGS : loadHoldings());
  const [h, setH] = useState<Holding[]>(read);
  useEffect(() => {
    const f = () => setH(read());
    window.addEventListener("finn-holdings-changed", f);
    return () => window.removeEventListener("finn-holdings-changed", f);
  }, []);
  const w = weights(h);
  const total = h.reduce((s, x) => s + holdingValue(x), 0);
  const restart = () => { setOnboarded(false); window.dispatchEvent(new Event("finn-restart-onboarding")); };

  return (
    <section className="panel">
      <div className="panel-header">
        <span className="panel-title">My holdings {isDemoMode() && <span className="badge badge-synthetic">sample</span>}</span>
        <button className="button secondary" style={{ minHeight: 34, padding: "0 14px", fontSize: 12.5 }} onClick={restart}>
          {h.length ? "Re-import" : "Add holdings"}
        </button>
      </div>
      {h.length === 0 ? (
        <p className="onboard-sub">Upload your broker CSV and the briefing will rank news by how much of your money it touches.</p>
      ) : (
        <div className="holdings-preview flat">
          <div className="holdings-head"><span>{h.length} stocks</span>{total > 0 && <span>{formatINR(total)} invested</span>}</div>
          {[...h].sort((a, b) => (w[b.symbol] || 0) - (w[a.symbol] || 0)).map(x => (
            <div className="holding-row" key={x.symbol}>
              <span className="holding-sym">{x.symbol}</span>
              <span className="weight-track"><span style={{ width: `${Math.max(3, (w[x.symbol] || 0) * 100)}%` }} /></span>
              <span className="holding-pct">{Math.round((w[x.symbol] || 0) * 100)}%</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
