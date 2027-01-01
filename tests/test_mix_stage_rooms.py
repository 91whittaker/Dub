import ipaddress, os, unittest
from unittest.mock import patch
from urllib.parse import urlsplit
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from app.mix_stage import mount_mix_stage
from app.mix_stage_rooms import P,COOKIE

ORIGIN="https://dub-mo3f.onrender.com"
GOOD={"Origin":ORIGIN}
KEY="Synthetic-host-test-only-not-a-real-credential"

class TestStockRooms(unittest.TestCase):
    def setUp(self):
        self.app=FastAPI()
        mount_mix_stage(self.app)
        self.env=patch.dict(os.environ, {"DUB_ROOM_HOST_KEY":KEY,"DUB_ROOM_ORIGIN":ORIGIN,"DUB_ROOM_MEDIA_PILOT":"1","DUB_ROOM_WEBRTC_PILOT":"0"})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.host=TestClient(self.app,base_url=ORIGIN)
        self.guest=TestClient(self.app,base_url=ORIGIN)
    def create(self):
        res=self.host.post(P+"/host",json={"key":KEY},headers=GOOD)
        self.assertEqual(res.status_code,201)
        self.assertIn("HttpOnly",res.headers["set-cookie"])
        self.assertIn("Secure",res.headers["set-cookie"])
        u=urlsplit(res.json()["artistLink"])
        self.assertEqual(u.netloc,"dub-mo3f.onrender.com")
        self.assertEqual(u.fragment,"dub-room="+res.json()["artistCode"])
        self.artist_code=res.json().get("artistCode")
        token=u.fragment.split("=",1)[1]
        return token
    def join(self,token):
        return self.guest.post(P+"/join",json={"token":token},headers=GOOD)
    def test_disabled_and_origin_guard(self):
        self.assertEqual(self.host.post(P+"/host",json={"key":KEY},headers={"Origin":"https://example.invalid"}).status_code,403)
        self.assertEqual(self.host.post(P+"/host",json={"key":"incorrect"},headers=GOOD).status_code,403)
        with patch.dict(os.environ,{"DUB_ROOM_HOST_KEY":""}):
            self.assertEqual(self.host.post(P+"/host",json={"key":KEY},headers=GOOD).status_code,503)
    def test_one_click_host_and_join(self):
        hosted=self.host.post(P+"/host",json={},headers=GOOD)
        self.assertEqual(hosted.status_code,201)
        self.assertIn("HttpOnly",hosted.headers["set-cookie"])
        code=hosted.json()["artistCode"]
        repeated=self.host.post(P+"/host",json={},headers=GOOD)
        self.assertEqual(repeated.status_code,200)
        self.assertEqual(repeated.json()["artistCode"],code)
        self.assertEqual(self.join(code).status_code,200)

    def test_artist_presence_is_private_to_host_and_updates_on_join(self):
        token=self.create()
        stranger=TestClient(self.app,base_url=ORIGIN)
        self.assertFalse(self.host.get(P+"/state").json()["artistJoined"])
        self.assertNotIn("artistJoined",stranger.get(P+"/state").json())
        self.assertEqual(self.join(token).status_code,200)
        state=self.host.get(P+"/state")
        self.assertTrue(state.json()["artistJoined"])
        self.assertIn("no-store",state.headers["cache-control"])
        self.assertNotIn("artistJoined",self.guest.get(P+"/state").json())
        self.assertNotIn("artistJoined",stranger.get(P+"/state").json())

    def test_one_click_host_retains_guards_and_quota(self):
        self.assertEqual(self.host.post(P+"/host",json={},headers={"Origin":"https://example.invalid"}).status_code,403)
        with patch.dict(os.environ,{"DUB_ROOM_HOST_KEY":""}):
            self.assertEqual(self.host.post(P+"/host",json={},headers=GOOD).status_code,503)
        for _ in range(2):
            client=TestClient(self.app,base_url=ORIGIN)
            self.assertEqual(client.post(P+"/host",json={},headers=GOOD).status_code,201)
        self.assertEqual(self.host.post(P+"/host",json={},headers=GOOD).status_code,429)
    def test_room_bodies_have_size_and_type_boundaries(self):
        from app.mix_stage_rooms import MAX_BODY_BYTES
        over_limit = b"x" * (MAX_BODY_BYTES + 1)
        # Both known-size and streamed bodies use the same cap.
        for endpoint in ("/host", "/join"):
            for body in (over_limit, iter([over_limit[:500], over_limit[500:]])):
                reply = self.host.post(P+endpoint,content=body,headers={**GOOD,"Content-Type":"application/json"})
                self.assertEqual(reply.status_code,413)
            invalid=self.host.post(P+endpoint,content=b'{"value":',headers={**GOOD,"Content-Type":"application/json"})
            self.assertEqual(invalid.status_code,422)
            self.assertEqual(invalid.json(),{"detail":"Invalid room request."})
            self.assertEqual(self.host.post(P+endpoint,content=b"{}",headers=GOOD).status_code,415)
        self.assertEqual(self.host.post(P+"/host",json={},headers=GOOD).status_code,201)

    def test_room_proxy_quota_requires_explicit_peer_trust(self):
        from app import main
        app=FastAPI()
        mount_mix_stage(app, room_client_identity=main.room_client_identity)
        edge=("192.0.2.10",1234)
        direct=("192.0.2.20",1234)
        def start(peer, downstream):
            return TestClient(app,base_url=ORIGIN,client=peer).post(
                P+"/host", json={}, headers={**GOOD,"X-Forwarded-For":downstream}
            ).status_code
        with patch.object(main,"TRUSTED_PROXY_NETWORKS",(ipaddress.ip_network("192.0.2.10/32"),)):
            self.assertEqual(start(direct,"198.51.100.1"),201)
            self.assertEqual(start(direct,"198.51.100.2"),201)
            self.assertEqual(start(direct,"198.51.100.3"),429)
            self.assertEqual(start(edge,"198.51.100.10"),201)
            self.assertEqual(start(edge,"198.51.100.11"),201)

    def test_stock_editor_still_loads(self):
        doc=self.host.get("/mix-stage/")
        self.assertEqual(doc.status_code,200)
        self.assertIn("commands-file",doc.text)
        self.assertIn("connect-src 'self'",doc.headers["content-security-policy"])
        self.assertEqual(self.host.get("/mix-stage/room-session.js?v=1").status_code,200)
    def test_artist_seat_cannot_be_stolen(self):
        token=self.create()
        self.assertEqual(self.join(token).status_code,200)
        self.assertEqual(self.join(token).status_code,200)
        stranger=TestClient(self.app,base_url=ORIGIN)
        self.assertEqual(stranger.post(P+"/join",json={"token":token},headers=GOOD).status_code,409)
        self.assertNotIn(COOKIE,stranger.cookies)
    def ws(self, client):
        return client.websocket_connect(P+"/voice",headers={**GOOD,"Cookie":COOKIE+"="+client.cookies[COOKIE]})
    def test_same_origin_two_way_pcm_and_rejoin(self):
        token=self.create();self.assertEqual(self.join(token).status_code,200)
        with self.ws(self.host) as h:
            self.assertEqual(h.receive_json()["role"],"engineer")
            with self.ws(self.guest) as g:
                self.assertEqual(g.receive_json()["role"],"artist")
                self.assertTrue(h.receive_json()["present"])
                h.send_bytes(b"\x07\x00"*320);self.assertEqual(g.receive_bytes(),b"\x07\x00"*320)
                g.send_bytes(b"\xf0\xff"*320);self.assertEqual(h.receive_bytes(),b"\xf0\xff"*320)
            self.assertFalse(h.receive_json()["present"])
            with self.ws(self.guest) as g:
                self.assertTrue(g.receive_json()["peer"])
                self.assertTrue(h.receive_json()["present"])
    def test_short_code_and_guess_limit(self):
        self.create()
        self.assertRegex(self.artist_code,r"^[2-9A-HJ-NP-Z]{5}$")
        wrong=("ZZZZZ" if self.artist_code!="ZZZZZ" else "YYYYY")
        for _ in range(5):
            self.assertEqual(self.join(wrong).status_code,403)
        self.assertEqual(self.join(self.artist_code).status_code,429)
    def test_short_code_can_join(self):
        self.create()
        self.assertEqual(self.join(self.artist_code.lower()).status_code,200)

    def test_voice_pilot_off_rejects_authenticated_seats(self):
        token=self.create();self.assertEqual(self.join(token).status_code,200)
        with patch.dict(os.environ,{"DUB_ROOM_MEDIA_PILOT":"0","DUB_ROOM_WEBRTC_PILOT":"0"}):
            self.assertFalse(self.host.get(P+"/state").json()["chatPilot"])
            for seat in (self.host,self.guest):
                with self.assertRaises(WebSocketDisconnect):
                    with self.ws(seat):pass

    def test_anonymous_voice_rejected(self):
        with self.assertRaises(WebSocketDisconnect):
            with self.guest.websocket_connect(P+"/voice",headers=GOOD):pass

if __name__=="__main__": unittest.main()
