import os,unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from app.mix_stage_rooms import P,COOKIE,mount_rooms
O='https://dub-mo3f.onrender.com'
H={'Origin':O}
class RTC(unittest.TestCase):
 def setUp(self):
  env=patch.dict(os.environ,{'DUB_ROOM_WEBRTC_PILOT':'1','DUB_ROOM_ORIGIN':O,'DUB_ROOM_HOST_KEY':'unit-fixture-'+32*'x'})
  env.start();self.addCleanup(env.stop)
  app=FastAPI();mount_rooms(app)
  self.host=TestClient(app,base_url=O);self.artist=TestClient(app,base_url=O);self.other=TestClient(app,base_url=O)
  code=self.host.post(P+'/host',json={},headers=H).json()['artistCode']
  self.assertEqual(self.artist.post(P+'/join',json={'token':code},headers=H).status_code,200)
 def ws(self,client):return client.websocket_connect(P+'/rtc',headers={**H,'Cookie':COOKIE+'='+client.cookies[COOKIE]})
 def test_seats_and_reconnect(self):
  self.assertFalse(self.other.get(P+'/state').json()['webrtcPilot'])
  with self.assertRaises(WebSocketDisconnect):
   with self.other.websocket_connect(P+'/rtc',headers=H):pass
  with self.assertRaises(WebSocketDisconnect):
   with self.host.websocket_connect(P+'/rtc',headers={'Origin':'https://invalid.example'}):pass
  with self.ws(self.host) as eng:
   self.assertEqual(eng.receive_json(),{'action':'ready','role':'engineer','peer':False})
   with self.assertRaises(WebSocketDisconnect):
    with self.ws(self.host):pass
   with self.ws(self.artist) as art:
    self.assertEqual(art.receive_json(),{'action':'ready','role':'artist','peer':True})
    self.assertEqual(eng.receive_json(),{'action':'peer','present':True})
    offer={'action':'offer','sdp':'test-offer'};eng.send_json(offer);self.assertEqual(art.receive_json(),offer)
    answer={'action':'answer','sdp':'test-answer'};art.send_json(answer);self.assertEqual(eng.receive_json(),answer)
    ice={'action':'ice','candidate':{'candidate':'candidate:test','sdpMid':'0','sdpMLineIndex':0}}
    art.send_json(ice);self.assertEqual(eng.receive_json(),ice)
    art.send_json({'action':'chat','id':'qa-1','text':'  Ready  '})
    self.assertEqual(eng.receive_json(),{'action':'chat','id':'qa-1','role':'artist','text':'Ready'})
    self.assertEqual(art.receive_json(),{'action':'chat_ack','id':'qa-1','sent':True})
   self.assertEqual(eng.receive_json(),{'action':'peer','present':False})
   with self.ws(self.artist) as art:
    self.assertEqual(art.receive_json()['peer'],True)
    self.assertEqual(eng.receive_json()['present'],True)
    art.send_json({'action':'offer','sdp':'bad role'})
    self.assertEqual(eng.receive_json(),{'action':'peer','present':False})
 def test_disabled(self):
  with patch.dict(os.environ,{'DUB_ROOM_WEBRTC_PILOT':'0'}):
   self.assertFalse(self.host.get(P+'/state').json()['webrtcPilot'])
   with self.assertRaises(WebSocketDisconnect):
    with self.ws(self.host):pass
