import { Bloom } from "@/components/brand";
export default function Loading() {
  return <div role="status" className="flex min-h-[50vh] items-center justify-center gap-3 text-soft"><Bloom className="size-8 text-faint motion-safe:animate-[spin_4s_linear_infinite]" />Loading</div>;
}
