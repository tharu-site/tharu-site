"use client";

import Image from "next/image";
import Link from "next/link";

import { useEffect, useState } from "react";

import { motion } from "framer-motion";

import { supabase } from "@/lib/supabase";

type FeaturedProduct = {
  id: string;
  name: string;
  slug: string;
};

type ProductImage = {
  id: string;
  product_id: string;
  image_url: string;
  sort_order: number;
};

export default function Hero() {
  const [products, setProducts] =
    useState<FeaturedProduct[]>([]);

  const [productImages, setProductImages] =
    useState<ProductImage[]>([]);

  const [loadingProducts, setLoadingProducts] =
    useState(true);

  /*
   * LOAD FEATURED PRODUCTS
   *
   * Featured products are now controlled
   * entirely from the Admin Products page.
   *
   * Maximum of 2 products are loaded.
   */

  useEffect(() => {
    const loadFeaturedProducts =
      async () => {
        setLoadingProducts(true);

        /*
         * Load the products marked as Featured.
         */

        const {
          data: productData,
          error: productError,
        } = await supabase
          .from("products")
          .select(
            "id, name, slug"
          )
          .eq(
            "featured",
            true
          )
          .limit(2);

        if (productError) {
          console.error(
            "Error loading featured products:",
            productError
          );

          setLoadingProducts(false);

          return;
        }

        /*
         * If there are no featured products,
         * simply show an empty featured section.
         */

        if (
          !productData ||
          productData.length === 0
        ) {
          setProducts([]);
          setProductImages([]);
          setLoadingProducts(false);

          return;
        }

        /*
         * Keep the database order.
         *
         * Since there are only two featured
         * products, no additional ordering
         * system is necessary.
         */

        setProducts(
          productData
        );

        /*
         * Get the gallery images for the
         * featured products.
         */

        const productIds =
          productData.map(
            (product) =>
              product.id
          );

        const {
          data: imageData,
          error: imageError,
        } = await supabase
          .from("product_images")
          .select(
            `
              id,
              product_id,
              image_url,
              sort_order
            `
          )
          .in(
            "product_id",
            productIds
          )
          .order(
            "sort_order",
            {
              ascending: true,
            }
          );

        if (imageError) {
          console.error(
            "Error loading featured product images:",
            imageError
          );
        }

        setProductImages(
          imageData || []
        );

        setLoadingProducts(false);
      };

    loadFeaturedProducts();
  }, []);

  /*
   * GET PRIMARY IMAGE FOR A PRODUCT
   *
   * The first product_images record
   * becomes the homepage image.
   */

  const getPrimaryImage = (
    productId: string
  ) => {
    const image =
      productImages.find(
        (item) =>
          item.product_id ===
          productId
      );

    return (
      image?.image_url ||
      "/hero-bg.jpg"
    );
  };

  return (
    <>
      {/* ================================================== */}
      {/* HERO */}
      {/* ================================================== */}

      <section className="relative flex min-h-[72vh] flex-col items-center justify-center overflow-hidden px-6 pb-6 pt-20 text-center md:min-h-screen md:pb-40 md:pt-40">

        {/* BACKGROUND */}

        <div className="absolute inset-0">

          <Image
            src="/hero-bg.jpg"
            alt="THARU Background"
            fill
            priority
            className="object-cover"
          />

          {/* DARK OVERLAY */}

          <div className="absolute inset-0 bg-black/65" />

          {/* SOFT GLOW */}

          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.10),transparent_55%)]" />

        </div>

        {/* HERO CONTENT */}

        <motion.div
          initial={{
            opacity: 0,
            y: 80,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: 1.2,
          }}
          className="relative z-10 max-w-5xl"
        >

          {/* ORIGINIS */}

          <p className="mb-3 text-sm font-light tracking-[0.35em] text-neutral-200 md:mb-6 md:text-2xl md:tracking-[0.4em]">
            ORIGINIS
          </p>

          {/* HEADLINE */}

          <h1 className="mx-auto max-w-xl text-3xl font-light leading-tight tracking-tight md:max-w-5xl md:text-7xl">
            Modern watches built with bold restraint.
          </h1>

          {/* DESCRIPTION */}

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-neutral-400 md:mt-8 md:max-w-2xl md:text-lg">
            Limited to 120 pieces - no restock.
            Clean design, balanced proportions,
            and a quiet sense of presence.
          </p>

          {/* BUTTON */}

          <div className="mt-5 flex justify-center md:mt-12">

            <Link
              href="/shop"
              className="rounded-full border border-white bg-white px-7 py-3 text-sm font-medium text-black transition hover:bg-neutral-200"
            >
              EXPLORE COLLECTION
            </Link>

          </div>

        </motion.div>

      </section>

      {/* ================================================== */}
      {/* FEATURED PRODUCTS */}
      {/* ================================================== */}

      <motion.section
        initial={{
          opacity: 0,
          y: 80,
        }}
        whileInView={{
          opacity: 1,
          y: 0,
        }}
        transition={{
          duration: 1.1,
        }}
        viewport={{
          once: true,
        }}
        className="relative z-10 mx-auto -mt-28 w-full max-w-5xl px-6 pb-20 md:mt-12 md:pb-24"
      >

        <div className="grid grid-cols-2 gap-4 md:gap-8">

          {loadingProducts ? (

            /*
             * LOADING STATE
             */

            <>
              <div className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-3 md:rounded-[32px] md:p-4">

                <div className="relative flex h-[170px] items-center justify-center overflow-hidden rounded-[20px] bg-black md:h-[420px] md:rounded-[24px]">

                  <p className="text-[9px] uppercase tracking-[0.2em] text-neutral-700">
                    Loading
                  </p>

                </div>

              </div>

              <div className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-3 md:rounded-[32px] md:p-4">

                <div className="relative flex h-[170px] items-center justify-center overflow-hidden rounded-[20px] bg-black md:h-[420px] md:rounded-[24px]">

                  <p className="text-[9px] uppercase tracking-[0.2em] text-neutral-700">
                    Loading
                  </p>

                </div>

              </div>
            </>

          ) : products.length === 0 ? (

            /*
             * NO FEATURED PRODUCTS
             *
             * Nothing is rendered here.
             */

            null

          ) : (

            /*
             * FEATURED PRODUCTS
             */

            products.map(
              (product) => (

                <div
                  key={product.id}
                  className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-3 md:rounded-[32px] md:p-4"
                >

                  {/* PRODUCT IMAGE */}

                  <div className="relative h-[170px] overflow-hidden rounded-[20px] bg-black md:h-[420px] md:rounded-[24px]">

                    <img
                      src={getPrimaryImage(
                        product.id
                      )}
                      alt={product.name}
                      className="h-full w-full bg-black object-contain"
                    />

                  </div>

                  {/* PRODUCT INFO */}

                  <div className="flex items-center justify-between px-1 pt-4 md:px-2 md:pt-5">

                    <div className="min-w-0 pr-2">

                      <h3 className="truncate text-xs font-light md:text-2xl">
                        {product.name}
                      </h3>

                      <p className="mt-1 text-[10px] text-neutral-400 md:text-sm">
                        Featured Collection
                      </p>

                    </div>

                    <Link
                      href={`/shop/${product.id}`}
                      className="shrink-0 rounded-full border border-neutral-700 px-3 py-1 text-[9px] transition hover:border-white md:px-4 md:py-1.5 md:text-sm"
                    >
                      Buy Now
                    </Link>

                  </div>

                </div>

              )
            )

          )}

        </div>

      </motion.section>
    </>
  );
}