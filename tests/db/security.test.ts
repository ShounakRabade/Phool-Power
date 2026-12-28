import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { admin, atharva, buy, capital, fails, item, one, q, rpc, signIn, trinetra } from "./harness";

describe("who can get in", () => {
  it("refuses any account that is not on the access list", async () => {
    await fails(() => admin("insert into auth.users (id, email) values ($1, 'stranger@test.local')", [randomUUID()]), /not authorised/);
    await fails(() => admin("update auth.users set email = 'stranger@test.local' where id = $1", [atharva.user]), /not authorised/);
  });
  it("cannot hold a third partner", async () => {
    await fails(() => admin("insert into partners (slot, full_name, ownership_pct) values (3, 'x', 10)"), /partners_slot_check/);
  });
  it("shows both partners the same data, each entry under their own name", async () => {
    await capital(atharva.partner);
    await signIn(trinetra);
    expect(await q("select entered_by from partner_transactions")).toEqual([{ entered_by: atharva.partner }]);
  });
  it("shows a signed-in non-partner nothing and lets them do nothing", async () => {
    await capital(atharva.partner);
    await signIn({ user: randomUUID() });
    expect(await q("select * from partner_transactions")).toEqual([]);
    expect(await q("select * from partner_overview")).toEqual([]);
    for (const f of ["create_sale", "create_purchase", "create_expense", "close_day", "record_partner_transaction", "save_bouquet", "change_commencement_date"])
      await fails(() => rpc(f, {}), /Sign in to Phool Power|Only the partners/);
    await fails(() => q("select dashboard('2026-12-04', '2026-12-05')"), /Only the partners/);
    await fails(() => q("select report('journal', '2026-12-04', '2026-12-05')"), /Only the partners/);
  });
  it("gives anonymous visitors no table and no function", async () => {
    const tables = await admin<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public' union select viewname from pg_views where schemaname = 'public'");
    const open = await admin("select x from unnest($1::text[]) x where has_table_privilege('anon', 'public.' || x, 'select,insert,update,delete')", [tables.map((t) => t.tablename)]);
    expect(open).toEqual([]);
    expect(await admin("select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')")).toEqual([]);
  });
});

describe("what a partner cannot do from the browser", () => {
  it("has row level security on every table", async () => {
    expect(await admin("select relname from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind = 'r' and not relrowsecurity")).toEqual([]);
  });
  it("cannot write money or stock tables directly", async () => {
    const writable = await admin<{ t: string }>(`select distinct table_name t from information_schema.role_column_grants where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('INSERT', 'UPDATE') order by 1`);
    expect(writable.map((r) => r.t)).toEqual(["business_settings", "cash_accounts", "customers", "expense_categories", "inventory_categories", "inventory_item_units", "inventory_items", "partners", "recurring_expenses", "suppliers"]);
    const id = await item("Red rose");
    for (const sql of [`update inventory_items set on_hand = 5 where id = '${id}'`, "update cash_accounts set balance = 5", "insert into sales (sale_date, subtotal, total) values ('2026-12-05', 1, 1)", "delete from customers",
      "update business_settings set commencement_date = '2026-01-01'", "update partners set ownership_pct = 99", "select * from private.member_access", "select private.post(current_date, 'x', 'x', 'x', gen_random_uuid(), '[]')"])
      await fails(() => q(sql), /permission denied/);
  });
  it("keeps the ledger, stock movements and audit trail permanent even for an administrator", async () => {
    await capital(atharva.partner);
    await buy(await item("Red rose"), 1, 1);
    for (const t of ["journal_lines", "journal_entries", "inventory_movements", "audit_logs"]) {
      await fails(() => admin(`delete from ${t}`), /is permanent/);
      await fails(() => admin(`update ${t} set id = id`), /is permanent|can only be updated to DEFAULT/);
    }
  });
  it("cannot change a stock unit after stock has moved", async () => {
    await capital(atharva.partner);
    const id = await item("Red rose");
    await q("update inventory_items set stock_unit = 'piece' where id = $1", [id]);
    await buy(id, 1, 1);
    await fails(() => q("update inventory_items set stock_unit = 'kg' where id = $1", [id]), /cannot change once stock has moved/);
  });
  it("logs edits to ordinary records with who and what", async () => {
    await signIn(trinetra);
    const c = await one<{ id: string }>("insert into customers (full_name) values ('Meera') returning id");
    await q("update customers set phone = '98' where id = $1", [c.id]);
    expect(await q("select action, member_id, new_data->>'phone' phone from audit_logs where row_id = $1 order by id", [c.id])).toEqual([
      { action: "insert", member_id: trinetra.partner, phone: null }, { action: "update", member_id: trinetra.partner, phone: "98" }]);
  });
});
