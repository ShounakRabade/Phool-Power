/**
 * The guide partners and workers open from the ? on every screen. Plain data, so the same words serve the help drawer and the full guide.
 * Names of buttons sit between asterisks. tests/guide.mjs checks that every one of them still exists in the app.
 */
export type Topic = {
  id: string; title: string; words?: string; area: Area; steps: string[]; tip?: string;
  go?: { href: string; label: string };
  /** a worker can do it too */ all?: boolean;
  /** what to do right now, when something has gone wrong */ urgent?: boolean;
};
export const areas = ["Selling", "Stock", "Every day", "Money", "People", "When something goes wrong"] as const;
export type Area = (typeof areas)[number];

export const topics: Topic[] = [
  // ------------------------------------------------------------ selling
  { id: "sell", all: true, area: "Selling", title: "Log a sale", words: "new sale bouquet pay cash upi customer", go: { href: "/sales/new", label: "Open Sell" },
    steps: ["Tap *Sell*, the pink button.", "Tap the bouquet you sold.", "Tap how they paid: Cash, or whose UPI it came to. That saves it."], tip: "Tapped the wrong thing? *Undo* stays on the screen for four seconds." },
  { id: "build", all: true, area: "Selling", title: "Sell a bouquet that is not in the list", words: "custom new design build flowers wrap save", go: { href: "/sales/new", label: "Open Sell" },
    steps: ["In Sell, open *Flowers* and tap each flower once for every stem.", "Open *Wraps* and tap the paper and ribbon.", "Check the price on the paper tag, then tap how they paid."], tip: "Tap the price tag and switch on *Keep this design* to have it ready as one tap next time." },
  { id: "bargain", all: true, area: "Selling", title: "Change the price after bargaining", words: "discount less price deal lower", go: { href: "/sales/new", label: "Open Sell" },
    steps: ["Tap the paper price tag next to the bouquet.", "Slide, tap a round price, or type what you agreed.", "Tap the button that says Agree on, then how they paid."], tip: "The price turns red when it is below the lowest price for those flowers. It warns you, but you decide." },
  { id: "many", all: true, area: "Selling", title: "Serve several customers at once", words: "queue rush next multiple waiting", go: { href: "/sales/new", label: "Open Sell" },
    steps: ["Start the first customer's bouquet.", "Tap *Next*, at the top beside the first price, to start another.", "Tap a customer's tab to go back to them. Take payment in any order."], tip: "The tabs stay even if the phone restarts." },
  { id: "split", all: true, area: "Selling", title: "Part cash, part UPI, or pay later", words: "split credit owe udhaar later balance", go: { href: "/sales/new", label: "Open Sell" },
    steps: ["Tap *Split or later* above the payment buttons.", "Type how much came by each way.", "If something is left, write who owes it in words you will recognise. No phone number needed."] },
  { id: "collect", all: true, area: "Selling", title: "Collect money someone owes", words: "udhaar pending balance credit received", go: { href: "/sales/open", label: "Open To finish" },
    steps: ["Open *To finish*.", "Tap the person's name.", "Check the amount, then tap how they paid."] },
  { id: "fill", all: true, area: "Selling", title: "Add flowers to a quick sale", words: "amount only finish pending quick", go: { href: "/sales/open", label: "Open To finish" },
    steps: ["Open *To finish* and tap the sale.", "Tap the design or the flowers that went out.", "Tap *Save flowers*. If nothing from the shelf was used, tap *No flowers*."], tip: "Do this before counting the cash at night, so the stock is right." },
  { id: "past-sale", area: "Selling", title: "Log a sale from an earlier day", words: "yesterday forgot late date back", go: { href: "/sales/new", label: "Open Sell" },
    steps: ["In Sell, tap the three dots next to *Split or later*.", "Set *Day of the sale*, then tap *Done*.", "Build the sale and take the payment as usual."], tip: "If that day is already closed, reopen it first in Daily closing." },
  { id: "design", area: "Selling", title: "Add or change a bouquet design", words: "recipe size price photo catalogue", go: { href: "/bouquets", label: "Open Designs" },
    steps: ["Open *Designs* and tap a bouquet, or add a new one.", "Tap the flowers and wraps that go into it and watch it grow.", "Set the price and tap *Save design*."], tip: "A new price or recipe affects new sales only." },

  // ------------------------------------------------------------ stock
  { id: "stock-in", area: "Stock", title: "Add stock from the market", words: "buy purchase inventory entry new stock flowers trip fuel", go: { href: "/trips/new", label: "Start a market trip" },
    steps: ["On Stock tap *Add stock*, then *From the market*.", "Tap each flower you brought. The last amount and price are filled in, so change only what is different.", "Set who went, the fuel and who paid.", "Tap *Save trip*. The buckets fill up at once."], tip: "Half finished? Leave it. Your entries are kept on this phone until you save." },
  { id: "stock-supplier", area: "Stock", title: "Add stock a supplier delivered", words: "purchase bill supplier inventory delivery credit", go: { href: "/purchases/new", label: "Record a delivery" },
    steps: ["On Stock tap *Add stock*, then *Delivered by a supplier*.", "Choose the supplier and add each thing on the bill.", "Say if it is paid, part paid or unpaid, then save."], tip: "Unpaid bills wait under Purchases, *To be paid*." },
  { id: "new-item", area: "Stock", title: "Add a flower or material you never stocked before", words: "new item create inventory add kind", go: { href: "/inventory?new", label: "Add a new item" },
    steps: ["On Stock tap *Add stock*, then *Something new*.", "Give its name, how it is counted and how many days it stays fresh.", "It starts empty. Record a market trip to fill it."], tip: "You can also do this in the middle of a trip with *Not in this list*." },
  { id: "fresh", all: true, area: "Stock", title: "Check which flowers to sell first", words: "expired old wilting freshness days left", go: { href: "/inventory", label: "Open Stock" },
    steps: ["On Stock tap *Use first*.", "Tap a bucket, then *Still good?*", "Tap how many more days they will last."], tip: "Flowers past their date cannot be sold until someone checks them." },
  { id: "waste", all: true, area: "Stock", title: "Throw flowers out", words: "waste wilted damaged discard dead", go: { href: "/inventory", label: "Open Stock" },
    steps: ["Tap the bucket on Stock.", "Tap *Throw some out* and set how many.", "Tap what happened. The cost is recorded for you."] },
  { id: "count", area: "Stock", title: "The app and the bucket show different numbers", words: "count wrong stock mismatch correct inventory", go: { href: "/inventory", label: "Open Stock" },
    steps: ["Tap the bucket, then *Count, price and history*.", "Tap *Stock count* and type how many are really there.", "Write why, then tap *Save count*."] },
  { id: "low", area: "Stock", title: "Get a warning before something runs out", words: "low stock reminder threshold alert", go: { href: "/inventory", label: "Open Stock" },
    steps: ["Tap the bucket, then *Count, price and history*.", "Tap *Edit* and fill in *Warn me at*.", "Today then tells you when it is running low."] },

  // ------------------------------------------------------------ every day
  { id: "open", all: true, area: "Every day", title: "Open the shop", words: "start morning here shift hours shutter time", go: { href: "/", label: "Open Today" },
    steps: ["On Today tap *Open the shop*. The shutter goes up and your hours start.", "Look at *Needs doing* and clear what is marked in yellow.", "Tap *Sell* when the first customer comes."], tip: "Opened a while ago? Tap *Someone else, or an earlier time* and set when it really was." },
  { id: "handover", all: true, area: "Every day", title: "Hand the shop to someone else", words: "turn shift change partner leave", go: { href: "/", label: "Open Today" },
    steps: ["On Today tap the button that says Hand to and their name. That is all.", "For two people at once, tap *Someone else* and pick both.", "Did it half an hour ago? Tap *It happened earlier* first and set the time."], tip: "The arc on Today shows who kept the shop, in their own colour." },
  { id: "break", all: true, area: "Every day", title: "Take a tea, lunch or dinner break", words: "rest food eat away out pause chai", go: { href: "/", label: "Open Today" },
    steps: ["On Today tap *Break*.", "Tap *Tea*, *Lunch*, *Dinner* or *Out*. The clock on your hours stops.", "When you return, tap the dark button that says Back."], tip: "Breaks are left out of the hours worked. A partner can correct one later in Shop days." },
  { id: "shut", all: true, area: "Every day", title: "Close the shop at night", words: "end leave home lock shutter closing time", go: { href: "/", label: "Open Today" },
    steps: ["On Today tap *Close the shop*.", "Check the hours, then tap *Close now*. If you left earlier, pick the time first.", "A partner can then tap *Count the cash*, or *Share the day* to send the figures."] },
  { id: "hours", area: "Every day", title: "Change the opening hours", words: "time timing open close 9 11 late early", go: { href: "/settings", label: "Open Settings" },
    steps: ["Open *Settings* and tap *Change* under Opening hours.", "Drag the two flowers round the ring, or tap a time and type it.", "Tap *Save hours*."], tip: "Only one day is different? Open that day in *Shop days* and change it there." },
  { id: "fix-hours", area: "Every day", title: "Correct someone's hours or a break", words: "wrong time forgot shift edit attendance", go: { href: "/days", label: "Open Shop days" },
    steps: ["Open *Shop days* and tap the day.", "Tap the pencil next to the name, or tap a break.", "Move the flowers on the ring, then tap *Save hours* or *Save break*."] },
  { id: "log", area: "Every day", title: "See everything that happened on a day", words: "daily log history diary away missed yesterday", go: { href: "/log", label: "Open the day log" },
    steps: ["Open *Day log*. It lists sales, stock, spending and hours in the order they happened.", "Use the arrows for other days.", "Tap any line to open it and correct it."], tip: "Start here after a day off." },
  { id: "close", area: "Every day", title: "Count the cash and close the day", words: "closing drawer night cash count end", go: { href: "/closing", label: "Open Daily closing" },
    steps: ["Finish the quick sales first, if there are any.", "Open *Daily closing* and tap each note as you count it, or tap *Type the total instead*.", "If it does not match, say why.", "Tap *Close the day*."], tip: "Closing locks the day. Do it after the last sale." },
  { id: "turns", area: "Every day", title: "Plan whose turn it is, or mark a holiday", words: "calendar days closed off schedule holiday", go: { href: "/days", label: "Open Shop days" },
    steps: ["Open *Shop days*.", "Tap *Plan turns* to fill the month, or tap one day to change it.", "Sharing a day? Pick who starts, then tap *Someone takes over later* and set the time.", "On a day the shop stays shut, mark it closed and pick the reason."] },

  // ------------------------------------------------------------ money
  { id: "expense", area: "Money", title: "Record a cost, like rent or electricity", words: "expense bill spend paid rent fuel tea", go: { href: "/expenses?add", label: "Add an expense" },
    steps: ["On Today tap *Paid a bill*, or open *Expenses* and tap *Add expense*.", "Fill in the amount, what it was for and who paid.", "Tap *Record expense*."], tip: "Flowers and paper are not an expense. They go in as stock." },
  { id: "own-money", area: "Money", title: "I paid with my own money", words: "reimburse personal pocket partner back", go: { href: "/partners", label: "Open Partners" },
    steps: ["Record the trip or expense as usual, and choose your own money under who paid.", "The shop now owes you that amount.", "To be paid back, open *Partners* and tap *Reimburse*."] },
  { id: "capital", area: "Money", title: "Put money in or take it out", words: "capital contribution withdraw invest", go: { href: "/partners", label: "Open Partners" },
    steps: ["Open *Partners*.", "Tap *Add contribution* when you put money in.", "Tap *Withdraw capital* when you take it back."], tip: "Money you put in is not a sale and never counts as profit." },
  { id: "move", area: "Money", title: "Move cash to the bank or a UPI account", words: "transfer deposit bank account balance", go: { href: "/settings/accounts", label: "Open Accounts" },
    steps: ["On Today tap *Move money*.", "Choose where it leaves, where it goes and how much.", "Tap *Move money* to save."] },
  { id: "profit", area: "Money", title: "See if we are making a profit", words: "insights earning loss report best selling", go: { href: "/money", label: "Open Insights" },
    steps: ["Open *Insights* and pick the dates at the top.", "The first figure is what is left after flowers and costs.", "Scroll down for what sells best, busy hours and what bargaining cost."] },
  { id: "share", area: "Money", title: "Share the profit", words: "allocate payout distribute partners half month end", go: { href: "/partners", label: "Open Partners" },
    steps: ["At month end, record rent and salaries first.", "Open *Partners* and tap *Allocate profit* for the dates. It is split half and half.", "Tap *Pay out profit* when money really changes hands."] },
  { id: "reports", area: "Money", title: "Download figures or take a backup", words: "csv excel export accountant spreadsheet", go: { href: "/reports", label: "Open Reports" },
    steps: ["Open *Reports* and choose one.", "Pick the dates.", "Tap *Download CSV*. It opens in Excel or Google Sheets."] },

  // ------------------------------------------------------------ people
  { id: "worker", area: "People", title: "Give a worker their own login", words: "staff employee access sign in user", go: { href: "/settings", label: "Open Settings" },
    steps: ["Open *Settings* and tap *Add a worker* with their name and email.", "Ask the admin to create the login for that email.", "They can sell and look after flowers. They never see costs or profit."], tip: "When they leave, tap *Edit* next to their name and untick *Can sign in*. It works at once." },
  { id: "salary", area: "People", title: "Mark attendance and pay a salary", words: "payroll employee wage advance absent", go: { href: "/payroll", label: "Open Payroll" },
    steps: ["Mark who came on Attendance each day.", "At month end open *Payroll* and tap *Confirm salary*.", "Tap *Pay salary* when you pay it."], tip: "Money given early goes in as *Give advance*, so it comes off the next salary." },

  { id: "name", all: true, area: "People", title: "Change your name in the app", words: "username rename display call", go: { href: "/more", label: "Open More" },
    steps: ["Open *More* and tap *Change your name*.", "Type what everyone should see, then tap *Save name*."], tip: "Your sign-in email stays the same. A partner's UPI button takes the new name too." },
  { id: "feel", all: true, area: "People", title: "Turn sounds or petals off", words: "noise music animation mute silent click", go: { href: "/more", label: "Open More" },
    steps: ["Open *More* and find *Sounds and petals*.", "Tap *Sounds* or *Petals* to switch it."], tip: "The choice is kept on this phone only. An iPhone on silent makes no sound anyway." },

  // ------------------------------------------------------------ something is wrong
  { id: "rush", all: true, urgent: true, area: "When something goes wrong", title: "Too many customers, no time to log", words: "rush busy crowd fast quick", go: { href: "/sales/new?quick", label: "Log just the amount" },
    steps: ["In Sell tap *Just the amount*.", "Type what they paid and tap how. Two seconds each.", "Add the flowers later from *To finish*."] },
  { id: "offline", all: true, urgent: true, area: "When something goes wrong", title: "No internet", words: "offline network signal connection wifi", go: { href: "/sales/new", label: "Open Sell" },
    steps: ["If Sell is already open, keep selling. Each sale waits on this phone and sends itself when signal returns.", "Do not close the app or clear the browser while the band at the top says sales are waiting.", "If the app will not open, write the sales on paper and log them later."] },
  { id: "wrong-sale", all: true, urgent: true, area: "When something goes wrong", title: "I logged the wrong sale", words: "mistake undo cancel refund delete wrong price payment", go: { href: "/", label: "Open Today" },
    steps: ["Within four seconds, tap *Undo*.", "Later, open Today and tap the bouquet on the shelf.", "Tap *Correct* to change it, or *Cancel sale* to take it back. A worker can cancel their own sales from today; a partner can correct any sale."], tip: "Nothing is ever deleted, so you cannot break anything." },
  { id: "no-stock", all: true, urgent: true, area: "When something goes wrong", title: "It says there are not enough flowers", words: "not enough stock short cannot sell", go: { href: "/sales/new?quick", label: "Log just the amount" },
    steps: ["Do not keep the customer waiting. Log just the amount.", "Afterwards, add the market trip that is missing, or correct the count on Stock.", "Then add the flowers from *To finish*."] },
  { id: "cash-off", urgent: true, area: "When something goes wrong", title: "The cash does not match", words: "drawer missing short difference closing", go: { href: "/log", label: "Open the day log" },
    steps: ["Look through the day log for a sale marked Cash that was paid by UPI, or the other way round. Correct it.", "Check for cash you paid out and did not record, like tea or an auto.", "Still off? Close the day with the real count and write what you think happened."] },
  { id: "forgot-day", urgent: true, area: "When something goes wrong", title: "Yesterday was not closed", words: "forgot closing unclosed previous day", go: { href: "/closing", label: "Open Daily closing" },
    steps: ["Open *Daily closing* and tap the arrow before the date, to go back one day.", "Count what was in the drawer before today's sales.", "Close it. You can keep selling today meanwhile."] },
  { id: "left-open", all: true, urgent: true, area: "When something goes wrong", title: "Nobody closed the shop last night", words: "forgot close open hours left yesterday", go: { href: "/", label: "Open Today" },
    steps: ["Open Today. It asks when the shop shut.", "Tap the usual time, or *Another time* to set it.", "Then open the shop as usual."] },
  { id: "day-closed", urgent: true, area: "When something goes wrong", title: "It says the day is closed", words: "locked reopen closed cannot save", go: { href: "/closing", label: "Open Daily closing" },
    steps: ["Use today's date if you can.", "If it really belongs to that day, open *Daily closing* and go to it.", "Tap *Reopen this day*, add the entry, then count and close it again."] },
  { id: "phone", all: true, urgent: true, area: "When something goes wrong", title: "Phone lost, broken or out of battery", words: "battery lost phone stolen another device", steps: ["Sign in on any other phone or computer at phool-power.vercel.app. Everything that was sent is there.", "Sales still waiting on the old phone send themselves when it is switched on again with internet.", "If a phone is lost, change your password under More at once."] },
  { id: "password", all: true, urgent: true, area: "When something goes wrong", title: "Someone cannot sign in", words: "password forgot login locked access", steps: ["Check the email for spelling. It must be the one on the list in Settings.", "Ask the admin to set a new password.", "Until then a partner can log their sales."] },
];

