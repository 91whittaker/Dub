"""Same-origin, two-seat Mix Stage sessions with an opt-in, bounded temporary-file media pilot."""
from __future__ import annotations
import asyncio
import json as json_codec
import hashlib
import struct
import tempfile
import threading
import math
import os
import re
import secrets
import time
from contextlib import suppress
from dataclasses import dataclass, field
from typing import Any, Callable
from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, Field, ValidationError
from starlette.requests import ClientDisconnect
from .mix_stage_collaboration import Collaboration, CollaborationUpdate

P = "/mix-stage/api/room"
COOKIE = "__Host-dub-stage"
TTL = 60 * 60
FRAME = 640
MAX_BODY_BYTES = 1024
BODY_TIMEOUT = 5
ROOM_MEDIA_LIMIT = 64 * 1024 * 1024
MEDIA_CHUNK = 64 * 1024
MAX_ROOMS = 4
ROOM_MEDIA_STORAGE_LIMIT = MAX_ROOMS * 2 * ROOM_MEDIA_LIMIT
ORIGIN_DEFAULT = "https://dub-mo3f.onrender.com"
SAFE_ID = re.compile(r"^[A-Za-z0-9_-]{24}$")
SAFE_KEY = re.compile(r"^[A-Za-z0-9_-]{43}$")
CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
SAFE_CODE = re.compile(r"^[" + CODE_ALPHABET + r"]{5}$")

class Host(BaseModel):
    key: str | None = Field(default=None, max_length=128)

class Join(BaseModel):
    token: str = Field(max_length=80)

@dataclass
class RoomAudio:
    ident: str
    data: Any  # Anonymous temporary file, closed when its final room/stream reference goes away.
    size: int
    sha256: str
    at: float
    guide: str | None = None
    grid: dict[str, Any] | None = None
    release: Any = None
    readers: int = 0
    retired: bool = False

    def __del__(self):
        # A streaming response holds its own reference; keep the anonymous
        # file valid until that response/room drops the last reference.
        with suppress(Exception):
            self.data.close()
        if self.release:
            with suppress(Exception): self.release(self.size)

@dataclass
class MediaTransfer:
    role: str
    cookie: str
    ident: str
    cancelled: Any = field(default_factory=asyncio.Event)
    cleanup: Any = None

@dataclass
class Room:
    engineer: str
    artist: str
    code: str
    expires: float
    creator: str
    sessions: dict[str, str] = field(default_factory=dict)
    sockets: dict[str, Any] = field(default_factory=dict)
    signaling: dict[str, Any] = field(default_factory=dict)
    guide: RoomAudio | None = None
    take: RoomAudio | None = None
    media_busy: bool = False
    media_transfer: MediaTransfer | None = None
    collaboration: Collaboration = field(default_factory=Collaboration)
    artist_generation: int = 0
    take_receipts: dict[tuple[int,str], dict[str, Any]] = field(default_factory=dict)
    seat_lock: Any = field(default_factory=asyncio.Lock)

async def bounded_room_json(req: Request, model: type[BaseModel]) -> BaseModel:
    if req.headers.get("content-type","").split(";",1)[0].strip().lower() != "application/json":
        raise HTTPException(415, "Use Sessions from Mix Stage.")
    size = req.headers.get("content-length")
    if size is not None:
        try:
            if not size.isdecimal():
                raise ValueError
            if len(size) > 10 or int(size) > MAX_BODY_BYTES:
                raise HTTPException(413,"Room request is too large.")
        except ValueError:
            raise HTTPException(400,"Invalid room request size.") from None
    payload = bytearray()
    try:
        async with asyncio.timeout(BODY_TIMEOUT):
            async for chunk in req.stream():
                if len(payload) + len(chunk) > MAX_BODY_BYTES:
                    raise HTTPException(413,"Room request is too large.")
                payload.extend(chunk)
    except TimeoutError:
        raise HTTPException(408,"Room request timed out.") from None
    except ClientDisconnect:
        raise HTTPException(400,"Room request disconnected.") from None
    try:
        return model.model_validate_json(payload)
    except ValidationError:
        raise HTTPException(422,"Invalid room request.") from None


