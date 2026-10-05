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

const getProductId = (id: unknown) => {
  if (typeof id !== "string") {
    return null;
  }

  const match = id.match(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
  );

  return match ? match[0] : null;
};

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      email,
      firstName,
      lastName,
      phone,
      address,
      city,
      state,
      country,
      cart,
      reference,
    } = body;

    /*
     * BASIC VALIDATION
     */

    if (
      !email ||
      !firstName ||
      !lastName ||
      !phone ||
      !address ||
      !state ||
      !Array.isArray(cart) ||
      cart.length === 0 ||
      !reference
    ) {
      return NextResponse.json(
        {
          error:
            "Missing required order information.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * LOAD STORE SETTINGS
     */

    const {
      data: storeSettings,
      error: settingsError,
    } = await supabase
      .from("store_settings")
      .select(
        "delivery_fee, accepting_orders, currency"
      )
      .limit(1)
      .maybeSingle();

    if (settingsError) {
      console.error(
        "Store settings error:",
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
     * CHECK WHETHER ORDERS ARE OPEN
     */

    if (
      storeSettings.accepting_orders !== true
    ) {
      return NextResponse.json(
        {
          error:
            "Orders are currently paused. Please check back later.",
        },
        {
          status: 403,
        }
      );
    }

    /*
     * DELIVERY FEE
     */

    const defaultDeliveryFee =
      Number(
        storeSettings.delivery_fee
      ) || 0;

    const normalizedState =
      String(state).trim();

    const {
      data: stateDeliveryFee,
      error: stateDeliveryFeeError,
    } = await supabase
      .from("delivery_fees")
      .select(
        "state, fee, active"
      )
      .ilike(
        "state",
        normalizedState
      )
      .eq("active", true)
      .maybeSingle();

    if (stateDeliveryFeeError) {
      console.error(
        "State delivery fee error:",
        stateDeliveryFeeError
      );

      return NextResponse.json(
        {
          error:
            "Unable to determine the delivery fee for this state.",
        },
        {
          status: 500,
        }
      );
    }

    const deliveryFee =
      stateDeliveryFee &&
      stateDeliveryFee.active
        ? Number(stateDeliveryFee.fee)
        : defaultDeliveryFee;

    if (
      !Number.isFinite(deliveryFee) ||
      deliveryFee < 0
    ) {
      console.error(
        "Invalid delivery fee:",
        {
          normalizedState,
          deliveryFee,
        }
      );

      return NextResponse.json(
        {
          error:
            "Invalid delivery fee configuration.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * EXTRACT REAL PRODUCT UUIDS
     */

    const cartItems =
      cart as CartItem[];

    const productIds =
      cartItems.map((item) =>
        getProductId(item.id)
      );

    if (
      productIds.some(
        (id) => !id
      )
    ) {
      return NextResponse.json(
        {
          error:
            "One or more products in your cart are invalid.",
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
     * Prices are taken directly from
     * Supabase.
     *
     * The browser price is NOT trusted.
     */

    const {
      data: products,
      error: productsError,
    } = await supabase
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
        "Products lookup error:",
        productsError
      );

      return NextResponse.json(
        {
          error:
            "Unable to verify products.",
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
        "Product mismatch:",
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
     * PRODUCT LOOKUP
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
     *
     * Price comes from Supabase.
     *
     * Name/image come from the cart
     * so selected variants remain visible
     * in the order.
     */

    const preparedItems =
      cartItems.map((item) => {
        const productId =
          getProductId(item.id)!;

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
          Number(item.quantity);

        if (
          !Number.isInteger(quantity) ||
          quantity < 1
        ) {
          throw new Error(
            `Invalid quantity for product: ${productId}`
          );
        }

        const unitPrice =
          Number(product.price);

        if (
          !Number.isFinite(unitPrice) ||
          unitPrice < 0
        ) {
          throw new Error(
            `Invalid product price: ${productId}`
          );
        }

        return {
          productId,

          productName:
            item.name ||
            product.name,

          quantity,

          unitPrice,

          totalPrice:
            unitPrice * quantity,

          imageUrl:
            item.image || null,
        };
      });

    /*
     * SERVER-CALCULATED SUBTOTAL
     */

    const calculatedSubtotal =
      preparedItems.reduce(
        (sum, item) =>
          sum + item.totalPrice,
        0
      );

    /*
     * SERVER-CALCULATED TOTAL
     */

    const expectedTotal =
      calculatedSubtotal +
      deliveryFee;

    /*
     * VERIFY PAYMENT WITH PAYSTACK
     */

    const secretKey =
      process.env.PAYSTACK_SECRET_KEY;

    if (!secretKey) {
      console.error(
        "PAYSTACK_SECRET_KEY is not configured."
      );

      return NextResponse.json(
        {
          error:
            "Payment configuration is missing.",
        },
        {
          status: 500,
        }
      );
    }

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
        "Paystack verification failed:",
        paystackData
      );

      return NextResponse.json(
        {
          error:
            "Payment could not be verified.",
        },
        {
          status: 400,
        }
      );
    }

    const verifiedTransaction =
      paystackData.data;

    /*
     * VERIFY REFERENCE
     */

    if (
      verifiedTransaction.reference !==
      reference
    ) {
      console.error(
        "Paystack reference mismatch:",
        {
          reference,
          verifiedReference:
            verifiedTransaction.reference,
        }
      );

      return NextResponse.json(
        {
          error:
            "Payment reference could not be verified.",
        },
        {
          status: 400,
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
        String(email)
          .trim()
          .toLowerCase()
    ) {
      console.error(
        "Payment email mismatch:",
        {
          paystackEmail,
          checkoutEmail:
            email,
          reference,
        }
      );

      return NextResponse.json(
        {
          error:
            "Payment customer information could not be verified.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * PREVENT DUPLICATE ORDERS
     */

    const {
      data: existingOrder,
      error: existingOrderError,
    } = await supabase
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
        "Existing order check error:",
        existingOrderError
      );

      return NextResponse.json(
        {
          error:
            "Unable to verify existing order.",
        },
        {
          status: 500,
        }
      );
    }

    if (existingOrder) {
      return NextResponse.json({
        success: true,

        orderId:
          existingOrder.id,

        orderNumber:
          existingOrder.order_number,

        total:
          existingOrder.total,

        alreadyExists: true,
      });
    }

    /*
     * PAYSTACK VERIFIED AMOUNT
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
        calculatedSubtotal
      ) ||
      !Number.isFinite(
        expectedTotal
      )
    ) {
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
        "Payment amount mismatch:",
        {
          reference,
          verifiedAmount,
          expectedTotal,
          calculatedSubtotal,
          deliveryFee,
          state:
            normalizedState,
        }
      );

      return NextResponse.json(
        {
          error:
            "Payment amount does not match the order.",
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
            String(email)
              .trim()
              .toLowerCase(),

          first_name:
            String(firstName)
              .trim(),

          last_name:
            String(lastName)
              .trim(),

          phone:
            String(phone)
              .trim(),

          address:
            String(address)
              .trim(),

          city:
            city
              ? String(city).trim()
              : null,

          state:
            normalizedState,

          country:
            country
              ? String(country).trim()
              : "Nigeria",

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
     * HANDLE DUPLICATE RACE
     *
     * The unique index on
     * payment_reference protects
     * against the webhook and browser
     * callback arriving at nearly the
     * same time.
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

        if (duplicateOrder) {
          return NextResponse.json({
            success: true,

            orderId:
              duplicateOrder.id,

            orderNumber:
              duplicateOrder.order_number,

            total:
              duplicateOrder.total,

            alreadyExists: true,
          });
        }
      }

      console.error(
        "Create order error:",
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

    if (itemsError) {
      console.error(
        "Create order items error:",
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
     * Email failure does NOT remove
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
              ${firstName}
              ${lastName}
            </p>

            <p>
              <strong>Email:</strong>
              ${email}
            </p>

            <p>
              <strong>Phone:</strong>
              ${phone}
            </p>

            <p>
              <strong>Address:</strong>
              ${address}
            </p>

            <p>
              <strong>City:</strong>
              ${city || "N/A"}
            </p>

            <p>
              <strong>State:</strong>
              ${normalizedState}
            </p>

            <p>
              <strong>Country:</strong>
              ${
                country ||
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

      if (emailResult.error) {
        console.error(
          "Order email error:",
          emailResult.error
        );
      }
    } catch (emailError) {
      console.error(
        "Order email exception:",
        emailError
      );
    }

    /*
     * SUCCESS
     */

    return NextResponse.json({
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
      "Checkout API error:",
      error
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong.",
      },
      {
        status: 500,
      }
    );
  }
}