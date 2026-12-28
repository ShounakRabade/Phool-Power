import Link from "next/link";
import { ResetRequestForm } from "@/components/auth-form";

export const metadata = { title: "Forgot password" };
export default function Forgot() {
  return (
    <>
      <h1 className="text-3xl">Reset your password</h1>
      <p className="mt-2 text-soft">Enter your email and we will send a link to choose a new one.</p>
      <ResetRequestForm />
      <p className="mt-4"><Link href="/login" className="font-semibold text-rani underline decoration-rani/30 underline-offset-4">Back to sign in</Link></p>
    </>
  );
}
