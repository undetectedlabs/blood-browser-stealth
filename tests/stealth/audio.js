(async () => {
  const c = new OfflineAudioContext(1, 5000, 44100), an = c.createAnalyser(), o = c.createOscillator(), k = c.createDynamicsCompressor()
  o.type = 'triangle'; o.frequency.value = 10000; k.threshold.value = -50; k.knee.value = 40; k.attack.value = 0
  o.connect(k); k.connect(an); k.connect(c.destination); o.start(0)
  const b = await c.startRendering(), f = new Float32Array(an.frequencyBinCount), t = new Float32Array(an.fftSize); an.getFloatFrequencyData(f); an.getFloatTimeDomainData(t)
  const sum = a => [...a].reduce((s, x) => s + Math.abs(x), 0), d = b.getChannelData(0)
  const out = { reduction: k.reduction, freq: sum(f), time: sum(t), tail: sum(d.slice(4500)), head: [...d.slice(300, 304)] }
  const run = async (n, ch, make) => { const x = new OfflineAudioContext(ch, n, 44100); make(x); const r = await x.startRendering(); return Array.from({ length: ch }, (_, i) => +sum(r.getChannelData(i)).toFixed(3)) }
  const osc = (x, type, hz) => { const o = x.createOscillator(); o.type = type; o.frequency.value = hz; o.start(); return o }
  for (const [type, hz] of [['sine', 440], ['square', 440], ['sawtooth', 1000], ['triangle', 100]]) out[type + hz] = await run(4000, 1, x => osc(x, type, hz).connect(x.destination))
  for (const type of ['lowpass', 'highpass', 'bandpass', 'lowshelf', 'highshelf', 'peaking', 'notch', 'allpass']) out[type] = await run(3000, 1, x => { const q = x.createBiquadFilter(); q.type = type; q.gain.value = 6; q.frequency.value = 900; osc(x, 'sawtooth', 500).connect(q).connect(x.destination) })
  out.ramp = await run(4410, 1, x => { const g = x.createGain(); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, .05); g.gain.setTargetAtTime(0, .06, .01); osc(x, 'sine', 300).connect(g).connect(x.destination) })
  out.exp = await run(4410, 1, x => { const k = x.createConstantSource(); k.offset.setValueAtTime(1, 0); k.offset.exponentialRampToValueAtTime(.01, .1); k.start(); k.connect(x.destination) })
  out.pan = await run(2000, 2, x => { const p = x.createStereoPanner(); p.pan.value = .3; osc(x, 'sine', 300).connect(p).connect(x.destination) })
  out.panner = await run(2000, 2, x => { const p = x.createPanner(); p.positionX.value = 2; p.positionZ.value = 1; osc(x, 'sine', 300).connect(p).connect(x.destination) })
  out.delay = await run(2000, 1, x => { const p = x.createDelay(); p.delayTime.value = .01; osc(x, 'sine', 300).connect(p).connect(x.destination) })
  out.shaper = await run(2000, 1, x => { const p = x.createWaveShaper(); p.curve = new Float32Array([-1, 0, .2]); osc(x, 'sine', 300).connect(p).connect(x.destination) })
  out.fm = await run(3000, 1, x => { const m = osc(x, 'sine', 20), g = x.createGain(); g.gain.value = 50; const o = osc(x, 'sine', 400); m.connect(g).connect(o.frequency); o.connect(x.destination) })
  out.conv = await run(1500, 1, x => { const v = x.createConvolver(), b = x.createBuffer(1, 50, 44100); b.getChannelData(0).fill(.5); v.buffer = b; osc(x, 'sine', 300).connect(v).connect(x.destination) })
  out.loop = await run(1000, 1, x => { const s = x.createBufferSource(), b = x.createBuffer(1, 10, 22050); b.getChannelData(0).set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); s.buffer = b; s.loop = true; s.start(); s.connect(x.destination) })
  const p = n => [n.value, n.defaultValue, n.minValue, n.maxValue, n.automationRate], q = c.createBiquadFilter(), s = c.createBufferSource()
  out.params = [p(o.frequency), p(o.detune), p(q.frequency), p(q.gain), p(q.Q), p(k.attack), p(k.ratio), p(c.createGain().gain), p(s.playbackRate), p(c.listener.forwardZ), p(c.createDelay(2).delayTime)]
  const A = new AudioContext(); out.live = [A.state, A.sampleRate, A.baseLatency, A.outputLatency, A.currentTime, A.destination.maxChannelCount, A.destination.channelCount, A.destination.channelCountMode, typeof webkitAudioContext, typeof webkitOfflineAudioContext]
  out.nodes = ['Analyser', 'BiquadFilter', 'Convolver', 'Delay', 'DynamicsCompressor', 'Gain', 'Panner', 'StereoPanner', 'WaveShaper', 'ChannelMerger', 'ChannelSplitter', 'Oscillator', 'ScriptProcessor'].map(n => { const x = c['create' + n](); return [n, x.channelCount, x.channelCountMode, x.channelInterpretation, x.numberOfInputs, x.numberOfOutputs].join() })
  return out
})()
