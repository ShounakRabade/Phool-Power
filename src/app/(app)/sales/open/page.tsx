import { OpenSales } from "@/components/open-sales";
import { PageHeader } from "@/components/ui";
import { counter, floor, must } from "@/lib/data";
import type { SaleCard } from "@/lib/types";

export const metadata = { title: "To finish" };
export default async function Open() {
  const [till, open] = await Promise.all([counter(), must<{ owed: SaleCard[]; waiting: SaleCard[] }>((await floor()).rpc("open_sales"))]);
  return (
    <>
      <PageHeader title="To finish" />
      <OpenSales till={till} {...open} />
    </>
  );
}
