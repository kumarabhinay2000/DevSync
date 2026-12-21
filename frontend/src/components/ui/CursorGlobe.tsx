import { useEffect, useRef } from 'react'
import './cursor-globe.css'

const dots = Array.from({ length: 9 }, (_, row) => -72 + row * 18).flatMap((latitude) =>
  Array.from({ length: 19 }, (_, column) => -180 + column * 20).flatMap((longitude) => {
    const lat = latitude * Math.PI / 180
    const lon = longitude * Math.PI / 180
    const depth = Math.cos(lat) * Math.cos(lon)
    if (depth < 0) return []
    return [{ x: 40 + Math.sin(lon) * Math.cos(lat) * 31, y: 40 + Math.sin(lat) * 31, depth }]
  }),
)

export function CursorGlobe() {
  const globe = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = globe.current
    if (!element) return
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let frame = 0
    let rippleTimeout = 0
    let active = false

    const draw = () => {
      currentX += (targetX - currentX) * .27
      currentY += (targetY - currentY) * .27
      element.style.transform = `translate3d(${currentX - 40}px, ${currentY - 40}px, 0)`
      if (Math.abs(targetX - currentX) > .2 || Math.abs(targetY - currentY) > .2) frame = requestAnimationFrame(draw)
      else frame = 0
    }
    const onMove = (event: PointerEvent) => {
      if (!pointer.matches || motion.matches || event.pointerType !== 'mouse') return
      targetX = event.clientX
      targetY = event.clientY
      if (!active) {
        currentX = targetX
        currentY = targetY
        element.style.transform = `translate3d(${currentX - 40}px, ${currentY - 40}px, 0)`
        element.dataset.visible = 'true'
        active = true
      }
      element.dataset.moving = 'true'
      window.clearTimeout(rippleTimeout)
      rippleTimeout = window.setTimeout(() => { element.dataset.moving = 'false' }, 900)
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const hide = () => { element.dataset.visible = 'false'; element.dataset.moving = 'false'; active = false }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('mouseleave', hide)
    window.addEventListener('blur', hide)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseleave', hide)
      window.removeEventListener('blur', hide)
      cancelAnimationFrame(frame)
      window.clearTimeout(rippleTimeout)
    }
  }, [])

  return <div className="cursor-globe" ref={globe} aria-hidden="true"><span className="cursor-globe-ripple" /><span className="cursor-globe-ripple cursor-globe-ripple-late" /><svg viewBox="0 0 80 80">{dots.map((dot, index) => <circle key={index} cx={dot.x} cy={dot.y} r={.7 + dot.depth * .65} opacity={.3 + dot.depth * .65} />)}</svg></div>
}
