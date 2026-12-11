"""C01-C03 local acceptance runner.

All fixtures, logs, server configuration, and scratch state stay below the
repository-local .whw-work directory. Missing PHP/SAPI is reported as NOT_RUN,
never as an acceptance PASS.
"""
import base64
import hashlib
import json
import os
import pathlib
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request

P = pathlib.Path(__file__).resolve().parents[2]
WORK = pathlib.Path(os.environ.get("WHW_C01_WORK_ROOT", str(P / ".whw-work" / "r13-native-b01-c01-run-20261211-01"))).resolve()
if P not in WORK.parents and WORK != P:
    raise SystemExit("WHW_C01_WORK_ROOT must stay inside the repository")
WORK.mkdir(parents=True, exist_ok=True)
RESULTS = []


def case(name, status, **details):
    item = {"name": name, "status": status, **details}
    RESULTS.append(item)
    print(json.dumps(item, sort_keys=True), file=sys.stderr)


def b64(data):
    return base64.b64encode(data).decode("ascii")


def available(name):
    return shutil.which(name)


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def http_post(origin, env, payload, *, management=False, content_type="application/json", auth=True, csrf=True, origin_header=None, source=None):
    headers = {"Content-Type": content_type}
    if origin_header is not None:
        headers["Origin"] = origin_header
    if auth:
        headers["X-WHW-Native-Auth"] = env["WHW_NATIVE_AUTH"]
    if csrf:
        headers["X-WHW-Native-CSRF"] = env["WHW_NATIVE_CSRF"]
    if management:
        headers["X-WHW-Native-Management"] = env["WHW_NATIVE_MANAGEMENT_AUTH"]
    request = urllib.request.Request(
        origin + "/api.php",
        data=source if source is not None else json.dumps(payload).encode(),
        headers=headers,
        method="POST",
    )
    try:
        response = urllib.request.urlopen(request, timeout=4)
    except urllib.error.HTTPError as error:
        response = error
    raw = response.read()
    try:
        body = json.loads(raw)
    except (ValueError, UnicodeDecodeError):
        body = {"non_json": True, "length": len(raw), "prefix": raw[:300].decode("utf-8", "replace")}
    return response.status, body


def launch(mode, site, data, env, origin):
    public = site / "public"
    host_port = origin.removeprefix("http://")
    if mode == "cli-server":
        command = [available("php"), "-S", host_port, "-t", str(public)]
    else:
        apache = available("apache2") or available("httpd")
        if not apache:
            return None
        conf = WORK / f"{mode}.conf"
        conf.write_text(
            "\n".join(
                [
                    f'ServerRoot "{data}"',
                    f"Listen {host_port}",
                    "ServerName localhost",
                    f'PidFile "{data / "httpd.pid"}"',
                    f'ErrorLog "{data / "error.log"}"',
                    f'DocumentRoot "{public}"',
                    f'<Directory "{public}">',
                    "Require all granted",
                    "AllowOverride None",
                    "Options None",
                    "</Directory>",
                    '<FilesMatch "\\.php$">',
                    "SetHandler application/x-httpd-php",
                    "</FilesMatch>",
                ]
            )
            + "\n",
            encoding="utf-8",
        )
        command = [apache, "-f", str(conf), "-DFOREGROUND"]
    return subprocess.Popen(command, cwd=site, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)


