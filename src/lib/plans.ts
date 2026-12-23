export type Currency = "INR" | "USD";

export type Plan = {
  id: string;
  name: string;
  blurb: string;
  credits: number;
  /** Display price in major units (rupees / dollars). INR includes GST. */
  price: Record<Currency, number>;
  unit: string;
  perks: string[];
  cta: string;
  popular?: boolean;
  purchasable: boolean;
};

// Placeholder prices: replace with real pricing before launch.
export const PLANS: Plan[] = [
  {
    id: "spark",
    name: "Spark",
    blurb: "Try Dragon on a real interview.",
    credits: 1,
    price: { INR: 0, USD: 0 },
    unit: "first interview",
    perks: ["1 interview credit (15 min)", "Live transcription + answers", "Stealth overlay", "Resume + JD grounding"],
    cta: "Start free",
    purchasable: false,
  },
  {
    id: "flame",
    name: "Flame",
    blurb: "For one important round.",
    credits: 1,
    price: { INR: 499, USD: 7 },
    unit: "per interview",
    perks: ["1 full interview credit", "Everything in Spark", "Dragon Vision", "Auto Code-Typer", "Post-interview scorecard"],
    cta: "Buy 1 credit",
    purchasable: true,
  },
  {
    id: "inferno",
    name: "Inferno",
    blurb: "For a full hiring loop.",
    credits: 5,
    price: { INR: 1999, USD: 29 },
    unit: "for 5 interviews",
    perks: ["5 full interview credits", "Everything in Flame", "Phone companion mode", "Unlimited mock interviews", "Priority support"],
    cta: "Buy 5-pack",
    popular: true,
    purchasable: true,
  },
  {
    id: "wyrm",
    name: "Wyrm",
    blurb: "For serious job hunters.",
    credits: 15,
    price: { INR: 4999, USD: 69 },
    unit: "for 15 interviews",
    perks: ["15 full interview credits", "Everything in Inferno", "Credits never expire", "1:1 onboarding call"],
    cta: "Buy 15-pack",
    purchasable: true,
  },
];

export const getPlan = (id: string) => PLANS.find((p) => p.id === id);

export const formatPrice = (n: number, c: Currency) =>
  n === 0
    ? "Free"
    : new Intl.NumberFormat(c === "INR" ? "en-IN" : "en-US", {
        style: "currency",
        currency: c,
        maximumFractionDigits: 0,
      }).format(n);