def mount_rooms(app: FastAPI, *, client_identity: Callable[[Request], str] | None = None) -> None:
    rooms: dict[str, Room] = {}
    stored_bytes = 0
    storage_lock = threading.Lock()
    def reserve_storage(size: int) -> bool:
        nonlocal stored_bytes
        with storage_lock:
            if stored_bytes+size>ROOM_MEDIA_STORAGE_LIMIT:return False
            stored_bytes+=size
            return True
    def free_storage(size: int) -> None:
        nonlocal stored_bytes
        with storage_lock:stored_bytes-=size
    code_quota: dict[str, tuple[int,int]] = {}
    host_quota: dict[str, tuple[int,int]] = {}
    def client_id(req: Request) -> str:
        # Trust only deployment-configured proxy identities, otherwise use the peer.
        if client_identity is not None:
            return client_identity(req)
        return req.client.host if req.client else "unknown"
    def allow_attempt(req: Request, quota: dict[str, tuple[int,int]], global_max: int, client_max: int) -> bool:
        minute=int(time.monotonic()//60)
        for k,(m,_) in list(quota.items()):
            if m!=minute: del quota[k]
        client=client_id(req)
        _,total=quota.get("*",(minute,0))
        _,count=quota.get(client,(minute,0))
        if total>=global_max or count>=client_max: return False
        quota["*"]=(minute,total+1);quota[client]=(minute,count+1)
        return True
    def origin() -> str:
        return os.environ.get("DUB_ROOM_ORIGIN", ORIGIN_DEFAULT).rstrip("/")
    def owner_key() -> str:
        return os.environ.get("DUB_ROOM_HOST_KEY", "")
    def enabled() -> bool:
        return len(owner_key()) >= 32
    def json(data, status=200):
        return JSONResponse(data, status_code=status, headers={"Cache-Control":"private, no-store"})
    def require_origin(req):
        if req.headers.get("origin") != origin():
            raise HTTPException(403,"Same-origin request required.")
    def resolve(cookie: str | None):
        if not cookie: return None
        ident, dot, key = cookie.partition(".")
        if not dot or not SAFE_ID.fullmatch(ident) or not SAFE_KEY.fullmatch(key): return None
        room = rooms.get(ident)
        if not room or room.expires <= time.monotonic(): return None
        role = next((r for r,s in room.sessions.items() if secrets.compare_digest(s,key)),None)
        return (ident,room,role) if role else None
    def seat_current(cookie,ident,room,role):
        ctx=resolve(cookie)
        return bool(ctx and ctx[0]==ident and ctx[1] is room and ctx[2]==role)

    def socket_current(ws,ident,room,role,peers):
        return bool(ws and peers.get(role) is ws and seat_current(ws.cookies.get(COOKIE),ident,room,role))

    async def notify_absent(ident,room,role,peers,action,timeout):
        # Caller holds seat_lock. A replaced socket's old cleanup must not
        # announce a disconnected peer or remove the new healthy connection.
        if role in peers:return
        other="artist" if role=="engineer" else "engineer"
        peer=peers.get(other)
        if socket_current(peer,ident,room,other,peers):
            with suppress(Exception):await asyncio.wait_for(peer.send_json({"action":action,"present":False}),timeout)

    def cancel_transfer(room,role=None):
        transfer=room.media_transfer
        if transfer and (role is None or transfer.role==role):
            room.media_transfer=None;room.media_busy=False
            transfer.cancelled.set()
            # Free the revoked writer's temp reservation even if its next ASGI
            # body chunk never arrives. The old finally cannot unlock a new writer.
            if transfer.cleanup:
                cleanup,transfer.cleanup=transfer.cleanup,None
                cleanup()

    def begin_transfer(room,ctx,cookie):
        transfer=MediaTransfer(ctx[2],cookie,ctx[0]);room.media_transfer=transfer;room.media_busy=True
        return transfer

    def finish_transfer(room,transfer):
        if room.media_transfer is transfer:
            room.media_transfer=None;room.media_busy=False

    def transfer_current(room,transfer):
        return room.media_transfer is transfer and not transfer.cancelled.is_set() and seat_current(transfer.cookie,transfer.ident,room,transfer.role)

    def discard_audio(media):
        with suppress(Exception):media.data.close()
        if media.release:
            release,media.release=media.release,None
            release(media.size)

    def retire_audio(media):
        # Explicit owner removal frees storage deterministically; an already
        # active authorized download keeps its read lease until it exits.
        if not media:return
        media.retired=True
        if not media.readers:discard_audio(media)

    def set_seat(response, ident, credential):
        response.set_cookie(COOKIE,ident+"."+credential,secure=True,httponly=True,samesite="strict",path="/",max_age=TTL)

    @app.get(P + "/state", include_in_schema=False)
    async def state(req: Request):
        ctx=resolve(req.cookies.get(COOKIE))
        payload = {"available":enabled(),"role":ctx[2] if ctx else None}
        if ctx and ctx[2] == "engineer":
            payload["artistJoined"] = "artist" in ctx[1].sessions
        if ctx:
            other = "artist" if ctx[2] == "engineer" else "engineer"
            payload["peerJoined"] = other in ctx[1].sessions
        payload["webrtcPilot"] = bool(ctx and enabled() and os.environ.get("DUB_ROOM_WEBRTC_PILOT") == "1")
        payload["mediaPilot"] = bool(ctx and enabled() and os.environ.get("DUB_ROOM_MEDIA_PILOT") == "1")
        # Chat + bounded PCM voice relay ride the media pilot too; direct
        # WebRTC audio still requires its own pilot flag.
        payload["chatPilot"] = bool(payload["webrtcPilot"] or payload["mediaPilot"])
        return json(payload)

    def room_invite(room: Room) -> dict[str, Any]:
        return {"role":"engineer","artistLink":origin()+"/mix-stage/#dub-room="+room.code,
                "artistCode":room.code,"validForSeconds":max(0,int(room.expires-time.monotonic()))}

    @app.post(P + "/host", include_in_schema=False)
    async def host(req: Request):
        require_origin(req)
        if not enabled(): raise HTTPException(503,"Session hosting has not been enabled.")
        value = await bounded_room_json(req, Host)
        if value.key is not None and not secrets.compare_digest(value.key.encode(),owner_key().encode()):
            raise HTTPException(403,"Host access required.")
        now=time.monotonic()
        previous=resolve(req.cookies.get(COOKIE))
        if previous and previous[2]=="engineer":
            return json(room_invite(previous[1]))
        if not allow_attempt(req,host_quota,12,2):
            raise HTTPException(429,"Too many new rooms. Wait a minute and try again.")
        for ident,r in list(rooms.items()):
            if r.expires<=now: del rooms[ident]
        client=client_id(req)
        if len(rooms)>=MAX_ROOMS or sum(r.creator==client for r in rooms.values())>=2:
            raise HTTPException(429,"No new rooms available right now. Try again shortly.")
        ident=secrets.token_urlsafe(18);engineer=secrets.token_urlsafe(32);artist=secrets.token_urlsafe(32)
        while True:
            code="".join(secrets.choice(CODE_ALPHABET) for _ in range(5))
            if all(r.code!=code for r in rooms.values()): break
        room=Room(secrets.token_urlsafe(32),artist,code,now+TTL,client,{"engineer":engineer})
        rooms[ident]=room
        asyncio.get_running_loop().call_later(TTL, rooms.pop, ident, None)
        out=json(room_invite(room),201)
        set_seat(out,ident,engineer);return out

    @app.post(P + "/join", include_in_schema=False)
    async def join(req: Request):
        require_origin(req)
        value = await bounded_room_json(req, Join)
        id,dot,token=value.token.partition(".")
        manual=value.token.strip().upper()
        if not dot and SAFE_CODE.fullmatch(manual):
            if not allow_attempt(req,code_quota,24,5):raise HTTPException(429,"Too many code attempts. Wait a minute before retrying.")
            match=next(((key,room) for key,room in rooms.items() if room.code==manual),None)
            id,r=match if match else ("",None)
            valid=r is not None
        else:
            r=rooms.get(id) if SAFE_ID.fullmatch(id) else None
            valid=bool(dot and SAFE_KEY.fullmatch(token) and r and secrets.compare_digest(token,r.artist))
        if not valid or not r or r.expires<=time.monotonic():
            raise HTTPException(403,"Room invite is invalid or expired.")
        previous=resolve(req.cookies.get(COOKIE))
        if "artist" in r.sessions:
            if previous and previous[0]==id and previous[2]=="artist": return json({"role":"artist"})
            raise HTTPException(409,"The artist seat is already taken.")
        if previous and previous[0]==id and previous[2]=="engineer":
            raise HTTPException(409,"Open the artist link on the second device.")
        auth=secrets.token_urlsafe(32);r.artist_generation+=1;r.sessions["artist"]=auth
        out=json({"role":"artist"});set_seat(out,id,auth);return out

    @app.post(P + "/leave", include_in_schema=False)
    async def leave(req: Request):
        require_origin(req)
        cookie=req.cookies.get(COOKIE);ctx=resolve(cookie);closing=[]
        if ctx:
            ident,room,role=ctx
            async with room.seat_lock:
                if seat_current(cookie,ident,room,role):
                    if role=="engineer":
                        room.expires=time.monotonic();rooms.pop(ident,None)
                        targets=("engineer","artist");room.sessions.clear();cancel_transfer(room)
                        retire_audio(room.guide);retire_audio(room.take);room.guide=room.take=None
                    else:
                        targets=("artist",);room.sessions.pop(role,None);cancel_transfer(room,"artist")
                    for seat in targets:room.collaboration.peers.pop(seat,None)
                    room.collaboration.reset_control()
                    for peers,action,timeout in ((room.sockets,"relay-peer",.2),(room.signaling,"peer",.4)):
                        for seat in targets:
                            conn=peers.pop(seat,None)
                            if conn:closing.append(conn)
                        if role=="artist":await notify_absent(ident,room,"artist",peers,action,timeout)
        for conn in closing:
            with suppress(Exception):await asyncio.wait_for(conn.close(1000),.5)
        out=json({"left":True})
        out.delete_cookie(COOKIE,path="/",secure=True,httponly=True,samesite="strict")
        return out

    @app.post(P + "/revoke", include_in_schema=False)
    async def revoke(req: Request):
        require_origin(req)
        cookie=req.cookies.get(COOKIE);ctx=resolve(cookie)
        if not ctx or ctx[2]!="engineer":raise HTTPException(403,"Only the engineer can revoke the artist seat.")
        ident,room,_=ctx;closing=[]
        async with room.seat_lock:
            if not seat_current(cookie,ident,room,"engineer"):raise HTTPException(403,"Engineer seat ended.")
            room.sessions.pop("artist",None);cancel_transfer(room,"artist");room.artist=secrets.token_urlsafe(32)
            while True:
                code="".join(secrets.choice(CODE_ALPHABET) for _ in range(5))
                if all(r.code!=code for r in rooms.values()):break
            room.code=code;room.collaboration.peers.pop("artist",None);room.collaboration.reset_control()
            for peers,action,timeout in ((room.sockets,"relay-peer",.2),(room.signaling,"peer",.4)):
                conn=peers.pop("artist",None)
                if conn:closing.append(conn)
                await notify_absent(ident,room,"artist",peers,action,timeout)
            out=room_invite(room);out["revoked"]=True
        for conn in closing:
            with suppress(Exception):await asyncio.wait_for(conn.close(1000),.5)
        return json(out)

    @app.post(P + "/collaboration", include_in_schema=False)
    async def collaboration(req: Request):
        require_origin(req)
        if not enabled() or os.environ.get("DUB_ROOM_MEDIA_PILOT") != "1":
            raise HTTPException(404,"Shared session collaboration is not enabled.")
        ctx=resolve(req.cookies.get(COOKIE))
        if not ctx:raise HTTPException(403,"Join the session first.")
        update=await bounded_room_json(req,CollaborationUpdate)
        ident,room,role=ctx
        async with room.seat_lock:
            if not seat_current(req.cookies.get(COOKIE),ident,room,role):raise HTTPException(403,"Session seat ended.")
            guide=room.guide.ident if room.guide else None
            shared_ids={x["id"] for x in room.take_receipts.values() if x.get("guide")==guide}
            if room.take and room.take.guide==guide:shared_ids.add(room.take.ident)
            if guide:shared_ids.add(guide)
            return json(room.collaboration.update(role,update,guide,shared_ids))

    def media_seat(req: Request, role: str) -> Room:
        if os.environ.get("DUB_ROOM_MEDIA_PILOT") != "1" or not enabled():
            raise HTTPException(404, "Room media pilot is not enabled.")
        ctx = resolve(req.cookies.get(COOKIE))
        if not ctx or ctx[2] != role:
            raise HTTPException(403, "This action requires your own session seat.")
        return ctx[1]

    def audio_info(media: RoomAudio | None):
        return {"id":media.ident,"size":media.size,"sha256":media.sha256,"at":media.at,"guide":media.guide,"grid":media.grid} if media else None

    @app.get(P + "/media", include_in_schema=False)
    async def media_state(req: Request):
        ctx = resolve(req.cookies.get(COOKIE))
        if not ctx:
            raise HTTPException(403, "Join the session first.")
        room = media_seat(req,ctx[2])
        return json({"role":ctx[2],"room":ctx[0],"guide":audio_info(room.guide),
                     "take":audio_info(room.take) if ctx[2]=="engineer" else None})

    async def receive_room_audio(req: Request, room: Room, guide: str | None, transfer: MediaTransfer) -> RoomAudio:
        if req.headers.get("content-type","").strip().lower()!="audio/wav":
            raise HTTPException(415, "Send a lossless WAV from Mix Stage.")
        try:
            size = int(req.headers.get("content-length","0"))
            at = float(req.headers.get("x-dub-at",""))
        except (ValueError, OverflowError):
            raise HTTPException(400,"Missing media size or position.") from None
        if not 44<size<=ROOM_MEDIA_LIMIT:
            raise HTTPException(413,"This pilot supports lossless WAV clips up to 64 MiB.")
        if not math.isfinite(at) or not 0<=at<=86400:
            raise HTTPException(400,"Invalid timeline position.")
        claimed = req.headers.get("x-dub-sha256")
        if claimed is not None and not re.fullmatch(r"[0-9a-f]{64}",claimed):
            raise HTTPException(400,"Invalid audio checksum.")
        # Anonymous file: bounded disk size, no audio in application memory after
        # each small request chunk, no user-supplied filename, no persistent URL.
        if not reserve_storage(size):
            raise HTTPException(429,"Room audio storage is full. Receive pending takes or retry later.")
        try:
            audio = tempfile.TemporaryFile(mode="w+b")
        except OSError:
            free_storage(size)
            raise HTTPException(507,"Temporary room audio storage is unavailable.") from None
        keep=False;released=False;received=0;digest=hashlib.sha256()
        def cleanup_temp():
            nonlocal released
            if released:return
            released=True
            with suppress(Exception):audio.close()
            free_storage(size)
        transfer.cleanup=cleanup_temp
        cancel_wait=asyncio.create_task(transfer.cancelled.wait());next_chunk=None
        try:
            try:
                async with asyncio.timeout(150):
                    stream=req.stream().__aiter__()
                    while True:
                        if not transfer_current(room,transfer):raise HTTPException(403,"Session seat ended during transfer.")
                        next_chunk=asyncio.create_task(anext(stream))
                        ready,_=await asyncio.wait((next_chunk,cancel_wait),return_when=asyncio.FIRST_COMPLETED)
                        if cancel_wait in ready or not transfer_current(room,transfer):
                            raise HTTPException(403,"Session seat ended during transfer.")
                        try:chunk=next_chunk.result()
                        except StopAsyncIteration:next_chunk=None;break
                        next_chunk=None
                        if received+len(chunk)>size:raise HTTPException(413,"Audio exceeds its declared size.")
                        audio.write(chunk);digest.update(chunk);received+=len(chunk)
            except TimeoutError:
                raise HTTPException(408,"Media transfer timed out.") from None
            if not transfer_current(room,transfer):raise HTTPException(403,"Session seat ended during transfer.")
            if received!=size:
                raise HTTPException(400,"Incomplete WAV transfer.")
            audio.seek(0);header=audio.read(44)
            try:
                riff,length,wave,fmt,fmtlen,encoding,channels,rate,byte_rate,align,bits,data,pcm_size=struct.unpack("<4sI4s4sIHHIIHH4sI",header)
                if (riff,wave,fmt,data)!=(b"RIFF",b"WAVE",b"fmt ",b"data") or length!=size-8 or pcm_size!=size-44 or fmtlen!=16:
                    raise ValueError("invalid WAV chunks")
                if channels not in (1,2) or not 8000<=rate<=96000 or not (encoding==3 and bits==32 or encoding==1 and bits in (16,24)):
                    raise ValueError("unsupported audio")
                if align!=channels*(bits//8) or byte_rate!=rate*align or pcm_size%align:
                    raise ValueError("audio alignment")
            except (struct.error,ValueError):
                raise HTTPException(415,"The clip must contain valid float32 or PCM WAV audio.") from None
            sha=digest.hexdigest()
            if claimed is None and encoding!=1:
                raise HTTPException(400,"Lossless float audio requires a SHA-256 checksum.")
            if claimed is not None and not secrets.compare_digest(sha,claimed):
                raise HTTPException(400,"Audio checksum mismatch; the room copy was not saved.")
            if room.expires<=time.monotonic():
                raise HTTPException(410,"The private room expired.")
            audio.flush()
            result=RoomAudio(secrets.token_urlsafe(18),audio,size,sha,at,guide,release=free_storage)
            transfer.cleanup=lambda:discard_audio(result)
            keep=True
            return result
        except OSError:
            raise HTTPException(507,"Temporary room audio storage is unavailable.") from None
        finally:
            cancel_wait.cancel()
            if next_chunk and not next_chunk.done():next_chunk.cancel()
            # A disconnected or intentionally stalled upload cannot hold the
            # room writer lock or reservation while ASGI unwinds its iterator.
            pending=[t for t in (cancel_wait,next_chunk) if t]
            for t in pending:
                if t.done():
                    with suppress(BaseException):t.result()
                else:
                    t.add_done_callback(lambda task: task.exception() if not task.cancelled() else None)
            if not keep:
                cleanup_temp();transfer.cleanup=None

    @app.put(P + "/guide", include_in_schema=False)
    async def put_guide(req: Request):
        require_origin(req)
        ctx=resolve(req.cookies.get(COOKIE))
        if not ctx:raise HTTPException(403,"Join the session first.")
        room=media_seat(req,"engineer")
        expected=req.headers.get("x-dub-room")
        if expected is not None and expected!=ctx[0]:raise HTTPException(409,"Room changed; backing not uploaded.")
        if room.guide:raise HTTPException(409,"This room already has its backing beat.")
        if room.media_busy or room.take:
            raise HTTPException(409,"Finish the current transfer or receive the pending take first.")
        try:
            bpm=float(req.headers.get("x-dub-bpm",""))
            zero=float(req.headers.get("x-dub-bar-one",""))
            meter=req.headers.get("x-dub-meter","")
            if not 20<=bpm<=400 or not -86400<=zero<=86400 or not re.fullmatch(r"(?:[1-9]|1[0-6])/(?:2|4|8|16)",meter):
                raise ValueError("invalid grid")
        except ValueError:
            raise HTTPException(400,"Invalid guide tempo, meter, or Bar 1.") from None
        async with room.seat_lock:
            if not seat_current(req.cookies.get(COOKIE),ctx[0],room,"engineer"):raise HTTPException(403,"Engineer seat ended.")
            if room.guide or room.media_busy or room.take:raise HTTPException(409,"Room transfer already active.")
            transfer=begin_transfer(room,ctx,req.cookies.get(COOKIE))
        try:
            media=await receive_room_audio(req,room,None,transfer)
            async with room.seat_lock:
                if not transfer_current(room,transfer):discard_audio(media);raise HTTPException(403,"Engineer seat ended during transfer; guide was not saved.")
                media.grid={"bpm":bpm,"meter":meter,"barOne":zero};room.guide=media;transfer.cleanup=None
                return json(audio_info(media),201)
        finally:
            finish_transfer(room,transfer)

    @app.put(P + "/take", include_in_schema=False)
    async def put_take(req: Request):
        require_origin(req)
        room=media_seat(req,"artist")
        ctx=resolve(req.cookies.get(COOKIE))
        expected=req.headers.get("x-dub-room")
        if expected is not None and expected!=ctx[0]:raise HTTPException(409,"Room changed; take not uploaded.")
        client_id=req.headers.get("x-dub-take-id")
        if client_id is not None and not re.fullmatch(r"[0-9a-f-]{36}",client_id):
            raise HTTPException(400,"Invalid take transfer identifier.")
        receipt_key=(room.artist_generation,client_id) if client_id else None
        if receipt_key in room.take_receipts:
            receipt=room.take_receipts[receipt_key]
            if receipt["sha256"]!=req.headers.get("x-dub-sha256"):
                raise HTTPException(409,"Take transfer identifier already used.")
            return json(receipt)
        if client_id and len(room.take_receipts)>=512:
            raise HTTPException(429,"Room take limit reached.")
        guide=req.headers.get("x-dub-guide")
        if not room.guide or guide!=room.guide.ident or room.media_busy or room.take:
            raise HTTPException(409,"Load the current guide and wait for the previous take to be received.")
        async with room.seat_lock:
            if not seat_current(req.cookies.get(COOKIE),ctx[0],room,"artist"):raise HTTPException(403,"Artist seat ended.")
            if not room.guide or room.guide.ident!=guide or room.media_busy or room.take:raise HTTPException(409,"Room transfer already active.")
            transfer=begin_transfer(room,ctx,req.cookies.get(COOKIE))
        try:
            media=await receive_room_audio(req,room,guide,transfer)
            async with room.seat_lock:
                if not transfer_current(room,transfer):discard_audio(media);raise HTTPException(403,"Artist seat ended during transfer; take was not saved.")
                room.take=media;receipt=audio_info(media);transfer.cleanup=None
                if receipt_key:room.take_receipts[receipt_key]=receipt
                return json(receipt,201)
        finally:
            finish_transfer(room,transfer)

    def deliver_audio(media: RoomAudio | None, ident: str, cookie, ctx):
        if not media or ident!=media.ident:
            raise HTTPException(404,"This room clip is no longer available.")
        async def chunks():
            # Each download gets an independent offset/read lease. Revocation
            # cannot recall sent bytes, but no subsequent chunks are served.
            if media.retired:return
            media.readers+=1;offset=0
            try:
                while offset<media.size:
                    if not seat_current(cookie,ctx[0],ctx[1],ctx[2]):return
                    block=os.pread(media.data.fileno(),min(MEDIA_CHUNK,media.size-offset),offset)
                    if not seat_current(cookie,ctx[0],ctx[1],ctx[2]):return
                    if not block:raise RuntimeError("Room audio ended unexpectedly")
                    offset+=len(block)
                    yield block
            finally:
                media.readers-=1
                if media.retired and not media.readers:discard_audio(media)
        return StreamingResponse(chunks(),media_type="audio/wav",headers={
            "Content-Length":str(media.size),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"})

    @app.get(P + "/guide/{ident}", include_in_schema=False)
    async def get_guide(req: Request, ident: str):
        ctx=resolve(req.cookies.get(COOKIE))
        if not ctx:raise HTTPException(403,"Join the session first.")
        return deliver_audio(media_seat(req,ctx[2]).guide,ident,req.cookies.get(COOKIE),ctx)

    @app.get(P + "/take/{ident}", include_in_schema=False)
    async def get_take(req: Request, ident: str):
        room=media_seat(req,"engineer");ctx=resolve(req.cookies.get(COOKIE))
        return deliver_audio(room.take,ident,req.cookies.get(COOKIE),ctx)

    @app.delete(P + "/take/{ident}", include_in_schema=False)
    async def clear_take(req: Request, ident: str):
        require_origin(req)
        room=media_seat(req,"engineer")
        if room.take and room.take.ident==ident:
            media=room.take;room.take=None;retire_audio(media)
        return Response(status_code=204,headers={"Cache-Control":"private, no-store"})

    @app.websocket(P + "/voice")
    async def voice(ws: WebSocket):
        ctx=resolve(ws.cookies.get(COOKIE))
        # Chat and bounded PCM talkback share the same opt-in gate. A hidden
        # control is not access control; reject the relay handshake when both
        # pilots are disabled, even for a valid room seat.
        pilot=os.environ.get("DUB_ROOM_MEDIA_PILOT")=="1" or os.environ.get("DUB_ROOM_WEBRTC_PILOT")=="1"
        if not pilot or not enabled() or ws.headers.get("origin")!=origin() or not ctx:
            await ws.close(1008);return
        ident,room,role=ctx
        other="artist" if role=="engineer" else "engineer"
        if role in room.sockets:
            await ws.close(1008);return
        room.sockets[role]=ws
        try:
            await ws.accept()
            async with room.seat_lock:
                if not socket_current(ws,ident,room,role,room.sockets):return
                peer=room.sockets.get(other)
                present=socket_current(peer,ident,room,other,room.sockets)
                with suppress(Exception):await ws.send_json({"action":"relay-ready","peer":present,"role":role})
                if present:
                    with suppress(Exception):await asyncio.wait_for(peer.send_json({"action":"relay-peer","present":True}),.2)
            quota=70.0;last=time.monotonic()
            while socket_current(ws,ident,room,role,room.sockets):
                try: msg=await asyncio.wait_for(ws.receive(),timeout=min(20,max(.01,room.expires-time.monotonic())))
                except asyncio.TimeoutError: break
                if msg["type"]=="websocket.disconnect" or not socket_current(ws,ident,room,role,room.sockets):break
                data=msg.get("bytes")
                if data is None:
                    if msg.get("text")=="ping":
                        async with room.seat_lock:
                            if socket_current(ws,ident,room,role,room.sockets):await ws.send_json({"action":"pong"})
                        continue
                    break
                if len(data)!=FRAME: break
                now=time.monotonic();quota=min(70.0,quota+(now-last)*55);last=now
                if quota<1: continue
                quota-=1
                async with room.seat_lock:
                    if not socket_current(ws,ident,room,role,room.sockets):break
                    peer=room.sockets.get(other)
                    if socket_current(peer,ident,room,other,room.sockets):
                        with suppress(Exception):await asyncio.wait_for(peer.send_bytes(data),.12)
        except (WebSocketDisconnect,RuntimeError): pass
        finally:
            async with room.seat_lock:
                if room.sockets.get(role) is ws:
                    del room.sockets[role]
                    await notify_absent(ident,room,role,room.sockets,"relay-peer",.2)
            with suppress(Exception): await ws.close(1000)

    # Private session signaling and ephemeral text chat. Audio packets never transit this route and cannot
    # enter the PCM guide/take store. RTC ICE configuration is client-local.
    @app.websocket(P + "/rtc")
    async def rtc(ws: WebSocket):
        ctx=resolve(ws.cookies.get(COOKIE))
        direct=os.environ.get("DUB_ROOM_WEBRTC_PILOT")=="1"
        if (not (direct or os.environ.get("DUB_ROOM_MEDIA_PILOT")=="1") or not enabled()
                or ws.headers.get("origin")!=origin() or not ctx):
            await ws.close(1008);return
        room_id,room,role=ctx
        other="artist" if role=="engineer" else "engineer"
        if role in room.signaling:
            await ws.close(1008);return
        room.signaling[role]=ws
        await ws.accept()
        async def send(peer,value):
            async with room.seat_lock:
                if not socket_current(ws,room_id,room,role,room.signaling):return False
                target_role=role if peer is ws else other
                if not socket_current(peer,room_id,room,target_role,room.signaling):return False
                try:
                    await asyncio.wait_for(peer.send_json(value),.4);return True
                except Exception:return False
        peer=room.signaling.get(other)
        await send(ws,{"action":"ready","role":role,"peer":bool(peer)})
        await send(peer,{"action":"peer","present":True})
        tokens=60.;last=time.monotonic()
        try:
            while socket_current(ws,room_id,room,role,room.signaling):
                try: message=await asyncio.wait_for(ws.receive(),timeout=min(25,max(.01,room.expires-time.monotonic())))
                except asyncio.TimeoutError:break
                if message["type"]=="websocket.disconnect" or not socket_current(ws,room_id,room,role,room.signaling):break
                raw=message.get("text")
                if not isinstance(raw,str) or len(raw)>65536:break
                now=time.monotonic();tokens=min(60.,tokens+(now-last)*12);last=now
                if tokens<1:break
                tokens-=1
                try: v=json_codec.loads(raw)
                except (ValueError,TypeError):break
                if not isinstance(v,dict):break
                action=v.get("action")
                if action=="ping":
                    await send(ws,{"action":"pong"});continue
                if action=="chat":
                    ident,text=v.get("id"),v.get("text")
                    if (set(v)!={"action","id","text"} or not isinstance(ident,str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}",ident)
                            or not isinstance(text,str) or not 1<=len(text.strip())<=500): break
                    delivered=await send(room.signaling.get(other),{"action":"chat","id":ident,"role":role,"text":text.strip()})
                    await send(ws,{"action":"chat_ack","id":ident,"sent":delivered})
                    continue
                if action in ("offer","answer"):
                    if not direct or (role=="engineer")!=(action=="offer") or set(v)!={"action","sdp"} or not isinstance(v.get("sdp"),str) or len(v["sdp"])>60000:break
                elif action=="ice":
                    if not direct:break
                    if set(v)!={"action","candidate"}:break
                    candidate=v.get("candidate")
                    if not isinstance(candidate,dict) or set(candidate)-{"candidate","sdpMid","sdpMLineIndex","usernameFragment"} or not isinstance(candidate.get("candidate"),str) or len(candidate["candidate"])>4096:break
                    if any(x is not None and not isinstance(x,(str,int)) for x in candidate.values()):break
                else:break
                await send(room.signaling.get(other),v)
        except (WebSocketDisconnect,RuntimeError):pass
        finally:
            async with room.seat_lock:
                if room.signaling.get(role) is ws:
                    del room.signaling[role]
                    await notify_absent(room_id,room,role,room.signaling,"peer",.4)
            with suppress(Exception): await ws.close(1000)
