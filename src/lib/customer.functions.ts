import { createServerFn } from "@tanstack/react-start";
import { createHmac, timingSafeEqual } from "node:crypto";
import { requireAuth } from "./auth.middleware";
import { dbExecute, dbQuery, dbQueryOne, placeholders, toIsoString, toNum } from "./db.server";
import { sendOrderConfirmationEmail } from "./mailer.server";

type CustomerProfileInput = {
  full_name: string;
  phone: string;
  email: string;
};

/* =========================================================
   CUSTOMER PROFILE
========================================================= */

export const upsertCustomerProfile = createServerFn({
  method: "POST",
})
  .middleware([requireAuth])
  .inputValidator((data: CustomerProfileInput) => data)
  .handler(async ({ context, data }) => {
    const fullName = data.full_name.trim();
    const phone = data.phone.trim();
    const email = data.email.trim().toLowerCase();

    await dbExecute(
      `INSERT INTO customer_profiles (id, full_name, phone, email)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         full_name = VALUES(full_name),
         phone = VALUES(phone),
         email = VALUES(email)`,
      [context.userId, fullName, phone, email],
    );

    await dbExecute(
      "UPDATE users SET full_name = ?, phone = ? WHERE id = ?",
      [fullName, phone, context.userId],
    );

    return {
      success: true,
      userId: context.userId,
    };
  });

/* =========================================================
   GET CUSTOMER ACCOUNT
========================================================= */

export const getCustomerAccount = createServerFn({
  method: "GET",
})
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const [profileRow, orderRows] = await Promise.all([
      dbQueryOne<Record<string, unknown>>(
        "SELECT id, full_name, phone, email, created_at, updated_at FROM customer_profiles WHERE id = ? LIMIT 1",
        [context.userId],
      ),
      dbQuery<Record<string, unknown>>(
        "SELECT * FROM orders WHERE customer_id = ? OR user_id = ? ORDER BY created_at DESC",
        [context.userId, context.userId],
      ),
    ]);

    const orderIds = orderRows.map((o) => String(o.id)).filter(Boolean);
    let itemRows: Record<string, unknown>[] = [];

    if (orderIds.length > 0) {
      itemRows = await dbQuery<Record<string, unknown>>(
        `SELECT * FROM order_items WHERE order_id IN (${placeholders(orderIds.length)})`,
        orderIds,
      );
    }

    const itemsByOrder = new Map<string, {
      id: string;
      order_id: string;
      product_id: string | null;
      product_name: string;
      product_slug: string | null;
      quantity: number;
      unit_price: number;
      total_price: number;
      product_image: string | null;
      ring_size: string | null;
      created_at: string;
    }[]>();
    for (const item of itemRows) {
      const oid = String(item.order_id);
      const list = itemsByOrder.get(oid) ?? [];
      list.push({
        id: String(item.id),
        order_id: oid,
        product_id: (item.product_id as string | null) ?? null,
        product_name: String(item.product_name),
        product_slug: (item.product_slug as string | null) ?? null,
        quantity: toNum(item.quantity, 1),
        unit_price: toNum(item.unit_price, 0),
        total_price: toNum(item.total_price, 0),
        product_image: (item.product_image as string | null) ?? null,
        ring_size: (item.ring_size as string | null) ?? null,
        created_at: toIsoString(item.created_at),
      });
      itemsByOrder.set(oid, list);
    }

    return {
      userId: context.userId,
      profile: profileRow
        ? {
            id: String(profileRow.id),
            full_name: (profileRow.full_name as string | null) ?? null,
            phone: (profileRow.phone as string | null) ?? null,
            email: (profileRow.email as string | null) ?? null,
            created_at: toIsoString(profileRow.created_at),
            updated_at: toIsoString(profileRow.updated_at),
          }
        : null,
      orders: orderRows.map((order) => ({
        id: String(order.id),
        order_number: String(order.order_number),
        customer_id: (order.customer_id as string | null) ?? null,
        user_id: (order.user_id as string | null) ?? null,
        customer_name: String(order.customer_name),
        customer_email: (order.customer_email as string | null) ?? null,
        customer_phone: String(order.customer_phone),
        shipping_address: (order.shipping_address as string | null) ?? null,
        shipping_city: (order.shipping_city as string | null) ?? null,
        shipping_state: (order.shipping_state as string | null) ?? null,
        shipping_pincode: (order.shipping_pincode as string | null) ?? null,
        subtotal: toNum(order.subtotal, 0),
        shipping_charge: toNum(order.shipping_charge, 0),
        discount: toNum(order.discount, 0),
        coupon_code: (order.coupon_code as string | null) ?? null,
        coupon_discount: toNum(order.coupon_discount, 0),
        total_amount: toNum(order.total_amount, 0),
        payment_method: String(order.payment_method ?? "razorpay"),
        payment_status: String(order.payment_status ?? "pending"),
        order_status: String(order.order_status ?? "pending"),
        razorpay_order_id: (order.razorpay_order_id as string | null) ?? null,
        razorpay_payment_id: (order.razorpay_payment_id as string | null) ?? null,
        razorpay_signature: (order.razorpay_signature as string | null) ?? null,
        created_at: toIsoString(order.created_at),
        updated_at: toIsoString(order.updated_at),
        items: itemsByOrder.get(String(order.id)) ?? [],
      })),
    };
  });

