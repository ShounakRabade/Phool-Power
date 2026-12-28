import { TripForm, type Buyable } from "@/components/trip-form";
import { accounts, counter, must, partners, shop } from "@/lib/data";
import { itemFields } from "@/lib/item-fields";

export const metadata = { title: "Market trip" };
export default async function NewTrip({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const [q, db, till, accts, owners] = await Promise.all([searchParams, shop(), counter(), accounts(), partners()]);
  const [details, units, bought, suppliers, categories, kinds, trips] = await Promise.all([
    must<{ id: string; shelf_life_days: number | null }[]>(db.from("inventory_items").select("id, shelf_life_days").eq("is_active", true)),
    must<{ item_id: string; unit_name: string; factor: number }[]>(db.from("inventory_item_units").select("item_id, unit_name, factor").order("factor", { ascending: false })),
    must<{ item_id: string; quantity: number; unit_name: string; unit_price: number }[]>(db.from("purchase_items").select("item_id, quantity, unit_name, unit_price, purchase:purchases!inner(purchase_date, entered_at, status)").eq("purchase.status", "active").order("purchase(entered_at)", { ascending: false }).limit(400)),
    must<{ id: string; name: string }[]>(db.from("suppliers").select("id, name").eq("is_active", true).order("name")),
    must<{ id: string; name: string }[]>(db.from("expense_categories").select("id, name").eq("is_active", true)),
    must<{ id: string; name: string; kind: string }[]>(db.from("inventory_categories").select("id, name, kind").order("sort").order("name")),
    must<{ place: string; travel: number }[]>(db.from("trip_overview").select("place, travel").eq("status", "active").order("trip_date", { ascending: false }).limit(20)),
  ]);
  const life = new Map(details.map((d) => [d.id, d.shelf_life_days]));
  const items: Buyable[] = till.items.filter((i) => life.has(i.id)).map((i) => ({ ...i, shelf_life: life.get(i.id)!, units: units.filter((u) => u.item_id === i.id), last: bought.find((b) => b.item_id === i.id) ?? null }));
  const fuel = (categories.find((c) => /fuel/i.test(c.name)) ?? categories.find((c) => /transport|travel/i.test(c.name)) ?? categories[0])?.id ?? "";
  return <TripForm items={items} people={till.people} me={till.me} suppliers={suppliers} accounts={accts} partners={owners} fuel={fuel} today={till.today} opened={till.opened} start={q.item}
    places={[...new Set(trips.map((t) => t.place))].slice(0, 6)} lastFuel={[...new Set(trips.map((t) => Number(t.travel)).filter((x) => x > 0))].slice(0, 3)} itemFields={itemFields(kinds, suppliers)} />;
}
