import datetime as dt
import http.client
import importlib
import json
from pathlib import Path
import tempfile
import threading
import unittest


app = importlib.import_module("run")


class TrustmintApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.original_db = app.DB
        self.original_now = app.now
        self.original_now_dt = app.now_dt
        app.DB = Path(self.temp.name) / "isolated.sqlite3"
        app.now_dt = lambda: self.current_time
        app.now = lambda: self.current_time.isoformat(timespec="seconds")
        self.set_clock(dt.datetime(2026, 12, 1, 12, 0, tzinfo=dt.timezone(dt.timedelta(hours=5, minutes=30))))
        with app.sessions_lock:
            app.sessions.clear()
        app.init()
        self.server = app.ThreadingHTTPServer(("127.0.0.1", 0), app.Handler)
        self.port = self.server.server_port
        self.origin = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        with app.sessions_lock:
            app.sessions.clear()
        app.DB = self.original_db
        app.now = self.original_now
        app.now_dt = self.original_now_dt
        self.temp.cleanup()

    def set_clock(self, value):
        self.current_time = value

    def request(self, method, path, body=None, token=None, origin="local"):
        headers = {}
        if origin == "local":
            headers["Origin"] = self.origin
        elif origin:
            headers["Origin"] = origin
        if token:
            headers["Authorization"] = "Bearer " + token
        if body is not None:
            headers["Content-Type"] = "application/json"
            raw = body if isinstance(body, bytes) else json.dumps(body).encode("utf-8")
        else:
            raw = None
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        conn.request(method, path, body=raw, headers=headers)
        response = conn.getresponse()
        payload = response.read()
        status = response.status
        response_headers = {key.lower(): value for key, value in response.getheaders()}
        conn.close()
        try:
            data = json.loads(payload) if payload else {}
        except json.JSONDecodeError:
            data = payload
        return status, data, response_headers

    def login(self, role):
        status, data, _ = self.request("POST", "/api/session", {"role": role})
        self.assertEqual(status, 200, data)
        return data["token"]

    def clear_case_activity(self, case_id="TM-0001"):
        conn = app.db()
        try:
            conn.execute("DELETE FROM logs WHERE case_id=?", (case_id,))
            conn.execute("DELETE FROM audit WHERE case_id=?", (case_id,))
            conn.commit()
        finally:
            conn.close()

    def test_app_and_static_assets_are_served(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        conn.request("GET", "/")
        response = conn.getresponse()
        html = response.read().decode("utf-8")
        self.assertEqual(response.status, 200)
        self.assertIn("TRUSTMINT", html)
        conn.request("GET", "/app.js")
        app_js = conn.getresponse()
        self.assertEqual(app_js.status, 200)
        self.assertIn("function refresh", app_js.read().decode("utf-8"))
        conn.close()

    def test_roles_receive_only_their_allowed_cases(self):
        manager = self.login("Manager")
        agent = self.login("Agent")
        borrower = self.login("Borrower")
        status, manager_data, _ = self.request("GET", "/api/cases", token=manager)
        self.assertEqual(status, 200)
        self.assertEqual(len(manager_data["cases"]), 60)
        self.assertNotIn("lat", manager_data["cases"][0])
        self.assertNotIn("lon", manager_data["cases"][0])
        status, agent_data, _ = self.request("GET", "/api/cases", token=agent)
        self.assertEqual(status, 200)
        self.assertTrue(agent_data["cases"])
        self.assertTrue(all(row["agent"] == "Aditi" for row in agent_data["cases"]))
        status, borrower_data, _ = self.request("GET", "/api/cases", token=borrower)
        self.assertEqual(status, 200)
        self.assertEqual([row["id"] for row in borrower_data["cases"]], ["TM-0001"])
        self.assertNotIn("phone", borrower_data["cases"][0])

    def test_api_requires_a_demo_session(self):
        status, data, _ = self.request("GET", "/api/cases")
        self.assertEqual(status, 401)
        self.assertIn("Choose a demo role", data["error"])

    def test_cross_origin_api_requests_are_rejected(self):
        status, data, headers = self.request("POST", "/api/session", {"role": "Manager"}, origin="https://example.org")
        self.assertEqual(status, 403)
        self.assertIn("Cross-origin", data["error"])
        self.assertNotIn("access-control-allow-origin", headers)

    def test_invalid_and_oversized_json_are_rejected(self):
        status, _, _ = self.request("POST", "/api/session", b"{")
        self.assertEqual(status, 400)
        status, data, _ = self.request("POST", "/api/session", b" " * 65537)
        self.assertEqual(status, 400)
        self.assertIn("64 KB", data["error"])

    def test_opted_out_contact_is_blocked(self):
        manager = self.login("Manager")
        status, data, _ = self.request("POST", "/api/action", {
            "case_id": "TM-0017", "kind": "Reminder", "channel": "SMS", "note": "Synthetic test"
        }, token=manager)
        self.assertEqual(status, 409)
        self.assertIn("opted out", data["reason"])

    def test_contact_during_quiet_hours_is_blocked(self):
        manager = self.login("Manager")
        self.set_clock(dt.datetime(2026, 12, 1, 7, 59, tzinfo=self.current_time.tzinfo))
        status, data, _ = self.request("POST", "/api/action", {
            "case_id": "TM-0001", "kind": "Call", "channel": "Phone", "note": "Synthetic test"
        }, token=manager)
        self.assertEqual(status, 409)
        self.assertIn("quiet hours", data["reason"])

    def test_contact_at_8am_is_allowed(self):
        manager = self.login("Manager")
        self.set_clock(dt.datetime(2026, 12, 1, 8, 0, tzinfo=self.current_time.tzinfo))
        self.clear_case_activity()
        status, data, _ = self.request("POST", "/api/action", {
            "case_id": "TM-0001", "kind": "Call", "channel": "Phone", "note": "Synthetic test"
        }, token=manager)
        self.assertEqual(status, 200, data)

    def test_contact_at_7pm_is_blocked(self):
        manager = self.login("Manager")
        self.set_clock(dt.datetime(2026, 12, 1, 19, 0, tzinfo=self.current_time.tzinfo))
        status, data, _ = self.request("POST", "/api/action", {
            "case_id": "TM-0001", "kind": "Call", "channel": "Phone", "note": "Synthetic test"
        }, token=manager)
        self.assertEqual(status, 409)
        self.assertIn("quiet hours", data["reason"])

    def test_contact_within_24_hours_of_same_channel_is_blocked(self):
        manager = self.login("Manager")
        self.clear_case_activity()
        payload = {"case_id": "TM-0001", "kind": "Reminder", "channel": "SMS", "note": "Synthetic test"}
        status, _, _ = self.request("POST", "/api/action", payload, token=manager)
        self.assertEqual(status, 200)
        status, data, _ = self.request("POST", "/api/action", payload, token=manager)
        self.assertEqual(status, 409)
        self.assertIn("Duplicate blocked", data["reason"])

    def test_weekly_contact_cap_is_enforced(self):
        manager = self.login("Manager")
        self.clear_case_activity()
        conn = app.db()
        try:
            for day in range(3):
                created = (self.current_time - dt.timedelta(days=day)).isoformat(timespec="seconds")
                conn.execute(
                    "INSERT INTO logs(case_id,kind,channel,note,actor,created,consent) VALUES(?,?,?,?,?,?,?)",
                    ("TM-0001", "Reminder", f"Channel {day}", "Synthetic test", "Test", created, "consented"),
                )
            conn.commit()
        finally:
            conn.close()
        status, data, _ = self.request("POST", "/api/action", {
            "case_id": "TM-0001", "kind": "Call", "channel": "Phone", "note": "Synthetic test"
        }, token=manager)
        self.assertEqual(status, 409)
        self.assertIn("weekly contact limit", data["reason"])

    def test_manager_assignment_updates_agent_view_and_change_cursor(self):
        manager = self.login("Manager")
        agent = self.login("Agent")
        status, before, _ = self.request("GET", "/api/cases", token=agent)
        self.assertEqual(status, 200)
        cursor = before["revision"]
        status, data, _ = self.request("POST", "/api/assign", {
            "case_id": "TM-0001", "agent": "Aditi"
        }, token=manager)
        self.assertEqual(status, 200)
        self.assertTrue(data["success"])
        status, changes, _ = self.request("GET", f"/api/changes?since={cursor}", token=agent)
        self.assertEqual(status, 200)
        self.assertTrue(changes["changed"])
        status, after, _ = self.request("GET", "/api/cases", token=agent)
        self.assertIn("TM-0001", [row["id"] for row in after["cases"]])

    def test_live_event_stream_notifies_the_assigned_agent(self):
        manager = self.login("Manager")
        agent = self.login("Agent")
        stream = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        stream.request(
            "GET",
            f"/api/stream?since=0&token={agent}",
            headers={"Origin": self.origin},
        )
        response = stream.getresponse()
        self.assertEqual(response.status, 200)
        self.assertEqual(response.getheader("Content-Type").split(";")[0], "text/event-stream")

        status, result, _ = self.request("POST", "/api/assign", {
            "case_id": "TM-0001", "agent": "Aditi"
        }, token=manager)
        self.assertEqual(status, 200, result)

        event_id = response.readline()
        event_data = response.readline()
        self.assertTrue(event_id.startswith(b"id: "))
        self.assertIn(b'"revision":', event_data)
        stream.close()

    def test_agents_cannot_assign_cases(self):
        agent = self.login("Agent")
        status, _, _ = self.request("POST", "/api/assign", {
            "case_id": "TM-0001", "agent": "Aditi"
        }, token=agent)
        self.assertEqual(status, 403)

    def test_promise_to_pay_validates_amount_and_date(self):
        conn = app.db()
        try:
            conn.execute("UPDATE cases SET agent='Aditi' WHERE id='TM-0001'")
            conn.commit()
        finally:
            conn.close()
        agent = self.login("Agent")
        status, data, _ = self.request("POST", "/api/promise", {
            "case_id": "TM-0001", "amount": 1, "date": "2026-11-30"
        }, token=agent)
        self.assertEqual(status, 400)
        self.assertIn("future promise date", data["error"])
        status, data, _ = self.request("POST", "/api/promise", {
            "case_id": "TM-0001", "amount": 1, "date": "2026-12-02"
        }, token=agent)
        self.assertEqual(status, 200, data)
        self.assertTrue(data["success"])
        status, cases, _ = self.request("GET", "/api/cases", token=agent)
        record = next(row for row in cases["cases"] if row["id"] == "TM-0001")
        self.assertEqual(record["promise"]["due_date"], "2026-12-02")

    def test_borrower_support_request_is_saved_to_shared_case(self):
        borrower = self.login("Borrower")
        status, data, _ = self.request("POST", "/api/request", {
            "case_id": "TM-0001", "kind": "Payment plan", "note": "Please discuss a smaller monthly amount."
        }, token=borrower)
        self.assertEqual(status, 200, data)
        status, cases, _ = self.request("GET", "/api/cases", token=borrower)
        self.assertEqual(cases["cases"][0]["requests"][0]["kind"], "Payment plan")
        self.assertIn("smaller monthly amount", cases["cases"][0]["requests"][0]["note"])

    def test_payment_updates_balance_and_returns_receipt(self):
        borrower = self.login("Borrower")
        status, before, _ = self.request("GET", "/api/cases", token=borrower)
        due = before["cases"][0]["due"]
        status, payment, _ = self.request("POST", "/api/pay", {
            "case_id": "TM-0001", "amount": 10.25
        }, token=borrower)
        self.assertEqual(status, 200, payment)
        self.assertRegex(payment["receipt"], r"^TM-RCPT-[A-F0-9]+$")
        status, after, _ = self.request("GET", "/api/cases", token=borrower)
        self.assertAlmostEqual(after["cases"][0]["due"], due - 10.25, places=2)
        self.assertEqual(after["cases"][0]["payments"][0]["receipt"], payment["receipt"])
        status, _, _ = self.request("POST", "/api/pay", {
            "case_id": "TM-0001", "amount": due
        }, token=borrower)
        self.assertEqual(status, 400)

    def test_borrower_cannot_read_manager_compliance_history(self):
        borrower = self.login("Borrower")
        status, data, _ = self.request("GET", "/api/history?view=compliance", token=borrower)
        self.assertEqual(status, 403)
        self.assertIn("Manager access", data["error"])

    def test_high_risk_scenario_is_manager_only_and_refreshable(self):
        manager = self.login("Manager")
        agent = self.login("Agent")
        status, result, _ = self.request("POST", "/api/scenario/high-risk", {}, token=manager)
        self.assertEqual(status, 200, result)
        status, cases, _ = self.request("GET", "/api/cases", token=manager)
        record = next(row for row in cases["cases"] if row["id"] == result["case_id"])
        self.assertEqual(record["band"], "High")
        status, _, _ = self.request("POST", "/api/scenario/high-risk", {}, token=agent)
        self.assertEqual(status, 403)


if __name__ == "__main__":
    unittest.main()

