export default function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand-ink">
        <Icon className="size-7" />
      </span>
      <h2 className="font-bold">{title}</h2>
      {children && <div className="mt-1 max-w-xs text-sm text-muted">{children}</div>}
    </div>
  );
}
