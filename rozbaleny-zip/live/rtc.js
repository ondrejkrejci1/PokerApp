"use strict";

const pairingKey = location.hash.slice(1);
async function request(path, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "X-Key": pairingKey }, body, signal: controller.signal, cache: "no-store"
    });
    if (!response.ok) throw Error("Spojení se nezdařilo.");
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

// Exchange complete descriptions so the PC and the phone need no external signaling service.
async function publishDescription(peer, description, id) {
  await peer.setLocalDescription(description);
  const deadline = Date.now() + 4500;
  while (peer.iceGatheringState !== "complete" && Date.now() < deadline) {
    if (peer.signalingState === "closed") return;
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  if (peer.signalingState === "closed") return;
  const reply = await request("/signal", JSON.stringify({ id, sdp: peer.localDescription.sdp }));
  if (!reply.ok) throw Error("Párování vypršelo. Obnov spojení na PC.");
}
