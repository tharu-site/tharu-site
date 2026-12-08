"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  Star,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Save,
  X,
} from "lucide-react";

import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  price: number;
  stock: number;
  black_image: string | null;
  brown_image: string | null;
  featured: boolean;
  display_order: number | null;
  case_diameter: string | null;
  case_height: string | null;
  lug_to_lug: string | null;
  crystal: string | null;
  case_material: string | null;
  movement: string | null;
  water_resistance: string | null;
  strap_width: string | null;
  strap_material: string | null;
  created_at: string;
  updated_at: string;
};

type ProductImage = {
  id: string;
  product_id: string;
  image_url: string;
  sort_order: number;
};

/*
 * GET STORAGE PATH FROM SUPABASE PUBLIC URL
 *
 * Example:
 *
 * https://xxxxx.supabase.co/storage/v1/object/public/
 * product-images/products/example.jpg
 *
 * becomes:
 *
 * products/example.jpg
 */

const getStoragePath = (
  publicUrl: string | null
) => {
  if (!publicUrl) {
    return null;
  }

  const marker =
    "/storage/v1/object/public/product-images/";

  const index =
    publicUrl.indexOf(marker);

  if (index === -1) {
    return null;
  }

  const path =
    publicUrl.slice(
      index + marker.length
    );

  if (!path.startsWith("products/")) {
    return null;
  }

  return decodeURIComponent(path);
};

/*
 * DELETE PRODUCT IMAGES FROM STORAGE
 *
 * This now checks the new product_images
 * gallery as well as the old legacy fields.
 */

const deleteProductImages = async (
  product: Product,
  galleryImages: ProductImage[]
) => {
  const galleryPaths =
    galleryImages
      .map((image) =>
        getStoragePath(
          image.image_url
        )
      )
      .filter(
        (path): path is string =>
          Boolean(path)
      );

  const legacyPaths = [
    getStoragePath(
      product.black_image
    ),
    getStoragePath(
      product.brown_image
    ),
  ].filter(
    (path): path is string =>
      Boolean(path)
  );

  /*
   * Combine all paths and remove duplicates.
   */

  const uniquePaths = [
    ...new Set([
      ...galleryPaths,
      ...legacyPaths,
    ]),
  ];

  if (uniquePaths.length === 0) {
    return {
      success: true,
    };
  }

  const {
    error,
  } = await supabase.storage
    .from("product-images")
    .remove(uniquePaths);

  if (error) {
    console.error(
      "Storage cleanup error:",
      error
    );

    return {
      success: false,
      error,
    };
  }

  return {
    success: true,
  };
};

