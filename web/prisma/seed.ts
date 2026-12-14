import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ADMIN_HASH = '$2y$12$aYLZNdinUUoWVmSZXmp7D.lcnkA2FMUFes1WLcpaGZJ6FlgvPsPEe';
const DEMO_HASH = '$2y$12$Jh2PxWE9r52fvElH4Y9Zo./f3PksT2w.gsXUGaujpYd0fMCvXhhsu';

function monthsAgo(months: number): Date {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  return date;
}

function weeksAgo(weeks: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - weeks * 7);
  return date;
}

function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

async function main() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "users", "categories", "products", "product_images", "candle_details", "mug_details", "product_variants", "orders", "order_items", "order_status_history", "reviews", "contact_messages", "newsletter_subscribers" RESTART IDENTITY CASCADE',
  );

  await prisma.user.createMany({
    data: [
      {
        fullName: 'Angel Admin',
        email: 'admin@angelstouch.test',
        phone: '+63 900 000 0001',
        passwordHash: ADMIN_HASH,
        role: 'admin',
      },
      {
        fullName: 'Demo Customer',
        email: 'demo@angelstouch.test',
        phone: '+63 900 000 0002',
        passwordHash: DEMO_HASH,
        role: 'customer',
      },
    ],
  });

  await prisma.category.createMany({
    data: [
      {
        name: 'Scented Candles',
        slug: 'candles',
        description: 'Hand-poured soy candles with coastal-inspired scent profiles.',
        image: 'category-candles.svg',
      },
      {
        name: 'Ceramic Mugs',
        slug: 'mugs',
        description: 'Cute and aesthetic ceramic mugs for slow, cosy mornings.',
        image: 'category-mugs.svg',
      },
    ],
  });

  const candles = [
    {
      name: 'Ocean Breeze',
      slug: 'ocean-breeze',
      shortDescription: 'Sea salt, citrus and driftwood — a cool coastal breeze in a jar.',
      description:
        'Ocean Breeze was inspired by early mornings on the shore. The first notes hit like a splash of cold sea air, then settle into soft driftwood warmed by amber. Poured by hand in a reusable amber glass vessel with a cotton wick, it burns clean for up to 45 hours. Perfect beside the bath or on the shelf where the sea breeze would be.',
      price: 289,
      stock: 24,
      image: 'ocean-breeze.svg',
      scentFamily: 'Fresh & Coastal',
      isFeatured: true,
      sortOrder: 1,
      createdAt: monthsAgo(5),
      images: ['ocean-breeze.svg', 'ocean-breeze-alt.svg', 'ocean-breeze.svg'],
      variants: [
        { label: '100 g', price: 249, stock: 10, isDefault: false, sortOrder: 1 },
        { label: '220 g', price: 289, stock: 14, isDefault: true, sortOrder: 2 },
        { label: '400 g', price: 389, stock: 0, isDefault: false, sortOrder: 3 },
      ],
      candle: {
        scentProfile: 'A cool, clean marine scent that opens sharp and dries down soft and woody.',
        topNotes: 'Sea Salt, Citrus, Fresh Air',
        heartNotes: 'Marine, Jasmine, Lily of the Valley',
        baseNotes: 'Light Musk, Driftwood, Amber',
        burnTime: '45 hours',
        waxType: 'Soy wax, cotton wick',
      },
    },
    {
      name: 'Vanilla Dream',
      slug: 'vanilla-dream',
      shortDescription: 'Warm vanilla bean, tonka and a whisper of amber.',
      description:
        'Vanilla Dream is our softest scent. Real vanilla bean is folded with tonka and a little amber for depth, never sweet enough to be heavy. It fills a room the way a warm kitchen does — welcoming, familiar, quietly comforting. Hand-poured soy wax in a cream ceramic vessel that doubles as a cup once the wax is finished.',
      price: 249,
      stock: 30,
      image: 'vanilla-dream.svg',
      scentFamily: 'Sweet & Warm',
      isFeatured: true,
      sortOrder: 2,
      createdAt: monthsAgo(5),
      images: ['vanilla-dream.svg', 'vanilla-dream-alt.svg'],
      variants: [
        { label: '100 g', price: 219, stock: 12, isDefault: false, sortOrder: 1 },
        { label: '220 g', price: 249, stock: 18, isDefault: true, sortOrder: 2 },
      ],
      candle: {
        scentProfile: 'A soft, rounded vanilla that behaves more like a memory than a perfume.',
        topNotes: 'Vanilla Bean, Tonka, Citrus Peel',
        heartNotes: 'Cream, Honey',
        baseNotes: 'Amber, Cashmere Wood, Musk',
        burnTime: '50 hours',
        waxType: 'Soy wax, cotton wick',
      },
    },
    {
      name: 'Lavender Calm',
      slug: 'lavender-calm',
      shortDescription: 'Lavender, chamomile and soft musk for a quiet room.',
      description:
        'Lavender Calm is made for the last hour of the day. True lavender flower is blended with chamomile and a whisper of soft musk, so it relaxes without sending you to sleep on the sofa. The pale lilac glass and hand-trimmed wick make it as lovely unlit as it is burning.',
      price: 265,
      stock: 18,
      image: 'lavender-calm.svg',
      scentFamily: 'Floral & Herbal',
      isFeatured: true,
      sortOrder: 3,
      createdAt: monthsAgo(4),
      images: ['lavender-calm.svg', 'lavender-calm-alt.svg'],
      variants: [
        { label: '100 g', price: 235, stock: 8, isDefault: false, sortOrder: 1 },
        { label: '220 g', price: 265, stock: 10, isDefault: true, sortOrder: 2 },
      ],
      candle: {
        scentProfile: 'A gentle herbal floral designed to slow the room down.',
        topNotes: 'Lavender, Bergamot, Mint',
        heartNotes: 'Chamomile, Geranium',
        baseNotes: 'Soft Musk, Sandalwood, Vanilla',
        burnTime: '40 hours',
        waxType: 'Soy wax, cotton wick',
      },
    },
    {
      name: 'Sandalwood Home',
      slug: 'sandalwood-home',
      shortDescription: 'Creamy sandalwood, cedar and a hint of orange peel.',
      description:
        'Sandalwood Home is our most grounding candle. Australian sandalwood is layered with atlas cedar, a little orange peel and creamy woods to keep it smooth. The vessel is a matte oatmeal ceramic with a wooden lid that can be used as a coaster once the candle is gone.',
      price: 279,
      stock: 6,
      image: 'sandalwood-home.svg',
      scentFamily: 'Woody & Earthy',
      isFeatured: false,
      sortOrder: 4,
      createdAt: monthsAgo(3),
      images: ['sandalwood-home.svg', 'sandalwood-home-alt.svg'],
      variants: [
        { label: '100 g', price: 239, stock: 4, isDefault: false, sortOrder: 1 },
        { label: '220 g', price: 279, stock: 2, isDefault: true, sortOrder: 2 },
      ],
      candle: {
        scentProfile: 'Smooth, creamy woods with a bright top note to keep it from feeling heavy.',
        topNotes: 'Orange Peel, Bergamot, Cardamom',
        heartNotes: 'Sandalwood, Atlas Cedar',
        baseNotes: 'Amber, Tonka, White Musk',
        burnTime: '55 hours',
        waxType: 'Soy wax, cotton wick',
      },
    },
    {
      name: 'Coastal Citrus',
      slug: 'coastal-citrus',
      shortDescription: 'Grapefruit, bergamot and white musk — bright and clean.',
      description:
        'A clean, citrusy candle for kitchens and entry tables. Grapefruit and bergamot are lifted with a soft white musk so the brightness never turns sharp. Poured in clear glass with a cream label.',
      price: 235,
      stock: 0,
      image: 'coastal-citrus.svg',
      scentFamily: 'Fresh & Coastal',
      isFeatured: false,
      sortOrder: 5,
      createdAt: monthsAgo(2),
      images: ['coastal-citrus.svg'],
      variants: [
        { label: '100 g', price: 195, stock: 0, isDefault: false, sortOrder: 1 },
        { label: '220 g', price: 235, stock: 0, isDefault: true, sortOrder: 2 },
      ],
      candle: {
        scentProfile: 'Bright, zesty and easy — the cleanest candle in the collection.',
        topNotes: 'Grapefruit, Bergamot, Lime',
        heartNotes: 'Sea Salt, Neroli',
        baseNotes: 'White Musk, Amberwood',
        burnTime: '35 hours',
        waxType: 'Soy wax, cotton wick',
      },
    },
    {
      name: 'Amber Evenings',
      slug: 'amber-evenings',
      shortDescription: 'Baked amber, tobacco leaf and a little leather.',
      description:
        'Deep, resinous and warm. Amber Evenings is built on amber, tobacco leaf and a hint of leather — the scent of a favourite armchair. Comes in a heavy ribbed glass jar with a brass-finish lid.',
      price: 295,
      stock: 12,
      image: 'amber-evenings.svg',
      scentFamily: 'Woody & Earthy',
      isFeatured: false,
      sortOrder: 6,
      createdAt: weeksAgo(6),
      images: ['amber-evenings.svg'],
      variants: [
        { label: '220 g', price: 295, stock: 12, isDefault: true, sortOrder: 1 },
        { label: '400 g', price: 395, stock: 0, isDefault: false, sortOrder: 2 },
      ],
      candle: {
        scentProfile: 'Resinous and smoky, built for slow evenings.',
        topNotes: 'Tobacco Leaf, Bay Leaf',
        heartNotes: 'Amber, Leather',
        baseNotes: 'Vanilla Absolute, Sandalwood, Benzoin',
        burnTime: '60 hours',
        waxType: 'Soy wax, cotton wick',
      },
    },
  ];

  const mugs = [
    {
      name: 'Cat Lover Mug',
      slug: 'cat-lover-mug',
      shortDescription: 'A sleepy cat curled around a warm cup of coffee.',
      description:
        'The mug cat people actually ask for twice. A hand-glazed ceramic mug printed with a dozing cat and a tiny mug of its own. The handle is pulled by hand so it fits three fingers properly, and the glaze is a soft cream that looks good full or empty. 350 ml — enough for a slow second cup.',
      price: 349,
      compareAtPrice: 499,
      stock: 22,
      image: 'cat-lover-mug.svg',
      design: 'Cat',
      isFeatured: true,
      sortOrder: 1,
      createdAt: monthsAgo(4),
      images: ['cat-lover-mug.svg', 'cat-lover-mug-alt.svg'],
      variants: [
        { label: 'Cream White', price: 349, stock: 12, isDefault: true, sortOrder: 1 },
        { label: 'Sky Blue', price: 349, stock: 10, isDefault: false, sortOrder: 2 },
      ],
      mug: {
        design: 'Cat',
        mugColor: 'Cream White',
        capacity: '350 ml',
        material: 'Glazed Stoneware',
        dishwasherSafe: true,
      },
    },
    {
      name: 'Flower Mug',
      slug: 'flower-mug',
      shortDescription: 'Daisies in a soft blush glaze with a gold rim.',
      description:
        'A cheerful, feminine mug covered in hand-painted daisies in blush and ivory, finished with a thin gold rim that catches the light. Glazed inside so coffee stains never set. Holds 400 ml and stacks neatly with its siblings.',
      price: 329,
      compareAtPrice: 449,
      stock: 16,
      image: 'flower-mug.svg',
      design: 'Flower',
      isFeatured: true,
      sortOrder: 2,
      createdAt: monthsAgo(4),
      images: ['flower-mug.svg', 'flower-mug-alt.svg'],
      variants: [
        { label: 'Blush Pink', price: 329, stock: 9, isDefault: true, sortOrder: 1 },
        { label: 'Ivory', price: 329, stock: 7, isDefault: false, sortOrder: 2 },
      ],
      mug: {
        design: 'Flower',
        mugColor: 'Blush Pink',
        capacity: '400 ml',
        material: 'Glazed Stoneware',
        dishwasherSafe: true,
      },
    },
    {
      name: 'Bear Mug',
      slug: 'bear-mug',
      shortDescription: 'A little bear who will not let go of your tea.',
      description:
        'A stout, comforting mug with a soft brown bear wrapped around the outside, peeking over the rim as if waiting for a biscuit. The base is wide and weighted so it does not tip when you reach for the teabag. 400 ml, dishwasher safe.',
      price: 339,
      compareAtPrice: 459,
      stock: 9,
      image: 'bear-mug.svg',
      design: 'Bear',
      isFeatured: true,
      isBestSeller: true,
      sortOrder: 3,
      createdAt: monthsAgo(3),
      images: ['bear-mug.svg'],
      variants: [{ label: 'Warm Brown', price: 339, stock: 9, isDefault: true, sortOrder: 1 }],
      mug: {
        design: 'Bear',
        mugColor: 'Warm Brown',
        capacity: '400 ml',
        material: 'Glazed Stoneware',
        dishwasherSafe: true,
      },
    },
    {
      name: 'Minimalist Mug',
      slug: 'minimalist-mug',
      shortDescription: 'Clean lines, matte navy, a single hairline of beige.',
      description:
        "For people who like their desk calm. A straight-sided matte ceramic mug in deep navy with one hairline of beige around the rim and a hidden Angel's Touch maker's mark under the base. The simplest mug we make and the one we drink from every day. 300 ml.",
      price: 299,
      compareAtPrice: 399,
      stock: 40,
      image: 'minimalist-mug.svg',
      design: 'Minimalist',
      isFeatured: true,
      sortOrder: 4,
      createdAt: monthsAgo(2),
      images: ['minimalist-mug.svg', 'minimalist-mug-alt.svg'],
      variants: [
        { label: 'Navy Blue', price: 299, stock: 22, isDefault: true, sortOrder: 1 },
        { label: 'Beige', price: 299, stock: 18, isDefault: false, sortOrder: 2 },
      ],
      mug: {
        design: 'Minimalist',
        mugColor: 'Navy Blue',
        capacity: '300 ml',
        material: 'Matte Stoneware',
        dishwasherSafe: true,
      },
    },
    {
      name: 'Mushroom Mug',
      slug: 'mushroom-mug',
      shortDescription: 'Forest-green glaze with a cream mushroom beside the handle.',
      description:
        'A calm botanical mug: a single hand-painted mushroom sits on a mossy green glaze, with a cream handle and a speckled foot. The shape is gently tapered so it is comfortable to hold for a full pot of tea. 350 ml.',
      price: 309,
      stock: 14,
      image: 'mushroom-mug.svg',
      design: 'Botanical',
      isFeatured: false,
      sortOrder: 5,
      createdAt: weeksAgo(6),
      images: ['mushroom-mug.svg'],
      variants: [{ label: 'Forest Green', price: 309, stock: 14, isDefault: true, sortOrder: 1 }],
      mug: {
        design: 'Botanical',
        mugColor: 'Forest Green',
        capacity: '350 ml',
        material: 'Glazed Stoneware',
        dishwasherSafe: true,
      },
    },
    {
      name: 'Sunrise Mug',
      slug: 'sunrise-mug',
      shortDescription: 'Blush and amber gradient with a sun crest above the rim.',
      description:
        'The softest mug in the collection. A blush-to-amber glaze fades up the body of the mug, topped with a small rising sun. Made for slow breakfasts and second cups of coffee. 400 ml, dishwasher safe.',
      price: 319,
      stock: 0,
      image: 'sunrise-mug.svg',
      design: 'Minimalist',
      isFeatured: false,
      sortOrder: 6,
      createdAt: weeksAgo(2),
      images: ['sunrise-mug.svg'],
      variants: [{ label: 'Blush Peach', price: 319, stock: 0, isDefault: true, sortOrder: 1 }],
      mug: {
        design: 'Minimalist',
        mugColor: 'Blush Peach',
        capacity: '400 ml',
        material: 'Glazed Stoneware',
        dishwasherSafe: true,
      },
    },
  ];

  for (const item of candles) {
    const { images, variants, candle, ...data } = item;
    await prisma.product.create({
      data: {
        ...data,
        categoryId: 1,
        images: { create: images.map((image, index) => ({ image, sortOrder: index + 1 })) },
        variants: { create: variants },
        candleDetails: { create: candle },
      },
    });
  }

  for (const item of mugs) {
    const { images, variants, mug, ...data } = item;
    await prisma.product.create({
      data: {
        ...data,
        categoryId: 2,
        images: { create: images.map((image, index) => ({ image, sortOrder: index + 1 })) },
        variants: { create: variants },
        mugDetails: { create: mug },
      },
    });
  }

  await prisma.contactMessage.create({
    data: {
      name: 'Marisol Reyes',
      email: 'marisol@example.com',
      subject: 'Candle gift set',
      message: 'Hi! Do you plan to make gift boxes for the coastal candles?',
      isRead: false,
      createdAt: daysAgo(2),
    },
  });

  await prisma.newsletterSubscriber.create({
    data: { email: 'demo@angelstouch.test', subscribedAt: daysAgo(10) },
  });

  console.log('Seed complete: 2 users, 2 categories, 12 products, 0 reviews.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
