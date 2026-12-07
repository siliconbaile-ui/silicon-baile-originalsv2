export default function IdleTimeline() {
  return <span className="sb-idle-timeline" aria-hidden="true">
    <span className="sb-meter-caption"><span>Sin audio</span><span>--:--</span></span>
    <span className="sb-meter-slot" /><span className="sb-meter-scale" />
  </span>;
}