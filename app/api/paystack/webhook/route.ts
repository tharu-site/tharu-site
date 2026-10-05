import crypto from "crypto";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

const resend = new Resend(
  process.env.RESEND_API_KEY
);

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

type CartItem = {
  id: string;
  name?: string;
  quantity: number;
  image?: string | null;
};

type CheckoutMetadata = {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  city?: string;
  country?: string;
  state: string;
  cart: CartItem[];
};

function getProductId(id: unknown) {
  if (typeof id !== "string") {
    return null;
  }

  const match = id.match(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
  );

  return match ? match[0] : null;
}

function parseMetadata(
  metadata: unknown
): CheckoutMetadata | null {
  if (!metadata) {
    return null;
  }

  let parsed = metadata;

  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }

  if (
    typeof parsed !== "object" ||
    parsed === null
  ) {
    return null;
  }

  const metadataObject =
    parsed as Record<string, unknown>;

  const checkout =
    metadataObject.tharu_checkout;

  if (
    typeof checkout !== "object" ||
    checkout === null
  ) {
    return null;
  }

  const data =
    checkout as Record<string, unknown>;

  if (
    typeof data.email !== "string" ||
    typeof data.firstName !== "string" ||
    typeof data.lastName !== "string" ||
    typeof data.phone !== "string" ||
    typeof data.address !== "string" ||
    typeof data.state !== "string" ||
    !Array.isArray(data.cart)
  ) {
    return null;
  }

  const cart =
    data.cart.filter(
      (item): item is CartItem => {
        if (
          typeof item !== "object" ||
          item === null
        ) {
          return false;
        }

        const cartItem =
          item as Record<string, unknown>;

        return (
          typeof cartItem.id === "string" &&
          Number.isInteger(
            Number(cartItem.quantity)
          ) &&
          Number(cartItem.quantity) >= 1
        );
      }
    );

  if (cart.length === 0) {
    return null;
  }

  return {
    email: data.email.trim(),
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    phone: data.phone.trim(),
    address: data.address.trim(),
    city:
      typeof data.city === "string"
        ? data.city.trim()
        : "",
    country:
      typeof data.country === "string"
        ? data.country.trim()
        : "Nigeria",
    state: data.state.trim(),
    cart,
  };
}

function signaturesMatch(
  rawBody: string,
  signature: string,
  secret: string
) {
  const expectedSignature =
    crypto
      .createHmac(
        "sha512",
        secret
      )
      .update(rawBody)
      .digest("hex");

  const expectedBuffer =
    Buffer.from(
      expectedSignature,
      "utf8"
    );

  const receivedBuffer =
    Buffer.from(
      signature,
      "utf8"
    );

  if (
    expectedBuffer.length !==
    receivedBuffer.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    expectedBuffer,
    receivedBuffer
  );
}

