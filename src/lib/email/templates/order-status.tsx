import { Button, Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, textStyle } from "@/lib/email/styles";

export interface OrderStatusProps {
  brandName: string;
  orderNumber: string;
  trackingUrl: string;
  heading: string;
  body: string;
}

/** Shared shape for the simple one-line status-change templates (preparing/ready/cancelled). */
export function OrderStatusEmail(props: OrderStatusProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`${props.heading} — ${props.orderNumber}`}
    >
      <Text style={headingStyle}>{props.heading}</Text>
      <Text style={textStyle}>{props.body}</Text>
      <Button href={props.trackingUrl}>Track your order</Button>
    </EmailLayout>
  );
}
