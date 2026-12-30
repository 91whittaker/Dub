import os, unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.mix_stage_rooms import P, mount_rooms
from app.mix_stage_collaboration import Collaboration, CollaborationUpdate
from tests.test_mix_stage_room_media import sample, GUIDE, GOOD, ORIGIN

class SharedRoom(unittest.TestCase):
    def setUp(self):
        env=patch.dict(os.environ,{"DUB_ROOM_MEDIA_PILOT":"1","DUB_ROOM_ORIGIN":ORIGIN,"DUB_ROOM_HOST_KEY":"test-only-"+"x"*36})
        env.start();self.addCleanup(env.stop)
        app=FastAPI();mount_rooms(app)
        self.h=TestClient(app,base_url=ORIGIN);self.a=TestClient(app,base_url=ORIGIN);self.s=TestClient(app,base_url=ORIGIN)
        code=self.h.post(P+"/host",json={},headers=GOOD).json()["artistCode"]
        self.assertEqual(self.a.post(P+"/join",json={"token":code},headers=GOOD).status_code,200)
        res=self.h.put(P+"/guide",content=sample(),headers=GUIDE)
        self.assertEqual(res.status_code,201,res.text);self.guide=res.json()["id"]
    def update(self, http, action="presence", **fields):
        tag="H" if http is self.h else "A" if http is self.a else "S"
        return http.post(P+"/collaboration",headers=GOOD,json={"client":tag*24,"action":action,"guide":self.guide,**fields})
    def test_control_isolation(self):
        self.assertEqual(self.update(self.s).status_code,403)
        self.assertEqual(self.update(self.h,cursor=2).json()["participants"][0]["cursor"],2)
        state=self.update(self.a,cursor=5).json();self.assertTrue(state["paired"]);self.assertEqual(state["controller"],"artist")
        self.assertEqual({x["role"]:x["cursor"] for x in state["participants"]},{"engineer":2,"artist":5})
        r=state["revision"]
        self.assertEqual(self.update(self.h,"transport",revision=r,position=1,running=True).status_code,403)
        self.assertEqual(self.update(self.h,"grant",revision=r).status_code,403)
        self.assertTrue(self.update(self.h,"request",revision=r).json()["requested"])
        state=self.update(self.a,"grant",revision=r).json();self.assertEqual(state["controller"],"engineer");r=state["revision"]
        self.assertEqual(self.update(self.h,"transport",revision=r-1,position=8.125,running=True).status_code,409)
        t=self.update(self.h,"transport",revision=r,position=8.125,running=True).json()["transport"]
        self.assertEqual(t["position"],8.125);self.assertEqual(t["by"],"engineer")
        self.assertEqual(self.update(self.a).json()["transport"]["sequence"],t["sequence"])
        self.assertEqual(self.update(self.a,"transport",revision=r,position=1,running=False).status_code,403)
        strip={"id":self.guide,"gain":.5,"pan":-.25,"mute":True,"solo":False}
        self.assertEqual(self.update(self.a,"mix",revision=r,strip=strip).status_code,403)
        self.assertEqual(self.update(self.h,"mix",revision=r,strip={**strip,"id":"Z"*24}).status_code,403)
        self.assertEqual(self.update(self.h,"mix",revision=r,strip=strip).status_code,200)
        self.assertEqual(self.update(self.a).json()["mix"][0]["gain"],.5)
        self.assertEqual(self.update(self.h,"mix",revision=r,strip={**strip,"gain":100}).status_code,422)
        # same-cookie other tab loses lease rather than overwriting the cursor.
        self.assertEqual(self.update(self.h,client="B"*24,cursor=3).status_code,409)
        self.assertEqual(self.update(self.a,"revoke",revision=r).json()["controller"],"artist")
        self.assertIsNone(self.update(self.h).json()["transport"])
        self.assertEqual(self.update(self.h,"leave").json(),{"left":True})
        self.assertEqual(len(self.update(self.a).json()["participants"]),1)
        self.assertEqual(len(self.update(self.h).json()["participants"]),2)
    def test_unknown_guide_and_expiry(self):
        self.assertEqual(self.update(self.h,guide=None,cursor=800).json()["participants"][0]["cursor"],None)
        self.assertFalse(self.update(self.a).json()["paired"])
        self.assertEqual(self.update(self.h,"request",revision=0).json()["requested"],True)
        state=self.update(self.a,"grant",revision=0).json();self.assertEqual(state["controller"],"engineer")
        # no shared state crosses room boundaries
        self.assertEqual(self.s.post(P+"/host",json={},headers=GOOD).status_code,201)
        stranger=self.update(self.s,cursor=999).json()
        self.assertFalse(stranger["paired"]);self.assertIsNone(stranger["participants"][0]["cursor"])
        # expire active seats without waiting wall-clock seconds
        with patch("app.mix_stage_collaboration.time.monotonic",return_value=10):
            c=Collaboration()
            c.update("artist",CollaborationUpdate(client="A"*24,guide=self.guide),self.guide)
            c.update("engineer",CollaborationUpdate(client="E"*24,guide=self.guide,revision=0,action="request"),self.guide)
            c.update("artist",CollaborationUpdate(client="A"*24,guide=self.guide,revision=0,action="grant"),self.guide)
        with patch("app.mix_stage_collaboration.time.monotonic",return_value=19):
            st=c.update("artist",CollaborationUpdate(client="A"*24,guide=self.guide),self.guide)
            self.assertEqual(st["controller"],"artist");self.assertFalse(st["paired"]);self.assertEqual(len(st["participants"]),1)