def run_mode(mode, php):
    run = WORK / mode
    if run.exists():
        shutil.rmtree(run)
    run.mkdir(parents=True)
    site = run / "site"
    shutil.copytree(P / "native" / "r13" / "dist", site)
    data = run / "data"
    workspace = data / "workspace"
    workspace.mkdir(parents=True)
    (workspace / "index.html").write_bytes(b"initial-index")
    (workspace / "config.json").write_bytes(b"{}")
    (workspace / "notes.txt").write_bytes(b"initial-notes")
    origin = f"http://127.0.0.1:{free_port()}"
    env = dict(os.environ)
    env.update(
        {
            "WHW_NATIVE_ROOT": str(data),
            "WHW_NATIVE_ORIGIN": origin,
            "WHW_NATIVE_CSRF": "c01-csrf-local",
            "WHW_NATIVE_AUTH": "c01-auth-local",
            "WHW_NATIVE_MANAGEMENT_AUTH": "c01-management-local",
        }
    )
    process = launch(mode, site, data, env, origin)
    if process is None:
        case(f"{mode} runtime", "NOT_RUN", reason="Apache/httpd unavailable", workspace=str(run.relative_to(P)))
        return

    def call(op, **payload):
        status, body = http_post(origin, env, {"op": op, **payload}, origin_header=origin)
        return status, body["result"] if body.get("ok") else body

    def expect(op, **payload):
        status, result = call(op, **payload)
        if status != 200 or not isinstance(result, dict):
            raise AssertionError((op, status, result))
        return result

    def management(op, **payload):
        completed = subprocess.run(
            [php, str(site / "tools" / "manage.php")],
            cwd=site,
            env=env,
            input=json.dumps({"op": op, **payload}),
            text=True,
            capture_output=True,
        )
        if completed.returncode != 0:
            raise AssertionError((op, completed.returncode, completed.stderr))
        return json.loads(completed.stdout)["result"]

    def wait_ready():
        for _ in range(80):
            try:
                status, _ = call("catalog")
                if status in (200, 400, 401, 403, 500):
                    return
            except OSError:
                time.sleep(0.05)
        raise AssertionError("server did not start")

    def reviewed_change(resource_id, action, data_bytes):
        before = expect("read", resource_id=resource_id)
        return {
            "resource_id": resource_id,
            "action": action,
            "content_b64": b64(data_bytes),
            "before_digest": before["digest"],
        }

    try:
        wait_ready()
        catalog = expect("catalog")
        operation_ids = {entry["id"] for entry in catalog["operations"]}
        assert {"resources.fingerprint", "work.recover", "work.receipts", "work.close_unknown"} <= operation_ids
        plan_op = next(entry for entry in catalog["operations"] if entry["id"] == "work.plan")
        assert plan_op["status"] == "release_required"

        release_one = management("release_install", release_id="r13-native-release-1")
        cli_verified = management("release_reverify")
        observed = expect("observe")
        rejected_status, rejected = call(
            "plan",
            schema="whw.r13.native.plan",
            version="1",
            identity=observed["identity"],
            release=cli_verified,
            changes=[reviewed_change("index", "replace", b"cli-rejected")],
        )
        assert rejected_status == 409 and rejected.get("error") in {"OPERATION_NOT_VERIFIED", "STALE_RELEASE"}

        management_status, management_result = http_post(origin, env, {"op": "release_reverify"}, management=True, origin_header=origin)
        assert management_status == 200 and management_result.get("ok")
        web_verified = management_result["result"]
        plan_request = {
            "schema": "whw.r13.native.plan",
            "version": "1",
            "identity": expect("observe")["identity"],
            "release": web_verified,
            "changes": [reviewed_change("index", "replace", b"updated-index")],
        }
        plan = expect("plan", **plan_request)
        index_file = workspace / "index.html"
        receipt = expect("execute", plan=plan)
        assert receipt["state"] == "applied" and index_file.read_bytes() == b"updated-index"
        replay = expect("execute", plan=plan)
        assert replay["receiptId"] == receipt["receiptId"]

        mutated = dict(plan)
        mutated["changes"] = [dict(plan["changes"][0], content_b64=b64(b"payload-mutated"))]
        mutated_status, mutated_body = call("execute", plan=mutated)
        assert mutated_status == 409 and mutated_body.get("error") in {"PLAN_DIGEST_INVALID", "CONFLICTING_WORK"}
        assert index_file.read_bytes() == b"updated-index"

        aba_plan = expect(
            "plan",
            schema="whw.r13.native.plan",
            version="1",
            identity=expect("observe")["identity"],
            release=web_verified,
            changes=[reviewed_change("notes", "replace", b"same-notes")],
        )
        (workspace / "notes.txt").write_bytes(b"same-notes")
        aba_status, aba_body = call("execute", plan=aba_plan)
        assert aba_status == 409 and aba_body.get("error") == "BEFORE_CONTENT_CHANGED"

        unknown_plan = expect(
            "plan",
            schema="whw.r13.native.plan",
            version="1",
            identity=expect("observe")["identity"],
            release=web_verified,
            changes=[reviewed_change("new_note", "create", b"created-note")],
        )
        unknown = expect("execute", plan=unknown_plan, response_mode="unknown")
        assert unknown["state"] == "unknown_outcome"
        stored = next(item for item in expect("receipts")["receipts"] if item["receiptId"] == unknown["receiptId"])
        assert expect("reconcile", receipt=stored)["state"] == "already_applied"
        recovery = expect("recover", receipt=stored)
        assert recovery["kind"] == "recovery" and recovery["generation"] > unknown_plan["generation"]
        recovery_receipt = expect("execute", plan=recovery)
        assert recovery_receipt["state"] == "applied" and not (workspace / "new-note.txt").exists()

        partial_plan = expect(
            "plan",
            schema="whw.r13.native.plan",
            version="1",
            identity=expect("observe")["identity"],
            release=web_verified,
            changes=[reviewed_change("index", "replace", b"partial-index"), reviewed_change("new_note", "create", b"partial-note")],
        )
        pending_path = data / ".whw-r13-state.json"
        stop_watch = threading.Event()

        def make_target_unsafe_after_intent():
            while not stop_watch.is_set():
                try:
                    state = json.loads(pending_path.read_text(encoding="utf-8"))
                except (FileNotFoundError, json.JSONDecodeError, PermissionError):
                    time.sleep(0.005)
                    continue
                if state.get("pending") is not None:
                    target = workspace / "new-note.txt"
                    if not target.exists():
                        target.mkdir()
                    return
                time.sleep(0.005)

        watcher = threading.Thread(target=make_target_unsafe_after_intent, daemon=True)
        watcher.start()
        partial_status, partial_body = call("execute", plan=partial_plan)
        stop_watch.set()
        watcher.join(timeout=1)
        assert partial_status == 409 and partial_body.get("error") == "PARTIAL_OUTCOME" and index_file.read_bytes() == b"partial-index"
        partial_stored = next(item for item in expect("receipts")["receipts"] if item["planId"] == partial_plan["planId"])
        assert partial_stored["state"] == "partial"
        expect("close_unknown", receipt_id=partial_stored["receiptId"], planDigest=partial_stored["planDigest"])
        shutil.rmtree(workspace / "new-note.txt")

        for name, expected, extra in [
            ("origin", 403, {"origin_header": origin + ".invalid"}),
            ("missing-origin", 403, {"origin_header": None}),
            ("auth", 401, {"auth": False}),
            ("csrf", 403, {"csrf": False}),
            ("media", 415, {"content_type": "text/plain"}),
        ]:
            status, _ = http_post(origin, env, {"op": "catalog"}, **extra)
            assert status == expected, (name, status)

        release_two = management("release_install", release_id="r13-native-release-2")
        assert release_one["adapterDigest"] != release_two["adapterDigest"]
        management("release_switch", release_id="r13-native-release-2")
        management("release_rollback")
        case(f"{mode} runtime", "PASS", workspace=str(run.relative_to(P)), release1=release_one["adapterDigest"], release2=release_two["adapterDigest"])
    except Exception as error:
        case(f"{mode} runtime", "FAIL", workspace=str(run.relative_to(P)), error=repr(error))
    finally:
        try:
            os.killpg(process.pid, signal.SIGTERM)
        except (OSError, ProcessLookupError):
            process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()


php = available("php")
if not php:
    case("php/Apache native acceptance", "NOT_RUN", reason="PHP CLI/SAPI unavailable", workspace=str(WORK.relative_to(P)))
else:
    syntax = subprocess.run([php, "-l", str(P / "native" / "r13" / "private" / "native.php")], capture_output=True, text=True)
    case("PHP syntax", "PASS" if syntax.returncode == 0 else "FAIL", output=syntax.stdout + syntax.stderr)
    if syntax.returncode == 0:
        run_mode("cli-server", php)
        run_mode("apache2handler", php)

print(json.dumps({"workspace": str(WORK.relative_to(P)), "results": RESULTS}, indent=2, sort_keys=True))
if any(item["status"] == "FAIL" for item in RESULTS):
    raise SystemExit(1)
