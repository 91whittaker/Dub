"""Online-session contract: revoke, chat/relay without WebRTC pilot, voice PCM.

Synthetic only; no mic, no client audio. Private candidate evidence.
"""
import os, unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from app.mix_stage_rooms import P, COOKIE, FRAME, mount_rooms

O = 'https://dub-mo3f.onrender.com'
H = {'Origin': O}

class OnlineSessions(unittest.TestCase):
    def setUp(self):
        # Media pilot ON, WebRTC pilot OFF: chat + PCM relay must still work.
        env = patch.dict(os.environ, {
            'DUB_ROOM_MEDIA_PILOT': '1', 'DUB_ROOM_WEBRTC_PILOT': '0',
            'DUB_ROOM_ORIGIN': O, 'DUB_ROOM_HOST_KEY': 'unit-fixture-' + 32 * 'x'})
        env.start(); self.addCleanup(env.stop)
        app = FastAPI(); mount_rooms(app)
        self.host = TestClient(app, base_url=O)
        self.artist = TestClient(app, base_url=O)
        self.code = self.host.post(P + '/host', json={}, headers=H).json()['artistCode']
        self.assertEqual(self.artist.post(P + '/join', json={'token': self.code}, headers=H).status_code, 200)

    def ws(self, client, path='/rtc'):
        return client.websocket_connect(P + path, headers={**H, 'Cookie': COOKIE + '=' + client.cookies[COOKIE]})

    def test_state_flags_and_presence(self):
        eng = self.host.get(P + '/state').json()
        art = self.artist.get(P + '/state').json()
        self.assertTrue(eng['chatPilot'] and eng['mediaPilot'] and not eng['webrtcPilot'])
        self.assertTrue(eng['artistJoined'] and eng['peerJoined'] and art['peerJoined'])

    def test_chat_without_webrtc_and_offer_rejected(self):
        with self.ws(self.host) as eng:
            self.assertEqual(eng.receive_json()['role'], 'engineer')
            with self.ws(self.artist) as art:
                self.assertTrue(art.receive_json()['peer'])
                self.assertTrue(eng.receive_json()['present'])
                art.send_json({'action': 'chat', 'id': 'c1', 'text': 'Ready'})
                self.assertEqual(eng.receive_json(), {'action': 'chat', 'id': 'c1', 'role': 'artist', 'text': 'Ready'})
                self.assertTrue(art.receive_json()['sent'])
                eng.send_json({'action': 'chat', 'id': 'c2', 'text': 'Go'})
                self.assertEqual(art.receive_json()['text'], 'Go')
                self.assertTrue(eng.receive_json()['sent'])
                # Direct WebRTC signaling stays gated off in chat-only mode.
                eng.send_json({'action': 'offer', 'sdp': 'x'})
                self.assertEqual(art.receive_json(), {'action': 'peer', 'present': False})

    def test_voice_pcm_relay_both_ways_no_echo(self):
        frame_a = bytes([7]) * FRAME
        frame_e = bytes([9]) * FRAME
        with self.ws(self.host, '/voice') as eng:
            self.assertEqual(eng.receive_json()['action'], 'relay-ready')
            with self.ws(self.artist, '/voice') as art:
                self.assertTrue(art.receive_json()['peer'])
                self.assertTrue(eng.receive_json()['present'])
                art.send_bytes(frame_a)
                self.assertEqual(eng.receive_bytes(), frame_a)
                eng.send_bytes(frame_e)
                self.assertEqual(art.receive_bytes(), frame_e)

    def test_engineer_revoke_rotates_invite_and_kills_artist(self):
        self.assertEqual(self.artist.post(P + '/revoke', json={}, headers=H).status_code, 403)
        out = self.host.post(P + '/revoke', json={}, headers=H)
        self.assertEqual(out.status_code, 200)
        self.assertTrue(out.json()['revoked'])
        new_code = out.json()['artistCode']
        self.assertNotEqual(new_code, self.code)
        # Old artist cookie and old code are both dead.
        self.assertIsNone(self.artist.get(P + '/state').json()['role'])
        fresh = TestClient(self.host.app, base_url=O)
        self.assertEqual(fresh.post(P + '/join', json={'token': self.code}, headers=H).status_code, 403)
        self.assertEqual(fresh.post(P + '/join', json={'token': new_code}, headers=H).status_code, 200)
        self.assertTrue(self.host.get(P + '/state').json()['artistJoined'])

    def test_artist_leave_reconnect_same_seat(self):
        self.assertEqual(self.artist.post(P + '/leave', json={}, headers=H).status_code, 200)
        self.assertFalse(self.host.get(P + '/state').json()['artistJoined'])
        again = TestClient(self.host.app, base_url=O)
        self.assertEqual(again.post(P + '/join', json={'token': self.code}, headers=H).status_code, 200)

if __name__ == '__main__':
    unittest.main()
