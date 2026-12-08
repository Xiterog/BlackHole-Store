export type Category = 'accounts' | 'capes' | 'discord'

export interface SeedProduct {
  id: string
  slug: string
  name: string
  category: Category
  price: number
  image: string
  stock: number
  featured: number
  delivery: 'instant' | 'manual' | 'key'
  deliveryNote: string
  description: string
  features: string[]
  sortOrder: number
}

export const CATEGORY_LABELS: Record<Category, string> = {
  accounts: 'Minecraft Accounts',
  capes: 'Minecraft Capes',
  discord: 'Discord Items',
}

export const CATALOG: SeedProduct[] = [
  {
    id: 'minecraft-account',
    slug: 'minecraft-account',
    name: 'Minecraft Account',
    category: 'accounts',
    price: 800,
    image: '/images/art/minecraft-account.webp',
    stock: 24,
    featured: 1,
    delivery: 'manual',
    deliveryNote:
      'Full login handover on Discord after payment is verified. You receive the account, recovery details and a short security walkthrough.',
    description:
      'A clean Minecraft: Java Edition account, ready to play the moment it reaches you. Every account in this batch is checked by hand for login health, profile history and recovery status before it is listed — no recycled credentials, no surprises at the launcher.',
    features: [
      'Java Edition access with verified login',
      'Fresh recovery details transferred to you',
      'Guided handover on Discord, step by step',
      'Replacement cover if the account fails within 72 hours',
    ],
    sortOrder: 1,
  },
  {
    id: 'copper-cape',
    slug: 'copper-cape',
    name: 'Copper Cape',
    category: 'capes',
    price: 15,
    image: '/images/art/copper-cape.webp',
    stock: 40,
    featured: 0,
    delivery: 'instant',
    deliveryNote:
      'Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.',
    description:
      'Warm, minimal and quietly confident. The Copper Cape pairs a burnished orange field with a fine ink border, built to read clearly at every render distance without shouting across the server.',
    features: [
      '64x32 cape texture, optimized for Java Edition',
      'Bold silhouette that reads from a distance',
      'Instant download after payment clears',
      'Compatible with OptiFine and cape mods',
    ],
    sortOrder: 2,
  },
  {
    id: 'aurora-cape',
    slug: 'aurora-cape',
    name: 'Aurora Cape',
    category: 'capes',
    price: 15,
    image: '/images/art/aurora-cape.webp',
    stock: 38,
    featured: 1,
    delivery: 'instant',
    deliveryNote:
      'Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.',
    description:
      'A slow drift of light across a midnight field. The Aurora Cape is our most requested design — soft bands, a restrained palette and a drape that catches the eye the moment you move.',
    features: [
      'Hand-tuned gradient banding, no banding artifacts',
      'Works with OptiFine and popular cape mods',
      'Delivered instantly after verified payment',
      'Free re-issue if the file ever fails to load',
    ],
    sortOrder: 3,
  },
  {
    id: 'home-cape',
    slug: 'home-cape',
    name: 'Home Cape',
    category: 'capes',
    price: 30,
    image: '/images/art/home-cape.webp',
    stock: 25,
    featured: 0,
    delivery: 'instant',
    deliveryNote:
      'Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.',
    description:
      'Made for the players who build more than they fight. The Home Cape is a calm, architectural design with a lantern motif — the one you wear while the base finally comes together.',
    features: [
      'Original motif, exclusive to BlackHole',
      'Clean edges at 1x and 2x render scale',
      'Setup walkthrough included',
      'Instant delivery after verified payment',
    ],
    sortOrder: 4,
  },
  {
    id: 'builder-cape',
    slug: 'builder-cape',
    name: 'Builder Cape',
    category: 'capes',
    price: 15,
    image: '/images/art/builder-cape.webp',
    stock: 33,
    featured: 0,
    delivery: 'instant',
    deliveryNote:
      'Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.',
    description:
      'Structured lines, a hard ink edge and a single accent of burnt orange. The Builder Cape is a nod to the scaffolding, the grid and the long night before the render.',
    features: [
      'Geometric design with crisp pixel alignment',
      'Optimized 64x32 texture sheet',
      'Instant delivery after verified payment',
      'Works with OptiFine and cape mods',
    ],
    sortOrder: 5,
  },
  {
    id: 'optifine-cape',
    slug: 'optifine-cape',
    name: 'OptiFine Cape',
    category: 'capes',
    price: 35,
    image: '/images/art/optifine-cape.webp',
    stock: 30,
    featured: 1,
    delivery: 'instant',
    deliveryNote:
      'Delivered with OptiFine cape setup guidance on Discord. We never ask for your Microsoft or Minecraft password.',
    description:
      'A cape built for the OptiFine pipeline: correct proportions, no transparency leaks, and a look that stays sharp whether you play on a laptop or a 4K monitor. Includes a written setup guide for linking the cape to your profile.',
    features: [
      'OptiFine-ready texture and configuration',
      'Step-by-step setup instructions included',
      'Instant delivery after verified payment',
      'Support on Discord if the link does not appear',
    ],
    sortOrder: 6,
  },
  {
    id: 'menace-cape',
    slug: 'menace-cape',
    name: 'Menace Cape',
    category: 'capes',
    price: 200,
    image: '/images/art/menace-cape.webp',
    stock: 12,
    featured: 0,
    delivery: 'instant',
    deliveryNote:
      'Premium cape design with priority setup support on Discord after verified payment.',
    description:
      'The loudest thing we make. Menace is a high-contrast statement cape — heavy ink fields, a torn silhouette and a molten orange core. Limited runs, and we do not restock the exact drop twice.',
    features: [
      'Limited-run premium design',
      'High-contrast ink and burnt orange palette',
      'Priority setup support on Discord',
      'Instant delivery after verified payment',
    ],
    sortOrder: 7,
  },
  {
    id: 'purple-heart-cape',
    slug: 'purple-heart-cape',
    name: 'Purple Heart Cape',
    category: 'capes',
    price: 1300,
    image: '/images/art/purple-heart-cape.webp',
    stock: 5,
    featured: 1,
    delivery: 'instant',
    deliveryNote:
      'Our rarest cape. Delivered with a signed design file and priority setup support on Discord after verified payment.',
    description:
      'Our rarest piece. The Purple Heart Cape is a collector design — deep layered shading, a fine heart seal and a finish that only reads properly in motion. Five available per drop, each order handled personally.',
    features: [
      'Collector-grade, strictly limited design',
      'Layered shading with a fine heart seal',
      'Priority support and personal handover',
      'Instant delivery after verified payment',
    ],
    sortOrder: 8,
  },
  {
    id: 'nitro-1-month-gift',
    slug: 'nitro-1-month-gift',
    name: '1 Month Nitro Gift Link',
    category: 'discord',
    price: 800,
    image: '/images/art/nitro-1-month-gift.webp',
    stock: 20,
    featured: 1,
    delivery: 'key',
    deliveryNote:
      'A one-month Discord Nitro gift link is delivered to your order page after payment is verified. Redeem it on your own Discord account — we never ask for your login.',
    description:
      'One month of Discord Nitro as a ready-to-redeem gift link. Delivered to your order page as soon as the payment is confirmed, so you can claim it on your own account without sharing a password.',
    features: [
      'Full one month of Discord Nitro',
      'Delivered as a private redeem link',
      'Works on desktop, browser and mobile',
      'Replacement if the link arrives invalid',
    ],
    sortOrder: 9,
  },
  {
    id: 'nitro-3-month-promo',
    slug: 'nitro-3-month-promo',
    name: '3 Month Nitro Promo',
    category: 'discord',
    price: 300,
    image: '/images/art/nitro-3-month-promo.webp',
    stock: 20,
    featured: 0,
    delivery: 'key',
    deliveryNote:
      'Promo link plus claim assistance on Discord after verified payment. Claim assistance is optional and never requires your password.',
    description:
      'A three-month Nitro promotion with claim assistance included. Our team walks you through eligibility and redemption on Discord — you paste the link, you keep control of the account.',
    features: [
      'Three months of Nitro at a promo rate',
      'Claim assistance from our team',
      'No password or account credentials needed',
      'Delivered right after payment is verified',
    ],
    sortOrder: 10,
  },
  {
    id: 'nitro-3-month-link',
    slug: 'nitro-3-month-link',
    name: '3 Month Nitro Promo — Link Only',
    category: 'discord',
    price: 100,
    image: '/images/art/nitro-3-month-link.webp',
    stock: 50,
    featured: 0,
    delivery: 'key',
    deliveryNote:
      'A three-month Nitro promo link is delivered to your order page after payment is verified. No account access is requested.',
    description:
      'The link-only option for players who already know their way around a Nitro promo. A verified three-month promo link, delivered instantly to your order page. Self-serve, no assistance call needed.',
    features: [
      'Three-month Nitro promo link',
      'Instant self-serve delivery',
      'Lowest price in the Discord range',
      'Support available if the claim fails',
    ],
    sortOrder: 11,
  },
]
