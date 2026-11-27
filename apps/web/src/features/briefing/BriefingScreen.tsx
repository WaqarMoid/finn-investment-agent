import { useEffect, useMemo, useState } from "react";
import { apiUrl } from "../../api/baseUrl";
import { explain } from "../../product/explain";
import { SAMPLE_BRIEFING } from "../../product/sampleBriefing";
import { Holding, SAMPLE_HOLDINGS, isDemoMode, loadHoldings, weights } from "../../product/holdings";

type Preset = "24h" | "7d" | "custom";
interface BriefingEvent {
  id: string;
  company_name: string;
  symbol: string;
  event_date: string;
  kind: string;
  headline: string;
  implication: string;
  tier: string;
  filings_count: number;
  attachment_url?: string;
}
interface BriefingData {
  tiers: {
    needs_attention: BriefingEvent[];
    worth_a_look: BriefingEvent[];
    routine: BriefingEvent[];
  };
  summary: {
    needs_attention_count: number;
    worth_a_look_count: number;
    routine_count: number;
    total_events: number;
    total_source_filings: number;
  };
}
interface Meta {
  is_replay?: boolean;
  last_updated_utc?: string;
  requested_window?: { start_utc: string; end_utc: string };
  is_partial?: boolean;
  is_sample?: boolean;
  sample_reason?: string;
}

const localDate = (date: Date) => {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
};

const getAvatarClass = (symbol: string) => {
  const s = symbol.toUpperCase().replace(".NS", "");
  if (s.includes("INFY")) return "avatar-infy";
  if (s.includes("TCS")) return "avatar-tcs";
  if (s.includes("HCL")) return "avatar-hcltech";
  if (s.includes("REL")) return "avatar-reliance";
  if (s.includes("COF")) return "avatar-coforge";
  if (s.includes("DIX")) return "avatar-dixon";
  if (s.includes("AST")) return "avatar-astral";
  return "avatar-generic";
};

