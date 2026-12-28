import Link from "next/link";
import { SignInForm } from "@/components/auth-form";

export const metadata = { title: "Sign in" };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; denied?: string; link?: string }> }) {
  const { next, denied, link } = await searchParams;
  return (
    <>
      <h1 className="text-3xl">Sign in</h1>
      <p className="mt-2 text-soft">For the two partners of Phool Power.</p>
      {denied && <p role="alert" className="mt-4 rounded-md bg-petal px-4 py-3 text-burgundy">This account is not linked to a partner.</p>}
      {link && <p role="alert" className="mt-4 rounded-md bg-petal px-4 py-3 text-burgundy">That link has expired or was opened in a different browser. Ask for a new one.</p>}
      <SignInForm next={next ?? "/"} />
      <p className="mt-4"><Link href="/forgot-password" className="font-semibold text-green underline decoration-sage underline-offset-4">Forgot password</Link></p>
    </>
  );
}
