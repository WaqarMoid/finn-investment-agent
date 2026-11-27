// Plain-language layer. NSE text is written for compliance, not for people:
// "XYZ Ltd has informed the Exchange regarding ...". Each filing type gets a
// fixed, human-written explainer so the app never makes up facts about a
// company. It only explains what this TYPE of filing usually means for a holder.

export interface Explainer {
  label: string;      // short, friendly name of the filing type
  meaning: string;    // what it means for someone holding the stock
  action: string;     // what to do now
}

const E = (label: string, meaning: string, action: string): Explainer => ({ label, meaning, action });

const BY_KIND: Record<string, Explainer> = {
  results: E(
    "Quarterly results",
    "The company has put out its numbers for the quarter. The stock usually moves on the next trading day based on these.",
    "Check if sales and profit grew vs the same quarter last year, and what management expects next."
  ),
  results_notice: E(
    "Results date announced",
    "Only the date of the board meeting for results is fixed. No numbers yet.",
    "Nothing to do now. FINN will flag the actual results when they come."
  ),
  dividend: E(
    "Dividend",
    "The company is paying cash to shareholders. If you hold on the record date, it lands in the bank account linked to your demat.",
    "No action needed. The share price usually drops by about the dividend on the ex-date, that's normal."
  ),
  bonus_split: E(
    "Bonus / split",
    "You get more shares, but each share's price adjusts down. Your total value does not change.",
    "No action needed. Don't panic if the price looks like it 'fell' on the ex-date."
  ),
  management_change: E(
    "Leadership change",
    "Someone senior has joined or left. A sudden CEO or CFO exit is worth reading; an independent director change is mostly routine.",
    "Open the filing and check who it is and whether a reason is given."
  ),
  m_and_a: E(
    "Deal / merger",
    "The company is buying, selling or merging a business. Big deals can change the whole story of the stock.",
    "Compare the deal size with the company's size and see how it will be paid for."
  ),
  credit_rating: E(
    "Credit rating",
    "A rating agency has reviewed the company's loans. Reaffirm or upgrade is fine; a downgrade means lenders see more risk.",
    "Only worth reading if it says 'downgrade'."
  ),
  litigation: E(
    "Legal / tax matter",
    "There is a legal, tax or regulatory issue. Most are small, but the amount involved decides if it matters.",
    "Check the amount involved against the company's yearly profit."
  ),
  fund_raise: E(
    "Raising money",
    "The company is raising funds by issuing shares or debt. New shares can dilute your stake.",
    "See how much is being raised and why."
  ),
  capex: E(
    "Expansion",
    "The company is spending on new capacity. Good if demand is there, but watch the debt.",
    "Note the timeline; it usually pays off over 2-3 years."
  ),
  earnings_call: E(
    "Earnings call",
    "Management talked to analysts. This is where they usually give their outlook for the coming quarters.",
    "Use 'Ask the filings' in Research to pull what they guided."
  ),
  investor_meetings: E(
    "Investor meet",
    "Management is meeting big investors or analysts. Usually no new numbers.",
    "Skip unless a presentation is attached."
  ),
  pledging: E(
    "Promoter pledge",
    "Promoters have pledged or released shares as loan security. Rising pledges can be a warning sign.",
    "Check if the pledged share is going up or down."
  ),
  press_release: E(
    "Press release",
    "Company news like orders, launches or tie-ups. Useful context, rarely changes the numbers on its own.",
    "Read only if it's a big order relative to the company's size."
  ),
};

const ROUTINE = E(
  "Routine paperwork",
  "A compliance filing the exchange requires. It doesn't change anything for you as a holder.",
  "Safe to skip."
);

export function explain(kind: string, headline = ""): Explainer {
  const h = headline.toLowerCase();
  if (/board meeting intimation|intimation of board meeting|notice of board meeting/.test(h)) return BY_KIND.results_notice;
  if (/bonus|split/.test(h) && !BY_KIND[kind]) return BY_KIND.bonus_split;
  return BY_KIND[kind] || ROUTINE;
}
