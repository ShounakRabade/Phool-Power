export type SetupStatus = Record<"business" | "partners" | "capital" | "recurring" | "categories" | "stock" | "bouquets" | "recipes" | "suppliers" | "employees", boolean> & { skipped: string[] };

export const setupSteps: { key: Exclude<keyof SetupStatus, "skipped">; title: string; about: string; required?: boolean; href?: string; action?: string }[] = [
  { key: "business", title: "Shop details", about: "Phone and address, as you want them on record." },
  { key: "partners", title: "Partner details", about: "Phone numbers for both partners." },
  { key: "capital", title: "Starting capital", about: "The money each of you put in, and which account it went to.", required: true },
  { key: "recurring", title: "Rent and regular bills", about: "Bills that come every month. You record each one when it is paid; the app only reminds you.", href: "/expenses?tab=recurring", action: "Review regular bills" },
  { key: "suppliers", title: "Suppliers", about: "The markets and wholesalers you buy from.", href: "/suppliers", action: "Add suppliers" },
  { key: "categories", title: "Flowers and materials", about: "Each thing you stock, its unit, and how long it stays fresh.", required: true, href: "/inventory", action: "Add stock items" },
  { key: "stock", title: "Opening stock", about: "Enter what is on the shelf as a market trip, dated the day you bought it. That way its cost and who paid are right from the start.", required: true, href: "/trips/new", action: "Enter opening stock" },
  { key: "bouquets", title: "Designs", about: "The bouquets you make often. You can also keep one while selling it.", href: "/bouquets/new", action: "Add a design" },
  { key: "recipes", title: "Sizes and recipes", about: "What goes into each size. This is what takes stock off the shelf when you sell.", href: "/bouquets", action: "Open designs" },
  { key: "employees", title: "Employees", about: "Your team and how they are paid.", href: "/employees", action: "Add employees" },
];
export const setupLeft = (s: SetupStatus) => setupSteps.filter((x) => !s[x.key] && !s.skipped.includes(x.key));
