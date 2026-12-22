export const metadata = { title: "Offline" };
export default function Offline() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div><h1 className="text-3xl">You&apos;re offline</h1><p className="mt-2 max-w-sm text-soft">Any timers you started are still counting. Reconnect to see your pantry and recipes.</p>{/* A full page load, so the service worker retries the network. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-leaf px-6 font-semibold text-white">Try again</a></div>
    </div>
  );
}