export async function POST(
  request: Request
) {
  try {
    /*
     * READ RAW BODY
     *
     * We need the original body for
     * Paystack signature verification.
     */

    const rawBody =
      await request.text();

    const signature =
      request.headers.get(
        "x-paystack-signature"
      );

    const secretKey =
      process.env.PAYSTACK_SECRET_KEY;

    if (!secretKey) {
      console.error(
        "PAYSTACK_SECRET_KEY is not configured."
      );

      return NextResponse.json(
        {
          error:
            "Webhook configuration error.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * VERIFY PAYSTACK SIGNATURE
     */

    if (
      !signature ||
      !signaturesMatch(
        rawBody,
        signature,
        secretKey
      )
    ) {
      console.error(
        "Invalid Paystack webhook signature."
      );

      return NextResponse.json(
        {
          error:
            "Invalid signature.",
        },
        {
          status: 401,
        }
      );
    }

    /*
     * PARSE EVENT
     */

    let event: any;

    try {
      event =
        JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        {
          error:
            "Invalid webhook payload.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * ONLY PROCESS SUCCESSFUL CHARGES
     */

    if (
      event.event !==
      "charge.success"
    ) {
      return NextResponse.json({
        received: true,
        ignored: true,
      });
    }

    const transaction =
      event.data;

    const reference =
      transaction?.reference;

    if (!reference) {
      console.error(
        "Paystack webhook has no reference."
      );

      return NextResponse.json(
        {
          error:
            "Missing transaction reference.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * VERIFY THE TRANSACTION DIRECTLY
     *
     * The webhook signature proves the
     * request came from Paystack.
     *
     * We still verify the transaction
     * through Paystack before creating
     * the order.
     */

    const paystackResponse =
      await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(
          reference
        )}`,
        {
          method: "GET",

          headers: {
            Authorization:
              `Bearer ${secretKey}`,

            "Content-Type":
              "application/json",
          },

          cache: "no-store",
        }
      );

    const paystackData =
      await paystackResponse.json();

    if (
      !paystackResponse.ok ||
      !paystackData.status ||
      paystackData.data?.status !==
        "success"
    ) {
      console.error(
        "Webhook Paystack verification failed:",
        paystackData
      );

      return NextResponse.json(
        {
          error:
            "Payment verification failed.",
        },
        {
          status: 500,
        }
      );
    }

    const verifiedTransaction =
      paystackData.data;

    /*
     * MAKE SURE THE VERIFIED
     * REFERENCE MATCHES
     */

    if (
      verifiedTransaction.reference !==
      reference
    ) {
      console.error(
        "Paystack reference mismatch."
      );

      return NextResponse.json(
        {
          error:
            "Reference mismatch.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * GET CHECKOUT METADATA
     */

    const checkout =
      parseMetadata(
        verifiedTransaction.metadata
      );

    if (!checkout) {
      console.error(
        "Missing or invalid THARU checkout metadata:",
        reference
      );

      /*
       * Return 500 so Paystack can retry
       * the webhook rather than silently
       * losing the order.
       */

      return NextResponse.json(
        {
          error:
            "Missing checkout metadata.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * VERIFY CUSTOMER EMAIL
     */

    const paystackEmail =
      verifiedTransaction
        ?.customer?.email;

    if (
      paystackEmail &&
      paystackEmail
        .trim()
        .toLowerCase() !==
        checkout.email
          .trim()
          .toLowerCase()
    ) {
      console.error(
        "Webhook payment email mismatch:",
        {
          paystackEmail,
          checkoutEmail:
            checkout.email,
          reference,
        }
      );

      return NextResponse.json(
        {
          error:
            "Customer email mismatch.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * CHECK WHETHER THIS PAYMENT
     * ALREADY CREATED AN ORDER
     */

    const {
      data: existingOrder,
      error:
        existingOrderError,
    } =
      await supabase
        .from("orders")
        .select(
          "id, order_number, total"
        )
        .eq(
          "payment_reference",
          reference
        )
        .maybeSingle();

    if (existingOrderError) {
      console.error(
        "Webhook existing order check error:",
        existingOrderError
      );

      return NextResponse.json(
        {
          error:
            "Unable to check existing order.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * ALREADY PROCESSED
     */

    if (existingOrder) {
      return NextResponse.json({
        received: true,
        success: true,
        alreadyExists: true,
        orderId:
          existingOrder.id,
        orderNumber:
          existingOrder.order_number,
      });
    }

    /*
     * LOAD STORE SETTINGS
     */

    const {
      data: storeSettings,
      error:
        settingsError,
    } =
      await supabase
        .from("store_settings")
        .select(
          "delivery_fee, currency"
        )
        .limit(1)
        .maybeSingle();

    if (settingsError) {
      console.error(
        "Webhook store settings error:",
        settingsError
      );

      return NextResponse.json(
        {
          error:
            "Unable to load store settings.",
        },
        {
          status: 500,
        }
      );
    }

    if (!storeSettings) {
      return NextResponse.json(
        {
          error:
            "Store settings are not configured.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * DETERMINE DELIVERY FEE
     */

    const normalizedState =
      checkout.state.trim();

    const {
      data: stateDeliveryFee,
      error:
        stateDeliveryFeeError,
    } =
      await supabase
        .from("delivery_fees")
        .select(
          "state, fee, active"
        )
        .ilike(
          "state",
          normalizedState
        )
        .eq(
          "active",
          true
        )
        .maybeSingle();

    if (
      stateDeliveryFeeError
    ) {
      console.error(
        "Webhook state delivery fee error:",
        stateDeliveryFeeError
      );

      return NextResponse.json(
        {
          error:
            "Unable to determine delivery fee.",
        },
        {
          status: 500,
        }
      );
    }

    const defaultDeliveryFee =
      Number(
        storeSettings.delivery_fee
      ) || 0;

    const deliveryFee =
      stateDeliveryFee
        ? Number(
            stateDeliveryFee.fee
          )
        : defaultDeliveryFee;

    if (
      !Number.isFinite(
        deliveryFee
      ) ||
      deliveryFee < 0
    ) {
      console.error(
        "Invalid webhook delivery fee:",
        {
          deliveryFee,
          state:
            normalizedState,
        }
      );

      return NextResponse.json(
        {
          error:
            "Invalid delivery fee.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * EXTRACT REAL PRODUCT IDS
     */

    const productIds =
      checkout.cart.map(
        (item) =>
          getProductId(
            item.id
          )
      );

    if (
      productIds.some(
        (id) => !id
      )
    ) {
      console.error(
        "Invalid product ID in webhook cart:",
        checkout.cart
      );

      return NextResponse.json(
        {
          error:
            "Invalid product information.",
        },
        {
          status: 400,
        }
      );
    }

    const validProductIds =
      productIds as string[];

    /*
     * LOAD REAL PRODUCT DATA
     *
     * IMPORTANT:
     *
     * Prices come from Supabase,
     * not from the browser.
     */

    const {
      data: products,
      error:
        productsError,
    } =
      await supabase
        .from("products")
        .select(
          "id, name, price"
        )
        .in(
          "id",
          validProductIds
        );

    if (productsError) {
      console.error(
        "Webhook products error:",
        productsError
      );

      return NextResponse.json(
        {
          error:
            "Unable to load products.",
        },
        {
          status: 500,
        }
      );
    }

    if (
      !products ||
      products.length !==
        validProductIds.length
    ) {
      console.error(
        "Webhook product mismatch.",
        {
          requested:
            validProductIds,
          found:
            products?.map(
              (product) =>
                product.id
            ),
        }
      );

      return NextResponse.json(
        {
          error:
            "One or more products could not be found.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * CREATE PRODUCT LOOKUP
     */

    const productMap =
      new Map(
        products.map(
          (product) => [
            product.id,
            product,
          ]
        )
      );

    /*
     * PREPARE ORDER ITEMS
     */

    const preparedItems =
      checkout.cart.map(
        (item) => {
          const productId =
            getProductId(
              item.id
            )!;

          const product =
            productMap.get(
              productId
            );

          if (!product) {
            throw new Error(
              `Product not found: ${productId}`
            );
          }

          const quantity =
            Number(
              item.quantity
            );

          if (
            !Number.isInteger(
              quantity
            ) ||
            quantity < 1
          ) {
            throw new Error(
              `Invalid quantity for product: ${productId}`
            );
          }

          const unitPrice =
            Number(
              product.price
            );

          if (
            !Number.isFinite(
              unitPrice
            ) ||
            unitPrice < 0
          ) {
            throw new Error(
              `Invalid price for product: ${productId}`
            );
          }

          return {
            productId,

            productName:
              product.name,

            quantity,

            unitPrice,

            totalPrice:
              unitPrice *
              quantity,

            imageUrl:
              item.image ||
              null,
          };
        }
      );

    /*
     * SERVER-CALCULATED SUBTOTAL
     */

    const calculatedSubtotal =
      preparedItems.reduce(
        (
          sum,
          item
        ) =>
          sum +
          item.totalPrice,
        0
      );

    /*
     * SERVER-CALCULATED TOTAL
     */

    const expectedTotal =
      calculatedSubtotal +
      deliveryFee;

    /*
     * PAYSTACK AMOUNT
     *
     * Paystack stores amounts in
     * the smallest currency unit.
     */

    const verifiedAmount =
      Number(
        verifiedTransaction.amount
      ) / 100;

    if (
      !Number.isFinite(
        verifiedAmount
      ) ||
      !Number.isFinite(
        expectedTotal
      )
    ) {
      console.error(
        "Invalid webhook payment amount."
      );

      return NextResponse.json(
        {
          error:
            "Invalid payment amount.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * VERIFY PAYMENT AMOUNT
     */

    if (
      Math.round(
        verifiedAmount * 100
      ) !==
      Math.round(
        expectedTotal * 100
      )
    ) {
      console.error(
        "Webhook payment amount mismatch:",
        {
          reference,
          verifiedAmount,
          expectedTotal,
          calculatedSubtotal,
          deliveryFee,
        }
      );

      return NextResponse.json(
        {
          error:
            "Payment amount does not match order.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * GENERATE ORDER NUMBER
     */

    const orderNumber =
      `THR-${Date.now()
        .toString()
        .slice(-8)}`;

    /*
     * CREATE ORDER
     */

    const {
      data: order,
      error: orderError,
    } =
      await supabase
        .from("orders")
        .insert({
          order_number:
            orderNumber,

          customer_email:
            checkout.email
              .trim()
              .toLowerCase(),

          first_name:
            checkout.firstName,

          last_name:
            checkout.lastName,

          phone:
            checkout.phone,

          address:
            checkout.address,

          city:
            checkout.city ||
            null,

          state:
            normalizedState,

          country:
            checkout.country ||
            "Nigeria",

          subtotal:
            calculatedSubtotal,

          delivery_fee:
            deliveryFee,

          total:
            verifiedAmount,

          payment_status:
            "paid",

          order_status:
            "pending",

          payment_reference:
            reference,
        })
        .select()
        .single();

    /*
     * DUPLICATE RACE CONDITION
     *
     * If the browser callback created
     * the order milliseconds before the
     * webhook, the unique index will
     * protect us.
     */

    if (orderError) {
      if (
        orderError.code ===
        "23505"
      ) {
        const {
          data: duplicateOrder,
        } =
          await supabase
            .from("orders")
            .select(
              "id, order_number, total"
            )
            .eq(
              "payment_reference",
              reference
            )
            .maybeSingle();

        return NextResponse.json({
          received: true,
          success: true,
          alreadyExists: true,
          orderId:
            duplicateOrder?.id ??
            null,
          orderNumber:
            duplicateOrder?.order_number ??
            null,
        });
      }

      console.error(
        "Webhook create order error:",
        orderError
      );

      return NextResponse.json(
        {
          error:
            "Unable to create order.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * CREATE ORDER ITEMS
     */

    const orderItems =
      preparedItems.map(
        (item) => ({
          order_id:
            order.id,

          product_id:
            item.productId,

          product_name:
            item.productName,

          quantity:
            item.quantity,

          unit_price:
            item.unitPrice,

          total_price:
            item.totalPrice,

          image_url:
            item.imageUrl,
        })
      );

    const {
      error: itemsError,
    } =
      await supabase
        .from("order_items")
        .insert(
          orderItems
        );

    /*
     * ROLLBACK INCOMPLETE ORDER
     */

    if (itemsError) {
      console.error(
        "Webhook create order items error:",
        itemsError
      );

      await supabase
        .from("orders")
        .delete()
        .eq(
          "id",
          order.id
        );

      return NextResponse.json(
        {
          error:
            "Unable to create order items.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * SEND ADMIN EMAIL
     *
     * Email failure does NOT delete
     * the order.
     */

    try {
      const emailResult =
        await resend.emails.send({
          from:
            "THARU <onboarding@resend.dev>",

          to:
            "tharuwatch@gmail.com",

          subject:
            `New THARU Order — ${orderNumber}`,

          html: `
            <h2>New THARU Order</h2>

            <p>
              <strong>Order:</strong>
              ${orderNumber}
            </p>

            <p>
              <strong>Name:</strong>
              ${checkout.firstName}
              ${checkout.lastName}
            </p>

            <p>
              <strong>Email:</strong>
              ${checkout.email}
            </p>

            <p>
              <strong>Phone:</strong>
              ${checkout.phone}
            </p>

            <p>
              <strong>Address:</strong>
              ${checkout.address}
            </p>

            <p>
              <strong>City:</strong>
              ${checkout.city || "N/A"}
            </p>

            <p>
              <strong>State:</strong>
              ${normalizedState}
            </p>

            <p>
              <strong>Country:</strong>
              ${
                checkout.country ||
                "Nigeria"
              }
            </p>

            <hr />

            <h3>Items</h3>

            ${preparedItems
              .map(
                (item) => `
                  <p>
                    <strong>
                      ${item.productName}
                    </strong>
                    —
                    Qty:
                    ${item.quantity}
                    —
                    ₦${item.unitPrice.toLocaleString(
                      "en-NG"
                    )}
                  </p>
                `
              )
              .join("")}

            <hr />

            <p>
              <strong>Subtotal:</strong>
              ₦${calculatedSubtotal.toLocaleString(
                "en-NG"
              )}
            </p>

            <p>
              <strong>Delivery:</strong>
              ₦${deliveryFee.toLocaleString(
                "en-NG"
              )}
            </p>

            <p>
              <strong>Delivery State:</strong>
              ${normalizedState}
            </p>

            <h2>
              Total:
              ₦${verifiedAmount.toLocaleString(
                "en-NG"
              )}
            </h2>

            <p>
              <strong>
                Payment Reference:
              </strong>
              ${reference}
            </p>
          `,
        });

      if (
        emailResult.error
      ) {
        console.error(
          "Webhook order email error:",
          emailResult.error
        );
      }
    } catch (emailError) {
      console.error(
        "Webhook email exception:",
        emailError
      );
    }

    /*
     * SUCCESS
     */

    return NextResponse.json({
      received: true,
      success: true,
      orderId:
        order.id,
      orderNumber:
        order.order_number,
      total:
        verifiedAmount,
    });
  } catch (error) {
    console.error(
      "Paystack webhook error:",
      error
    );

    /*
     * Returning 500 tells Paystack that
     * processing failed, allowing it to
     * retry the webhook.
     */

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Webhook processing failed.",
      },
      {
        status: 500,
      }
    );
  }
}