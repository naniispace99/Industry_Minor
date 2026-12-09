import Link from "next/link";
import { PayPingLogo } from "@/components/layout/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="mb-8">
        <PayPingLogo href="/" />
      </div>
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        {children}
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        By continuing, you agree to PayPing&apos;s{" "}
        <Link href="/terms" className="underline hover:text-slate-700">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline hover:text-slate-700">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
