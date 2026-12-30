"""Playback and audible held-arrow scrubbing through the same-origin Viewer."""
import array
import io
import math
import os
import sys
import wave

from playwright.sync_api import expect, sync_playwright

wav=io.BytesIO()
with wave.open(wav,"wb") as w:
    w.setparams((1,2,48000,0,"NONE",""))
    w.writeframes(array.array("h",(round(9500*math.sin(2*math.pi*(170*i/48000+23*(i/48000)**2))) for i in range(48000*24))).tobytes())
hooks="""
globalThis.__viewerScrubQA=()=>{
 const data=new Float32Array(8192);analyserL?.getFloatTimeDomainData(data);
 return {running,offset,heard:audiblePosition(),preview:arrowScrub?.position??null,from:arrowScrub?.start??null,grains:arrowScrub?.grains?.size??0,epoch:viewerEpoch,peak:data.reduce((m,v)=>Math.max(m,Math.abs(v)),0),viewer:arrowScrub?.viewer??false};
};
globalThis.__viewerScrubSeek=t=>loc(t);
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),args=["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=b.new_page(viewport={"width":1240,"height":860},reduced_motion="reduce")
    url=sys.argv[1]
    source=page.request.get(url+"studio-muse-ready.js").text()+"\n"+hooks
    page.route("**/studio-muse-ready.js?*",lambda r:r.fulfill(content_type="text/javascript",body=source))
    embed=page.request.get(url+"dub-viewer/embed.html").text().replace("window.dubMixViewer=Object.freeze({","window.__viewerYaw=()=>depthYaw;window.__viewerMode=()=>({wire:useWireframe,explore:depthExplore});window.dubMixViewer=Object.freeze({",1)
    page.route("**/dub-viewer/embed.html?*",lambda r:r.fulfill(content_type="text/html",body=embed))
    page.goto(url,wait_until="domcontentloaded")
    page.locator("#import").set_input_files({"name":"scrub-chirp.wav","mimeType":"audio/wav","buffer":wav.getvalue()})
    expect(page.locator("#tracks .clip")).to_have_count(1)
    expect(page.locator("#importBtn")).to_have_text("Import",timeout=15000)
    page.evaluate("__viewerScrubSeek(8)")
    page.locator("#play").click()
    page.wait_for_function("__viewerScrubQA().running")
    page.locator("#dubViewBtn").click()
    sel=page.locator("#dubDockView")
    f=page.frame_locator("#dubMixView")
    chart=f.locator("#dubViewerCanvas")
    assert sel.locator('option[value="sideways"]').count()==0
    sel.select_option("depth-surface")
    expect(f.locator("#audioViewer")).to_have_attribute("data-fit-hosted","depth-surface")
    chart.focus()
    before=page.evaluate("__viewerScrubQA()")
    initial=chart.evaluate("el=>el.ownerDocument.defaultView.__viewerYaw()")
    page.keyboard.press("Meta+ArrowRight")
    after=page.evaluate("__viewerScrubQA()")
    turns=chart.evaluate("el=>el.ownerDocument.defaultView.__viewerYaw()")
    assert abs(turns-initial-5/360)<1e-8 and before["epoch"]==after["epoch"] and not after["viewer"],(before,after,turns,initial)
    page.locator("#dubViewDock").focus()
    page.keyboard.press("Meta+ArrowLeft")
    assert abs(chart.evaluate("el=>el.ownerDocument.defaultView.__viewerYaw()")-initial)<1e-8
    print("Command arrows pivot camera from plot and Viewer shell without seeking",flush=True)

    # Exercise both Waterfall and Wireframe directly, then Scope waterfall.
    # The hosted parent forwards Cmd/Ctrl independently of the playback clock.
    sel.select_option("depth")
    expect(f.locator("#audioViewer")).to_have_attribute("data-fit-hosted","depth")
    for i in range(2):f.locator("#dubWaterfallMode").click()
    assert chart.evaluate("el=>el.ownerDocument.defaultView.__viewerMode().wire")
    for mode in ("depth","scope","depth-surface"):
        if mode!="depth":sel.select_option(mode)
        chart.focus()
        page.keyboard.press("Control+ArrowDown")
        initial=chart.evaluate("el=>el.ownerDocument.defaultView.__viewerYaw()")
        page.keyboard.press("Control+ArrowRight")
        before=chart.evaluate("el=>el.ownerDocument.defaultView.__viewerYaw()")
        assert abs(before-initial-5/360)<1e-8,(mode,initial,before)
        page.keyboard.press("Control+ArrowDown")
        assert abs(chart.evaluate("el=>el.ownerDocument.defaultView.__viewerYaw()"))<1e-8
    print("Ctrl camera pivot and reset verified in Wireframe, Scope and Surface",flush=True)

    for mode,key,direction in [("depth-surface","ArrowRight",1),("scope","ArrowLeft",-1),("2d","ArrowRight",1)]:
        page.evaluate("__viewerScrubSeek(8)")
        sel.select_option(mode)
        expect(f.locator("#audioViewer")).to_have_attribute("data-fit-hosted",mode)
        chart.focus()
        expect(chart).to_be_focused()
        page.keyboard.down(key)
        
        for _ in range(12):
            page.wait_for_timeout(200)
            d=page.evaluate("__viewerScrubQA()")
            print("TRACE",mode,key,d,flush=True)
            if d["viewer"] and d["grains"]>0 and d["preview"] is not None and (d["preview"]-d["from"])*direction>.4 and d["peak"]>.012: break
        else: raise AssertionError("scrub conditions not met")
        mid=page.evaluate("__viewerScrubQA()")
        page.keyboard.up(key)
        end=page.evaluate("__viewerScrubQA()")
        assert end["running"] and not end["viewer"] and abs(end["offset"]-mid["preview"])<.75,(mode,mid,end)
        print(mode,key,round(mid["preview"]-mid["from"],3),"s; peak",round(mid["peak"],3),flush=True)
    frozen=f.locator("#dubRegionSnapshot")
    expect(frozen).to_be_enabled(timeout=12000);frozen.click()
    expect(chart).to_have_class(__import__("re").compile("dv-region-on"))
    chart.focus()
    page.keyboard.down("ArrowRight")
    page.wait_for_timeout(300)
    page.keyboard.up("ArrowRight")
    assert not page.evaluate("__viewerScrubQA().viewer")
    frozen.click()
    sel.focus()
    page.keyboard.press("ArrowRight")
    assert not page.evaluate("__viewerScrubQA().viewer")
    print("Frozen snapshot and focused select retain arrow keys",flush=True)
    sel.select_option("2d")
    expect(f.locator("#audioViewer")).to_have_attribute("data-fit-hosted","2d")
    assert 'option "3D Spectrogram"' not in sel.aria_snapshot()
    chart.click(position={"x":100,"y":120})
    expect(sel).to_have_value("depth-surface")
    expect(f.locator("#audioViewer")).to_have_attribute("data-fit-hosted","depth-surface")
    sel.select_option("2d")
    expect(f.locator("#audioViewer")).to_have_attribute("data-fit-hosted","2d")
    print("Retired Sideways absent; HD canvas opens Surface and menu can return to HD",flush=True)
