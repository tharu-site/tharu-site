
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Playfair_Display } from "next/font/google";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

import { supabase } from "@/lib/supabase";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

type Product = {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  price: number;
  stock: number;
  display_order: number | null;
  is_sold_out: boolean;
  black_image: string | null;
  brown_image: string | null;
};

type ProductImage = {
  product_id: string;
  image_url: string;
  sort_order: number;
};

export default function ShopPage() {
  const [products, setProducts] =
    useState<Product[]>([]);

  const [productImages, setProductImages] =
    useState<ProductImage[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setError("");

      /*
       * LOAD PRODUCTS
       *
       * Products are displayed according to
       * the order selected by the admin.
       */

      const { data, error } = await supabase
        .from("products")
        .select(`
          id,
          name,
          slug,
          short_description,
          description,
          price,
          stock,
          display_order,
          is_sold_out,
          black_image,
          brown_image
        `)
        .order("display_order", {
          ascending: true,
          nullsFirst: false,
        })
        .order("created_at", {
          ascending: true,
        })
        .order("id", {
          ascending: true,
        });

      if (error) {
        console.error(
          "Error loading shop products:",
          error
        );

        setError("Unable to load products.");
        setLoading(false);
        return;
      }

      /*
       * LOAD PRODUCT GALLERY
       */

      const {
        data: galleryData,
        error: galleryError,
      } = await supabase
        .from("product_images")
        .select("product_id, image_url, sort_order")
        .order("sort_order", {
          ascending: true,
        });

      if (galleryError) {
        console.error(
          "Error loading product gallery:",
          galleryError
        );

        setProductImages([]);
      } else {
        setProductImages(
          (galleryData || []).filter(
            (image) =>
              image.image_url &&
              image.image_url.trim() !== ""
          )
        );
      }

      setProducts(data || []);
      setLoading(false);
    };

    fetchProducts();
  }, []);

  /*
   * GET PRODUCT IMAGE
   *
   * Use the first gallery image.
   * Fall back to legacy images if necessary.
   */

  const getProductImage = (product: Product) => {
    const galleryImage = productImages
      .filter(
        (image) => image.product_id === product.id
      )
      .sort(
        (a, b) => a.sort_order - b.sort_order
      )[0];

    return (
      galleryImage?.image_url ||
      product.black_image ||
      product.brown_image ||
      ""
    );
  };

  return (
    <main className="min-h-screen bg-[#0d0d0d] text-white">

      <Navbar />

      <section className="px-4 pb-24 pt-28 md:px-10 md:pt-32">

        <div className="mx-auto max-w-7xl">

          {/* SHOP HEADING */}

          <div
            className={`${playfair.className} mb-10 text-center md:mb-16`}
          >

            <h1 className="text-4xl font-normal tracking-[0.2em] text-white md:text-6xl">
              SHOP
            </h1>

            <p className="mt-3 text-base font-normal tracking-wide text-neutral-400 md:mt-4 md:text-lg">
              Explore the Tharu collection
            </p>

          </div>

          {/* LOADING */}

          {loading && (
            <div className="py-24 text-center">

              <p className="text-xs uppercase tracking-[0.3em] text-neutral-600">
                Loading collection...
              </p>

            </div>
          )}

          {/* ERROR */}

          {!loading && error && (
            <div className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-10 text-center">

              <p className="text-sm text-neutral-400">
                {error}
              </p>

            </div>
          )}

          {/* EMPTY */}

          {!loading &&
            !error &&
            products.length === 0 && (
              <div className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-12 text-center">

                <h2 className="text-2xl font-light">
                  Collection coming soon
                </h2>

                <p className="mt-3 text-sm text-neutral-500">
                  New THARU pieces will appear here.
                </p>

              </div>
            )}

          {/* PRODUCTS */}

          {!loading &&
            !error &&
            products.length > 0 && (
              <div
                className={`mx-auto grid gap-x-3 gap-y-8 md:gap-8 ${
                  products.length === 1
                    ? "max-w-xl grid-cols-1"
                    : products.length === 2
                    ? "max-w-5xl grid-cols-2"
                    : "max-w-7xl grid-cols-2 lg:grid-cols-3"
                }`}
              >

                {products.map((product) => {

                  const image = getProductImage(product);

                  /*
                   * SOLD OUT STATUS
                   */

                  const outOfStock =
                    product.is_sold_out ||
                    product.stock <= 0;

                  return (
                    <Link
                      key={product.id}
                      href={`/shop/${product.id}`}
                      className="group min-w-0"
                    >

                      {/* IMAGE */}

                      <div className="relative overflow-hidden rounded-[16px] border border-neutral-800 bg-black md:rounded-[30px]">

                        <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] md:rounded-[24px]">

                          {image ? (

                            <img
                              src={image}
                              alt={product.name}
                              className={`h-full w-full object-cover transition duration-700 group-hover:scale-[1.03] ${
                                outOfStock
                                  ? "opacity-60"
                                  : ""
                              }`}
                            />

                          ) : (

                            <div className="flex h-full items-center justify-center">

                              <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-700 md:text-xs">
                                No image
                              </p>

                            </div>

                          )}

                          {/* SOLD OUT BADGE */}

                          {outOfStock && (
                            <div className="absolute left-2 top-2 rounded-full border border-neutral-700 bg-black/80 px-2 py-1 text-[8px] uppercase tracking-wider text-neutral-300 backdrop-blur md:left-5 md:top-5 md:px-4 md:py-2 md:text-[10px] md:tracking-[0.2em]">
                              Sold Out
                            </div>
                          )}

                        </div>

                      </div>

                      {/* INFORMATION */}

                      <div className="mt-3 md:mt-6">

                        <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between md:gap-5">

                          <div className="min-w-0">

                            <h2 className="break-words text-sm font-light sm:text-base md:text-xl">
                              {product.name}
                            </h2>

                            <p className="mt-1 line-clamp-2 max-w-sm text-[11px] leading-relaxed text-neutral-500 md:mt-2 md:line-clamp-none md:text-sm">
                              {product.short_description}
                            </p>

                          </div>

                          <p className="shrink-0 text-xs text-white md:text-sm">
                            ₦
                            {Number(
                              product.price
                            ).toLocaleString()}
                          </p>

                        </div>

                        {/* VIEW PRODUCT */}

                        <div className="mt-3 flex items-center justify-between gap-1 border-t border-neutral-900 pt-3 md:mt-5 md:pt-4">

                          <span className="text-[8px] uppercase tracking-[0.15em] text-neutral-600 md:text-[10px] md:tracking-[0.25em]">
                            View Product
                          </span>

                          <span className="text-sm text-neutral-600 transition group-hover:translate-x-1 group-hover:text-white md:text-base">
                            →
                          </span>

                        </div>

                      </div>

                    </Link>
                  );
                })}

              </div>
            )}

        </div>

      </section>

      <Footer />

    </main>
  );
}
