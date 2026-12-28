import { Button, Hr, Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, mutedStyle, textStyle } from "@/lib/email/styles";
import { formatPaise } from "@/lib/money";

export interface OrderConfirmedProps {
  brandName: string;
  orderNumber: string;
  trackingUrl: string;
  receiptUrl: string;
  qrImageUrl: string;
  pickupLocationName: string;
  pickupAddress: string;
  pickupDate: string;
  pickupStart: string;
  pickupEnd: string;
  items: { name: string; variant: string; quantity: number; lineTotalPaise: number }[];
  totalPaise: number;
  ownerPhone: string | null;
}

export function OrderConfirmedEmail(props: OrderConfirmedProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`Order ${props.orderNumber} confirmed`}
    >
      <Text style={headingStyle}>Your order is confirmed!</Text>
      <Text style={textStyle}>
        Thanks for your order, #{props.orderNumber}. Here&apos;s a summary:
      </Text>

      {props.items.map((item) => (
        <Text key={`${item.name}-${item.variant}`} style={textStyle}>
          {item.name} ({item.variant}) × {item.quantity} —{" "}
          {formatPaise(item.lineTotalPaise)}
        </Text>
      ))}
      <Text style={{ ...textStyle, fontWeight: 600 }}>
        Total: {formatPaise(props.totalPaise)}
      </Text>

      <Hr />
      <Text style={headingStyle}>Pickup details</Text>
      <Text style={textStyle}>
        {props.pickupLocationName} — {props.pickupAddress}
        <br />
        {props.pickupDate}, {props.pickupStart}–{props.pickupEnd}
      </Text>

      <Text style={textStyle}>Show this QR code at pickup:</Text>
      {/* eslint-disable-next-line @next/next/no-img-element -- email HTML, not a Next.js page */}
      <img src={props.qrImageUrl} alt="Pickup QR code" width={160} height={160} />

      <Hr />
      <Button href={props.trackingUrl} style={{ marginRight: "12px" }}>
        Track your order
      </Button>
      <Button href={props.receiptUrl}>View receipt</Button>

      <Hr />
      <Text style={mutedStyle}>
        Save your tracking link: {props.trackingUrl}
        {props.ownerPhone && (
          <>
            <br />
            Questions? Contact us at {props.ownerPhone}.
          </>
        )}
      </Text>
    </EmailLayout>
  );
}
