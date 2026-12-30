import asyncio,base64,os,struct,time,unittest
from unittest.mock import patch
import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.mix_stage_vst3_pilot import mount_vst3_pilot,PREFIX
ORIGIN='https://dub-qa.invalid'
LOCAL='http://127.0.0.1:5292'
def headers(origin):return {'Origin':origin,'X-Dub-VST3-Test':'1'}
class VST3Pilot(unittest.TestCase):
 def setUp(self):
  self.app=FastAPI();mount_vst3_pilot(self.app)
  self.local=TestClient(self.app,base_url=LOCAL,client=('127.0.0.1',12345))
  self.remote=TestClient(self.app,base_url=ORIGIN,client=('192.0.2.1',12345))
  self.proxy=TestClient(self.app,base_url='http://dub-qa.invalid',client=('192.0.2.1',12345))
 def test_off_and_local(self):
  with patch.dict(os.environ,{'DUB_VST3_TEST_PILOT':'0'}):
   self.assertFalse(self.local.get(PREFIX+'/state').json()['available'])
   self.assertEqual(self.local.post(PREFIX+'/run',headers=headers(LOCAL)).status_code,404)
  with patch.dict(os.environ,{'DUB_VST3_TEST_PILOT':'local'}):
   self.assertFalse(self.remote.get(PREFIX+'/state').json()['available'])
   self.assertEqual(self.local.get(PREFIX+'/state').json()['mode'],'local')
 def test_hosted_real_fixture_and_audio(self):
  with patch.dict(os.environ,{'DUB_VST3_TEST_PILOT':'hosted','DUB_VST3_TEST_ORIGIN':ORIGIN,'DUB_VST3_LOCAL_DYNAMICS':'1'}):
   self.assertFalse(self.local.get(PREFIX+'/state').json()['available'])
   self.assertEqual(self.remote.get(PREFIX+'/state').json()['mode'],'hosted')
   self.assertEqual(self.remote.post(PREFIX+'/run',headers=headers('https://wrong.invalid')).status_code,403)
   self.assertEqual(self.remote.post(PREFIX+'/run',headers=headers(ORIGIN),content=b'file').status_code,415)
   # Same host+declared origin still work behind ASGI HTTP proxy with no proxy-header trust.
   r=self.proxy.post(PREFIX+'/run',headers=headers(ORIGIN))
   self.assertEqual(r.status_code,200,r.text)
   data=r.json();self.assertEqual(len(data['reports']),1);self.assertEqual(data['reports'][0]['factory'],'Dub QA half-gain')
   self.assertEqual(data['reports'][0]['sampleMaxError'],0)
   wav=base64.b64decode(data['audioWavBase64']);self.assertEqual(len(wav),192044);self.assertEqual(struct.unpack_from('<I',wav,24)[0],48000)
   y=struct.unpack('<'+'f'*48000,wav[44:]);self.assertEqual(max(abs(x) for x in y[::2]),.125)
   self.assertAlmostEqual(max(abs(x) for x in y[1::2]),.05,places=7)
   self.assertIn('no-store',r.headers['cache-control'])
 def test_hosted_requires_exact_origin(self):
  for origin in ('','http://dub-qa.invalid','https://different.invalid','https://dub-qa.invalid/path'):
   with patch.dict(os.environ,{'DUB_VST3_TEST_PILOT':'hosted','DUB_VST3_TEST_ORIGIN':origin}):
    self.assertFalse(self.remote.get(PREFIX+'/state').json()['available'])
 def test_rate_and_failure(self):
  with patch.dict(os.environ,{'DUB_VST3_TEST_PILOT':'hosted','DUB_VST3_TEST_ORIGIN':ORIGIN}),patch('app.mix_stage_vst3_pilot.run_native',side_effect=ValueError('fixture changed')):
   self.assertEqual([self.remote.post(PREFIX+'/run',headers=headers(ORIGIN)).status_code for _ in range(4)],[503,503,503,429])
 def test_concurrent(self):
  def slow(mode):time.sleep(.15);return {'status':'passed'}
  async def run():
   async with httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app,client=('192.0.2.1',1234)),base_url=ORIGIN) as c:
    replies=await asyncio.gather(*(c.post(PREFIX+'/run',headers=headers(ORIGIN)) for _ in range(2)))
   return sorted(r.status_code for r in replies)
  with patch.dict(os.environ,{'DUB_VST3_TEST_PILOT':'hosted','DUB_VST3_TEST_ORIGIN':ORIGIN}),patch('app.mix_stage_vst3_pilot.run_native',side_effect=slow):
   self.assertEqual(asyncio.run(run()),[200,429])
