import Logo from '../components/common/Logo';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="flex min-h-full">
      <section className="hidden w-[44%] flex-col justify-between bg-[#26287a] p-12 text-white lg:flex">
        <Logo light />
        <div>
          <h2 className="max-w-md text-4xl leading-tight font-extrabold tracking-tight">Conversations that bring us closer.</h2>
          <div className="mt-8 max-w-sm space-y-3 text-sm" aria-hidden="true">
            <p className="w-fit rounded-2xl rounded-bl-md bg-white/12 px-4 py-2.5">Are we still on for the demo?</p>
            <p className="ml-auto w-fit rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-[#26287a]">Yes! See you at 6 👋</p>
          </div>
        </div>
        <p className="text-sm text-white/70">Private one-to-one chat with live delivery and read receipts.</p>
      </section>
      <main className="flex min-w-0 flex-1 items-center justify-center p-5">
        <div className="w-full max-w-sm py-6">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1 mb-6 text-sm text-muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
