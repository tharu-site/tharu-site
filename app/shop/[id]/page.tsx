"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

import { useCart } from "@/components/CartContext";
import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  slug: string;

  short_description: string | null;
  description: string | null;

  price: number;
  stock: number;

  /*
   * MANUAL SOLD OUT STATUS
   */
  is_sold_out: boolean;

  /*
   * LEGACY STRAP IMAGES
   *
   * These are kept so existing strap-based
   * products continue working.
   */
  black_image: string | null;
  brown_image: string | null;

  case_diameter: string | null;
  case_height: string | null;
  lug_to_lug: string | null;
  crystal: string | null;
  case_material: string | null;
  movement: string | null;
  water_resistance: string | null;
  strap_width: string | null;
  strap_material: string | null;
};

type ProductImage = {
  id: string;
  image_url: string;
  sort_order: number;
  variant_label: string | null;
};

export default function ProductPage() {
  const router = useRouter();
  const params = useParams();

  const productId =
    params.id as string;

  const { addToCart } =
    useCart();

  const [product, setProduct] =
    useState<Product | null>(null);

  const [productImages, setProductImages] =
    useState<ProductImage[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  /*
   * LEGACY STRAP SELECTION
   *
   * Used only for older products that
   * still use black_image / brown_image.
   */
  const [strap, setStrap] =
    useState<"black" | "brown">(
      "black"
    );

  /*
   * GENERIC VARIANT SELECTION
   *
   * Example:
   * Black / White / Gold
   */
  const [selectedVariant, setSelectedVariant] =
    useState<string | null>(null);

  const [selectedImageIndex, setSelectedImageIndex] =
    useState(0);

  const [quantity, setQuantity] =
    useState(1);

  /*
   * LOAD PRODUCT + GALLERY
   */

  useEffect(() => {
    const fetchProduct = async () => {
      if (!productId) return;

      setLoading(true);
      setError("");

      const {
        data,
        error,
      } = await supabase
        .from("products")
        .select("*")
        .eq("id", productId)
        .single();

      if (error) {
  const errorMessage = [
    error.message
      ? `Message: ${error.message}`
      : "",
    error.code
      ? `Code: ${error.code}`
      : "",
    error.details
      ? `Details: ${error.details}`
      : "",
    error.hint
      ? `Hint: ${error.hint}`
      : "",
    `Product ID: ${productId}`,
  ]
    .filter(Boolean)
    .join("\n");

  setError(
    `Unable to load this product.\n\n${errorMessage}`
  );

  setLoading(false);

  return;
}

setProduct(data);

      /*
       * LOAD PRODUCT GALLERY
       *
       * variant_label is included so the
       * customer can select product variants.
       */

      const {
        data: galleryData,
        error: galleryError,
      } = await supabase
        .from("product_images")
        .select(
          "id, image_url, sort_order, variant_label"
        )
        .eq(
          "product_id",
          productId
        )
        .order(
          "sort_order",
          {
            ascending: true,
          }
        );

      if (galleryError) {
        console.error(
          "Error loading product gallery:",
          galleryError
        );
      }

      /*
       * Only use gallery records with
       * valid image URLs.
       */

      const gallery: ProductImage[] =
        (galleryData || [])
          .filter(
            (image) =>
              image.image_url &&
              image.image_url.trim() !== ""
          )
          .map(
            (image) => ({
              id: image.id,
              image_url:
                image.image_url,
              sort_order:
                image.sort_order,
              variant_label:
                image.variant_label ??
                null,
            })
          );

      setProductImages(
        gallery
      );

      /*
       * Determine available generic
       * variants.
       *
       * Blank labels are ignored.
       */

      const variants = Array.from(
        new Set(
          gallery
            .map(
              (image) =>
                image.variant_label?.trim() ||
                ""
            )
            .filter(Boolean)
        )
      );

      /*
       * Automatically select the first
       * variant when variants exist.
       */

      if (
        variants.length > 0
      ) {
        setSelectedVariant(
          variants[0]
        );
      } else {
        setSelectedVariant(
          null
        );
      }

      /*
       * Reset gallery selection whenever
       * a new product is loaded.
       */

      setSelectedImageIndex(0);

      setLoading(false);
    };

    fetchProduct();
  }, [productId]);

  /*
   * LOADING
   */

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0d0d0d] text-white">

        <Navbar />

        <div className="flex min-h-screen items-center justify-center">

          <p className="text-xs uppercase tracking-[0.3em] text-neutral-600">
            Loading product...
          </p>

        </div>

      </main>
    );
  }

  /*
   * PRODUCT NOT FOUND
   */

  if (!product) {
    return (
      <main className="min-h-screen bg-[#0d0d0d] text-white">

        <Navbar />

        <div className="flex min-h-screen items-center justify-center px-6 text-center">

          <div>

            <h1 className="text-4xl font-light">
              Product not found
            </h1>

            <p className="mt-4 text-sm text-neutral-500">
              {error ||
                "This product could not be found."}
            </p>

            <Link
              href="/shop"
              className="mt-8 inline-block rounded-full border border-neutral-700 px-6 py-3 text-xs uppercase tracking-[0.2em] transition hover:border-white"
            >
              Back To Shop
            </Link>

          </div>

        </div>

      </main>
    );
  }

  /*
 * DETERMINE WHETHER GENERIC VARIANTS
 * EXIST.
 *
 * Only non-empty variant labels count.
 */

