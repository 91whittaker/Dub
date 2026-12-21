import io
import unittest
from checkpoint_store import CheckpointStore, sha, json_bytes

class Exists(Exception):
    response = {"Error":{"Code":"412"}}

class Memory:
    def __init__(self):
        self.objects = {}
    def put_object(self, Bucket, Key, Body, ContentType, IfNoneMatch):
        assert IfNoneMatch == "*"
        if Key in self.objects:
            raise Exists()
        self.objects[Key] = Body
    def get_object(self, Bucket, Key):
        b = self.objects[Key]
        return {"ContentLength":len(b), "Body":io.BytesIO(b)}

class Test(unittest.TestCase):
    def setUp(self):
        self.s3 = Memory()
        self.store = CheckpointStore(self.s3)
    def test_experimental_roundtrip_and_idempotent_replay(self):
        data = b'{"weights":[1]}'
        kw = dict(schema="tests-v1", replay_of=sha(b"earlier weights"))
        a=self.store.save_experimental(data,"fixture","v1","json",**kw)
        b=self.store.save_experimental(data,"fixture","v1","json",**kw)
        self.assertEqual(a,b)
        self.assertEqual(data,self.store.load_experimental("fixture","v1",sha(data),"json"))
        self.s3.objects[a["key"]] = b"broken"
        with self.assertRaises(ValueError):
            self.store.load_experimental("fixture","v1",sha(data),"json")
    def test_unapproved_or_corrupted_never_activates(self):
        data = b'{"weights":[1]}'
        b = self.store.save_experimental(data,"fixture","v1","json",schema="tests-v1")
        baseline = object()
        candidate = dict(family="fixture",version="v1",sha256=b["sha256"])
        evidence = json_bytes(dict(model_sha256=b["sha256"],passed=True,schema="tests-v1"))
        candidate["validation_sha256"]=sha(evidence)
        self.assertIs(self.store.load_approved_or_baseline(baseline,"tests-v1",dict,candidate),baseline)
        self.s3.objects["validated/"+sha(evidence)+".json"]=evidence
        self.assertEqual(self.store.load_approved_or_baseline(baseline,"tests-v1",dict,candidate),{"weights":[1]})
        self.s3.objects[b["key"]]=b"wrong"
        self.assertIs(self.store.load_approved_or_baseline(baseline,"tests-v1",dict,candidate),baseline)
    def test_keys_not_paths(self):
        with self.assertRaises(ValueError):
            self.store.load_experimental("../fixture","v1",sha(b""),"joblib")

if __name__ == "__main__":
    unittest.main()
