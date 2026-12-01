import { totals } from "../calc";
import { inr } from "../utils";

export default function Company({ data }) {
  const t = totals(data);
  const cash = t.collected - t.paid;
  return (
    <>
      <div className="cards">
        <div className="card"><p className="muted">Total Advertising Expenditure (amount paid by advertisers)</p><h2>{inr(t.collected)}</h2></div>
        <div className="card"><p className="muted">Fund Liability to Pradhaans (currently due)</p><h2>{inr(t.due)}</h2></div>
        <div className="card"><p className="muted">Payouts Made</p><h2>{inr(t.paid)}</h2></div>
        <div className="card"><p className="muted">Remaining Cash Balance</p><h2>{inr(cash)}</h2></div>
      </div>
      <div className="card"><p>Cash balance remaining after clearing the Pradhaans' liability: <b>{inr(cash - t.due)}</b></p>
        <p className="muted">Expenditure = total proposed_amount of all user-paid ads. Remaining Cash = Expenditure - Payouts. Admin-created ads are not counted here. Admin-created ads budget: {inr(t.adminBudget)}.</p></div>
    </>
  );
}