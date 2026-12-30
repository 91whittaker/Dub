"""Only an explicitly provided valid deployment SHA appears in response headers."""
import os,unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app
class RevisionTests(unittest.TestCase):
 def test_release_header(self):
  with TestClient(app) as c:
   for claim in ('b0fab0d674ab5fdce7f9b59593a25c103483bb69','invalid',''):
    with patch.dict(os.environ,{'RENDER_GIT_COMMIT':claim}):
     response=c.get('/mix-stage/')
     self.assertEqual(response.status_code,200)
     if len(claim)==40:
      self.assertEqual(response.headers['x-dub-revision'],claim)
     else:self.assertNotIn('x-dub-revision',response.headers)