/** What the ? shows first, for the screen it was opened from. The longest matching address wins. */
export const screens: { path: string; name: string; about: string; topics: string[] }[] = [
  { path: "/", name: "Today", about: "Every bouquet sold today, who is at the counter, and what still needs doing. The flower on the arc is the time now.", topics: ["open", "break", "handover", "shut", "wrong-sale", "log"] },
  { path: "/sales/new", name: "Sell", about: "Tap what you sold, then how they paid. That is the whole sale.", topics: ["sell", "build", "bargain", "many", "rush", "split", "past-sale"] },
  { path: "/sales/open", name: "To finish", about: "Money people still owe, and quick sales that need their flowers.", topics: ["collect", "fill"] },
  { path: "/sales", name: "Sales", about: "Every sale by date. Tap one to correct it, cancel it or collect a balance.", topics: ["wrong-sale", "collect", "past-sale"] },
  { path: "/inventory", name: "Stock", about: "Each bucket is one flower or material. The fuller it is, the more is left. Drooping flowers need selling first.", topics: ["stock-in", "new-item", "fresh", "waste", "count", "low"] },
  { path: "/trips", name: "Market trips", about: "One entry for the whole visit: what came back, who went, and the fuel.", topics: ["stock-in", "new-item", "own-money"] },
  { path: "/purchases", name: "Purchases", about: "Everything you bought, from the market or a supplier, and what is still unpaid.", topics: ["stock-supplier", "stock-in", "own-money"] },
  { path: "/suppliers", name: "Suppliers", about: "Who you buy from and what you owe them.", topics: ["stock-supplier"] },
  { path: "/bouquets", name: "Designs", about: "The bouquets that show as one tap when selling.", topics: ["design", "build"] },
  { path: "/customers", name: "Regulars", about: "People who come back often, by name only. You never need this to make a sale.", topics: ["collect", "split"] },
  { path: "/money", name: "Insights", about: "What sells, what it earns and where the money goes. Pick the dates at the top.", topics: ["profit", "share", "reports"] },
  { path: "/log", name: "Day log", about: "Everything that happened on one day, newest first.", topics: ["log", "wrong-sale", "cash-off", "close"] },
  { path: "/closing", name: "Daily closing", about: "Count the drawer after the last sale. The app tells you what should be in it.", topics: ["close", "cash-off", "forgot-day", "day-closed"] },
  { path: "/expenses", name: "Expenses", about: "Running costs such as rent, fuel and electricity. Not flowers, not salaries.", topics: ["expense", "own-money"] },
  { path: "/partners", name: "Partners", about: "What each of you put in, spent and took out. Separate from the shop's profit.", topics: ["own-money", "capital", "share"] },
  { path: "/reports", name: "Reports", about: "Every figure as a table you can download.", topics: ["reports", "profit"] },
  { path: "/days", name: "Shop days", about: "Whose turn it is, how long each of you worked and when the shop is shut.", topics: ["turns", "fix-hours", "hours", "left-open"] },
  { path: "/employees", name: "Employees", about: "Your team, how they are paid and what they have received.", topics: ["salary", "worker"] },
  { path: "/attendance", name: "Attendance", about: "Who came to work. Payroll is worked out from this.", topics: ["salary"] },
  { path: "/payroll", name: "Payroll", about: "Each month's salaries, worked out from attendance.", topics: ["salary"] },
  { path: "/settings/accounts", name: "Accounts", about: "Where the shop's money sits: the drawer, each UPI and the bank.", topics: ["move", "cash-off"] },
  { path: "/settings", name: "Settings", about: "Shop details, who can sign in, and the lowest price for bargaining.", topics: ["hours", "worker", "name", "password"] },
  { path: "/setup", name: "Set up the shop", about: "The few things to fill in once, before the figures can be right.", topics: ["capital", "new-item", "stock-in"] },
  { path: "/more", name: "More", about: "Every other screen, grouped by job.", topics: ["name", "feel", "log", "close"] },
];
export const screenFor = (path: string) => screens.filter((s) => path === s.path || (s.path !== "/" && path.startsWith(`${s.path}/`))).sort((a, b) => b.path.length - a.path.length)[0];

/** A few short sessions. Each one is real work in the real app, so nothing has to be cleaned up afterwards. */
export const lessons: { id: string; title: string; about: string; topics: string[]; all?: boolean }[] = [
  { id: "sell", all: true, title: "Sell with your eyes on the customer", about: "Log every sale the moment it happens.", topics: ["sell", "bargain", "wrong-sale"] },
  { id: "hours", all: true, title: "Open, rest, close", about: "Four taps a day keep everyone's hours right.", topics: ["open", "break", "handover", "shut"] },
  { id: "rush", all: true, title: "Handle a rush", about: "Several customers, or only the amount.", topics: ["many", "rush", "fill", "offline"] },
  { id: "stock", title: "Fill the buckets", about: "Record one market trip from start to finish.", topics: ["stock-in", "new-item"] },
  { id: "fresh", all: true, title: "Look after the flowers", about: "Sell the old ones first and log what you throw out.", topics: ["fresh", "waste"] },
  { id: "close", title: "End the day", about: "Record what you spent, then count the cash.", topics: ["expense", "close", "cash-off"] },
  { id: "money", title: "Know where you stand", about: "Read the day log and Insights together.", topics: ["log", "profit", "own-money"] },
];
