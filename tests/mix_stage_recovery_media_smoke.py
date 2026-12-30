"""Verify pending autosave and a real reload with generated audio.
Run: CHROMIUM_EXECUTABLE=... python tests/mix_stage_recovery_media_smoke.py URL
"""
import io
import math
import os
import struct
import sys
import wave

from playwright.sync_api import Error, expect, sync_playwright


def tone(hz):
    data = io.BytesIO()
    with wave.open(data, 'wb') as wav:
        wav.setparams((1, 2, 48000, 0, 'NONE', ''))
        wav.writeframes(b''.join(struct.pack('<h', round(6000 * math.sin(2 * math.pi * hz * i / 48000)))
                                 for i in range(24000)))
    return data.getvalue()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),
                                        args=['--no-sandbox'])
    context = browser.new_context()
    page, blocker = context.new_page(), context.new_page()
    for tab in (page, blocker):
        tab.goto(sys.argv[1], wait_until='domcontentloaded')
    status = page.locator('#recoveryState')
    clips = page.locator('#tracks .clip')

    def add(name, hz):
        page.locator('#import').set_input_files({'name': name, 'mimeType': 'audio/wav', 'buffer': tone(hz)})
        expect(clips.get_by_text(name)).to_be_visible(timeout=15000)

    add('first.wav', 440)
    page.wait_for_function("localStorage.getItem('dub-last-saved-project-v1')?.startsWith('draft:')")
    # Keep the IndexedDB write queued while the user tries to reload.
    blocker.evaluate("""async () => {
        const db = await new Promise((resolve,reject) => {
            const r=indexedDB.open('dub-local-projects-v1');
            r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error);
        });
        const storage = db.transaction(['media','projects'],'readwrite').objectStore('media');
        window.releaseIO = false;
        let first = true;
        await new Promise(resolve => {
            function keep() {
                if (first) { first=false; resolve(); }
                if (!window.releaseIO) storage.get('qa-empty').onsuccess=keep;
            }
            storage.get('qa-empty').onsuccess=keep;
        });
    }""")
    try:
        page.locator('#import').set_input_files({'name': 'second.wav', 'mimeType': 'audio/wav', 'buffer': tone(880)})
        # Originals are now staged before decoding, so a locked storage
        # transaction must keep the second clip private until it is durable.
        expect(status).to_contain_text('Securing selected files', timeout=5000)
        expect(clips).to_have_count(1)
        assert page.locator('#importBtn').text_content() != 'Import'
        dialogs = []

        def cancel_reload(dialog):
            dialogs.append(dialog.type)
            dialog.dismiss()

        # A genuine click permits Chromium to show native unload protection.
        clips.first.click()
        page.on('dialog', cancel_reload)
        try:
            page.reload(wait_until='commit', timeout=2000)
        except Error:
            pass
        assert dialogs == ['beforeunload'], dialogs
    finally:
        blocker.evaluate('window.releaseIO=true')
    expect(page.locator('#importBtn')).to_have_text('Import', timeout=15000)
    page.reload(wait_until='domcontentloaded')
    assert dialogs == ['beforeunload'], dialogs
    expect(clips).to_have_count(2, timeout=15000)
    for name in ('first.wav', 'second.wav'):
        expect(clips.get_by_text(name)).to_be_visible()
    frequencies = page.evaluate("""async () => {
       const {readLocalSession,unpackSession}=await import('./local-sessions-midi-picker.js');
       const id=sessionStorage.getItem('dub-tab-saved-project');
       const {blob}=await readLocalSession(id,{recoverDraft:true});
       const {clips}=await unpackSession(blob);
       return Object.fromEntries(clips.flat().map(({name,buffer})=>{
           const data=buffer.getChannelData(0); let crossings=0;
           for(let i=1;i<data.length;i++)if(data[i-1]<=0&&data[i]>0)crossings++;
           return [name,crossings/buffer.duration];
       }));
    }""")
    assert abs(frequencies['first.wav'] - 440) < 3, frequencies
    assert abs(frequencies['second.wav'] - 880) < 3, frequencies
    print('PASS: reload protected during pending import; both distinct audio buffers survived.')
