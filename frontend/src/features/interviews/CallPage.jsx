import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import { Maximize, Mic, MicOff, Minimize, MonitorOff, MonitorUp, PhoneOff, Video, VideoOff } from 'lucide-react'
import { interviews } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { useT } from '../../i18n/I18nProvider'

const POLL_MS = 700

/**
 * Browser-to-browser interview call (WebRTC).
 * The two browsers exchange offer / answer / ICE messages through the backend
 * (InterviewSignal rows, polled), then media flows peer-to-peer.
 * The recruiter is always the "caller" (creates the offer); the candidate answers.
 */
export default function CallPage() {
  const { id } = useParams()
  const t = useT()
  const navigate = useNavigate()
  const callRoot = useRef(null)
  const localVideo = useRef(null)
  const remoteVideo = useRef(null)
  const remoteAudio = useRef(null)
  const st = useRef({ pc: null, stream: null, screenStream: null, after: 0, epoch: 0, role: null, ice: [], pendingRemote: [], pendingLocal: [], canSendIce: false, stopped: false, lastOfferAt: 0 })
  const [info, setInfo] = useState(null)
  const [phase, setPhase] = useState('starting') // starting | waiting | connecting | connected | ended | error
  const [error, setError] = useState('')
  const [controlError, setControlError] = useState('')
  const [muted, setMuted] = useState(false)
  const [camOff, setCamOff] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [seconds, setSeconds] = useState(0)

  const send = useCallback((kind, payload = {}) => interviews.signal(id, kind, payload).catch(() => {}), [id])

  const closePc = () => {
    const s = st.current
    if (s.pc) { s.pc.ontrack = null; s.pc.onicecandidate = null; s.pc.onconnectionstatechange = null; s.pc.close() }
    s.pc = null; s.pendingRemote = []; s.pendingLocal = []; s.canSendIce = false
    if (remoteVideo.current) remoteVideo.current.srcObject = null
    if (remoteAudio.current) remoteAudio.current.srcObject = null
  }

  const newPc = (epoch) => {
    closePc()
    const s = st.current
    s.epoch = epoch
    const pc = new RTCPeerConnection({ iceServers: s.ice })
    s.stream.getTracks().forEach((tr) => pc.addTrack(tr, s.stream))
    pc.onicecandidate = (e) => {
      if (!e.candidate) return
      const c = { epoch, candidate: e.candidate.toJSON() }
      if (s.canSendIce) send('ice', c); else s.pendingLocal.push(c)
    }
    pc.ontrack = (e) => {
      const [stream] = e.streams
      if (remoteVideo.current) remoteVideo.current.srcObject = stream
      if (remoteAudio.current) remoteAudio.current.srcObject = stream
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setPhase('connected')
      if (['failed', 'disconnected'].includes(pc.connectionState) && st.current.pc === pc) setPhase('connecting')
    }
    s.pc = pc
    return pc
  }

  const flushLocalIce = () => {
    const s = st.current
    s.canSendIce = true
    s.pendingLocal.splice(0).forEach((c) => send('ice', c))
  }
  const flushRemoteIce = async () => {
    const s = st.current
    for (const c of s.pendingRemote.splice(0)) { try { await s.pc.addIceCandidate(c) } catch { /* stale candidate */ } }
  }

  const stopScreenShare = useCallback(async () => {
    const s = st.current
    const screenStream = s.screenStream
    if (!screenStream) return
    s.screenStream = null
    const cameraTrack = s.stream?.getVideoTracks()[0]
    try {
      const sender = s.pc?.getSenders().find((item) => item.track?.kind === 'video')
      if (sender && cameraTrack) await sender.replaceTrack(cameraTrack)
      if (localVideo.current) localVideo.current.srcObject = s.stream
    } catch {
      setControlError(t('call.shareFailed'))
    } finally {
      screenStream.getTracks().forEach((track) => {
        track.onended = null
        track.stop()
      })
      setSharing(false)
    }
  }, [t])

  const handle = useCallback(async (sig) => {
    const s = st.current
    const p = sig.payload || {}
    if (sig.kind === 'hello') {
      if (s.role === 'caller') {
        const epoch = Date.now()
        const pc = newPc(epoch)
        setPhase('connecting')
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        await send('offer', { epoch, sdp: offer.sdp })
        flushLocalIce()
      } else if (!s.pc || (s.pc.connectionState !== 'connected' && Date.now() - s.lastOfferAt > 5000)) {
        send('hello')
      }
    } else if (sig.kind === 'offer' && s.role === 'callee') {
      s.lastOfferAt = Date.now()
      const pc = newPc(p.epoch)
      setPhase('connecting')
      await pc.setRemoteDescription({ type: 'offer', sdp: p.sdp })
      await flushRemoteIce()
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      await send('answer', { epoch: p.epoch, sdp: answer.sdp })
      flushLocalIce()
    } else if (sig.kind === 'answer' && s.role === 'caller') {
      if (!s.pc || p.epoch !== s.epoch || s.pc.signalingState !== 'have-local-offer') return
      await s.pc.setRemoteDescription({ type: 'answer', sdp: p.sdp })
      await flushRemoteIce()
    } else if (sig.kind === 'ice') {
      if (!s.pc || p.epoch !== s.epoch) return
      if (s.pc.remoteDescription) { try { await s.pc.addIceCandidate(p.candidate) } catch { /* ignore */ } }
      else s.pendingRemote.push(p.candidate)
    } else if (sig.kind === 'bye') {
      closePc()
      setPhase('waiting')
    }
  }, [send]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === callRoot.current)
    document.addEventListener('fullscreenchange', updateFullscreen)
    return () => document.removeEventListener('fullscreenchange', updateFullscreen)
  }, [])

  // Join: get the call details, the camera/microphone, then announce ourselves.
  useEffect(() => {
    const s = st.current
    s.stopped = false
    let timer
    ;(async () => {
      try {
        const j = await interviews.join(id)
        s.role = j.role; s.after = j.last_signal_id || 0; s.ice = j.ice_servers || []
        setInfo(j)
        s.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: j.mode === 'VIDEO' })
        if (s.stopped) { s.stream.getTracks().forEach((tr) => tr.stop()); return }
        if (localVideo.current) localVideo.current.srcObject = s.stream
        setPhase('waiting')
        await send('hello')
        const poll = async () => {
          if (s.stopped) return
          try {
            const res = await interviews.signals(id, s.after)
            for (const sig of res.results || res) { s.after = Math.max(s.after, sig.id); await handle(sig) }
          } catch { /* network blip: try again next tick */ }
          timer = setTimeout(poll, POLL_MS)
        }
        poll()
      } catch (e) {
        setPhase('error')
        setError(e?.name === 'NotAllowedError' ? t('call.permissionDenied') : e?.name === 'NotFoundError' ? t('call.noDevice') : parseError(e).message)
      }
    })()
    const onLeave = () => { send("bye") }
    window.addEventListener('pagehide', onLeave)
    return () => {
      s.stopped = true
      clearTimeout(timer)
      window.removeEventListener('pagehide', onLeave)
      closePc()
      s.screenStream?.getTracks().forEach((track) => {
        track.onended = null
        track.stop()
      })
      s.screenStream = null
      s.stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'connected') return undefined
    const iv = setInterval(() => setSeconds((n) => n + 1), 1000)
    return () => clearInterval(iv)
  }, [phase])

  const toggleMic = () => { st.current.stream?.getAudioTracks().forEach((tr) => { tr.enabled = muted }); setMuted(!muted) }
  const toggleCam = () => { st.current.stream?.getVideoTracks().forEach((tr) => { tr.enabled = camOff }); setCamOff(!camOff) }
  const toggleScreenShare = async () => {
    setControlError('')
    if (st.current.screenStream) {
      await stopScreenShare()
      return
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setControlError(t('call.shareFailed'))
      return
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      const track = screenStream.getVideoTracks()[0]
      const sender = st.current.pc?.getSenders().find((item) => item.track?.kind === 'video')
      if (!track || !sender) {
        screenStream.getTracks().forEach((item) => item.stop())
        setControlError(t('call.shareFailed'))
        return
      }
      await sender.replaceTrack(track)
      st.current.screenStream = screenStream
      if (localVideo.current) localVideo.current.srcObject = screenStream
      track.onended = () => { stopScreenShare() }
      setSharing(true)
    } catch {
      setControlError(t('call.shareFailed'))
    }
  }
  const toggleFullscreen = async () => {
    setControlError('')
    try {
      if (document.fullscreenElement === callRoot.current) await document.exitFullscreen()
      else if (callRoot.current?.requestFullscreen) await callRoot.current.requestFullscreen()
      else setControlError(t('call.fullscreenFailed'))
    } catch {
      setControlError(t('call.fullscreenFailed'))
    }
  }
  const hangUp = async () => {
    await send('bye')
    st.current.stopped = true
    st.current.screenStream?.getTracks().forEach((track) => {
      track.onended = null
      track.stop()
    })
    st.current.screenStream = null
    closePc()
    st.current.stream?.getTracks().forEach((tr) => tr.stop())
    navigate(`/interviews/${id}`)
  }

  const isVideo = info?.mode === 'VIDEO'
  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const statusText = { starting: t('call.starting'), waiting: t('call.waiting', { name: info?.other_name || '' }), connecting: t('call.connecting'), connected: mmss }[phase]

  if (phase === 'error') {
    return (
      <div className="grid min-h-dvh place-items-center bg-navy p-6 text-white">
        <div className="max-w-sm text-center">
          <p className="h3 text-white">{t('call.cannotStart')}</p>
          <p className="mt-2 text-white/80">{error}</p>
          <Button className="mt-6" variant="secondary" to={`/interviews/${id}`}>{t('call.back')}</Button>
        </div>
      </div>
    )
  }

  return (
    <div ref={callRoot} className="relative flex min-h-dvh flex-col bg-navy text-white">
      <header className="flex items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <div className="min-w-0">
          <p className="truncate font-semibold">{info?.vacancy_title || t('interview.title')}</p>
          <p className="text-[13px] text-white/70" aria-live="polite">{statusText}</p>
        </div>
        <span className={clsx('flex items-center gap-2 rounded-full px-3 py-1 text-[13px]', phase === 'connected' ? 'bg-green/20 text-white' : 'bg-white/10 text-white/80')}>
          <span className={clsx('h-2 w-2 rounded-full', phase === 'connected' ? 'bg-green' : 'bg-amber')} aria-hidden="true" />
          {phase === 'connected' ? t('call.live') : t('call.notConnected')}
        </span>
      </header>

      <main className="relative flex flex-1 items-center justify-center p-3 lg:p-6">
        {isVideo ? (
          <>
            <video ref={remoteVideo} autoPlay playsInline className={clsx('h-full max-h-[78dvh] w-full rounded-card bg-black/40 object-cover', phase !== 'connected' && 'opacity-0')} />
            {phase !== 'connected' && <Waiting name={info?.other_name} phase={phase} />}
            <video ref={localVideo} autoPlay playsInline muted className={clsx('absolute bottom-6 right-6 h-36 w-24 rounded-card-sm border-2 border-white/30 bg-black object-cover shadow-lg sm:h-40 sm:w-56', camOff && 'opacity-30')} style={{ transform: 'scaleX(-1)' }} />
          </>
        ) : (
          <>
            <audio ref={remoteAudio} autoPlay />
            <div className="flex flex-col items-center gap-4 text-center">
              <div className={clsx('rounded-full p-2', phase === 'connected' && 'ring-4 ring-teal/60')}><Avatar name={info?.other_name || '?'} size={120} /></div>
              <p className="h2 text-white">{info?.other_name}</p>
              {phase !== 'connected' && <p className="flex items-center gap-2 text-white/80">{phase !== 'waiting' && <Spinner className="h-4 w-4" />}{statusText}</p>}
            </div>
          </>
        )}
      </main>

      {controlError && <p role="status" className="px-4 pb-2 text-center text-[13px] text-amber-100">{controlError}</p>}
      <footer className="flex flex-wrap items-center justify-center gap-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
        <CallButton label={muted ? t('call.unmute') : t('call.mute')} onClick={toggleMic} active={muted} icon={muted ? MicOff : Mic} />
        {isVideo && <CallButton label={camOff ? t('call.cameraOn') : t('call.cameraOff')} onClick={toggleCam} active={camOff} icon={camOff ? VideoOff : Video} />}
        {isVideo && <CallButton label={sharing ? t('call.stopShare') : t('call.shareScreen')} onClick={toggleScreenShare} active={sharing} disabled={phase !== 'connected'} icon={sharing ? MonitorOff : MonitorUp} />}
        <CallButton label={isFullscreen ? t('call.exitFullscreen') : t('call.fullscreen')} onClick={toggleFullscreen} icon={isFullscreen ? Minimize : Maximize} />
        <button type="button" onClick={hangUp} className="grid h-14 w-14 place-items-center rounded-full bg-red text-white hover:bg-red-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" aria-label={t('call.leave')}>
          <PhoneOff className="h-6 w-6" aria-hidden="true" />
        </button>
      </footer>
    </div>
  )
}

function Waiting({ name, phase }) {
  const t = useT()
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center">
      <Avatar name={name || '?'} size={96} />
      <p className="flex items-center gap-2 text-white/85">{phase !== 'waiting' && <Spinner className="h-4 w-4" />}{phase === 'waiting' ? t('call.waiting', { name: name || '' }) : t('call.connecting')}</p>
      <p className="max-w-xs text-[13px] text-white/60">{t('call.waitingHint')}</p>
    </div>
  )
}

function CallButton({ label, onClick, active, disabled = false, icon: Icon }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={active} title={label} disabled={disabled}
      className={clsx('grid h-12 w-12 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50', active ? 'bg-white text-navy' : 'bg-white/15 text-white hover:bg-white/25')}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}
