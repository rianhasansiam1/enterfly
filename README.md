This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Meta Pixel

Set `NEXT_PUBLIC_META_PIXEL_ID` to the numeric Pixel ID in `.env.local` and in
the deployment environment **before building**. Restart the development server
or rebuild after changes. Leave it empty to disable tracking. This value is
public. Keep Conversions API access tokens out of browser configuration.

The storefront records `PageView` on navigation, `ViewContent` on product
details, `AddToCart` on successful additions and `InitiateCheckout` on the
first nonempty checkout preview. `Purchase` uses the server's order total and
currency when the order is placed, including cash on delivery. Refreshing a
receipt does not repeat it.

To verify a deployment, use Test Events in Meta Events Manager and navigate
between products. Check for one page view per navigation and one cart event
per added product. Browsers with Global Privacy Control or Do Not Track
enabled skip the Pixel.

Run `npx tsx --test tests/meta-pixel.test.ts` for local checks without sending events to Meta.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.




after creating model: npx prisma migrate dev --name adadsasdad
Generate Prisma Client: npx prisma generate

npx prisma format
npx prisma validate
npx prisma migrate dev --name init
npx prisma generate

npx prisma studio


Never calculate order price from frontend-submitted price.
Frontend can send productId and quantity only.
Backend must fetch product price from database and calculate total securely.
