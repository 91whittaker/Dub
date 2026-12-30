"""Same-origin, two-seat stock Mix Stage sessions. No recordings are stored here."""
from __future__ import annotations
import asyncio
import os
import re
import secrets
import time
from contextlib import suppress
from dataclasses import dataclass, field
from typing import Any, Callable
from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, ValidationError
from starlette.requests import ClientDisconnect

P = "/mix-stage/api/room"
COOKIE = "__Host-dub-stage"
TTL = 60 * 60
FRAME = 640
MAX_BODY_BYTES = 1024
BODY_TIMEOUT = 5
MAX_ROOMS = 4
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
class Room:
    engineer: str
    artist: str
    code: str
    expires: float
    creator: str
    sessions: dict[str, str] = field(default_factory=dict)
    sockets: dict[str, Any] = field(default_factory=dict)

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
    def set_seat(response, ident, credential):
        response.set_cookie(COOKIE,ident+"."+credential,secure=True,httponly=True,samesite="strict",path="/",max_age=TTL)

    @app.get(P + "/state", include_in_schema=False)
    async def state(req: Request):
        ctx=resolve(req.cookies.get(COOKIE))
        payload = {"available":enabled(),"role":ctx[2] if ctx else None}
        if ctx and ctx[2] == "engineer":
            payload["artistJoined"] = "artist" in ctx[1].sessions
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
        auth=secrets.token_urlsafe(32);r.sessions["artist"]=auth
        out=json({"role":"artist"});set_seat(out,id,auth);return out

    @app.websocket(P + "/voice")
    async def voice(ws: WebSocket):
        ctx=resolve(ws.cookies.get(COOKIE))
        if ws.headers.get("origin")!=origin() or not ctx:
            await ws.close(1008);return
        _,room,role=ctx
        other="artist" if role=="engineer" else "engineer"
        if role in room.sockets:
            await ws.close(1008);return
        room.sockets[role]=ws
        try:
            await ws.accept()
            peer=room.sockets.get(other)
            with suppress(Exception): await ws.send_json({"action":"relay-ready","peer":peer is not None,"role":role})
            if peer:
                with suppress(Exception): await asyncio.wait_for(peer.send_json({"action":"relay-peer","present":True}),.2)
            quota=70.0;last=time.monotonic()
            while room.expires>time.monotonic():
                try: msg=await asyncio.wait_for(ws.receive(),timeout=min(20,max(.01,room.expires-time.monotonic())))
                except asyncio.TimeoutError: break
                if msg["type"]=="websocket.disconnect": break
                data=msg.get("bytes")
                if data is None:
                    if msg.get("text")=="ping": await ws.send_json({"action":"pong"});continue
                    break
                if len(data)!=FRAME: break
                now=time.monotonic();quota=min(70.0,quota+(now-last)*55);last=now
                if quota<1: continue
                quota-=1
                peer=room.sockets.get(other)
                if peer:
                    with suppress(Exception): await asyncio.wait_for(peer.send_bytes(data),.12)
        except (WebSocketDisconnect,RuntimeError): pass
        finally:
            if room.sockets.get(role) is ws: del room.sockets[role]
            peer=room.sockets.get(other)
            if peer:
                with suppress(Exception): await asyncio.wait_for(peer.send_json({"action":"relay-peer","present":False}),.2)
            with suppress(Exception): await ws.close(1000)
