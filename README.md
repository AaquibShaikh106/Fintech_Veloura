# TRUSTMINT

**TRUSTMINT is a compact prototype**, built as one Python standard-library server (`run.py`), a plain JavaScript/CSS frontend (`web/`), and a shared SQLite database. It is not the proposed React, FastAPI, or PostgreSQL stack. The demo seeds 60 fictional cases on first start.

It demonstrates one shared case record for a manager, a field agent, and a borrower. Risk uses inspectable rules; there is no trained ML model yet. The borrower assistant matches keywords to preset replies. The honest description is: **explainable scoring now, trained model next.**

All names, balances, activity, payments, and locations are synthetic. Contact channels and payments are simulated. The no-password role picker creates a tab-scoped demo session and limits each role's API view. This is demonstration access control, not real authentication or production security.

## Team language preview

`index trustmint1.html` is the team's standalone sample with whole-page English, Hindi, and Marathi translation, including translated reminder previews. Open it directly in a browser to view the static sample; the database-backed local app still runs with `python run.py`.

## Run locally

Requires Python 3.10+; no third-party Python packages or database server are needed.

```powershell
python run.py
```

Or use `npm run dev` if Node/npm is installed. Open the URL printed in the terminal, normally http://127.0.0.1:8000. Keep the server running. The server's local clock controls reminder quiet hours (8 am–7 pm). State is stored in `trustmint.db`; deleting that file resets the synthetic demo data.

## Demo roles

Choose Manager, Agent, or Borrower at sign-in. No password is used.

- **Manager:** portfolio KPIs, calculated risk mix, a filterable priority queue, case review, agent assignment, a reminder centre, and an audit trail.
- **Agent:** assigned worklist, explainable risk factors, visit and call logs, and promise-to-pay.
- **Borrower:** plain-language due breakdown, simulated payment and receipt, payment/contact history, support requests, misconduct reporting, and a keyword-matching assistant.

The API applies the selected role's scope: managers see the portfolio, agents see cases assigned to the demo agent, and borrowers see only their own demo account. Audit and history responses follow the same scope. Because there is no password, a person using the demo can choose another role; do not treat this as a secure login system.

## Contact rules and live updates

The server blocks contact after opt-out, outside 8 am–7 pm local server time, after three contacts in seven days, and when the same channel was used within 24 hours. The UI shows the block reason. Every saved action is audit-logged. The server-sent update stream stays open and reconnects automatically; a slower polling fallback refreshes changes if the stream is unavailable.

AI suggestions provide accept, modify, and dismiss controls. Those controls record a human decision; no rule-based risk score automatically changes a borrower's terms.

## Limitations

- Risk is a four-factor rule score (days late, missed EMIs, payment burden, outstanding balance), not an ML prediction.
- The chatbot uses keyword matching, not a language model.
- Language preview changes reminder copy and the assistant greeting only; the rest of the interface and assistant replies are in English.
- Visit records use a synthetic city tag; no live GPS is collected. The map pins are decorative.
- KPIs and charts are calculated from the local demo records; they are not bank performance claims.
- Session roles are for demo view scoping only. Do not use real borrower information or expose this local server to the public internet.

## Reset and demo flow

Stop the server, remove `trustmint.db` to regenerate the fictional cases, then start `python run.py` again.

1. As Manager, review the portfolio and queue, open a case, and assign it to an agent.
2. Use the reminder centre to preview a message; the server enforces consent and contact limits.
3. As Agent, log a visit or call and record a promise-to-pay.
4. As Borrower, review the due, submit a simulated payment, and inspect the receipt/history.
5. Return to Manager and observe the shared record and audit trail update.

No real bank, payment gateway, or messaging provider is connected.

