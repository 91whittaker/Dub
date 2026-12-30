"""UI regression: long audible delay tails in float WAV; dry stem remains dry."""
import io
import math
import os
import struct
import sys
import wave
import zipfile

from playwright.sync_api import expect, sync_playwright

fixture=io.BytesIO()
with wave.open(fixture,"wb") as w:
    w.setparams((2,2,48000,0,"NONE",""))
    w.writeframes(struct.pack("<hh",8192,0)+bytes(479*4))
configuration="""
globalThis.qaSetLongDelay=()=> {
  const track=tracks.find(t=>t.clips.length);
  if(!track)throw Error('Fixture not loaded');
  $('bpm').value='30';committedTimelineBpm=30;
  track.fx[0]={type:'dubdelay',on:true,value:1500,params:{division:7,time:1500,feedback:85,wetLevel:200,dryLevel:100,tone:20000,lowDamp:0}};
  return bpm();
};
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),args=["--no-sandbox","--disable-dev-shm-usage"])
    page=b.new_page(accept_downloads=True,viewport={"width":1280,"height":850})
    url=sys.argv[1]
    src=page.request.get(url+"studio-muse-ready.js").text()+"\n"+configuration
    page.route("**/studio-muse-ready.js?*",lambda route:route.fulfill(content_type="text/javascript",body=src))
    page.goto(url,wait_until="domcontentloaded")
    page.locator("#import").set_input_files({"name":"test-impulse.wav","mimeType":"audio/wav","buffer":fixture.getvalue()})
    expect(page.locator("#tracks .clip")).to_have_count(1)
    expect(page.locator("#importBtn")).to_have_text("Import",timeout=15000)
    assert page.evaluate("qaSetLongDelay()")==30
    def save(mode):
        page.locator('[aria-controls=commands-file]').click()
        page.locator("#export").click()
        page.locator("#exportFilename").fill("Long-delay QA")
        page.locator("#exportFormat").select_option("wav")
        with page.expect_download(timeout=45000) as dl:
            page.locator("#exportStems" if mode=="stems" else "#exportStart").click()
        return dl.value.path()
    out=save("mix")
    with out.open("rb") as f:
        header=f.read(44)
        fmt=struct.unpack_from("<H",header,20)[0]
        rate=struct.unpack_from("<I",header,24)[0]
        frames=struct.unpack_from("<I",header,40)[0]//8
        assert fmt==3 and rate==48000 and frames==round(228.01*rate),(fmt,rate,frames)
        dry,right=struct.unpack("<ff",f.read(8))
        assert abs(dry-.25)<.0001 and right==0
        for k in (1,22,23,57):
            f.seek(44+8*rate*k*4)
            l,r=struct.unpack("<ff",f.read(8))
            assert math.isclose(l,dry*2*.85**(k-1),abs_tol=7e-7) and r==0,(k,l,r)
        print("WAV duration",frames/rate,"and 4/88/92/228s echoes verified")
    with zipfile.ZipFile(save("stems")) as z:
        assert len(z.namelist())==1
        raw=z.read(z.namelist()[0])
        assert len(raw)==44+480*8 and struct.unpack_from("<ff",raw,44)==(dry,0)
        print("Dry stem remains 480 samples with no effect tail")
