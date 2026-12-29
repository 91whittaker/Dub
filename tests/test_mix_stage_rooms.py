import os, unittest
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
        self.env=patch.dict(os.environ, {"DUB_ROOM_HOST_KEY":KEY,"DUB_ROOM_ORIGIN":ORIGIN})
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

    def test_anonymous_voice_rejected(self):
        with self.assertRaises(WebSocketDisconnect):
            with self.guest.websocket_connect(P+"/voice",headers=GOOD):pass

if __name__=="__main__": unittest.main()
