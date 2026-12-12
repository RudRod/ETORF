import Link from 'next/link';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-etorf-neutral-50">
      <header className="w-full py-6 px-4 flex justify-center">
        <Link href="/" className="text-2xl font-bold text-etorf-primary tracking-tight">
          ETORF
        </Link>
      </header>
      <main>{children}</main>
    </div>
  );
}
