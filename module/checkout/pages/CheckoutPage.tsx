// module/checkout/pages/CheckoutPage.tsx
"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import { BillingForm, BillingFormRef } from "../components/BillingForm";
import { OrderSummary } from "../components/OrderSummary";
import { CheckoutAlert } from "../components/CheckoutAlert";
import {
  defaultPaymentMethod,
  paymentMethodName,
} from "../components/PaymentMethodSelector";
import { HeroText } from "@/components/ui/HeroText";
import { BillingFormData, CheckoutItem, AppliedCoupon } from "@/types/checkout";
import { useRouter } from "next/navigation";
import { placeOrder } from "@/app/actions/checkout";
import { initiateShurjoPayPayment } from "@/app/actions/payment";
import { initiateSslCommerzPayment } from "@/app/actions/payment-sslcommerz";
import {
  cleanNationalId,
  isValidNationalId,
  NATIONAL_ID_REQUIRED,
} from "@/lib/registration-options";

type CheckoutPageProps = {
  item: CheckoutItem;
  userEmail: string;
  userName: string;
  eventType: string;
  /** SSLCommerz is offered only when the server has it switched on. */
  sslcommerzEnabled: boolean;
};

// Bangladeshi phone number regex for validation
const BD_PHONE_REGEX = /^(?:\+?880|0)1[3-9]\d{8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CheckoutPage = ({
  item,
  userEmail,
  userName,
  eventType,
  sslcommerzEnabled,
}: CheckoutPageProps) => {
  const router = useRouter();
  const billingFormRef = useRef<BillingFormRef>(null);

  // SSLCommerz by default (ShurjoPay only if SSLCommerz is switched off).
  const [paymentMethod, setPaymentMethod] = useState(() =>
    defaultPaymentMethod(sslcommerzEnabled),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Guards against duplicate orders: `submittingRef` blocks re-entry before the
  // `loading` re-render lands (fast double-click), and `orderIdRef` remembers an
  // order that was already created so a failed payment start retries payment
  // for that order instead of placing a new one.
  const submittingRef = useRef(false);
  const orderIdRef = useRef<string | null>(null);

  // Returning from the gateway via the back button can restore this page from
  // the bfcache with the button still stuck in its loading state.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        submittingRef.current = false;
        setLoading(false);
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // ─── Coupon state ───
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(
    null,
  );
  const [finalPrice, setFinalPrice] = useState(item.price * item.qty);

  const [formData, setFormData] = useState<BillingFormData>({
    fullName: userName?.trim() || "",
    email: userEmail?.trim() || "",
    phone: "",
    gender: "",
    birthDate: "",
    ageCategory: "",
    bloodGroup: "",
    tshirtSize: "",
    emergencyContactName: "",
    emergencyContactNumber: "",
    communityName: "",
    runnerCategory: "",
    nationalId: "",
  });

  // Fields that are missing or wrong, by name ("Blood group", "Phone number"…),
  // in the order they appear on the form. Shown under the Pay button so the
  // runner knows exactly what to fix — the button itself stays clickable and
  // scrolls to the first one (BillingForm.validateAndFocus).
  const missingFields = useMemo(() => {
    const missing: string[] = [];
    const filled = (v: string | undefined) => !!v?.trim();
    const cleanPhone = (v: string) => v.replace(/[\s-]/g, "");

    if (formData.fullName.trim().length < 2) missing.push("Full name");
    if (!EMAIL_REGEX.test(formData.email)) missing.push("Email");
    if (!BD_PHONE_REGEX.test(cleanPhone(formData.phone)))
      missing.push("Phone number");
    if (!filled(formData.gender)) missing.push("Gender");
    if (
      !filled(formData.birthDate) ||
      new Date(formData.birthDate) >= new Date()
    )
      missing.push("Date of birth");
    if (!filled(formData.ageCategory)) missing.push("Age category");
    if (!filled(formData.bloodGroup)) missing.push("Blood group");
    if (eventType !== "VIRTUAL" && !filled(formData.tshirtSize))
      missing.push("T-shirt size");
    // Optional, but if filled in it must be a valid number.
    if (
      filled(formData.emergencyContactNumber) &&
      !BD_PHONE_REGEX.test(cleanPhone(formData.emergencyContactNumber))
    )
      missing.push("Emergency contact number");
    if (!filled(formData.runnerCategory)) missing.push("Runner category");
    // Required → must be valid. Optional → only checked when something is typed.
    if (
      (NATIONAL_ID_REQUIRED || filled(formData.nationalId)) &&
      !isValidNationalId(formData.nationalId)
    )
      missing.push("NID / Birth certificate / Passport number");

    return missing;
  }, [formData, eventType]);

  const updateField = (field: keyof BillingFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // ─── Coupon handlers ───
  const handleApplyCoupon = (coupon: AppliedCoupon, newFinalPrice: number) => {
    setAppliedCoupon(coupon);
    setFinalPrice(newFinalPrice);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setFinalPrice(item.price * item.qty);
  };

  const handlePlaceOrder = async () => {
    if (submittingRef.current) return;
    setError("");

    // Validate form and focus on first invalid field
    const isValid = billingFormRef.current?.validateAndFocus();

    if (!isValid) {
      setError("Please fill in all required fields correctly");
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      const safeArgs = JSON.parse(
        JSON.stringify({
          packageId: item.packageId,
          eventId: item.eventId,
          qty: item.qty,
          fullName: formData.fullName,
          email: formData.email,
          phone: formData.phone,
          gender: formData.gender,
          birthDate: formData.birthDate,
          ageCategory: formData.ageCategory,
          bloodGroup: formData.bloodGroup,
          tshirtSize: eventType === "VIRTUAL" ? "VIRTUAL" : formData.tshirtSize,
          emergencyContactName: formData.emergencyContactName || "",
          emergencyContactNumber: formData.emergencyContactNumber || "",
          communityName: formData.communityName || "",
          runnerCategory: formData.runnerCategory,
          nationalId: cleanNationalId(formData.nationalId),
          paymentMethod,
          couponCode: appliedCoupon?.code || undefined,
        }),
      );

      let orderId = orderIdRef.current;

      if (!orderId) {
        const orderResult = await placeOrder(safeArgs);

        console.log("🛒 Place order result:", orderResult);

        if (orderResult.error) {
          setError(orderResult.error);
          setLoading(false);
          submittingRef.current = false;
          return;
        }

        if (!orderResult.orderId) {
          setError("Failed to create order");
          setLoading(false);
          submittingRef.current = false;
          return;
        }

        orderId = orderResult.orderId;
        orderIdRef.current = orderId;
      }

      // ✅ Step 2: Online gateway → initiate payment & redirect
      if (paymentMethod === "shurjopay" || paymentMethod === "sslcommerz") {
        const paymentArgs = JSON.parse(
          JSON.stringify({
            orderId,
            customerName: formData.fullName,
            customerEmail: formData.email || userEmail,
            customerPhone: formData.phone,
          }),
        );

        const paymentResult =
          paymentMethod === "sslcommerz"
            ? await initiateSslCommerzPayment(paymentArgs)
            : await initiateShurjoPayPayment(paymentArgs);

        console.log("💳 ShurjoPay initiation result:", paymentResult);

        if (paymentResult.error) {
          setError(paymentResult.error);
          setLoading(false);
          submittingRef.current = false;
          return;
        }

        if (paymentResult.checkoutUrl) {
          // Send the runner to the gateway's payment page:
          // ShurjoPay step ⑤ (lib/payment/shurjopay/index.ts),
          // SSLCommerz step ③ (lib/payment/sslcommerz/README.md)
          window.location.href = paymentResult.checkoutUrl;
          return;
        }

        setError("Failed to get payment URL");
        setLoading(false);
        submittingRef.current = false;
        return;
      }

      // Non-ShurjoPay → go to confirmation directly
      router.push(`/order-confirmation?orderId=${orderId}`);
    } catch (err) {
      console.error("Error placing order:", err);
      // Usually the server was too busy (e.g. the nginx checkout queue was
      // full and answered 503) or the connection dropped. The form keeps its
      // values, and orderIdRef reuses an already-created order, so pressing
      // Pay again doesn't create a duplicate.
      setError(
        "Many runners are registering right now. Please wait a few seconds and press Pay again.",
      );
      setLoading(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mt-42 ">
        <HeroText title="Checkout" />
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 md:py-12">
        {error && (
          <CheckoutAlert
            message={error}
            gatewayName={paymentMethodName(paymentMethod) ?? undefined}
            onRetry={handlePlaceOrder}
            onDismiss={() => setError("")}
            retrying={loading}
          />
        )}

        <div className="flex flex-col gap-6 sm:gap-8 lg:flex-row lg:gap-12">
          {/* Billing Details */}
          <div className="flex-1">
            <BillingForm
              ref={billingFormRef}
              formData={formData}
              updateField={updateField}
              eventType={eventType}
            />
          </div>

          {/* Order Summary */}
          <div className="w-full lg:w-[450px]">
            <OrderSummary
              item={item}
              paymentMethod={paymentMethod}
              onPaymentMethodChange={setPaymentMethod}
              sslcommerzEnabled={sslcommerzEnabled}
              onPlaceOrder={handlePlaceOrder}
              loading={loading}
              missingFields={missingFields}
              appliedCoupon={appliedCoupon}
              onApplyCoupon={handleApplyCoupon}
              onRemoveCoupon={handleRemoveCoupon}
              finalPrice={finalPrice}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
