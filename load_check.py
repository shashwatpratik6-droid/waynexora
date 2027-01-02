"""One minute of mixed traffic on a temporary loopback service. No target URL."""

import http.client
import json
import secrets
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from statistics import quantiles

import server
import test_service


class MixedTraffic(test_service.ServiceTest):
    def test_mixed(self):
        count = 24
        keys = [secrets.token_urlsafe(32) for _ in range(count)]
        with closing(server.db()) as c, c:
            for i, key in enumerate(keys):
                c.execute(
                    "insert into users(id,alias,adult) values(?,?,1)",
                    (str(i), f"Test-{i}"),
                )
                c.execute(
                    "insert into sessions values(?,?,unixepoch()+600)",
                    (server.digest(key), str(i)),
                )
                c.execute(
                    "insert into entries(owner,body) values(?,?)",
                    (str(i), f"Draft-{i}"),
                )

        start = threading.Barrier(count, timeout=30)

        def client(i):
            # Reuse one HTTP connection per account. Opening a socket for every
            # read can exhaust the Windows client's ephemeral ports.
            with closing(
                http.client.HTTPConnection("127.0.0.1", self.port, timeout=15)
            ) as conn:
                return exercise(i, conn)

        def exercise(i, conn):
            def send(method="GET", path="/api/state", headers=None, data=None):
                conn.request(method, path, data, headers or {})
                with conn.getresponse() as response:
                    return response.status, response.read()

            headers = {
                "Cookie": "wn=" + keys[i],
                "Origin": server.ORIGIN,
                "X-Waynexora": "1",
                "Content-Type": "application/json",
            }
            joined = False
            elapsed = []
            writes = 0
            start.wait()
            end = time.monotonic() + 60
            next_write = 0
            while True:
                before = time.monotonic()
                code, body = send(headers=headers)
                elapsed.append(time.monotonic() - before)
                self.assertEqual(code, 200)
                state = json.loads(body)
                self.assertEqual(state["me"]["alias"], f"Test-{i}")
                self.assertEqual([e["body"] for e in state["mine"]], [f"Draft-{i}"])
                self.assertEqual("College life" in state["groups"], joined)
                if time.monotonic() >= end:
                    break
                if time.monotonic() >= next_write:
                    headers["X-Session"] = state["binding"]
                    joined = not joined
                    before = time.monotonic()
                    code, _ = send(
                        "POST",
                        "/api/group",
                        headers,
                        json.dumps({"topic": "College life", "join": joined}),
                    )
                    elapsed.append(time.monotonic() - before)
                    self.assertEqual(code, 200)
                    writes += 1
                    next_write = time.monotonic() + 3
                time.sleep(0.15)
            self.assertGreater(writes, 0)
            return elapsed, writes

        before = time.monotonic()
        with ThreadPoolExecutor(count) as pool:
            results = list(pool.map(client, range(count)))
        timings = [t for batch, _ in results for t in batch]
        writes = sum(n for _, n in results)
        percentiles = quantiles(timings, n=100, method="inclusive")
        print(
            f"{count} accounts, {time.monotonic()-before:.1f}s, "
            f"{len(timings)-writes} reads, {writes} writes, "
            f"p50 {percentiles[49]*1000:.0f}ms, p95 {percentiles[94]*1000:.0f}ms"
        )
        with closing(server.db()) as c:
            server.vault.verify(c)


if __name__ == "__main__":
    unittest.main(defaultTest="MixedTraffic.test_mixed")
