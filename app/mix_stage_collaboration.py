"""Bounded, two-seat collaboration metadata; no files or device commands."""
from typing import Literal
from dataclasses import dataclass, field
from pydantic import BaseModel, Field, ConfigDict
from fastapi import HTTPException, Request
import time

PRESENCE_TTL = 8.0

class MixStrip(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{24}$")
    gain: float = Field(ge=0, le=1.5)
    pan: float = Field(ge=-1, le=1)
    mute: bool
    solo: bool

class CollaborationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    client: str = Field(pattern=r"^[A-Za-z0-9_-]{24}$")
    action: Literal["presence", "request", "grant", "revoke", "transport", "mix", "leave"] = "presence"
    guide: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{24}$")
    cursor: float | None = Field(default=None, ge=0, le=86400)
    position: float | None = Field(default=None, ge=0, le=86400)
    running: bool | None = None
    revision: int | None = Field(default=None, ge=0)
    strip: MixStrip | None = None

@dataclass
class Collaboration:
    peers: dict = field(default_factory=dict)
    controller: str = "artist"
    requested: bool = False
    revision: int = 0
    sequence: int = 0
    transport: dict | None = None
    mixer: dict = field(default_factory=dict)
    mix_sequence: int = 0

    def reset_control(self):
        self.controller = "artist"
        self.requested = False
        self.revision += 1
        self.transport = None

    def expire(self, now):
        expired = [r for r,p in self.peers.items() if now-p["seen"] >= PRESENCE_TTL]
        for r in expired: self.peers.pop(r)
        if expired and (self.controller == "engineer" or self.requested):
            self.reset_control()

    def update(self, role, update, guide, shared_ids=()):
        now = time.monotonic()
        self.expire(now)
        peer=self.peers.get(role)
        # A second same-cookie tab cannot impersonate the active editor.
        if peer and peer["client"] != update.client:
            raise HTTPException(409,"This room seat is already active in another tab. Close it or wait for it to disconnect.")
        if update.action == "leave":
            self.peers.pop(role,None)
            if self.controller=="engineer" or self.requested:self.reset_control()
            return {"left":True}
        ready=bool(guide and update.guide==guide)
        self.peers[role]={"client":update.client,"seen":now,"guide":guide if ready else None,
                          "cursor":update.cursor if ready else None}
        other="artist" if role=="engineer" else "engineer"
        partner=self.peers.get(other)
        paired=bool(partner and ready and partner["guide"]==guide)
        if not paired and (self.controller=="engineer" or self.requested):
            self.reset_control()
        if update.action != "presence":
            if update.revision!=self.revision:
                raise HTTPException(409,"Shared control changed. Refresh the room state.")
            if update.action == "request":
                if role!="engineer" or not paired:raise HTTPException(403,"Both room seats need the same shared beat.")
                if self.controller!="engineer":self.requested=True
            elif update.action == "grant":
                if role!="artist" or not paired or not self.requested:raise HTTPException(403,"Only the artist can approve an active request.")
                self.controller="engineer";self.requested=False;self.revision+=1;self.transport=None
            elif update.action == "revoke":
                self.reset_control()
            elif update.action == "transport":
                if not paired or role!=self.controller or update.position is None or update.running is None:
                    raise HTTPException(403,"Only the current shared controller can publish transport commands.")
                self.sequence+=1
                self.transport={"sequence":self.sequence,"revision":self.revision,"by":role,"guide":guide,
                                "position":update.position,"running":update.running,"at":now}
            elif update.action == "mix":
                if not paired or role!=self.controller or not update.strip or update.strip.id not in shared_ids:
                    raise HTTPException(403,"Only the current controller can mix verified room clips.")
                if len(self.mixer)>=64 and update.strip.id not in self.mixer:
                    raise HTTPException(429,"Shared mixer state limit reached.")
                self.mix_sequence+=1
                self.mixer[update.strip.id]={**update.strip.model_dump(),"sequence":self.mix_sequence,"by":role}
        transport=None
        if self.transport and paired and self.transport["guide"]==guide:
            transport={k:v for k,v in self.transport.items() if k!="at"}
            transport["ageMs"]=max(0,round((now-self.transport["at"])*1000))
        return {"role":role,"guide":guide,"ready":ready,"paired":paired,"controller":self.controller,
                "requested":self.requested,"revision":self.revision,"leaseMs":round(PRESENCE_TTL*1000),
                "participants":[{"role":r,"label":r.title(),"ready":bool(guide and v["guide"]==guide),
                                 "cursor":v["cursor"] if guide and v["guide"]==guide else None}
                                for r,v in self.peers.items()],
                "transport":transport,"mix":[v for k,v in self.mixer.items() if paired and k in shared_ids]}
