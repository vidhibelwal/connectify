const colors = ['bg-indigo-600', 'bg-teal-700', 'bg-rose-600', 'bg-amber-700', 'bg-sky-700', 'bg-violet-600', 'bg-emerald-700'];
const sizes = { sm: 'size-9 text-xs', md: 'size-11 text-sm', lg: 'size-16 text-lg', xl: 'size-24 text-2xl' };

export default function Avatar({ user, size = 'md', showStatus = false, src }) {
  const name = user?.name || '?';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
  const color = colors[[...(user?.username || name)].reduce((n, c) => n + c.charCodeAt(0), 0) % colors.length];
  const image = src ?? user?.avatar;

  return (
    <span className="relative inline-block shrink-0">
      {image ? (
        <img src={image} alt={name} className={`${sizes[size]} rounded-full object-cover`} />
      ) : (
        <span role="img" aria-label={name} className={`${sizes[size]} ${color} grid place-items-center rounded-full font-bold text-white`}>
          {initials}
        </span>
      )}
      {showStatus && (
        <span
          title={user?.isOnline ? 'Online' : 'Offline'}
          className={`absolute right-0 bottom-0 size-3 rounded-full border-2 border-surface ${user?.isOnline ? 'bg-online' : 'bg-muted/50'}`}
        />
      )}
    </span>
  );
}