export default function BriefingScreen() {
  const today = useMemo(() => localDate(new Date()), []);
  const weekAgo = useMemo(() => localDate(new Date(Date.now() - 6 * 86_400_000)), []);
  const [preset, setPreset] = useState<Preset>("24h");
  const [customStart, setCustomStart] = useState(weekAgo);
  const [customEnd, setCustomEnd] = useState(today);
  const [data, setData] = useState<BriefingData | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandRoutine, setExpandRoutine] = useState(false);
  const [holdings, setHoldings] = useState<Holding[]>(() => (isDemoMode() ? SAMPLE_HOLDINGS : loadHoldings()));
  const [feedback, setFeedback] = useState<Record<string, "up" | "down">>(() => {
    try { return JSON.parse(localStorage.getItem("finn-feedback") || "{}"); } catch { return {}; }
  });
  const [openExplain, setOpenExplain] = useState<string | null>(null);
  const stake = useMemo(() => weights(holdings), [holdings]);

  useEffect(() => {
    const sync = () => setHoldings(isDemoMode() ? SAMPLE_HOLDINGS : loadHoldings());
    window.addEventListener("finn-holdings-changed", sync);
    return () => window.removeEventListener("finn-holdings-changed", sync);
  }, []);

  const rate = (id: string, v: "up" | "down") => {
    const next = { ...feedback, [id]: v };
    setFeedback(next);
    try { localStorage.setItem("finn-feedback", JSON.stringify(next)); } catch { /* ignore */ }
  };

  const showSample = (reason?: string) => {
    setData(SAMPLE_BRIEFING.data as BriefingData);
    setMeta({ ...SAMPLE_BRIEFING.meta, sample_reason: reason });
  };

  const getWindow = (selected: Preset) => {
    const now = new Date();
    if (selected === "24h") {
      return {
        start: new Date(now.getTime() - 86_400_000).toISOString(),
        end: now.toISOString(),
        startDate: localDate(new Date(now.getTime() - 86_400_000)),
        endDate: localDate(now),
      };
    }
    if (selected === "7d") {
      return {
        start: `${weekAgo}T00:00:00+05:30`,
        end: `${today}T23:59:59+05:30`,
        startDate: weekAgo,
        endDate: today,
      };
    }
    return {
      start: `${customStart}T00:00:00+05:30`,
      end: `${customEnd}T23:59:59+05:30`,
      startDate: customStart,
      endDate: customEnd,
    };
  };

  const loadBriefing = async (selected: Preset, sync = false) => {
    const window = getWindow(selected);
    if (window.startDate > window.endDate) {
      setError("Start date must be on or before end date.");
      return;
    }
    setError(null);
    setLoading(true);
    if (isDemoMode()) {
      showSample();
      setLoading(false);
      return;
    }
    try {
      if (sync) {
        setSyncing(true);
        const syncResponse = await fetch(apiUrl(`/api/v1/refresh?start_date=${window.startDate}&end_date=${window.endDate}`), { method: "POST" });
        if (!syncResponse.ok && syncResponse.status !== 429) {
          const detail = await syncResponse.json().catch(() => ({}));
          throw new Error(detail.detail || `Exchange sync failed (${syncResponse.status})`);
        }
      }
      const response = await fetch(apiUrl(`/api/v1/briefing?start=${encodeURIComponent(window.start)}&end=${encodeURIComponent(window.end)}`));
      if (!response.ok) throw new Error(`Briefing request failed (${response.status})`);
      const json = await response.json();

      // Automatically fallback to 7 days if 24h has 0 filings so leads are always populated immediately on opening
      if (
        selected === "24h" &&
        json.data &&
        json.data.tiers.needs_attention.length === 0 &&
        json.data.tiers.worth_a_look.length === 0 &&
        json.data.tiers.routine.length === 0
      ) {
        const w7 = getWindow("7d");
        const resp7 = await fetch(apiUrl(`/api/v1/briefing?start=${encodeURIComponent(w7.start)}&end=${encodeURIComponent(w7.end)}`));
        if (resp7.ok) {
          const json7 = await resp7.json();
          if (
            json7.data &&
            (json7.data.tiers.needs_attention.length > 0 ||
              json7.data.tiers.worth_a_look.length > 0 ||
              json7.data.tiers.routine.length > 0)
          ) {
            setData(json7.data);
            setMeta(json7.meta);
            setPreset("7d");
            return;
          }
        }
      }

      setData(json.data);
      setMeta(json.meta);
    } catch (err) {
      if (!data) {
        // Free-tier server may be asleep. Show the sample so the journey still works.
        showSample("The live server is waking up (free hosting sleeps when idle). Showing a sample briefing meanwhile; tap Refresh in a minute.");
      } else {
        setError(err instanceof Error ? err.message : "Unable to load this briefing window.");
      }
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  useEffect(() => {
    // Automatically fetch and sync real-time filings on first open
    loadBriefing("24h", true);
  }, []);
  const choosePreset = (next: Preset) => {
    setPreset(next);
    if (next !== "custom") loadBriefing(next, true);
  };
  const summary = data?.summary;

  const byStake = (events: BriefingEvent[]) =>
    [...events].sort((x, y) => (stake[y.symbol] || 0) - (stake[x.symbol] || 0));


  const EventCard = ({ event }: { event: BriefingEvent }) => {
    const ex = explain(event.kind, `${event.headline} ${event.implication}`);
    const pct = stake[event.symbol];
    const open = openExplain === event.id;
    return (
      <article className="event-card">
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <div className={`company-avatar ${getAvatarClass(event.symbol)}`}>{event.symbol.slice(0, 2).toUpperCase()}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="event-meta">
              <strong>{event.symbol}</strong>
              <span>{event.event_date}</span>
            </div>
            <h3>{ex.label}: {event.headline}</h3>
            {pct !== undefined && (
              <div className="stake-line">
                <span className="stake-chip">{Math.round(pct * 100)}% of your portfolio</span>
              </div>
            )}
            <div className="meaning">
              <div className="meaning-label">What this means for you</div>
              <p>{ex.meaning}</p>
              <p className="meaning-action"><b>Do now:</b> {ex.action}</p>
            </div>
            <button className="link-button" onClick={() => setOpenExplain(open ? null : event.id)}>
              {open ? "Hide exchange text" : "Show exact exchange text"}
            </button>
            {open && <p className="exchange-text">“{event.implication}”</p>}
            <div className="event-actions">
              <span className="feedback" aria-label="Was this useful?">
                <span>Useful?</span>
                <button className={feedback[event.id] === "up" ? "on" : ""} onClick={() => rate(event.id, "up")} aria-label="Useful">👍</button>
                <button className={feedback[event.id] === "down" ? "on" : ""} onClick={() => rate(event.id, "down")} aria-label="Not useful">👎</button>
              </span>
              {event.attachment_url ? (
                <a className="source-link" href={event.attachment_url} target="_blank" rel="noreferrer">
                  {meta?.is_sample ? "View on NSE ↗" : "Open NSE filing ↗"}
                </a>
              ) : (
                <span className="badge badge-routine">Source unavailable</span>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  const EventGroup = ({ title, events, tone }: { title: string; events: BriefingEvent[]; tone: string }) => (
    <section className="panel">
      <div className="panel-header">
        <span className="panel-title">{title}</span>
        <span className={`badge badge-${tone}`}>{events.length}</span>
      </div>
      {byStake(events).map(event => <EventCard key={event.id} event={event} />)}
    </section>
  );

  // One-line hero: how much of the user's money has news today
  const allEvents = data ? [...data.tiers.needs_attention, ...data.tiers.worth_a_look, ...data.tiers.routine] : [];
  const touched = new Set(allEvents.map(e => e.symbol));
  const urgent = new Set([...(data?.tiers.needs_attention || [])].map(e => e.symbol));
  const urgentShare = [...urgent].reduce((s, sym) => s + (stake[sym] || 0), 0);
  const ownedTouched = holdings.filter(h => touched.has(h.symbol)).length;

  return (
    <div className="briefing-screen">
      <header className="screen-heading">
        <div className="screen-kicker">Portfolio Push Digest</div>
        <h1 className="screen-title">Portfolio pulse</h1>
        <p className="screen-subtitle">
          The filings that matter across your holdings, ranked by priority and by how much of your money they touch.
        </p>
      </header>

      {meta?.is_replay && (
        <div className="notice">
          <strong>Historical replay</strong> · clock fixed at {meta.last_updated_utc?.slice(0, 10)}.
        </div>
      )}
      {meta?.is_sample && (
        <div className="notice sample-notice">
          <strong>Sample data</strong> · {meta.sample_reason || "Modelled on the Q2 FY25 results week (Oct 2024) with a sample portfolio. Not live."}{" "}
{isDemoMode()
            ? <a href="#/watchlist" onClick={() => window.dispatchEvent(new Event("finn-restart-onboarding"))}>Use my portfolio</a>
            : <button className="link-button" onClick={() => { setMeta(null); loadBriefing("7d", false); }}>Back to live</button>}
        </div>
      )}
      {!loading && data && holdings.length > 0 && (
        <section className="hero-card">
          <div className="hero-kicker">Your day in one line</div>
          <p className="hero-line">
            <b>{ownedTouched} of your {holdings.length} stocks</b> have news.{" "}
            {urgent.size > 0
              ? <><b>{urgent.size} need{urgent.size === 1 ? "s" : ""} a look</b>, covering <b>{Math.round(urgentShare * 100)}% of your money</b>.</>
              : <>Nothing urgent. You can skip today.</>}
          </p>
          <div className="hero-bar" aria-hidden>
            <span style={{ width: `${Math.round(urgentShare * 100)}%` }} />
          </div>
          <div className="hero-legend"><span>Money with urgent news</span><span>{Math.round(urgentShare * 100)}%</span></div>
        </section>
      )}
      {!loading && data && holdings.length === 0 && (
        <div className="notice">Add your holdings in <a href="#/watchlist">Watchlist</a> and FINN will rank this by how much of your money each filing touches.</div>
      )}
      {meta?.is_partial && (
        <div className="notice">
          NSE returned partial coverage. Results below show the records received; retry refresh for complete coverage.
        </div>
      )}

      {/* Time Window Selector Panel */}
      {!meta?.is_sample && <section className="panel">
        <div className="segmented" aria-label="Briefing period">
          {(["24h", "7d", "custom"] as Preset[]).map((item) => (
            <button
              key={item}
              className={preset === item ? "active" : ""}
              onClick={() => choosePreset(item)}
            >
              {item === "24h" ? "Last 24h" : item === "7d" ? "7 days" : "Custom"}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="custom-window">
            <div className="field">
              <label htmlFor="briefing-start">From</label>
              <input
                id="briefing-start"
                type="date"
                value={customStart}
                max={customEnd}
                onChange={(e) => setCustomStart(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="briefing-end">To</label>
              <input
                id="briefing-end"
                type="date"
                value={customEnd}
                min={customStart}
                max={today}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
            <button className="button" disabled={syncing} onClick={() => loadBriefing("custom", true)}>
              {syncing ? "Syncing NSE…" : "Apply window"}
            </button>
          </div>
        )}
        {preset !== "custom" && (
          <button
            className="button secondary"
            style={{ width: "100%", marginTop: 12 }}
            disabled={syncing}
            onClick={() => loadBriefing(preset, true)}
          >
            {syncing ? "Syncing NSE…" : "Refresh this period"}
          </button>
        )}
      </section>}

      {/* Revolut Insight Numbers */}
      {summary && (
        <div className="summary-strip">
          <div className="summary-stat">
            <strong>{summary.total_events}</strong>
            <span>total events</span>
          </div>
          <div className="summary-stat">
            <strong>{summary.total_source_filings}</strong>
            <span>source filings</span>
          </div>
          <div className="summary-stat">
            <strong style={{ color: summary.needs_attention_count > 0 ? "var(--negative)" : "inherit" }}>
              {summary.needs_attention_count}
            </strong>
            <span>need attention</span>
          </div>
        </div>
      )}

      {error && <div className="notice error-notice" role="alert">{error}</div>}
      {loading && (
        <div className="panel empty-state">
          <p>{syncing ? "Fetching the selected window from NSE…" : "Preparing your briefing…"}</p>
        </div>
      )}

      {!loading && data && data.tiers.needs_attention.length === 0 && data.tiers.worth_a_look.length === 0 && data.tiers.routine.length === 0 && (
        <div className="panel empty-state">
          <h3>No filings in this window</h3>
          <p>This is a valid empty result for your current watchlist. Try seven days or choose a custom interval.</p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            <button className="button" onClick={() => choosePreset("7d")}>Check seven days</button>
            <button className="button secondary" onClick={() => showSample("Showing a sample results week so you can see what a busy day looks like.")}>See a sample busy day</button>
          </div>
        </div>
      )}

      {!loading && data && (
        <>
          {data.tiers.needs_attention.length > 0 && (
            <EventGroup title="Needs attention" events={data.tiers.needs_attention} tone="attention" />
          )}
          {data.tiers.worth_a_look.length > 0 && (
            <EventGroup title="Worth a look" events={data.tiers.worth_a_look} tone="worth-a-look" />
          )}
          {data.tiers.routine.length > 0 && (
            <section className="panel">
              <div className="panel-header">
                <span className="panel-title">Routine · safe to skip</span>
                <button
                  className="button secondary"
                  style={{ minHeight: 34, padding: "0 14px", fontSize: 12.5 }}
                  onClick={() => setExpandRoutine(!expandRoutine)}
                >
                  {expandRoutine ? "Collapse" : `View ${data.tiers.routine.length}`}
                </button>
              </div>
              {expandRoutine && (
                <div>
                  {byStake(data.tiers.routine).map(event => <EventCard key={event.id} event={event} />)}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
