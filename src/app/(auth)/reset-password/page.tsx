import { NewPasswordForm } from "@/components/auth-form";
import { me } from "@/lib/data";

export const metadata = { title: "New password" };
export default async function Reset() {
  const partner = await me();
  return (
    <>
      <h1 className="text-3xl">Choose a new password</h1>
      <p className="mt-2 text-soft">For {partner.full_name}.</p>
      <NewPasswordForm />
    </>
  );
}
