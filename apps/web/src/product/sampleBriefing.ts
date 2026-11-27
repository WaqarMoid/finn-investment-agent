// Sample briefing used in "Explore with sample data" mode and as a fallback when
// the API is asleep (free-tier hosting cold starts). Modelled on the Q2 FY25
// results week (Oct 2024). The UI always labels this as sample data, and links
// go to the company's NSE page rather than pretending to be a specific PDF.

const nse = (s: string) => `https://www.nseindia.com/get-quotes/equity?symbol=${s}`;

interface SampleEvent {
  id: string; company_name: string; symbol: string; event_date: string;
  kind: string; headline: string; implication: string; tier: string;
  filings_count: number; attachment_url?: string;
}

const ev = (
  id: string, symbol: string, company_name: string, event_date: string,
  kind: string, headline: string, implication: string, tier: string,
): SampleEvent => ({ id, symbol, company_name, event_date, kind, headline, implication, tier, filings_count: 1, attachment_url: nse(symbol) });

const needs = [
  ev("s1", "RELIANCE", "Reliance Industries Limited", "2024-10-14", "results", "Outcome of Board Meeting",
    "Reliance Industries Limited has submitted to the Exchange the financial results for the quarter ended September 30, 2024.", "needs_attention"),
  ev("s2", "INFY", "Infosys Limited", "2024-10-17", "results", "Outcome of Board Meeting",
    "Infosys Limited has submitted to the Exchange the financial results for the quarter ended September 30, 2024.", "needs_attention"),
  ev("s3", "HCLTECH", "HCL Technologies Limited", "2024-10-14", "results", "Outcome of Board Meeting",
    "HCL Technologies Limited has submitted to the Exchange the financial results for the quarter ended September 30, 2024.", "needs_attention"),
  ev("s4", "TCS", "Tata Consultancy Services Limited", "2024-10-10", "results", "Outcome of Board Meeting",
    "Tata Consultancy Services Limited has submitted to the Exchange the financial results for the quarter ended September 30, 2024.", "needs_attention"),
];

const look = [
  ev("s5", "INFY", "Infosys Limited", "2024-10-17", "dividend", "Interim Dividend",
    "Infosys Limited has informed the Exchange that the Board has declared an interim dividend of ₹21 per equity share.", "worth_a_look"),
  ev("s6", "HCLTECH", "HCL Technologies Limited", "2024-10-14", "dividend", "Interim Dividend",
    "HCL Technologies Limited has informed the Exchange that the Board has declared an interim dividend of ₹12 per equity share.", "worth_a_look"),
  ev("s7", "TCS", "Tata Consultancy Services Limited", "2024-10-10", "dividend", "Interim Dividend",
    "Tata Consultancy Services Limited has informed the Exchange that the Board has declared an interim dividend of ₹10 per equity share.", "worth_a_look"),
];

const routine = [
  ev("s8", "HDFCBANK", "HDFC Bank Limited", "2024-10-08", "results", "Board Meeting Intimation",
    "HDFC Bank Limited has informed the Exchange about a Board meeting on October 19, 2024 to consider financial results.", "routine"),
  ev("s9", "ITC", "ITC Limited", "2024-10-09", "results", "Board Meeting Intimation",
    "ITC Limited has informed the Exchange about a Board meeting on October 24, 2024 to consider financial results.", "routine"),
  ev("s10", "ICICIBANK", "ICICI Bank Limited", "2024-10-11", "results", "Board Meeting Intimation",
    "ICICI Bank Limited has informed the Exchange about a Board meeting on October 26, 2024 to consider financial results.", "routine"),
  ev("s11", "RELIANCE", "Reliance Industries Limited", "2024-10-14", "investor_meetings", "Analysts/Institutional Investor Meet/Con. Call Updates",
    "Reliance Industries Limited has informed the Exchange about the analyst presentation on financial results.", "routine"),
];

export const SAMPLE_BRIEFING = {
  data: {
    tiers: { needs_attention: needs, worth_a_look: look, routine },
    summary: {
      needs_attention_count: needs.length,
      worth_a_look_count: look.length,
      routine_count: routine.length,
      total_events: needs.length + look.length + routine.length,
      total_source_filings: needs.length + look.length + routine.length,
    },
  },
  meta: { is_sample: true, last_updated_utc: "2024-10-18T18:00:00Z" },
};
