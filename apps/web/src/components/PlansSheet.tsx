const FREE = [
  "Daily digest for up to 10 stocks",
  "Priority ranking + plain-language meaning",
  "Link to the official filing on every item",
  "Research desk for 5 companies a month",
];
const PRO = [
  "Unlimited stocks, family portfolios (up to 3)",
  "Instant WhatsApp alerts for red-flag filings",
  "Unlimited 'Ask the filings' with page citations",
  "Management guidance tracker: promised vs delivered",
  "Results-day summary for every holding",
];

export default function PlansSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-label="FINN plans">
      <div className="drawer-sheet plans-sheet" onClick={e => e.stopPropagation()}>
        <div className="drawer-grab-handle" />
        <h2 className="plans-title">Pick your plan</h2>
        <p className="onboard-sub">Start free. Upgrade when FINN has saved you time on a results season.</p>
        <div className="plans-grid">
          <div className="plan">
            <div className="plan-name">Free</div>
            <div className="plan-price">₹0</div>
            <ul>{FREE.map(f => <li key={f}>{f}</li>)}</ul>
            <button className="button secondary" onClick={onClose}>Current plan</button>
          </div>
          <div className="plan pro">
            <div className="plan-name">Pro <span className="badge badge-positive">Most useful</span></div>
            <div className="plan-price">₹99<small>/month</small></div>
            <div className="plan-alt">or ₹799/year (save 33%)</div>
            <ul>{PRO.map(f => <li key={f}>{f}</li>)}</ul>
            <button className="button accent" onClick={onClose}>Start 14-day free trial</button>
          </div>
        </div>
        <p className="onboard-fine">No ads, no tips, no selling your data. Pay via UPI AutoPay; cancel in one tap.</p>
      </div>
    </div>
  );
}
