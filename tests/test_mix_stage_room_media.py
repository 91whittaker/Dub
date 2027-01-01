import io, os, unittest, wave
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.mix_stage_rooms import P, mount_rooms

ORIGIN = "https://dub-mo3f.onrender.com"
GOOD = {"Origin":ORIGIN}
GUIDE = {**GOOD,"Content-Type":"audio/wav","X-Dub-At":"2.375","X-Dub-Bpm":"96","X-Dub-Meter":"4/4","X-Dub-Bar-One":"0.375"}

def sample():
    f=io.BytesIO()
    with wave.open(f,"wb") as w:
        w.setparams((1,2,48000,0,"NONE",""))
        w.writeframes(b"\x00\x01"*1200)
    return f.getvalue()

class RoomMedia(unittest.TestCase):
    def setUp(self):
        env=patch.dict(os.environ,{"DUB_ROOM_MEDIA_PILOT":"1","DUB_ROOM_ORIGIN":ORIGIN,"DUB_ROOM_HOST_KEY":"test-credential-only"+"x"*36})
        env.start();self.addCleanup(env.stop)
        a=FastAPI();mount_rooms(a)
        self.host=TestClient(a,base_url=ORIGIN)
        self.artist=TestClient(a,base_url=ORIGIN)
        self.stranger=TestClient(a,base_url=ORIGIN)
        code=self.host.post(P+"/host",json={},headers=GOOD).json()["artistCode"]
        assert self.artist.post(P+"/join",json={"token":code},headers=GOOD).status_code==200

    def test_private_guide_and_aligned_take_roundtrip(self):
        guide=self.host.put(P+"/guide",content=sample(),headers=GUIDE)
        self.assertEqual(guide.status_code,201,guide.text)
        ref=guide.json()["id"]
        self.assertEqual(self.artist.get(P+"/media").json()["guide"]["grid"]["bpm"],96)
        self.assertEqual(self.stranger.get(P+"/guide/"+ref).status_code,403)
        self.assertEqual(self.artist.put(P+"/guide",content=sample(),headers=GUIDE).status_code,403)
        response=self.artist.get(P+"/guide/"+ref)
        self.assertEqual(response.content,sample())
        self.assertIn("no-store",response.headers["cache-control"])
        headers={**GOOD,"Content-Type":"audio/wav","X-Dub-At":"8.125","X-Dub-Guide":ref}
        self.assertEqual(self.artist.put(P+"/take",content=sample(),headers={**headers,"X-Dub-Guide":"old"}).status_code,409)
        take=self.artist.put(P+"/take",content=sample(),headers=headers)
        self.assertEqual(take.status_code,201,take.text)
        info=take.json();self.assertEqual(info["at"],8.125)
        self.assertIsNone(self.artist.get(P+"/media").json()["take"])
        self.assertEqual(self.artist.get(P+"/take/"+info["id"]).status_code,403)
        self.assertEqual(self.host.get(P+"/take/"+info["id"]).content,sample())
        self.assertEqual(self.artist.put(P+"/take",content=sample(),headers=headers).status_code,409)
        self.assertEqual(self.host.delete(P+"/take/"+info["id"],headers=GOOD).status_code,204)
        self.assertEqual(self.host.get(P+"/take/"+info["id"]).status_code,404)

    def test_engineer_only_atomic_guide_seat_and_room_isolation(self):
        room=self.artist.get(P+"/media").json()["room"]
        self.assertEqual(self.stranger.put(P+"/guide",content=sample(),headers=GUIDE).status_code,403)
        self.assertEqual(self.artist.put(P+"/guide",content=sample(),headers={**GUIDE,"X-Dub-Room":"wrong"}).status_code,403)
        self.assertEqual(self.artist.put(P+"/guide",content=sample(),headers={**GUIDE,"X-Dub-Room":room}).status_code,403)
        self.assertEqual(self.host.put(P+"/guide",content=sample(),headers={**GUIDE,"X-Dub-Room":"wrong"}).status_code,409)
        first=self.host.put(P+"/guide",content=sample(),headers={**GUIDE,"X-Dub-Room":room})
        self.assertEqual(first.status_code,201,first.text)
        ref=first.json()["id"]
        self.assertEqual(self.host.get(P+"/guide/"+ref).content,sample())
        self.assertEqual(self.artist.get(P+"/guide/"+ref).content,sample())
        self.assertEqual(self.host.put(P+"/guide",content=sample(),headers=GUIDE).status_code,409)
        code=self.stranger.post(P+"/host",json={},headers=GOOD).json()["artistCode"]
        self.assertTrue(code)
        self.assertIsNone(self.stranger.get(P+"/media").json()["guide"])
        self.assertEqual(self.stranger.get(P+"/guide/"+ref).status_code,404)

    def test_take_idempotent_after_receive_and_clear(self):
        import hashlib,uuid
        raw=sample();sha=hashlib.sha256(raw).hexdigest()
        ref=self.host.put(P+"/guide",content=raw,headers=GUIDE).json()["id"]
        room=self.artist.get(P+"/media").json()["room"]
        h={**GOOD,"Content-Type":"audio/wav","X-Dub-At":"2.5","X-Dub-Guide":ref,"X-Dub-Room":room,
           "X-Dub-SHA256":sha,"X-Dub-Take-Id":str(uuid.uuid4())}
        first=self.artist.put(P+"/take",content=raw,headers=h)
        self.assertEqual(first.status_code,201)
        rid=first.json()["id"]
        self.assertEqual(self.host.get(P+"/take/"+rid).content,raw)
        self.assertEqual(self.host.delete(P+"/take/"+rid,headers=GOOD).status_code,204)
        retry=self.artist.put(P+"/take",content=raw,headers=h)
        self.assertEqual(retry.status_code,200)
        self.assertEqual(retry.json()["id"],rid)
        self.assertIsNone(self.host.get(P+"/media").json()["take"])
        self.assertEqual(self.artist.put(P+"/take",content=raw,headers={**h,"X-Dub-SHA256":"0"*64}).status_code,409)

    def test_bad_body_origin_position_and_disabled_pilot(self):
        self.assertEqual(self.host.put(P+"/guide",content=sample(),headers={**GUIDE,"Origin":"https://example.invalid"}).status_code,403)
        self.assertEqual(self.host.put(P+"/guide",content=sample(),headers={**GUIDE,"X-Dub-At":"NaN"}).status_code,400)
        self.assertEqual(self.host.put(P+"/guide",content=b"not a WAV"*10,headers=GUIDE).status_code,415)
        with patch.dict(os.environ,{"DUB_ROOM_MEDIA_PILOT":"0"}):
            self.assertEqual(self.host.get(P+"/media").status_code,404)

    def test_float32_large_take_checksum_and_exact_bytes(self):
        import hashlib,struct
        # More than the previous 10 MiB ceiling: raw 48 kHz mono float,
        # including sub-LSB values and intentional over-unity samples.
        payload=struct.pack("<ffff",.00000012,-0.,1.25,-.75)*800000
        rate,channels,bits=48000,1,32
        header=struct.pack("<4sI4s4sIHHIIHH4sI",b"RIFF",36+len(payload),b"WAVE",b"fmt ",16,3,channels,rate,rate*4,4,bits,b"data",len(payload))
        raw=header+payload;sha=hashlib.sha256(raw).hexdigest()
        guide=self.host.put(P+"/guide",content=sample(),headers=GUIDE)
        ref=guide.json()["id"]
        h={**GOOD,"Content-Type":"audio/wav","X-Dub-At":"123.456789","X-Dub-Guide":ref}
        self.assertEqual(self.artist.put(P+"/take",content=raw,headers=h).status_code,400)
        self.assertEqual(self.artist.put(P+"/take",content=raw,headers={**h,"X-Dub-SHA256":"0"*64}).status_code,400)
        self.assertIsNone(self.host.get(P+"/media").json()["take"])
        take=self.artist.put(P+"/take",content=raw,headers={**h,"X-Dub-SHA256":sha})
        self.assertEqual(take.status_code,201,take.text)
        info=take.json()
        self.assertEqual((info["at"],info["size"],info["sha256"]),(123.456789,len(raw),sha))
        got=self.host.get(P+"/take/"+info["id"])
        self.assertEqual(got.headers["content-length"],str(len(raw)))
        self.assertEqual(got.content,raw)
        self.assertEqual(self.host.delete(P+"/take/"+info["id"],headers=GOOD).status_code,204)
        self.assertEqual(self.host.get(P+"/take/"+info["id"]).status_code,404)

    def test_global_storage_reservation_released_on_clear_and_bad_checksum(self):
        import hashlib
        raw=sample();sha=hashlib.sha256(raw).hexdigest()
        with patch("app.mix_stage_rooms.ROOM_MEDIA_STORAGE_LIMIT",len(raw)*2):
            guide=self.host.put(P+"/guide",content=raw,headers=GUIDE)
            self.assertEqual(guide.status_code,201)
            ref=guide.json()["id"];h={**GOOD,"Content-Type":"audio/wav","X-Dub-At":"1.25","X-Dub-Guide":ref}
            self.assertEqual(self.artist.put(P+"/take",content=raw,headers={**h,"X-Dub-SHA256":"0"*64}).status_code,400)
            take=self.artist.put(P+"/take",content=raw,headers={**h,"X-Dub-SHA256":sha})
            self.assertEqual(take.status_code,201)
            self.assertEqual(self.host.delete(P+"/take/"+take.json()["id"],headers=GOOD).status_code,204)
            self.assertEqual(self.artist.put(P+"/take",content=raw,headers={**h,"X-Dub-SHA256":sha}).status_code,201)
