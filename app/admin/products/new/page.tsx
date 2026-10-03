"use client";

import {
  FormEvent,
  useState,
} from "react";

import { useRouter } from "next/navigation";
import Link from "next/link";

import { supabase } from "@/lib/supabase";

type UploadedImage = {
  id: string;
  url: string;
  path: string;
  name: string;
  variant_label: string;
};

export default function NewProductPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [shortDescription, setShortDescription] =
    useState("");
  const [description, setDescription] =
    useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");

  const [images, setImages] =
    useState<UploadedImage[]>([]);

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

  const [uploading, setUploading] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  /*
   * UPLOAD IMAGES
   */

  const uploadImages = async (
    files: FileList | null
  ) => {
    if (!files || files.length === 0) {
      return;
    }

    setError("");
    setUploading(true);

    const uploadedThisBatch: UploadedImage[] =
      [];

    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) {
          setError(
            `"${file.name}" is not a valid image file.`
          );

          continue;
        }

        if (file.size > 5 * 1024 * 1024) {
          setError(
            `"${file.name}" is larger than 5MB.`
          );

          continue;
        }

        const fileExtension =
          file.name
            .split(".")
            .pop()
            ?.toLowerCase() || "jpg";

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
              cacheControl: "3600",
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

        uploadedThisBatch.push({
          id: crypto.randomUUID(),
          url: publicUrl,
          path: filePath,
          name: file.name,

          // Optional variant label.
          variant_label: "",
        });
      }

      if (uploadedThisBatch.length > 0) {
        setImages(
          (previous) => [
            ...previous,
            ...uploadedThisBatch,
          ]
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
   * UPDATE IMAGE VARIANT LABEL
   */

  const updateVariantLabel = (
    imageId: string,
    value: string
  ) => {
    setImages(
      (previous) =>
        previous.map((image) =>
          image.id === imageId
            ? {
                ...image,
                variant_label: value,
              }
            : image
        )
    );
  };

  /*
   * REMOVE IMAGE FROM THE CURRENT GALLERY
   */

  const removeImage = async (
    image: UploadedImage
  ) => {
    setError("");

    /*
     * Delete the uploaded file from
     * Supabase Storage immediately.
     */
    const {
      error: deleteError,
    } = await supabase.storage
      .from("product-images")
      .remove([
        image.path,
      ]);

    if (deleteError) {
      console.error(
        "Image deletion error:",
        deleteError
      );

      setError(
        "Unable to remove this image. Please try again."
      );

      return;
    }

    setImages(
      (previous) =>
        previous.filter(
          (item) =>
            item.id !== image.id
        )
    );
  };

  /*
   * CREATE PRODUCT
   */

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");

    if (images.length === 0) {
      setError(
        "Please upload at least one product image."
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

    if (!price || Number(price) < 0) {
      setError(
        "Please enter a valid price."
      );

      return;
    }

    if (!stock || Number(stock) < 0) {
      setError(
        "Please enter valid stock."
      );

      return;
    }

    setLoading(true);

    /*
     * CREATE PRODUCT
     *
     * New products use the generic
     * product_images gallery.
     *
     * We intentionally leave the old
     * black_image and brown_image fields
     * empty so generic gallery images are
     * NOT interpreted as strap options.
     */

    const {
      data: createdProduct,
      error: insertError,
    } = await supabase
      .from("products")
      .insert({
        name: name.trim(),
        slug: slug.trim(),
        short_description:
          shortDescription.trim(),
        description:
          description.trim(),
        price: Number(price),
        stock: Number(stock),

        /*
         * These are intentionally NULL.
         *
         * The new gallery/variant system
         * uses product_images.variant_label.
         */
        black_image: null,
        brown_image: null,

        case_diameter:
          caseDiameter.trim() || null,

        case_height:
          caseHeight.trim() || null,

        lug_to_lug:
          lugToLug.trim() || null,

        crystal:
          crystal.trim() || null,

        case_material:
          caseMaterial.trim() || null,

        movement:
          movement.trim() || null,

        water_resistance:
          waterResistance.trim() || null,

        strap_width:
          strapWidth.trim() || null,

        strap_material:
          strapMaterial.trim() || null,
      })
      .select("id")
      .single();

    if (insertError || !createdProduct) {
      console.error(
        "Create product error:",
        insertError
      );

      /*
       * Clean up images that were uploaded
       * for this product.
       */
      await supabase.storage
        .from("product-images")
        .remove(
          images.map(
            (image) => image.path
          )
        );

      setError(
        insertError?.message ||
          "Unable to create product."
      );

      setLoading(false);

      return;
    }

    /*
     * INSERT ALL GALLERY IMAGES
     *
     * Each image gets its own optional
     * variant_label.
     */

    const galleryRows =
      images.map(
        (image, index) => ({
          product_id:
            createdProduct.id,

          image_url:
            image.url,

          sort_order:
            index,

          variant_label:
            image.variant_label.trim() ||
            null,
        })
      );

    const {
      error: galleryError,
    } = await supabase
      .from("product_images")
      .insert(galleryRows);

    if (galleryError) {
      console.error(
        "Product gallery error:",
        galleryError
      );

      /*
       * Try to remove the product because
       * its gallery could not be created.
       */
      await supabase
        .from("products")
        .delete()
        .eq(
          "id",
          createdProduct.id
        );

      /*
       * Clean up uploaded storage files.
       */
      await supabase.storage
        .from("product-images")
        .remove(
          images.map(
            (image) => image.path
          )
        );

      setError(
        galleryError.message ||
          "Product was created but its images could not be saved."
      );

      setLoading(false);

      return;
    }

    /*
     * SUCCESS
     */

    router.push(
      "/admin/products"
    );

    router.refresh();
  };

  /*
   * STYLES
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
          Add Product
        </h1>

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
                  setName(e.target.value)
                }
                placeholder="Originis Noctis"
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
                  setSlug(e.target.value)
                }
                placeholder="originis-noctis"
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
                  setPrice(e.target.value)
                }
                placeholder="90000"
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
                  setStock(e.target.value)
                }
                placeholder="50"
                className={inputClass}
              />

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
              placeholder="A refined expression of balance..."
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
              placeholder="Describe the product..."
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
                Add as many product pictures as you
                need. Each image can optionally be
                assigned a variant label.
              </p>

              <p className="mt-2 text-xs uppercase tracking-[0.15em] text-neutral-700">
                Maximum 5MB per image
              </p>

            </div>

            {/* ADD IMAGES BUTTON */}

            <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-neutral-700 px-6 py-3 text-xs uppercase tracking-[0.2em] transition hover:border-white">

              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={
                  uploading ||
                  loading
                }
                onChange={(event) => {

                  const files =
                    event.target.files;

                  uploadImages(files);

                  /*
                   * Allows selecting the same
                   * file again later.
                   */
                  event.currentTarget.value =
                    "";

                }}
              />

              {uploading
                ? "Uploading..."
                : "+ Add Images"}

            </label>

          </div>

          {/* IMAGE GALLERY */}

          {images.length > 0 && (
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

              {images.map(
                (image, index) => (

                  <div
                    key={image.id}
                    className="overflow-hidden rounded-[22px] border border-neutral-800 bg-black"
                  >

                    <div className="relative aspect-square">

                      <img
                        src={image.url}
                        alt={
                          image.name ||
                          `Product image ${index + 1}`
                        }
                        className="h-full w-full object-cover"
                      />

                      {/* IMAGE NUMBER */}

                      <div className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/75 px-3 py-1 text-[10px] uppercase tracking-[0.15em] text-white backdrop-blur">
                        {index + 1}
                      </div>

                      {/* REMOVE BUTTON */}

                      <button
                        type="button"
                        onClick={() =>
                          removeImage(
                            image
                          )
                        }
                        disabled={
                          uploading ||
                          loading
                        }
                        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/80 text-sm text-white backdrop-blur transition hover:border-white hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={`Remove ${image.name}`}
                      >
                        ×
                      </button>

                    </div>

                    <div className="border-t border-neutral-800 p-4">

                      <p className="mb-3 truncate text-xs text-neutral-500">
                        {image.name}
                      </p>

                      {/* VARIANT LABEL */}

                      <label className="mb-2 block text-[10px] uppercase tracking-[0.18em] text-neutral-600">
                        Variant / Label
                      </label>

                      <input
                        value={
                          image.variant_label
                        }
                        onChange={(e) =>
                          updateVariantLabel(
                            image.id,
                            e.target.value
                          )
                        }
                        placeholder="e.g. Black, White, Gold"
                        disabled={
                          uploading ||
                          loading
                        }
                        className="h-11 w-full rounded-xl border border-neutral-800 bg-neutral-950 px-4 text-xs text-white outline-none transition placeholder:text-neutral-700 focus:border-white disabled:opacity-50"
                      />

                      <p className="mt-2 text-[10px] leading-relaxed text-neutral-700">
                        Leave empty if this image
                        is not associated with a
                        specific variant.
                      </p>

                    </div>

                  </div>

                )
              )}

            </div>
          )}

          {/* EMPTY IMAGE STATE */}

          {images.length === 0 && !uploading && (
            <label className="mt-8 block cursor-pointer">

              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={loading}
                onChange={(event) => {

                  const files =
                    event.target.files;

                  uploadImages(files);

                  event.currentTarget.value =
                    "";

                }}
              />

              <div className="flex min-h-72 items-center justify-center rounded-[24px] border border-dashed border-neutral-800 bg-black px-6 transition hover:border-neutral-500">

                <div className="text-center">

                  <p className="text-sm text-neutral-400">
                    Click to choose product images
                  </p>

                  <p className="mt-3 text-xs text-neutral-700">
                    You can select multiple images at once
                  </p>

                  <p className="mt-1 text-xs text-neutral-700">
                    PNG, JPG, WEBP • Maximum 5MB each
                  </p>

                </div>

              </div>

            </label>
          )}

          {/* IMAGE COUNT */}

          {images.length > 0 && (
            <div className="mt-5 flex items-center justify-between border-t border-neutral-900 pt-5">

              <p className="text-xs uppercase tracking-[0.15em] text-neutral-600">
                {images.length}{" "}
                {images.length === 1
                  ? "image"
                  : "images"}{" "}
                added
              </p>

              <p className="text-xs text-neutral-700">
                The first image will be the primary image.
              </p>

            </div>
          )}

        </section>

        {/* SPECIFICATIONS */}

        <section className="rounded-[28px] border border-neutral-800 bg-neutral-950 p-6 md:p-8">

          <h2 className="text-xl font-light">
            Technical Specifications
          </h2>

          <div className="mt-8 grid gap-5 md:grid-cols-2">

            {[
              {
                label: "Case Diameter",
                value: caseDiameter,
                setter: setCaseDiameter,
                placeholder: "40mm",
              },
              {
                label: "Case Height",
                value: caseHeight,
                setter: setCaseHeight,
                placeholder: "11mm",
              },
              {
                label: "Lug-to-Lug",
                value: lugToLug,
                setter: setLugToLug,
                placeholder: "47mm",
              },
              {
                label: "Crystal",
                value: crystal,
                setter: setCrystal,
                placeholder: "Mineral crystal",
              },
              {
                label: "Case Material",
                value: caseMaterial,
                setter: setCaseMaterial,
                placeholder: "Stainless steel",
              },
              {
                label: "Movement",
                value: movement,
                setter: setMovement,
                placeholder: "Quartz",
              },
              {
                label: "Water Resistance",
                value: waterResistance,
                setter: setWaterResistance,
                placeholder: "3ATM Resistance",
              },
              {
                label: "Strap Width",
                value: strapWidth,
                setter: setStrapWidth,
                placeholder: "20mm",
              },
              {
                label: "Strap Material",
                value: strapMaterial,
                setter: setStrapMaterial,
                placeholder: "Leather",
              },
            ].map((field) => (

              <div key={field.label}>

                <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500">
                  {field.label}
                </label>

                <input
                  value={field.value}
                  onChange={(e) =>
                    field.setter(
                      e.target.value
                    )
                  }
                  placeholder={
                    field.placeholder
                  }
                  className={inputClass}
                />

              </div>

            ))}

          </div>

        </section>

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
              loading ||
              uploading ||
              images.length === 0
            }
            className="rounded-full bg-white px-7 py-4 text-xs font-medium uppercase tracking-[0.2em] text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Creating..."
              : "Create Product"}
          </button>

        </div>

      </form>

    </div>
  );
}