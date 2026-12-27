(async () => {
  const out = {}, pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
  const log = []; for (const e of ['icecandidate', 'icegatheringstatechange', 'signalingstatechange', 'negotiationneeded', 'iceconnectionstatechange', 'connectionstatechange', 'icecandidateerror']) pc.addEventListener(e, x => log.push(e + ':' + (e === 'icecandidate' ? (x.candidate ? x.candidate.candidate.replace(/\S+\.local/, 'HOST.local') : 'null') : pc.iceGatheringState + '/' + pc.signalingState)))
  out.initial = [pc.signalingState, pc.iceGatheringState, pc.iceConnectionState, pc.connectionState, pc.localDescription, pc.canTrickleIceCandidates, pc.sctp]
  const dc = pc.createDataChannel(''); out.dc = [dc.label, dc.ordered, dc.maxRetransmits, dc.maxPacketLifeTime, dc.protocol, dc.negotiated, dc.id, dc.readyState, dc.bufferedAmount, dc.bufferedAmountLowThreshold, dc.binaryType]
  const offer = await pc.createOffer({ offerToReceiveAudio: 1, offerToReceiveVideo: 1 }); out.offer = offer.sdp; out.offerKind = Object.prototype.toString.call(offer) + JSON.stringify(Object.keys(offer))
  await pc.setLocalDescription(offer); await new Promise(r => setTimeout(r, 1500)); out.log = log; out.after = [pc.signalingState, pc.iceGatheringState, pc.iceConnectionState, pc.connectionState, pc.localDescription.type]; out.local = pc.localDescription.sdp.split('\r\n').filter(l => /candidate|^c=|^o=|^m=/.test(l))
  out.config = pc.getConfiguration(); out.stats = [...(await pc.getStats()).values()].map(s => s.type)
  out.trans = pc.getTransceivers().map(t => [t.mid, t.direction, t.currentDirection, t.stopped, t.receiver.track.kind])
  pc.close(); out.closed = [pc.signalingState, pc.iceGatheringState, pc.iceConnectionState, pc.connectionState]
  const p2 = new RTCPeerConnection(); out.empty = (await p2.createOffer()).sdp; const e = async f => { try { return await f() } catch (x) { return x.name + ': ' + x.message } }
  p2.createDataChannel('a'); out.data = (await p2.createOffer()).sdp
  out.errs = [await e(() => new RTCPeerConnection({ iceServers: [{ urls: 'x' }] })), await e(() => pc.createDataChannel('x')), await e(() => pc.createOffer()), await e(() => p2.setRemoteDescription({ type: 'offer', sdp: 'x' })), await e(() => new RTCIceCandidate()), await e(() => p2.createAnswer())]
  out.caps = { as: RTCRtpSender.getCapabilities('audio'), vr: RTCRtpReceiver.getCapabilities('video') }
  out.cert = await RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' }).then(c => [Object.prototype.toString.call(c), c.expires > 0])
  out.protos = Object.fromEntries(['RTCPeerConnection', 'RTCDataChannel', 'RTCSessionDescription', 'RTCIceCandidate', 'RTCPeerConnectionIceEvent', 'RTCDataChannelEvent', 'RTCRtpSender', 'RTCRtpReceiver', 'RTCRtpTransceiver', 'RTCStatsReport', 'RTCCertificate', 'RTCDtlsTransport', 'RTCIceTransport', 'RTCSctpTransport', 'RTCTrackEvent', 'RTCDTMFSender', 'RTCError', 'RTCErrorEvent'].map(n => [n, typeof window[n] === 'function' ? Object.getOwnPropertyNames(window[n].prototype).join() : null]))
  out.rtcGlobals = Object.getOwnPropertyNames(window).filter(k => /RTC/.test(k)); return out
})()
