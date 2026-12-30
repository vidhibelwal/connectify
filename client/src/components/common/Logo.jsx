export default function Logo({ light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className={`size-9 ${light ? 'rounded-xl ring-1 ring-white/30' : ''}`} />
      <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>Connectify</span>
    </span>
  );
}