/* =========================================================
   VERIFY CUSTOMER PAYMENT
========================================================= */

export const verifyCustomerPayment = createServerFn({
  method: "POST",
})
  .middleware([requireAuth])
  .inputValidator(
    (data: {
      orderId: string;
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }) => data,
  )
  .handler(async ({ context, data }) => {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      throw new Error("Razorpay server secret is not configured.");
    }

    const order = await dbQueryOne<Record<string, unknown>>(
      `SELECT id, order_number, customer_id, customer_name, customer_email, customer_phone, total_amount, razorpay_order_id, payment_status, order_status
       FROM orders
       WHERE id = ? AND (customer_id = ? OR user_id = ?)
       LIMIT 1`,
      [data.orderId, context.userId, context.userId],
    );

    if (!order) {
      throw new Error("Order not found.");
    }

    if (order.razorpay_order_id !== data.razorpayOrderId) {
      throw new Error("Razorpay order mismatch.");
    }

    if (order.payment_status === "paid") {
      return {
        success: true,
        orderId: String(order.id),
        orderNumber: String(order.order_number),
        paymentStatus: String(order.payment_status),
        orderStatus: String(order.order_status),
        razorpayPaymentId: data.razorpayPaymentId,
      };
    }

    const expectedSignature = createHmac("sha256", keySecret)
      .update(`${data.razorpayOrderId}|${data.razorpayPaymentId}`)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const receivedBuffer = Buffer.from(data.razorpaySignature, "utf8");

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      throw new Error("Payment verification failed.");
    }

    await dbExecute(
      `UPDATE orders
       SET payment_status = 'paid',
           order_status = 'confirmed',
           razorpay_payment_id = ?,
           razorpay_signature = ?
       WHERE id = ?`,
      [data.razorpayPaymentId, data.razorpaySignature, String(order.id)],
    );

    void sendOrderConfirmationEmail({
      order_number: String(order.order_number),
      customer_name: String(order.customer_name ?? "Customer"),
      customer_email: (order.customer_email as string | null) ?? context.user.email,
      customer_phone: String(order.customer_phone ?? ""),
      total_amount: toNum(order.total_amount, 0),
      razorpay_payment_id: data.razorpayPaymentId,
    });

    return {
      success: true,
      orderId: String(order.id),
      orderNumber: String(order.order_number),
      paymentStatus: "paid",
      orderStatus: "confirmed",
      razorpayPaymentId: data.razorpayPaymentId,
    };
  });
