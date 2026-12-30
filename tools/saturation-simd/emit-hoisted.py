from pathlib import Path
import base64
p=Path(__file__).parent
b=base64.b64encode((p/'hoisted.wasm').read_bytes()).decode()
(p/'hoisted.js').write_text((p/'wrapper-template.js').read_text().replace('__BASE64_WASM__',b))
