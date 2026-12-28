import Link from "next/link";
import { SignInForm } from "@/components/auth-form";

export const metadata = { title: "Sign in" };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; denied?: string; link?: string }> }) {
  const { next, denied, link } = await searchParams;
  return (
    <>
      <h1 className="text-3xl">Sign in</h1>
      <p className="mt-2 text-soft">For the people who run Phool Power.</p>
      {denied && <p role="alert" className="mt-4 rounded-md bg-bad-tint px-4 py-3 text-bad">This account no longer has access. Ask a partner to switch it on.</p>}
      {link && <p role="alert" className="mt-4 rounded-md bg-bad-tint px-4 py-3 text-bad">That link has expired or was opened in a different browser. Ask for a new one.</p>}
      <SignInForm next={next ?? "/"} />
      <p className="mt-4"><Link href="/forgot-password" className="font-semibold text-rani underline decoration-rani/30 underline-offset-4">Forgot password</Link></p>
    </>
  );
}