const variantLabels = Array.from(
  new Set(
    productImages
      .map(
        (image) =>
          image.variant_label?.trim() || ""
      )
      .filter(Boolean)
  )
);

const hasVariants =
  variantLabels.length > 0;

  /*
   * DETERMINE WHETHER THIS PRODUCT
   * STILL USES LEGACY STRAP OPTIONS.
   */

  const hasBlackStrap =
    Boolean(product.black_image);

  const hasBrownStrap =
    Boolean(product.brown_image);

  const hasStrapOptions =
    hasBlackStrap ||
    hasBrownStrap;

  /*
   * GALLERY
   *
   * The product_images table is the
   * primary source.
   *
   * If there are generic variants,
   * only images belonging to the selected
   * variant are displayed.
   *
   * If there are no variants, all images
   * are displayed.
   */

  const galleryImages: ProductImage[] =
  productImages.length > 0
    ? hasVariants &&
      selectedVariant
      ? productImages.filter(
          (image) =>
            image.variant_label?.trim() ===
            selectedVariant
        )
      : productImages
    : (
        [
          product.black_image
            ? {
                id: "legacy-black",
                image_url:
                  product.black_image,
                sort_order: 0,
                variant_label:
                  "Black",
              }
            : null,

          product.brown_image
            ? {
                id: "legacy-brown",
                image_url:
                  product.brown_image,
                sort_order: 1,
                variant_label:
                  "Brown",
              }
            : null,
        ].filter(Boolean) as ProductImage[]
      );

  /*
   * Keep selected image index valid.
   */

  const safeImageIndex =
    galleryImages.length > 0
      ? Math.min(
          selectedImageIndex,
          galleryImages.length - 1
        )
      : 0;

  const currentImage =
    galleryImages[
      safeImageIndex
    ]?.image_url ||
    product.black_image ||
    product.brown_image ||
    "";

  /*
   * SOLD OUT
   */

  const outOfStock =
    product.is_sold_out ||
    product.stock <= 0;

  /*
   * Change gallery image.
   */

  const handleImageSelect = (
    index: number
  ) => {
    setSelectedImageIndex(index);

    /*
     * Legacy strap synchronization.
     *
     * This only matters for old products
     * without generic variants.
     */

    const selectedImage =
      galleryImages[index]?.image_url;

    if (
      !hasVariants &&
      selectedImage &&
      product.black_image &&
      selectedImage ===
        product.black_image
    ) {
      setStrap("black");
    }

    if (
      !hasVariants &&
      selectedImage &&
      product.brown_image &&
      selectedImage ===
        product.brown_image
    ) {
      setStrap("brown");
    }
  };

  /*
   * Change generic variant.
   */

  const handleVariantChange = (
    variant: string
  ) => {
    setSelectedVariant(
      variant
    );

    /*
     * Always start at the first
     * image of the newly selected
     * variant.
     */

    setSelectedImageIndex(0);
  };

  /*
   * Change legacy strap.
   */

  const handleStrapChange = (
    selectedStrap:
      | "black"
      | "brown"
  ) => {
    setStrap(
      selectedStrap
    );

    const strapImage =
      selectedStrap ===
      "black"
        ? product.black_image
        : product.brown_image;

    if (!strapImage) return;

    const matchingIndex =
      galleryImages.findIndex(
        (image) =>
          image.image_url ===
          strapImage
      );

    if (
      matchingIndex >= 0
    ) {
      setSelectedImageIndex(
        matchingIndex
      );
    }
  };

  /*
   * ADD TO CART
   */

  const handleAddToCart = () => {
    if (outOfStock) return;

    /*
     * Generic variant products
     * use the selected variant.
     *
     * Legacy products continue using
     * their old strap system.
     */

    const cartName =
      hasVariants &&
      selectedVariant
        ? `${product.name} (${selectedVariant})`
        : hasStrapOptions
        ? `${product.name} (${strap} strap)`
        : product.name;

    const cartId =
      hasVariants &&
      selectedVariant
        ? `${product.id}-${selectedVariant
            .toLowerCase()
            .replace(
              /\s+/g,
              "-"
            )}`
        : hasStrapOptions
        ? `${product.id}-${strap}`
        : product.id;

    addToCart({
      id: cartId,

      name: cartName,

      price:
        `₦${Number(
          product.price
        ).toLocaleString()}`,

      image: currentImage,

      quantity,
    });

    router.push("/cart");
  };

  /*
   * BUY NOW
   */

  const handleBuyNow = () => {
    if (outOfStock) return;

    const cartName =
      hasVariants &&
      selectedVariant
        ? `${product.name} (${selectedVariant})`
        : hasStrapOptions
        ? `${product.name} (${strap} strap)`
        : product.name;

    const cartId =
      hasVariants &&
      selectedVariant
        ? `${product.id}-${selectedVariant
            .toLowerCase()
            .replace(
              /\s+/g,
              "-"
            )}`
        : hasStrapOptions
        ? `${product.id}-${strap}`
        : product.id;

    addToCart({
      id: cartId,

      name: cartName,

      price:
        `₦${Number(
          product.price
        ).toLocaleString()}`,

      image: currentImage,

      quantity,
    });

    router.push("/cart");
  };

  /*
   * TECHNICAL SPECIFICATIONS
   */

  const specs = [
    [
      "Case Diameter",
      product.case_diameter,
    ],
    [
      "Case Height",
      product.case_height,
    ],
    [
      "Lug-to-Lug",
      product.lug_to_lug,
    ],
    [
      "Crystal",
      product.crystal,
    ],
    [
      "Case Material",
      product.case_material,
    ],
    [
      "Movement",
      product.movement,
    ],
    [
      "Water Resistance",
      product.water_resistance,
    ],
    [
      "Strap Width",
      product.strap_width,
    ],
    [
      "Strap Material",
      product.strap_material,
    ],
  ].filter(
    ([, value]) => value
  );

  return (
    <main className="min-h-screen bg-[#0d0d0d] text-white">

      <Navbar />

      <section className="px-6 pb-20 pt-28 md:px-10 md:pt-32">

        <div className="mx-auto grid max-w-7xl items-start gap-12 md:grid-cols-2 md:gap-20">

          {/* IMAGE + GALLERY */}

          <div className="self-start">

            {/* MAIN IMAGE */}

            <div className="overflow-hidden rounded-[32px] border border-neutral-800 bg-black">

              <div className="relative aspect-square w-full overflow-hidden rounded-[30px]">

                {currentImage ? (

                  <img
                    src={currentImage}
                    alt={product.name}
                    className={`h-full w-full object-cover ${
                      outOfStock
                        ? "opacity-60"
                        : ""
                    }`}
                  />

                ) : (

                  <div className="flex h-full items-center justify-center">

                    <p className="text-xs uppercase tracking-[0.2em] text-neutral-700">
                      No image available
                    </p>

                  </div>

                )}

                {/* SOLD OUT BADGE */}

                {outOfStock && (
                  <div className="absolute left-5 top-5 rounded-full border border-white/20 bg-black/80 px-4 py-2 backdrop-blur-md">

                    <span className="text-[10px] uppercase tracking-[0.25em] text-white">
                      Sold Out
                    </span>

                  </div>
                )}

              </div>

            </div>

            {/* THUMBNAILS */}

            {galleryImages.length > 1 && (
              <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">

                {galleryImages.map(
                  (
                    image,
                    index
                  ) => (
                    <button
                      key={image.id}
                      type="button"
                      onClick={() =>
                        handleImageSelect(
                          index
                        )
                      }
                      className={`relative aspect-square overflow-hidden rounded-2xl border bg-black transition ${
                        index ===
                        safeImageIndex
                          ? "border-white"
                          : "border-neutral-800 hover:border-neutral-500"
                      }`}
                    >

                      <img
                        src={
                          image.image_url
                        }
                        alt={`${product.name} ${index + 1}`}
                        className="h-full w-full object-cover"
                      />

                    </button>
                  )
                )}

              </div>
            )}

          </div>

          {/* INFO */}

          <div className="flex flex-col justify-center">

            <p className="mb-4 text-sm uppercase tracking-[0.3em] text-neutral-500">
              THARU
            </p>

            <h1 className="text-4xl font-light leading-tight md:text-6xl">
              {product.name}
            </h1>

            {product.description && (
              <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-neutral-300">
                {product.description}
              </p>
            )}

            {/* PRICE */}

            <div className="mt-8">

              <p className="text-4xl text-white">
                ₦
                {Number(
                  product.price
                ).toLocaleString()}
              </p>

              <p className="mt-3 text-xs uppercase tracking-[0.35em] text-neutral-500">
                Official Retail Price
              </p>

            </div>

            {/* STOCK / SOLD OUT */}

            <div className="mt-6">

              {outOfStock ? (

                <div className="rounded-2xl border border-neutral-800 bg-neutral-950 px-5 py-4">

                  <p className="text-sm uppercase tracking-[0.2em] text-white">
                    Currently Sold Out
                  </p>

                  <p className="mt-2 text-xs text-neutral-600">
                    This product is currently unavailable for purchase.
                  </p>

                </div>

              ) : (

                <p className="text-sm text-neutral-500">
                  {product.stock} pieces available
                </p>

              )}

            </div>

            {/* GENERIC VARIANT OPTIONS */}

            {hasVariants && (
              <div className="mt-10">

                <p className="mb-4 text-sm uppercase tracking-[0.2em] text-neutral-500">
                  Variant
                </p>

                <div className="flex flex-wrap gap-3">

                  {variantLabels.map(
                    (variant) => (
                      <button
                        key={variant}
                        type="button"
                        onClick={() =>
                          handleVariantChange(
                            variant
                          )
                        }
                        className={`rounded-full border px-6 py-2 text-sm transition ${
                          selectedVariant ===
                          variant
                            ? "border-white bg-white text-black"
                            : "border-neutral-700 text-white hover:border-white"
                        }`}
                      >
                        {variant}
                      </button>
                    )
                  )}

                </div>

              </div>
            )}

            {/* LEGACY STRAP OPTIONS */}

            {!hasVariants &&
              hasStrapOptions && (
                <div className="mt-10">

                  <p className="mb-4 text-sm uppercase tracking-[0.2em] text-neutral-500">
                    Strap Colour
                  </p>

                  <div className="flex gap-4">

                    <button
                      type="button"
                      onClick={() =>
                        handleStrapChange(
                          "black"
                        )
                      }
                      disabled={
                        !product.black_image
                      }
                      className={`rounded-full border px-6 py-2 text-sm transition ${
                        strap ===
                        "black"
                          ? "border-white bg-white text-black"
                          : "border-neutral-700 text-white hover:border-white"
                      } ${
                        !product.black_image
                          ? "cursor-not-allowed opacity-40"
                          : ""
                      }`}
                    >
                      Black
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleStrapChange(
                          "brown"
                        )
                      }
                      disabled={
                        !product.brown_image
                      }
                      className={`rounded-full border px-6 py-2 text-sm transition ${
                        strap ===
                        "brown"
                          ? "border-white bg-white text-black"
                          : "border-neutral-700 text-white hover:border-white"
                      } ${
                        !product.brown_image
                          ? "cursor-not-allowed opacity-40"
                          : ""
                      }`}
                    >
                      Brown
                    </button>

                  </div>

                </div>
              )}

            {/* QUANTITY */}

            {!outOfStock && (
              <div className="mt-10">

                <p className="mb-4 text-sm uppercase tracking-[0.2em] text-neutral-500">
                  Quantity
                </p>

                <div className="flex w-fit items-center rounded-full border border-neutral-700">

                  <button
                    type="button"
                    onClick={() =>
                      setQuantity(
                        (prev) =>
                          Math.max(
                            1,
                            prev - 1
                          )
                      )
                    }
                    className="px-5 py-2 text-lg transition hover:bg-white hover:text-black"
                  >
                    −
                  </button>

                  <span className="min-w-[50px] text-center text-sm">
                    {quantity}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setQuantity(
                        (prev) =>
                          Math.min(
                            product.stock,
                            prev + 1
                          )
                      )
                    }
                    disabled={
                      quantity >=
                      product.stock
                    }
                    className="px-5 py-2 text-lg transition hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    +
                  </button>

                </div>

              </div>
            )}

            {/* BUTTONS */}

            <div className="mt-10 flex flex-col gap-4">

              <button
                type="button"
                onClick={
                  handleBuyNow
                }
                disabled={
                  outOfStock
                }
                className="rounded-full bg-white px-8 py-4 text-sm font-medium uppercase tracking-[0.2em] text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500"
              >
                {outOfStock
                  ? "Sold Out"
                  : "Buy Now"}
              </button>

              <button
                type="button"
                onClick={
                  handleAddToCart
                }
                disabled={
                  outOfStock
                }
                className="rounded-full border border-neutral-700 px-8 py-4 text-sm font-medium uppercase tracking-[0.2em] text-white transition hover:border-white disabled:cursor-not-allowed disabled:border-neutral-800 disabled:text-neutral-600"
              >
                {outOfStock
                  ? "Unavailable"
                  : "Add To Cart"}
              </button>

            </div>

            {/* DELIVERY */}

            {!outOfStock && (
              <p className="mt-6 text-center text-xs uppercase tracking-[0.2em] text-neutral-600">
                Delivery takes 3–5 business days
              </p>
            )}

            {/* SPECS */}

            {specs.length > 0 && (
              <div className="mt-16 border-t border-neutral-800 pt-10">

                <h2 className="mb-8 text-2xl font-light">
                  Technical Specifications
                </h2>

                <div className="space-y-5">

                  {specs.map(
                    ([label, value]) => (
                      <div
                        key={label}
                        className="flex items-center justify-between gap-6 border-b border-neutral-800 pb-4"
                      >

                        <p className="text-neutral-500">
                          {label}
                        </p>

                        <p className="text-right text-white">
                          {value}
                        </p>

                      </div>
                    )
                  )}

                </div>

              </div>
            )}

          </div>

        </div>

      </section>

      <Footer />

    </main>
  );
}