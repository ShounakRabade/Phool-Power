import { BookOpen, Boxes, CalendarDays, ChartNoAxesCombined, ClipboardCheck, FileText, Flower2, HandCoins, IndianRupee, Landmark, NotebookText, ReceiptIndianRupee, Settings, ShoppingBasket, Store, Truck, UserRound, Users, WalletCards, type LucideIcon } from "lucide-react";

export type NavLink = { href: string; label: string; about: string; icon: LucideIcon; everyone?: boolean };
export const home: NavLink = { href: "/", label: "Today", about: "Today's bouquets and what needs doing", icon: Store, everyone: true };
export const stock: NavLink = { href: "/inventory", label: "Stock", about: "What is in the buckets and how fresh it is", icon: Flower2, everyone: true };
export const money: NavLink = { href: "/money", label: "Insights", about: "What sells, what it earns and where the money goes", icon: ChartNoAxesCombined };
export const pending: NavLink = { href: "/sales/open", label: "To finish", about: "Money still owed, and quick sales without flowers", icon: HandCoins, everyone: true };

export const guide: NavLink = { href: "/guide", label: "Guide", about: "How to do anything, and what to do when something goes wrong", icon: BookOpen, everyone: true };

export const groups: { title: string; links: NavLink[] }[] = [
  { title: "Selling", links: [
    { href: "/sales", label: "Sales", about: "Every sale, by date", icon: ReceiptIndianRupee },
    pending,
    { href: "/log", label: "Day log", about: "All that happened on a day, in order", icon: NotebookText },
    { href: "/bouquets", label: "Designs", about: "The bouquets you offer, and what goes into each", icon: ShoppingBasket },
    { href: "/customers", label: "Regulars", about: "People who keep coming back, by name only", icon: UserRound },
  ] },
  { title: "Buying", links: [
    { href: "/trips", label: "Market trips", about: "What you bought, who went, and the fuel", icon: Truck },
    { href: "/purchases", label: "Purchases", about: "Stock from any supplier, and what is unpaid", icon: Boxes },
    { href: "/suppliers", label: "Suppliers", about: "Who you buy from", icon: Store },
  ] },
  { title: "Money", links: [
    { href: "/expenses", label: "Expenses", about: "Rent, fuel, bills and running costs", icon: WalletCards },
    { href: "/closing", label: "Daily closing", about: "Count the cash and close the day", icon: ClipboardCheck },
    { href: "/partners", label: "Partners", about: "Capital, reimbursements and profit shares", icon: Landmark },
    { href: "/reports", label: "Reports", about: "Every figure, with spreadsheet downloads", icon: FileText },
  ] },
  { title: "Shop", links: [
    { href: "/days", label: "Shop days", about: "Whose turn it is, hours kept and closed days", icon: CalendarDays },
    { href: "/employees", label: "Team", about: "Employees, attendance and payroll", icon: Users },
    { href: "/payroll", label: "Payroll", about: "Monthly salaries and advances", icon: IndianRupee },
    { href: "/settings", label: "Settings", about: "Who can sign in, accounts, categories, history", icon: Settings },
  ] },
];