export default function ProductsAdminPage() {
  const [products, setProducts] =
    useState<Product[]>([]);

  const [productImages, setProductImages] =
    useState<ProductImage[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  const [featuredId, setFeaturedId] =
    useState<string | null>(null);

  const [error, setError] =
    useState("");

  const [success, setSuccess] = useState("");
  const [arranging, setArranging] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [originalOrder, setOriginalOrder] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  /*
   * LOAD PRODUCTS
   */

  useEffect(() => {
    const fetchProducts = async () => {
      setError("");

      /*
       * Load products.
       */

      const {
        data: productData,
        error: productError,
      } = await supabase
        .from("products")
        .select("*")
        .order("display_order", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true })
        .order("id", { ascending: true });

      if (productError) {
        console.error(
          "Error loading products:",
          productError
        );

        setError(
          "Unable to load products."
        );

        setLoading(false);

        return;
      }

      /*
       * Load the product gallery.
       */

      const {
        data: imageData,
        error: imageError,
      } = await supabase
        .from("product_images")
        .select(
          "id, product_id, image_url, sort_order"
        )
        .order("sort_order", {
          ascending: true,
        });

      if (imageError) {
        console.error(
          "Error loading product images:",
          imageError
        );

        /*
         * We don't completely fail the page
         * because existing products may still
         * have legacy images.
         */
      }

      setProducts(
        productData || []
      );

      setProductImages(
        imageData || []
      );

      setLoading(false);
    };

    fetchProducts();
  }, []);

  /*
   * GET PRIMARY PRODUCT IMAGE
   *
   * New products use product_images.
   *
   * Existing products can still fall back
   * to black_image.
   */

  const getPrimaryImage = (
    product: Product
  ) => {
    const galleryImage =
      productImages.find(
        (image) =>
          image.product_id ===
          product.id
      );

    if (galleryImage) {
      return galleryImage.image_url;
    }

    return (
      product.black_image ||
      product.brown_image ||
      null
    );
  };

  const startArranging = () => {
    setError("");
    setSuccess("");
    setOriginalOrder(products.map((product) => product.id));
    setArranging(true);
  };

  const moveProduct = (index: number, direction: number) => {
    if (!arranging || savingOrder) return;
    setProducts((previous) => {
      const next = index + direction;
      if (next < 0 || next >= previous.length) return previous;
      const updated = [...previous];
      [updated[index], updated[next]] = [updated[next], updated[index]];
      return updated;
    });
  };

  const handleProductDrop = (sourceId: string, targetId: string) => {
    setDraggedId(null);
    if (!arranging || savingOrder || sourceId === targetId) return;
    setProducts((previous) => {
      const from = previous.findIndex((p) => p.id === sourceId);
      const to = previous.findIndex((p) => p.id === targetId);
      if (from < 0 || to < 0) return previous;
      const updated = [...previous];
      const [moved] = updated.splice(from, 1);
      updated.splice(to, 0, moved);
      return updated;
    });
  };

  const cancelArrangement = () => {
    if (savingOrder) return;
    const positions = new Map(originalOrder.map((id, index) => [id, index]));
    setProducts((previous) => [...previous].sort((a, b) =>
      (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity)
    ));
    setArranging(false);
    setOriginalOrder([]);
    setDraggedId(null);
    setError("");
  };

  const saveProductOrder = async () => {
    if (!arranging || savingOrder) return;
    setSavingOrder(true);
    setError("");
    setSuccess("");
    try {
      const { error: orderError } = await supabase.rpc("reorder_products", {
        product_ids: products.map((product) => product.id),
      });
      if (orderError) throw orderError;
      setProducts((previous) => previous.map((product, index) => ({
        ...product, display_order: index + 1,
      })));
      setArranging(false);
      setOriginalOrder([]);
      setDraggedId(null);
      setSuccess("Product display order saved successfully.");
    } catch (err) {
      console.error("Product arrangement error:", err);
      setError("Unable to save product order. Please try again. If the collection has changed, refresh the page first.");
    } finally {
      setSavingOrder(false);
    }
  };

  /*
   * COUNT FEATURED PRODUCTS
   */

  const featuredCount =
    products.filter(
      (product) =>
        product.featured
    ).length;

  /*
   * TOGGLE FEATURED PRODUCT
   */

  const handleFeaturedToggle =
    async (
      product: Product
    ) => {
      setError("");
      setSuccess("");

      /*
       * If the product is currently
       * featured, allow it to be removed
       * from Featured at any time.
       */

      if (product.featured) {
        setFeaturedId(
          product.id
        );

        const {
          error: updateError,
        } = await supabase
          .from("products")
          .update({
            featured: false,
          })
          .eq(
            "id",
            product.id
          );

        if (updateError) {
          console.error(
            "Remove featured product error:",
            updateError
          );

          setError(
            "Unable to remove this product from Featured."
          );

          setFeaturedId(null);

          return;
        }

        setProducts(
          (previous) =>
            previous.map(
              (item) =>
                item.id ===
                product.id
                  ? {
                      ...item,
                      featured: false,
                    }
                  : item
            )
        );

        setSuccess(
          `"${product.name}" was removed from Featured.`
        );

        setFeaturedId(null);

        return;
      }

      /*
       * HARD LIMIT:
       *
       * Never allow more than 2 featured
       * products.
       */

      if (featuredCount >= 2) {
        setError(
          "You can only have 2 featured products at a time. Remove one of the current featured products first."
        );

        return;
      }

      setFeaturedId(
        product.id
      );

      const {
        error: updateError,
      } = await supabase
        .from("products")
        .update({
          featured: true,
        })
        .eq(
          "id",
          product.id
        );

      if (updateError) {
        console.error(
          "Feature product error:",
          updateError
        );

        setError(
          "Unable to feature this product."
        );

        setFeaturedId(null);

        return;
      }

      setProducts(
        (previous) =>
          previous.map(
            (item) =>
              item.id ===
              product.id
                ? {
                    ...item,
                    featured: true,
                  }
                : item
          )
      );

      setSuccess(
        `"${product.name}" is now featured.`
      );

      setFeaturedId(null);
    };

  /*
   * DELETE PRODUCT
   */

  const handleDelete = async (
    product: Product
  ) => {
    setError("");
    setSuccess("");

    const confirmed =
      window.confirm(
        `Are you sure you want to permanently delete "${product.name}"?\n\nThis will also remove all of its product images from storage.`
      );

    if (!confirmed) {
      return;
    }

    setDeletingId(
      product.id
    );

    /*
     * Find all gallery images belonging
     * to this product.
     */

    const galleryImages =
      productImages.filter(
        (image) =>
          image.product_id ===
          product.id
      );

    /*
     * STEP 1
     *
     * Remove all product images from
     * Supabase Storage.
     */

    const storageResult =
      await deleteProductImages(
        product,
        galleryImages
      );

    if (!storageResult.success) {
      setError(
        "The product was not deleted because its images could not be removed from storage. Please try again."
      );

      setDeletingId(null);

      return;
    }

    /*
     * STEP 2
     *
     * Delete product from database.
     *
     * product_images should cascade because
     * product_id references products with
     * ON DELETE CASCADE.
     */

    const {
      error: deleteError,
    } = await supabase
      .from("products")
      .delete()
      .eq(
        "id",
        product.id
      );

    if (deleteError) {
      console.error(
        "Delete product error:",
        deleteError
      );

      setError(
        "The product images were removed, but the product itself could not be deleted. Please try again."
      );

      setDeletingId(null);

      return;
    }

    /*
     * STEP 3
     *
     * Remove product from UI.
     */

    setProducts(
      (previous) =>
        previous.filter(
          (item) =>
            item.id !==
            product.id
        )
    );

    setProductImages(
      (previous) =>
        previous.filter(
          (image) =>
            image.product_id !==
            product.id
        )
    );

    setSuccess(
      `"${product.name}" was deleted successfully.`
    );

    setDeletingId(null);
  };

  /*
   * LOADING
   */

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl">

        <p className="text-xs uppercase tracking-[0.3em] text-neutral-600">
          Products
        </p>

        <h1 className="mt-3 text-4xl font-light">
          Products
        </h1>

        <div className="mt-10 rounded-[28px] border border-neutral-800 bg-neutral-950 p-10 text-center">

          <p className="text-sm text-neutral-500">
            Loading products...
          </p>

        </div>

      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">

      {/* HEADER */}

      <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">

        <div>

          <p className="text-xs uppercase tracking-[0.35em] text-neutral-600">
            THARU Store
          </p>

          <h1 className="mt-3 text-4xl font-light md:text-5xl">
            Products
          </h1>

          <p className="mt-3 text-sm text-neutral-500">
            Add, edit and manage your THARU products.
          </p>

        </div>

        {!arranging && (
        <Link
          href="/admin/products/new"
          className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-medium uppercase tracking-[0.2em] text-black transition hover:bg-neutral-200"
        >
          <Plus size={16} />

          Add Product
        </Link>
        )}

      </div>

      {/* PRODUCT ARRANGEMENT */}
      {products.length > 1 && (
        <div className="mb-8 rounded-[24px] border border-neutral-800 bg-neutral-950 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-medium">Product Display Order</h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-500">
                {arranging ? "Drag products or use the arrows, then save your changes." : "Control the order in which products appear on the shop page."}
              </p>
            </div>
            {!arranging ? (
              <button type="button" onClick={startArranging}
                disabled={Boolean(deletingId || featuredId)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-neutral-700 px-5 py-3 text-xs uppercase tracking-wider transition hover:border-white disabled:opacity-40">
                <GripVertical size={16} /> Arrange Products
              </button>
            ) : (
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={cancelArrangement} disabled={savingOrder}
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-700 px-5 py-3 text-xs uppercase tracking-wider disabled:opacity-40">
                  <X size={14} /> Cancel
                </button>
                <button type="button" onClick={saveProductOrder} disabled={savingOrder}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs uppercase tracking-wider text-black transition hover:bg-neutral-200 disabled:opacity-50">
                  <Save size={14} /> {savingOrder ? "Saving..." : "Save Order"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FEATURED STATUS */}

      <div className="mb-8 rounded-[24px] border border-neutral-800 bg-neutral-950 p-5">

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

          <div className="flex items-center gap-3">

            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-800">
              <Star
                size={15}
                className={
                  featuredCount > 0
                    ? "fill-white text-white"
                    : "text-neutral-600"
                }
              />
            </div>

            <div>

              <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
                Featured Products
              </p>

              <p className="mt-1 text-sm text-neutral-300">
                {featuredCount} of 2 featured
              </p>

            </div>

          </div>

          <p className="text-xs text-neutral-600">
            You can feature a maximum of 2 products.
          </p>

        </div>

      </div>

      {/* SUCCESS */}

      {success && (
        <div className="mb-8 rounded-[20px] border border-neutral-800 bg-neutral-950 p-5 text-sm text-neutral-300">
          {success}
        </div>
      )}

      {/* ERROR */}

      {error && (
        <div className="mb-8 rounded-[20px] border border-neutral-800 bg-neutral-950 p-5 text-sm text-neutral-400">
          {error}
        </div>
      )}

      {/* EMPTY */}

      {products.length === 0 && (
        <div className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-12 text-center">

          <h2 className="text-xl font-light">
            No products
          </h2>

          <p className="mt-3 text-sm text-neutral-500">
            Add your first THARU product.
          </p>

          <Link
            href="/admin/products/new"
            className="mt-6 inline-flex rounded-full bg-white px-6 py-3 text-xs font-medium uppercase tracking-[0.2em] text-black"
          >
            Add Product
          </Link>

        </div>
      )}

      {/* PRODUCT LIST */}

      {products.length > 0 && (
        <div className="space-y-5">

          {products.map(
            (product, index) => {

              const primaryImage =
                getPrimaryImage(
                  product
                );

              return (
                <article
                  key={product.id}
                  draggable={arranging && !savingOrder}
                  onDragStart={(event) => {
                    if (!arranging || savingOrder) { event.preventDefault(); return; }
                    setDraggedId(product.id);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", product.id);
                  }}
                  onDragOver={(event) => {
                    if (arranging && !savingOrder) {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                    }
                  }}
                  onDrop={(event) => {
                    if (!arranging || savingOrder) return;
                    event.preventDefault();
                    handleProductDrop(event.dataTransfer.getData("text/plain"), product.id);
                  }}
                  onDragEnd={() => setDraggedId(null)}
                  className={`rounded-[28px] border bg-neutral-950 p-5 transition md:p-7 ${arranging ? "cursor-grab border-neutral-600" : "border-neutral-800"} ${draggedId === product.id ? "opacity-40" : ""}`}
                >

                  <div className="flex flex-col gap-6 md:flex-row md:items-center">

                    {arranging && (
                      <div className="flex shrink-0 items-center gap-3 md:flex-col">
                        <GripVertical size={20} className="text-neutral-500" />
                        <span className="text-sm text-neutral-400">#{index + 1}</span>
                        <button type="button" aria-label={`Move ${product.name} up`}
                          disabled={index === 0 || savingOrder} onClick={() => moveProduct(index, -1)}
                          className="rounded-lg border border-neutral-700 p-2 transition hover:border-white disabled:opacity-20">
                          <ChevronUp size={18} />
                        </button>
                        <button type="button" aria-label={`Move ${product.name} down`}
                          disabled={index === products.length - 1 || savingOrder} onClick={() => moveProduct(index, 1)}
                          className="rounded-lg border border-neutral-700 p-2 transition hover:border-white disabled:opacity-20">
                          <ChevronDown size={18} />
                        </button>
                      </div>
                    )}

                    {/* IMAGE */}

                    <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-[20px] border border-neutral-800 bg-black">

                      {primaryImage ? (

                        <img
                          src={
                            primaryImage
                          }
                          alt={
                            product.name
                          }
                          draggable={false}
                          className="h-full w-full object-contain"
                        />

                      ) : (

                        <span className="text-xs text-neutral-700">
                          No image
                        </span>

                      )}

                    </div>

                    {/* INFO */}

                    <div className="min-w-0 flex-1">

                      <div className="flex flex-wrap items-center gap-3">

                        <h2 className="text-xl font-light">
                          {product.name}
                        </h2>

                        {product.featured && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] uppercase tracking-[0.15em] text-white">
                            <Star
                              size={11}
                              className="fill-white"
                            />

                            Featured
                          </span>
                        )}

                      </div>

                      <p className="mt-2 text-sm text-neutral-500">
                        {product.short_description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-6">

                        <div>

                          <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-600">
                            Price
                          </p>

                          <p className="mt-1 text-sm">
                            ₦
                            {Number(
                              product.price
                            ).toLocaleString()}
                          </p>

                        </div>

                        <div>

                          <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-600">
                            Stock
                          </p>

                          <p className="mt-1 text-sm">
                            {product.stock}
                          </p>

                        </div>

                        <div>

                          <p className="text-[10px] uppercase tracking-[0.2em] text-neutral-600">
                            Slug
                          </p>

                          <p className="mt-1 text-sm text-neutral-500">
                            {product.slug}
                          </p>

                        </div>

                      </div>

                    </div>

                    {/* ACTIONS */}

                    <div className={`shrink-0 flex-wrap gap-3 ${arranging ? "hidden" : "flex"}`}>

                      {/* FEATURED */}

                      <button
                        type="button"
                        onClick={() =>
                          handleFeaturedToggle(
                            product
                          )
                        }
                        disabled={
                          featuredId ===
                          product.id
                        }
                        className={`flex items-center gap-2 rounded-full border px-5 py-3 text-xs uppercase tracking-[0.15em] transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          product.featured
                            ? "border-white bg-white text-black hover:bg-neutral-200"
                            : "border-neutral-800 text-neutral-500 hover:border-white hover:text-white"
                        }`}
                      >

                        <Star
                          size={14}
                          className={
                            product.featured
                              ? "fill-current"
                              : ""
                          }
                        />

                        {featuredId ===
                        product.id
                          ? "Saving..."
                          : product.featured
                            ? "Featured"
                            : "Feature"}

                      </button>

                      {/* EDIT */}

                      <Link
                        href={`/admin/products/${product.id}/edit`}
                        className="flex items-center gap-2 rounded-full border border-neutral-800 px-5 py-3 text-xs uppercase tracking-[0.15em] transition hover:border-white"
                      >
                        <Pencil
                          size={14}
                        />

                        Edit
                      </Link>

                      {/* DELETE */}

                      <button
                        type="button"
                        onClick={() =>
                          handleDelete(
                            product
                          )
                        }
                        disabled={
                          deletingId ===
                          product.id
                        }
                        className="flex items-center gap-2 rounded-full border border-neutral-800 px-5 py-3 text-xs uppercase tracking-[0.15em] text-neutral-500 transition hover:border-red-500 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
                      >

                        <Trash2
                          size={14}
                        />

                        {deletingId ===
                        product.id
                          ? "Deleting..."
                          : "Delete"}

                      </button>

                    </div>

                  </div>

                </article>
              );
            }
          )}

        </div>
      )}

    </div>
  );
}