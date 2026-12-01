"""Compact, standard-library-only TRUSTMINT demo server."""

from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import datetime
import json
import math
import os
import random
import select
import secrets
import sqlite3
import socket
import threading
import time

ROOT = Path(__file__).parent
DB = ROOT / "trustmint.db"
AGENTS = ["Aditi", "Sameer", "Neha", "Kunal", "Riya", "Irfan", "Dev", "Priya"]
BORROWER_CASE = "TM-0001"
sessions = {}
sessions_lock = threading.RLock()


def now_dt():
    return datetime.datetime.now().astimezone()


def now():
    return now_dt().isoformat(timespec="seconds")


def db():
    conn = sqlite3.connect(DB, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=10000")
    return conn


def init():
    conn = db()
    conn.executescript("""CREATE TABLE IF NOT EXISTS cases(
        id TEXT PRIMARY KEY,name TEXT,city TEXT,language TEXT,loan REAL,due REAL,
        dpd INTEGER,missed INTEGER,income_ratio REAL,agent TEXT,consent INTEGER,
        status TEXT,phone TEXT,lat REAL,lon REAL,updated TEXT);
      CREATE TABLE IF NOT EXISTS logs(
        id INTEGER PRIMARY KEY AUTOINCREMENT,case_id TEXT,kind TEXT,channel TEXT,
        note TEXT,actor TEXT,created TEXT,consent TEXT,lat REAL,lon REAL);
      CREATE TABLE IF NOT EXISTS promises(
        id INTEGER PRIMARY KEY AUTOINCREMENT,case_id TEXT,amount REAL,due_date TEXT,state TEXT);
      CREATE TABLE IF NOT EXISTS requests(
        id INTEGER PRIMARY KEY AUTOINCREMENT,case_id TEXT,kind TEXT,note TEXT,state TEXT,created TEXT);
      CREATE TABLE IF NOT EXISTS audit(
        id INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT,action TEXT,case_id TEXT,detail TEXT,created TEXT);
      CREATE TABLE IF NOT EXISTS payments(
        id INTEGER PRIMARY KEY AUTOINCREMENT,case_id TEXT,amount REAL,receipt TEXT UNIQUE,created TEXT);
    """)
    if conn.execute("SELECT count(*) FROM cases").fetchone()[0] == 0:
        rng = random.Random(52)
        names = ["Aarav Mehta", "Sana Khan", "Ishita Shah", "Rohan Patil", "Meera Joshi", "Kabir Desai",
                 "Anaya Kulkarni", "Vivaan Rao", "Tara Iyer", "Neil Kapoor", "Farah Shaikh", "Om Pawar",
                 "Diya Nair", "Rehan Merchant", "Mira Bhosale", "Arjun Naik"]
        languages = ["English", "हिंदी", "मराठी"]
        cities = ["Mumbai", "Thane", "Navi Mumbai", "Pune"]
        for i in range(1, 61):
            loan = rng.randrange(45000, 450000, 5000)
            dpd = rng.choice([3, 7, 12, 18, 25, 36, 48, 63, 78])
            missed = max(1, dpd // 30 + rng.choice([0, 1, 1]))
            due = round(loan * rng.uniform(.055, .3), 2)
            agent = AGENTS[(i - 1) % len(AGENTS)] if dpd > 30 else ""
            city = cities[(i - 1) % len(cities)]
            lat = lon = None
            conn.execute("INSERT INTO cases VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (
                f"TM-{i:04}", names[(i - 1) % len(names)], city, languages[i % 3], loan, due,
                dpd, missed, rng.uniform(.2, .58), agent, 1 if i % 17 else 0, "open",
                f"+91 •••• {rng.randrange(1000, 9999)}", lat, lon, now()))
            if i % 5 == 0:
                conn.execute("INSERT INTO logs(case_id,kind,channel,note,actor,created,consent) VALUES(?,?,?,?,?,?,?)",
                             (f"TM-{i:04}", "Reminder", "WhatsApp", "Polite payment options shared",
                              "TRUSTMINT demo", now(), "consented"))
        conn.commit()
    conn.close()


def score(case):
    factors = [
        ("Days past due", min(42, case["dpd"] * .65)),
        ("Missed instalments", min(28, case["missed"] * 8)),
        ("Payment burden", max(0, (case["income_ratio"] - .2) * 65)),
        ("Outstanding balance", min(12, case["due"] / 30000)),
    ]
    value = min(98, int(sum(points for _, points in factors)))
    band = "High" if value >= 65 else "Watch" if value >= 38 else "Low"
    action = "Field visit" if band == "High" else "Offer repayment plan" if band == "Watch" else "Digital reminder"
    return {"score": value, "band": band, "action": action,
            "factors": [{"name": name, "value": round(points, 1)}
                        for name, points in sorted(factors, key=lambda item: item[1], reverse=True)[:3]]}


def audit(conn, actor, action, case_id, detail=""):
    conn.execute("INSERT INTO audit(actor,action,case_id,detail,created) VALUES(?,?,?,?,?)",
                 (actor, action, case_id, detail, now()))


def session_for(handler):
    header = handler.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        token = header[7:].strip()
    elif urlparse(handler.path).path == "/api/stream":
        token = parse_qs(urlparse(handler.path).query).get("token", [""])[0]
    else:
        return None
    with sessions_lock:
        profile = sessions.get(token)
        if profile and profile["expires"] > time.time():
            return {**profile, "token": token}
        sessions.pop(token, None)
    return None


def allowed_case(conn, profile, case_id):
    if profile["role"] == "Manager":
        return conn.execute("SELECT * FROM cases WHERE id=?", (case_id,)).fetchone()
    if profile["role"] == "Agent":
        return conn.execute("SELECT * FROM cases WHERE id=? AND agent=?", (case_id, profile["agent"])).fetchone()
    if profile["role"] == "Borrower" and case_id == profile["case_id"]:
        return conn.execute("SELECT * FROM cases WHERE id=?", (case_id,)).fetchone()
    return None


def visible_case_rows(conn, profile):
    if profile["role"] == "Manager":
        return conn.execute("SELECT * FROM cases ORDER BY dpd DESC").fetchall()
    if profile["role"] == "Agent":
        return conn.execute("SELECT * FROM cases WHERE agent=? ORDER BY dpd DESC", (profile["agent"],)).fetchall()
    return conn.execute("SELECT * FROM cases WHERE id=?", (profile["case_id"],)).fetchall()


def case_json(conn, row, role):
    case = dict(row)
    case["timeline"] = [dict(item) for item in conn.execute(
        "SELECT kind,channel,note,actor,created FROM logs WHERE case_id=? ORDER BY id DESC", (case["id"],))]
    case["payments"] = [dict(item) for item in conn.execute(
        "SELECT amount,receipt,created FROM payments WHERE case_id=? ORDER BY id DESC", (case["id"],))]
    if not case["payments"]:
        for item in conn.execute("SELECT note,created FROM logs WHERE case_id=? AND kind='Payment' ORDER BY id DESC",
                                 (case["id"],)):
            note = item["note"] or ""
            receipt = note.split("receipt ", 1)[1].strip() if "receipt " in note else "Receipt on record"
            case["payments"].append({"amount": None, "receipt": receipt, "created": item["created"]})
    case["promise"] = conn.execute(
        "SELECT amount,due_date,state FROM promises WHERE case_id=? ORDER BY id DESC LIMIT 1", (case["id"],)
    ).fetchone()
    case["promise"] = dict(case["promise"]) if case["promise"] else None
    case["requests"] = [dict(item) for item in conn.execute(
        "SELECT kind,note,state,created FROM requests WHERE case_id=? ORDER BY id DESC", (case["id"],))]
    if role == "Borrower":
        return {
            "id": case["id"], "name": case["name"], "city": case["city"], "language": case["language"],
            "loan": case["loan"], "due": case["due"], "dpd": case["dpd"], "missed": case["missed"],
            "status": case["status"], "updated": case["updated"],
            "timeline": [{"kind": item["kind"], "channel": item["channel"], "note": item["note"],
                          "actor": "TRUSTMINT team", "created": item["created"]} for item in case["timeline"]],
            "payments": case["payments"], "requests": case["requests"],
        }
    case.pop("lat", None)
    case.pop("lon", None)
    case.update(score(case))
    return case


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "web"), **kwargs)

    def send_json(self, obj, status=200, headers=None):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def body(self):
        try:
            length = int(self.headers.get("Content-Length", "0") or 0)
        except (TypeError, ValueError):
            raise ValueError("Invalid JSON request body.")
        if length < 0 or length > 65536:
            raise ValueError("Request body must be 64 KB or smaller.")
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except (TypeError, ValueError):
            raise ValueError("Invalid JSON request body.")
        if not isinstance(payload, dict):
            raise ValueError("Request body must be a JSON object.")
        return payload

    def api_origin_allowed(self):
        origin = self.headers.get("Origin")
        if not origin:
            return True
        try:
            parsed = urlparse(origin)
            port = parsed.port or (443 if parsed.scheme == "https" else 80)
        except ValueError:
            return False
        return (
            parsed.scheme == "http"
            and parsed.hostname in ("127.0.0.1", "localhost")
            and port == self.server.server_port
            and not parsed.username
            and not parsed.password
            and not parsed.path
            and not parsed.query
            and not parsed.fragment
        )

    def check_api_origin(self):
        if self.api_origin_allowed():
            return True
        self.close_connection = True
        self.send_json({"error": "Cross-origin requests are not allowed."}, 403, {"Connection": "close"})
        return False

    def require_session(self):
        profile = session_for(self)
        if not profile:
            self.send_json({"error": "Choose a demo role to continue."}, 401)
            return None
        return profile

    def do_OPTIONS(self):
        if not self.check_api_origin():
            return
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path)
        query = parse_qs(path.query)
        if path.path.startswith("/api/") and not self.check_api_origin():
            return
        if path.path == "/api/session":
            profile = session_for(self)
            self.send_json({"role": profile["role"], "agent": profile.get("agent"),
                            "token": profile["token"]} if profile else {"role": None})
            return
        if not path.path.startswith("/api/"):
            return super().do_GET()
        profile = self.require_session()
        if not profile:
            return
        conn = db()
        try:
            if path.path == "/api/cases":
                rows = visible_case_rows(conn, profile)
                cases = [case_json(conn, row, profile["role"]) for row in rows]
                revision = self.visible_revision(conn, profile)
                self.send_json({"cases": cases, "role": profile["role"], "revision": revision})
            elif path.path == "/api/changes":
                try:
                    since = max(0, int(query.get("since", ["0"])[0]))
                except ValueError:
                    self.send_json({"error": "Invalid update cursor."}, 400)
                    return
                revision = self.visible_revision(conn, profile)
                visible_change = self.has_visible_change(conn, profile, since)
                self.send_json({"revision": revision, "changed": visible_change})
            elif path.path == "/api/history":
                view = query.get("view", ["activity"])[0]
                if view == "compliance" and profile["role"] != "Manager":
                    self.send_json({"error": "Manager access is required."}, 403)
                    return
                self.send_json(self.history(conn, profile, view))
            elif path.path == "/api/stream":
                self.stream(conn, profile, query)
                return
            else:
                self.send_json({"error": "Unknown endpoint."}, 404)
        finally:
            conn.close()

    def visible_revision(self, conn, profile):
        if profile["role"] == "Manager":
            row = conn.execute("SELECT coalesce(max(id),0) FROM audit").fetchone()
        elif profile["role"] == "Agent":
            row = conn.execute("SELECT coalesce(max(a.id),0) FROM audit a JOIN cases c ON c.id=a.case_id WHERE c.agent=?",
                               (profile["agent"],)).fetchone()
        else:
            row = conn.execute("SELECT coalesce(max(id),0) FROM audit WHERE case_id=?", (profile["case_id"],)).fetchone()
        return row[0]

    def has_visible_change(self, conn, profile, since):
        if profile["role"] == "Manager":
            query = "SELECT 1 FROM audit WHERE id>? LIMIT 1"
            args = (since,)
        elif profile["role"] == "Agent":
            query = "SELECT 1 FROM audit a JOIN cases c ON c.id=a.case_id WHERE a.id>? AND c.agent=? LIMIT 1"
            args = (since, profile["agent"])
        else:
            query = "SELECT 1 FROM audit WHERE id>? AND case_id=? LIMIT 1"
            args = (since, profile["case_id"])
        return conn.execute(query, args).fetchone() is not None

    def history(self, conn, profile, view):
        if view == "compliance":
            if profile["role"] != "Manager":
                return {"error": "Manager access is required."}
            rows = [dict(row) for row in conn.execute("SELECT action,case_id,detail,actor,created FROM audit ORDER BY id DESC LIMIT 100")]
            return rows
        if view == "payments":
            case_ids = [row["id"] for row in visible_case_rows(conn, profile)]
            if not case_ids:
                return []
            marks = ",".join("?" for _ in case_ids)
            rows = [dict(row) for row in conn.execute(
                f"SELECT amount,receipt,created,case_id FROM payments WHERE case_id IN ({marks}) ORDER BY id DESC", case_ids)]
            covered = {(row["case_id"], row["receipt"]) for row in rows}
            for old in conn.execute(
                    f"SELECT case_id,note,created FROM logs WHERE case_id IN ({marks}) AND kind='Payment' ORDER BY id DESC", case_ids):
                note = old["note"] or ""
                receipt = note.split("receipt ", 1)[1].strip() if "receipt " in note else "Receipt on record"
                if (old["case_id"], receipt) not in covered:
                    rows.append({"case_id": old["case_id"], "amount": None, "receipt": receipt, "created": old["created"]})
            rows.sort(key=lambda row: row["created"], reverse=True)
            if profile["role"] == "Borrower":
                return [{"amount": row["amount"], "receipt": row["receipt"], "created": row["created"]} for row in rows]
            return rows
        if view not in ("contacts", "activity"):
            return {"error": "Unknown history view."}
        case_ids = [row["id"] for row in visible_case_rows(conn, profile)]
        if not case_ids:
            return []
        marks = ",".join("?" for _ in case_ids)
        where = f"case_id IN ({marks})"
        args = list(case_ids)
        if view == "contacts":
            where += " AND kind IN ('Reminder','Call','Visit')"
        rows = [dict(row) for row in conn.execute(
            f"SELECT kind,channel,note,actor,created,case_id FROM logs WHERE {where} ORDER BY id DESC LIMIT 100", args)]
        if profile["role"] == "Borrower":
            return [{"kind": row["kind"], "channel": row["channel"], "note": row["note"],
                     "actor": "TRUSTMINT team", "created": row["created"]} for row in rows]
        return rows

    def stream(self, conn, profile, query):
        try:
            cursor = self.headers.get("Last-Event-ID")
            if cursor is None:
                cursor = query.get("since", [str(self.visible_revision(conn, profile))])[0]
            after = max(0, int(cursor))
        except ValueError:
            after = self.visible_revision(conn, profile)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache, no-transform")
        self.send_header("Connection", "keep-alive")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        self.wfile.flush()
        last_keepalive = time.monotonic()
        try:
            while True:
                if profile["role"] == "Manager":
                    rows = conn.execute("SELECT id,case_id,action FROM audit WHERE id>? ORDER BY id LIMIT 50", (after,)).fetchall()
                elif profile["role"] == "Agent":
                    rows = conn.execute("SELECT a.id,a.case_id,a.action FROM audit a JOIN cases c ON c.id=a.case_id WHERE a.id>? AND c.agent=? ORDER BY a.id LIMIT 50",
                                        (after, profile["agent"])).fetchall()
                else:
                    rows = conn.execute("SELECT id,case_id,action FROM audit WHERE id>? AND case_id=? ORDER BY id LIMIT 50",
                                        (after, profile["case_id"])).fetchall()
                for row in rows:
                    after = row["id"]
                    payload = json.dumps({"revision": after})
                    self.wfile.write(f"id: {after}\ndata: {payload}\n\n".encode("utf-8"))
                if rows:
                    self.wfile.flush()
                elif time.monotonic() - last_keepalive >= 15:
                    self.wfile.write(b": keepalive\n\n")
                    self.wfile.flush()
                    last_keepalive = time.monotonic()
                readable, _, _ = select.select([self.connection], [], [], 1)
                if readable:
                    try:
                        if not self.connection.recv(1, socket.MSG_PEEK):
                            return
                    except OSError:
                        return
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError, ValueError):
            pass
        finally:
            self.close_connection = True

    def do_POST(self):
        path = urlparse(self.path).path
        if path.startswith("/api/") and not self.check_api_origin():
            return
        try:
            payload = self.body()
        except ValueError as exc:
            self.close_connection = True
            self.send_json({"error": str(exc)}, 400, {"Connection": "close"})
            return

        if path == "/api/session":
            role = payload.get("role")
            if role is None:
                token = self.bearer_token()
                with sessions_lock:
                    sessions.pop(token, None)
                self.send_json({"role": None})
                return
            if role not in ("Manager", "Agent", "Borrower"):
                self.send_json({"error": "Choose Manager, Agent or Borrower."}, 400)
                return
            token = secrets.token_urlsafe(32)
            profile = {"role": role, "expires": time.time() + 86400}
            if role == "Agent":
                profile["agent"] = "Aditi"
            if role == "Borrower":
                profile["case_id"] = BORROWER_CASE
            with sessions_lock:
                sessions[token] = profile
            self.send_json({"role": role, "agent": profile.get("agent"), "token": token})
            return

        profile = self.require_session()
        if not profile:
            return
        try:
            self.handle_action(path, payload, profile)
        except (ValueError, TypeError, OverflowError) as exc:
            self.send_json({"error": str(exc) or "Invalid input."}, 400)

    def bearer_token(self):
        header = self.headers.get("Authorization", "")
        return header[7:].strip() if header.startswith("Bearer ") else ""

    def handle_action(self, path, payload, profile):
        role = profile["role"]
        actor = {"Manager": "Manager portal", "Agent": "Agent portal", "Borrower": "Borrower portal"}[role]
        conn = db()
        try:
            case_id = str(payload.get("case_id") or (profile.get("case_id") if role == "Borrower" else ""))
            if path == "/api/scenario/high-risk":
                if role != "Manager":
                    self.send_json({"error": "Manager access is required."}, 403)
                    return
                row = next((item for item in visible_case_rows(conn, profile) if score(item)["band"] != "High"), None)
                if not row:
                    self.send_json({"error": "Every demo case is already high risk."}, 409)
                    return
                case_id = row["id"]
                conn.execute("UPDATE cases SET dpd=90,missed=5,income_ratio=max(income_ratio,0.75),updated=? WHERE id=?",
                             (now(), case_id))
                audit(conn, actor, "High-risk scenario prepared", case_id,
                      "Synthetic case updated to show a high-risk score and its reasons.")
                conn.commit()
                self.send_json({"success": True, "case_id": case_id, "message": f"{case_id} now scores high for review."})
                return

            if path not in ("/api/pay", "/api/action", "/api/assign", "/api/promise", "/api/request"):
                self.send_json({"error": "Unknown action."}, 404)
                return
            row = allowed_case(conn, profile, case_id)
            if not row:
                self.send_json({"error": "This role cannot access that case."}, 403)
                return
            case = dict(row)

            if path == "/api/pay":
                if role != "Borrower":
                    self.send_json({"error": "Only the borrower demo can submit a payment."}, 403)
                    return
                try:
                    amount = float(payload.get("amount", case["due"]))
                except (TypeError, ValueError):
                    raise ValueError("Enter a valid payment amount.")
                if not math.isfinite(amount) or amount <= 0:
                    raise ValueError("Payment amount must be greater than ₹0.")
                if case["due"] <= 0:
                    self.send_json({"error": "This demo account is already paid."}, 409)
                    return
                if amount > case["due"]:
                    raise ValueError("Payment cannot exceed the current amount due.")
                receipt = "TM-RCPT-" + secrets.token_hex(4).upper()
                stamp = now()
                conn.execute("UPDATE cases SET due=max(0,due-?),status=case WHEN due-?<=0 THEN 'paid' ELSE status END,updated=? WHERE id=?",
                             (amount, amount, stamp, case_id))
                conn.execute("INSERT INTO payments(case_id,amount,receipt,created) VALUES(?,?,?,?)",
                             (case_id, amount, receipt, stamp))
                conn.execute("INSERT INTO logs(case_id,kind,channel,note,actor,created,consent) VALUES(?,?,?,?,?,?,?)",
                             (case_id, "Payment", "Demo payment", f"Simulated payment confirmed · receipt {receipt}", actor, stamp, "consented"))
                audit(conn, actor, "Payment confirmed", case_id, f"₹{amount:,.2f} · receipt {receipt}")
                conn.commit()
                self.send_json({"success": True, "amount": amount, "receipt": receipt})
                return

            if path == "/api/assign":
                if role != "Manager":
                    self.send_json({"error": "Manager access is required."}, 403)
                    return
                agent = str(payload.get("agent", ""))
                if agent not in AGENTS:
                    raise ValueError("Choose a valid demo agent.")
                conn.execute("UPDATE cases SET agent=?,updated=? WHERE id=?", (agent, now(), case_id))
                audit(conn, actor, "Case assigned", case_id, "Assigned to " + agent)
                result = {"success": True, "message": "Assigned to " + agent}
            elif path == "/api/promise":
                if role != "Agent":
                    self.send_json({"error": "Agent access is required."}, 403)
                    return
                try:
                    amount = float(payload.get("amount", case["due"]))
                except (TypeError, ValueError):
                    raise ValueError("Enter a valid promise amount.")
                if not math.isfinite(amount) or amount <= 0 or amount > case["due"]:
                    raise ValueError("Promise amount must be greater than ₹0 and no more than the current due.")
                promise_date = str(payload.get("date", ""))
                try:
                    datetime.date.fromisoformat(promise_date)
                except ValueError:
                    raise ValueError("Choose a valid promise date.")
                if datetime.date.fromisoformat(promise_date) < now_dt().date():
                    raise ValueError("Choose today or a future promise date.")
                conn.execute("INSERT INTO promises(case_id,amount,due_date,state) VALUES(?,?,?,'active')",
                             (case_id, amount, promise_date))
                conn.execute("INSERT INTO logs(case_id,kind,channel,note,actor,created,consent) VALUES(?,?,?,?,?,?,?)",
                             (case_id, "Promise to pay", "Agent app", f"₹{amount:,.2f} by {promise_date}", actor, now(), "consented"))
                audit(conn, actor, "Promise recorded", case_id, promise_date)
                result = {"success": True, "message": "Promise-to-pay added."}
            elif path == "/api/request":
                if role != "Borrower":
                    self.send_json({"error": "Borrower access is required."}, 403)
                    return
                kind = str(payload.get("kind", "Repayment help"))[:80]
                note = str(payload.get("note", "Please contact me"))[:1000]
                conn.execute("INSERT INTO requests(case_id,kind,note,state,created) VALUES(?,?,?,'pending',?)",
                             (case_id, kind, note, now()))
                audit(conn, actor, "Support requested", case_id, kind)
                result = {"success": True, "message": "Your request has been shared with the support team."}
            else:
                kind = str(payload.get("kind", "Visit"))[:80]
                channel = str(payload.get("channel", "Field"))[:80]
                note = str(payload.get("note", "Follow-up recorded"))[:1000]
                if role == "Borrower":
                    self.send_json({"error": "Use a support request for borrower assistance."}, 403)
                    return
                if kind in ("Reminder", "Call", "Visit"):
                    current = now_dt()
                    cutoff = (current - datetime.timedelta(days=7)).isoformat(timespec="seconds")
                    count = conn.execute(
                        "SELECT count(*) FROM logs WHERE case_id=? AND kind IN ('Reminder','Call','Visit') AND created>?",
                        (case_id, cutoff)).fetchone()[0]
                    last = conn.execute("SELECT created FROM logs WHERE case_id=? AND channel=? ORDER BY id DESC LIMIT 1",
                                        (case_id, channel)).fetchone()
                    def block_contact(reason):
                        audit(conn, actor, kind + " blocked", case_id, reason)
                        conn.commit()
                        self.send_json({"success": False, "reason": reason}, 409)
                    if not case["consent"]:
                        block_contact("Contact blocked: borrower has opted out.")
                        return
                    if count >= 3:
                        block_contact("Contact blocked: weekly contact limit reached.")
                        return
                    if current.hour < 8 or current.hour >= 19:
                        block_contact("Contact blocked: quiet hours are 8:00 am–7:00 pm local time.")
                        return
                    if last and (current - datetime.datetime.fromisoformat(last["created"])).total_seconds() < 86400:
                        block_contact("Duplicate blocked: same channel was used within 24 hours.")
                        return
                stamp = now()
                lat = lon = None
                if kind == "Visit":
                    note += f" · Synthetic city tag: {case['city']} (no GPS captured)"
                conn.execute("INSERT INTO logs(case_id,kind,channel,note,actor,created,consent,lat,lon) VALUES(?,?,?,?,?,?,?,?,?)",
                             (case_id, kind, channel, note, actor, stamp,
                              "consented" if case["consent"] else "do not contact", lat, lon))
                audit(conn, actor, kind, case_id, note)
                result = {"success": True, "message": kind + " saved to shared case record."}
            conn.commit()
            self.send_json(result)
        finally:
            conn.close()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    init()
    host = os.environ.get("TRUSTMINT_HOST", "127.0.0.1")
    if host not in ("127.0.0.1", "localhost"):
        raise SystemExit("TRUSTMINT demo only binds to this computer. Set TRUSTMINT_HOST=127.0.0.1.")
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"TRUSTMINT compact prototype is ready at http://{host}:{port} · synthetic data only · press Ctrl+C to stop", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

