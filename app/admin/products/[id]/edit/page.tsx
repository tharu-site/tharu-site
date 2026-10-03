"use client";

import {
  FormEvent,
  useEffect,
  useState,
} from "react";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  price: number;
  stock: number;
  is_sold_out: boolean;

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
  isNew?: boolean;
  storagePath?: string | null;
};

const getStoragePath = (
  publicUrl: string | null
) => {
  if (!publicUrl) return null;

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

const deleteStorageImage = async (
  publicUrl: string | null
) => {
  const path =
    getStoragePath(publicUrl);

  if (!path) return;

  const {
    error,
  } = await supabase.storage
    .from("product-images")
    .remove([path]);

  if (error) {
    console.error(
      "Storage image deletion error:",
      error
    );
  }
};

export default function EditProductPage() {
  const router = useRouter();

  const params = useParams();

  const productId =
    params.id as string;

  const [product, setProduct] =
    useState<Product | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [uploading, setUploading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  /*
   * BASIC INFORMATION
   */

  const [name, setName] =
    useState("");

  const [slug, setSlug] =
    useState("");

  const [shortDescription, setShortDescription] =
    useState("");

  const [description, setDescription] =
    useState("");

  const [price, setPrice] =
    useState("");

  const [stock, setStock] =
    useState("");

  const [isSoldOut, setIsSoldOut] =
    useState(false);

  /*
   * PRODUCT GALLERY
   */

  const [images, setImages] =
    useState<ProductImage[]>([]);

  const [originalImages, setOriginalImages] =
    useState<ProductImage[]>([]);

  /*
   * TECHNICAL SPECIFICATIONS
   */

  const [caseDiameter, setCaseDiameter] =
    useState("");

  const [caseHeight, setCaseHeight] =
    useState("");

  const [lugToLug, setLugToLug] =
    useState("");

  const [crystal, setCrystal] =
    useState("");

  const [caseMaterial, setCaseMaterial] =
    useState("");

  const [movement, setMovement] =
    useState("");

  const [waterResistance, setWaterResistance] =
    useState("");

  const [strapWidth, setStrapWidth] =
    useState("");

  const [strapMaterial, setStrapMaterial] =
    useState("");

  /*
   * LOAD PRODUCT
   */

  useEffect(() => {
  const fetchProduct = async () => {
    if (!productId) return;

    setLoading(true);
    setError("");

    /*
     * LOAD PRODUCT
     */

    const {
      data,
      error,
    } = await supabase
      .from("products")
      .select("*")
      .eq("id", productId)
      .single();

    if (error) {
      console.error(
        "Error loading product:",
        error
      );

      setError(
        "Unable to load this product."
      );

      setLoading(false);

      return;
    }

    /*
     * STORE PRODUCT
     */

    setProduct(data);

    /*
     * BASIC INFORMATION
     */

    setName(data.name || "");

    setSlug(data.slug || "");

    setShortDescription(
      data.short_description || ""
    );

    setDescription(
      data.description || ""
    );

    setPrice(
      String(data.price ?? "")
    );

    setStock(
      String(data.stock ?? "")
    );

    setIsSoldOut(
      Boolean(data.is_sold_out)
    );

    /*
     * TECHNICAL SPECIFICATIONS
     */

    setCaseDiameter(
      data.case_diameter || ""
    );

    setCaseHeight(
      data.case_height || ""
    );

    setLugToLug(
      data.lug_to_lug || ""
    );

    setCrystal(
      data.crystal || ""
    );

    setCaseMaterial(
      data.case_material || ""
    );

    setMovement(
      data.movement || ""
    );

    setWaterResistance(
      data.water_resistance || ""
    );

    setStrapWidth(
      data.strap_width || ""
    );

    setStrapMaterial(
      data.strap_material || ""
    );

    /*
     * LOAD PRODUCT GALLERY
     *
     * variant_label is included so each
     * image can have an optional variant.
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

    /*
     * FALLBACK IF GALLERY QUERY FAILS
     */

    if (galleryError) {
      console.error(
        "Error loading product gallery:",
        galleryError
      );

      const fallbackImages: ProductImage[] =
        [
          data.black_image
            ? {
                id: "legacy-black",
                image_url:
                  data.black_image,
                sort_order: 0,
                variant_label:
                  "Black",
              }
            : null,

          data.brown_image
            ? {
                id: "legacy-brown",
                image_url:
                  data.brown_image,
                sort_order: 1,
                variant_label:
                  "Brown",
              }
            : null,
        ].filter(Boolean) as ProductImage[];

      setImages(
        fallbackImages
      );

      setOriginalImages(
        fallbackImages.map(
          (image) => ({
            ...image,
          })
        )
      );

      setLoading(false);

      return;
    }

    /*
     * CONVERT SUPABASE DATA TO
     * OUR PRODUCT IMAGE TYPE
     */

    let galleryImages: ProductImage[] =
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

    /*
     * SAFETY FALLBACK
     *
     * Handles older products that do not
     * have product_images rows yet.
     */

    if (
      galleryImages.length === 0
    ) {
      galleryImages =
        [
          data.black_image
            ? {
                id: "legacy-black",
                image_url:
                  data.black_image,
                sort_order: 0,
                variant_label:
                  "Black",
              }
            : null,

          data.brown_image
            ? {
                id: "legacy-brown",
                image_url:
                  data.brown_image,
                sort_order: 1,
                variant_label:
                  "Brown",
              }
            : null,
        ].filter(Boolean) as ProductImage[];
    }

    /*
     * STORE GALLERY
     */

    setImages(
      galleryImages
    );

    setOriginalImages(
      galleryImages.map(
        (image) => ({
          ...image,
        })
      )
    );

    setLoading(false);
  };

  fetchProduct();
}, [productId]);

  /*
   * UPDATE VARIANT LABEL
   */

  const updateVariantLabel = (
    imageId: string,
    value: string
  ) => {
    setImages(
      (previous) =>
        previous.map(
          (image) =>
            image.id === imageId
              ? {
                  ...image,
                  variant_label:
                    value,
                }
              : image
        )
    );
  };

  /*
   * UPLOAD MULTIPLE IMAGES
   */

  const uploadImages = async (
    files: FileList | null
  ) => {
    if (
      !files ||
      files.length === 0
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setUploading(true);

    const uploadedImages: ProductImage[] =
      [];

    try {
      for (const file of Array.from(files)) {
        if (
          !file.type.startsWith(
            "image/"
          )
        ) {
          setError(
            `"${file.name}" is not a valid image file.`
          );

          continue;
        }

        if (
          file.size >
          5 * 1024 * 1024
        ) {
          setError(
            `"${file.name}" is larger than 5MB.`
          );

          continue;
        }

        const fileExtension =
          file.name
            .split(".")
            .pop()
            ?.toLowerCase() ||
          "jpg";

        const fileName =
          `${crypto.randomUUID()}.${fileExtension}`;

        const filePath =
          `products/${fileName}`;

        const {
          error: uploadError,
        } = await supabase.storage
          .from("product-images")
          .upload(
            filePath,
            file,
            {
              cacheControl:
                "3600",
              upsert: false,
            }
          );

        if (uploadError) {
          console.error(
            "Image upload error:",
            uploadError
          );

          setError(
            `Unable to upload "${file.name}".`
          );

          continue;
        }

        const {
          data: publicUrlData,
        } = supabase.storage
          .from("product-images")
          .getPublicUrl(
            filePath
          );

        const publicUrl =
          publicUrlData.publicUrl;

        uploadedImages.push({
          id: crypto.randomUUID(),
          image_url:
            publicUrl,
          sort_order: 0,

          /*
           * New images start without
           * a variant label.
           *
           * The admin can add one below
           * the image before saving.
           */
          variant_label: "",

          isNew: true,

          storagePath:
            filePath,
        });
      }

      if (
        uploadedImages.length >
        0
      ) {
        setImages(
          (previous) => [
            ...previous,
            ...uploadedImages,
          ]
        );

        setSuccess(
          `${uploadedImages.length} ${
            uploadedImages.length ===
            1
              ? "image"
              : "images"
          } added. Add labels if needed, then save changes.`
        );
      }
    } catch (uploadError) {
      console.error(
        "Unexpected image upload error:",
        uploadError
      );

      setError(
        "Something went wrong while uploading the images."
      );
    } finally {
      setUploading(false);
    }
  };

  /*
   * REMOVE IMAGE FROM EDITOR
   */

  const removeImage = async (
    image: ProductImage
  ) => {
    setError("");
    setSuccess("");

    /*
     * If this is a newly uploaded image
     * that hasn't been saved yet, delete
     * its storage file immediately.
     */

    if (
      image.isNew &&
      image.storagePath
    ) {
      const {
        error: deleteError,
      } = await supabase.storage
        .from("product-images")
        .remove([
          image.storagePath,
        ]);

      if (deleteError) {
        console.error(
          "New image deletion error:",
          deleteError
        );

        setError(
          "Unable to remove this new image."
        );

        return;
      }
    }

    /*
     * Existing images are removed from
     * database/storage only after save.
     */

    setImages(
      (previous) =>
        previous.filter(
          (item) =>
            item.id !== image.id
        )
    );
  };

  /*
   * SAVE CHANGES
   */

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    /*
     * VALIDATION
     */

    if (images.length === 0) {
      setError(
        "Please keep at least one product image."
      );

      return;
    }

    if (!name.trim()) {
      setError(
        "Please enter a product name."
      );

      return;
    }

    if (!slug.trim()) {
      setError(
        "Please enter a product slug."
      );

      return;
    }

    if (
      !price ||
      Number(price) < 0
    ) {
      setError(
        "Please enter a valid price."
      );

      return;
    }

    if (
      stock === "" ||
      Number(stock) < 0
    ) {
      setError(
        "Please enter valid stock."
      );

      return;
    }

    setSaving(true);

    /*
     * DETERMINE WHICH EXISTING IMAGES
     * WERE REMOVED.
     */

    const removedImages =
      originalImages.filter(
        (original) =>
          !images.some(
            (current) =>
              current.id ===
              original.id
          )
      );

    /*
     * DETERMINE WHETHER LEGACY
     * BLACK/BROWN IMAGES STILL EXIST.
     *
     * IMPORTANT:
     *
     * We do NOT map image #1 to black_image
     * and image #2 to brown_image anymore.
     *
     * Generic product images should remain
     * generic.
     */

    let updatedBlackImage =
      product?.black_image ||
      null;

    let updatedBrownImage =
      product?.brown_image ||
      null;

    /*
     * If the original legacy Black image
     * was removed, clear its legacy field.
     */

    if (
      product?.black_image &&
      !images.some(
        (image) =>
          image.image_url ===
          product.black_image
      )
    ) {
      updatedBlackImage = null;
    }

    /*
     * If the original legacy Brown image
     * was removed, clear its legacy field.
     */

    if (
      product?.brown_image &&
      !images.some(
        (image) =>
          image.image_url ===
          product.brown_image
      )
    ) {
      updatedBrownImage = null;
    }

    /*
     * UPDATE PRODUCT
     */

    const {
      error: updateError,
    } = await supabase
      .from("products")
      .update({
        name:
          name.trim(),

        slug:
          slug.trim(),

        short_description:
          shortDescription.trim(),

        description:
          description.trim(),

        price:
          Number(price),

        stock:
          Number(stock),

        is_sold_out:
          isSoldOut,

        /*
         * Preserve legacy values instead
         * of automatically assigning gallery
         * images to Black/Brown.
         */
        black_image:
          updatedBlackImage,

        brown_image:
          updatedBrownImage,

        case_diameter:
          caseDiameter.trim() ||
          null,

        case_height:
          caseHeight.trim() ||
          null,

        lug_to_lug:
          lugToLug.trim() ||
          null,

        crystal:
          crystal.trim() ||
          null,

        case_material:
          caseMaterial.trim() ||
          null,

        movement:
          movement.trim() ||
          null,

        water_resistance:
          waterResistance.trim() ||
          null,

        strap_width:
          strapWidth.trim() ||
          null,

        strap_material:
          strapMaterial.trim() ||
          null,

        updated_at:
          new Date().toISOString(),
      })
      .eq(
        "id",
        productId
      );

    /*
     * PRODUCT UPDATE FAILED
     */

    if (updateError) {
      console.error(
        "Update product error:",
        updateError
      );

      /*
       * Delete any newly uploaded
       * images because they were never
       * saved into the gallery.
       */

      const newImages =
        images.filter(
          (image) =>
            image.isNew &&
            image.storagePath
        );

      if (
        newImages.length > 0
      ) {
        await supabase.storage
          .from("product-images")
          .remove(
            newImages
              .map(
                (image) =>
                  image.storagePath!
              )
          );
      }

      setError(
        updateError.message ||
          "Unable to update product."
      );

      setSaving(false);

      return;
    }

    /*
     * DELETE EXISTING GALLERY ROWS
     * FOR REMOVED IMAGES.
     */

    if (
      removedImages.length > 0
    ) {
      const removedIds =
        removedImages
          .filter(
            (image) =>
              !image.id.startsWith(
                "legacy-"
              )
          )
          .map(
            (image) =>
              image.id
          );

      if (
        removedIds.length > 0
      ) {
        const {
          error:
            deleteRowsError,
        } = await supabase
          .from("product_images")
          .delete()
          .in(
            "id",
            removedIds
          );

        if (
          deleteRowsError
        ) {
          console.error(
            "Gallery row deletion error:",
            deleteRowsError
          );

          setError(
            deleteRowsError.message ||
              "Product was updated, but some removed images could not be deleted."
          );

          setSaving(false);

          return;
        }
      }
    }

    /*
     * CREATE / UPDATE GALLERY ROWS
     */

    const existingImages =
      images.filter(
        (image) =>
          !image.isNew &&
          !image.id.startsWith(
            "legacy-"
          )
      );

    const newImages =
      images.filter(
        (image) =>
          image.isNew
      );

    /*
     * UPDATE EXISTING IMAGE ORDER
     * AND VARIANT LABEL
     */

    for (
      let index = 0;
      index <
      existingImages.length;
      index++
    ) {
      const image =
        existingImages[index];

      const {
        error:
          updateImageError,
      } = await supabase
        .from("product_images")
        .update({
          sort_order:
            images.findIndex(
              (current) =>
                current.id ===
                image.id
            ),

          variant_label:
            image.variant_label?.trim() ||
            null,
        })
        .eq(
          "id",
          image.id
        );

      if (
        updateImageError
      ) {
        console.error(
          "Gallery update error:",
          updateImageError
        );

        setError(
          updateImageError.message ||
            "Product was updated, but an image could not be updated."
        );

        setSaving(false);

        return;
      }
    }

    /*
     * INSERT NEW IMAGES
     */

    if (
      newImages.length > 0
    ) {
      const newRows =
        newImages.map(
          (image) => ({
            product_id:
              productId,

            image_url:
              image.image_url,

            sort_order:
              images.findIndex(
                (current) =>
                  current.id ===
                  image.id
              ),

            variant_label:
              image.variant_label?.trim() ||
              null,
          })
        );

      const {
        error:
          insertGalleryError,
      } = await supabase
        .from("product_images")
        .insert(
          newRows
        );

      if (
        insertGalleryError
      ) {
        console.error(
          "New gallery image error:",
          insertGalleryError
        );

        /*
         * Clean up newly uploaded
         * storage files.
         */

        const newPaths =
          newImages
            .map(
              (image) =>
                image.storagePath
            )
            .filter(
              (
                path
              ): path is string =>
                Boolean(path)
            );

        if (
          newPaths.length > 0
        ) {
          await supabase.storage
            .from("product-images")
            .remove(
              newPaths
            );
        }

        setError(
          insertGalleryError.message ||
            "Product was updated, but the new images could not be saved."
        );

        setSaving(false);

        return;
      }
    }

    /*
     * DELETE STORAGE FILES FOR
     * REMOVED EXISTING IMAGES
     */

    for (
      const image of removedImages
    ) {
      if (
        image.image_url
      ) {
        await deleteStorageImage(
          image.image_url
        );
      }
    }

    /*
     * SUCCESS
     */

    setSuccess(
      "Product updated successfully."
    );

    setTimeout(() => {
      router.push(
        "/admin/products"
      );

      router.refresh();
    }, 700);
  };

  /*
   * LOADING
   */

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">

        <p className="text-xs uppercase tracking-[0.3em] text-neutral-600">
          Products
        </p>

        <h1 className="mt-3 text-4xl font-light">
          Edit Product
        </h1>

        <div className="mt-10 rounded-[28px] border border-neutral-800 bg-neutral-950 p-10 text-center">

          <p className="text-sm text-neutral-500">
            Loading product...
          </p>

        </div>

      </div>
    );
  }

  /*
   * PRODUCT NOT FOUND
   */

  if (!product) {
    return (
      <div className="mx-auto max-w-5xl">

        <h1 className="text-4xl font-light">
          Product not found
        </h1>

        <Link
          href="/admin/products"
          className="mt-6 inline-flex rounded-full border border-neutral-800 px-6 py-3 text-xs uppercase tracking-[0.2em] transition hover:border-white"
        >
          Back to Products
        </Link>

      </div>
    );
  }

  /*
   * INPUT STYLES
   */

  const inputClass =
    "h-14 w-full rounded-2xl border border-neutral-800 bg-black px-5 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-white";

  const textareaClass =
    "w-full resize-none rounded-[22px] border border-neutral-800 bg-black px-5 py-4 text-sm leading-relaxed text-white outline-none transition placeholder:text-neutral-600 focus:border-white";

  return (
    <div className="mx-auto max-w-5xl">

      {/* HEADER */}

      <div className="mb-10">

        <Link
          href="/admin/products"
          className="text-xs uppercase tracking-[0.2em] text-neutral-600 transition hover:text-white"
        >
          ← Products
        </Link>

        <p className="mt-8 text-xs uppercase tracking-[0.35em] text-neutral-600">
          THARU Store
        </p>

        <h1 className="mt-3 text-4xl font-light md:text-5xl">
          Edit Product
        </h1>

        <p className="mt-3 text-sm text-neutral-500">
          Update the details for{" "}
          {product.name}.
        </p>

      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-8"
      >

        {/* BASIC INFORMATION */}

        <section className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-6 md:p-8">

          <h2 className="text-xl font-light">
            Basic Information
          </h2>

          <div className="mt-8 grid gap-5 md:grid-cols-2">

            <div className="md:col-span-2">

              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Product Name
              </label>

              <input
                required
                value={name}
                onChange={(e) =>
                  setName(
                    e.target.value
                  )
                }
                className={inputClass}
              />

            </div>

            <div>

              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Slug
              </label>

              <input
                required
                value={slug}
                onChange={(e) =>
                  setSlug(
                    e.target.value
                  )
                }
                className={inputClass}
              />

            </div>

            <div>

              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Price (₦)
              </label>

              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) =>
                  setPrice(
                    e.target.value
                  )
                }
                className={inputClass}
              />

            </div>

            <div>

              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Stock
              </label>

              <input
                required
                type="number"
                min="0"
                value={stock}
                onChange={(e) =>
                  setStock(
                    e.target.value
                  )
                }
                className={inputClass}
              />

              <p className="mt-2 text-xs text-neutral-600">
                Stock quantity is separate from the manual sold-out setting.
              </p>

            </div>

            <div>

              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Availability
              </label>

              <button
                type="button"
                onClick={() =>
                  setIsSoldOut(
                    (current) =>
                      !current
                  )
                }
                className={`flex h-14 w-full items-center justify-between rounded-2xl border px-5 transition ${
                  isSoldOut
                    ? "border-red-900 bg-red-950/30"
                    : "border-emerald-900 bg-emerald-950/20"
                }`}
              >

                <div className="flex items-center gap-3">

                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      isSoldOut
                        ? "bg-red-500"
                        : "bg-emerald-500"
                    }`}
                  />

                  <span className="text-sm">
                    {isSoldOut
                      ? "Sold Out"
                      : "Available"}
                  </span>

                </div>

                <span
                  className={`relative h-6 w-11 rounded-full transition ${
                    isSoldOut
                      ? "bg-red-900"
                      : "bg-emerald-900"
                  }`}
                >

                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                      isSoldOut
                        ? "left-6"
                        : "left-1"
                    }`}
                  />

                </span>

              </button>

              <p className="mt-2 text-xs text-neutral-600">
                {isSoldOut
                  ? "Customers cannot purchase this product."
                  : "Customers can purchase this product."}
              </p>

            </div>

          </div>

          <div className="mt-5">

            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
              Short Description
            </label>

            <input
              value={shortDescription}
              onChange={(e) =>
                setShortDescription(
                  e.target.value
                )
              }
              className={inputClass}
            />

          </div>

          <div className="mt-5">

            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
              Full Description
            </label>

            <textarea
              rows={7}
              value={description}
              onChange={(e) =>
                setDescription(
                  e.target.value
                )
              }
              className={textareaClass}
            />

          </div>

        </section>

        {/* PRODUCT IMAGES */}

        <section className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-6 md:p-8">

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">

            <div>

              <h2 className="text-xl font-light">
                Product Images
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-500">
                Add, remove, or replace as many product pictures as you need. Images are independent of strap colour.
              </p>

              <p className="mt-2 text-xs uppercase tracking-[0.15em] text-neutral-700">
                Maximum 5MB per image
              </p>

            </div>

            <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-neutral-700 px-6 py-3 text-xs uppercase tracking-[0.2em] transition hover:border-white">

              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={
                  uploading ||
                  saving
                }
                onChange={(event) => {

                  const files =
                    event.target.files;

                  uploadImages(files);

                  event.currentTarget.value =
                    "";

                }}
              />

              {uploading
                ? "Uploading..."
                : "+ Add Images"}

            </label>

          </div>

          {images.length > 0 && (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">

              {images.map(
                (
                  image,
                  index
                ) => (

                  <div
                    key={image.id}
                    className="group overflow-hidden rounded-[22px] border border-neutral-800 bg-black"
                  >

                    <div className="relative aspect-square">

                      <img
                        src={
                          image.image_url
                        }
                        alt={`${product.name} ${index + 1}`}
                        className="h-full w-full object-cover"
                      />

                      <div className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/75 px-3 py-1 text-[10px] uppercase tracking-[0.15em] text-white backdrop-blur">
                        {index + 1}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          removeImage(
                            image
                          )
                        }
                        disabled={
                          uploading ||
                          saving
                        }
                        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/80 text-sm text-white backdrop-blur transition hover:border-white hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="Remove image"
                      >
                        ×
                      </button>

                    </div>

                    {/* VARIANT / LABEL */}

                    <div className="border-t border-neutral-800 p-3">

                      <label className="mb-2 block text-[10px] uppercase tracking-[0.18em] text-neutral-600">
                        Variant / Label
                      </label>

                      <input
                        value={
                          image.variant_label ||
                          ""
                        }
                        onChange={(e) =>
                          updateVariantLabel(
                            image.id,
                            e.target.value
                          )
                        }
                        placeholder="e.g. Black, White, Gold"
                        disabled={
                          saving ||
                          uploading
                        }
                        className="h-10 w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-xs text-white outline-none transition placeholder:text-neutral-700 focus:border-white disabled:opacity-50"
                      />

                    </div>

                  </div>

                )
              )}

            </div>
          )}

          {images.length === 0 && (
            <div className="mt-8 flex min-h-72 items-center justify-center rounded-[24px] border border-dashed border-neutral-800 bg-black px-6">

              <div className="text-center">

                <p className="text-sm text-neutral-400">
                  No product images
                </p>

                <p className="mt-3 text-xs text-neutral-700">
                  Use Add Images above to upload pictures.
                </p>

              </div>

            </div>
          )}

          {images.length > 0 && (
            <div className="mt-5 flex flex-col gap-2 border-t border-neutral-900 pt-5 sm:flex-row sm:items-center sm:justify-between">

              <p className="text-xs uppercase tracking-[0.15em] text-neutral-600">
                {images.length}{" "}
                {images.length === 1
                  ? "image"
                  : "images"}
              </p>

              <p className="text-xs text-neutral-700">
                First image is the primary image.
              </p>

            </div>
          )}

        </section>

        {/* TECHNICAL SPECIFICATIONS */}

        <section className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-6 md:p-8">

          <h2 className="text-xl font-light">
            Technical Specifications
          </h2>

          <div className="mt-8 grid gap-5 md:grid-cols-2">

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Case Diameter
              </label>

              <input
                value={caseDiameter}
                onChange={(e) =>
                  setCaseDiameter(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Case Height
              </label>

              <input
                value={caseHeight}
                onChange={(e) =>
                  setCaseHeight(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Lug-to-Lug
              </label>

              <input
                value={lugToLug}
                onChange={(e) =>
                  setLugToLug(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Crystal
              </label>

              <input
                value={crystal}
                onChange={(e) =>
                  setCrystal(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Case Material
              </label>

              <input
                value={caseMaterial}
                onChange={(e) =>
                  setCaseMaterial(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Movement
              </label>

              <input
                value={movement}
                onChange={(e) =>
                  setMovement(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Water Resistance
              </label>

              <input
                value={waterResistance}
                onChange={(e) =>
                  setWaterResistance(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Strap Width
              </label>

              <input
                value={strapWidth}
                onChange={(e) =>
                  setStrapWidth(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                Strap Material
              </label>

              <input
                value={strapMaterial}
                onChange={(e) =>
                  setStrapMaterial(
                    e.target.value
                  )
                }
                className={inputClass}
              />
            </div>

          </div>

        </section>

        {/* SUCCESS */}

        {success && (
          <div className="rounded-[20px] border border-neutral-800 bg-neutral-950 p-5 text-sm text-neutral-300">
            {success}
          </div>
        )}

        {/* ERROR */}

        {error && (
          <div className="rounded-[20px] border border-neutral-800 bg-neutral-950 p-5 text-sm text-neutral-400">
            {error}
          </div>
        )}

        {/* ACTIONS */}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">

          <Link
            href="/admin/products"
            className="rounded-full border border-neutral-800 px-7 py-4 text-center text-xs uppercase tracking-[0.2em] transition hover:border-white"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={
              saving ||
              uploading ||
              images.length === 0
            }
            className="rounded-full bg-white px-7 py-4 text-xs font-medium uppercase tracking-[0.2em] text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : "Save Changes"}
          </button>

        </div>

      </form>

    </div>
  );
}