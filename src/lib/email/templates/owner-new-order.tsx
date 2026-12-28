import { Hr, Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, textStyle } from "@/lib/email/styles";
import { formatPaise } from "@/lib/money";

export interface OwnerNewOrderProps {
  brandName: string;
  orderNumber: string;
  customerPhone: string;
  pickupDate: string;
  pickupStart: string;
  pickupEnd: string;
  items: { name: string; variant: string; quantity: number }[];
  totalPaise: number;
  adminUrl: string;
}

export function OwnerNewOrderEmail(props: OwnerNewOrderProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`New order ${props.orderNumber}`}
    >
      <Text style={headingStyle}>New order: {props.orderNumber}</Text>
      <Text style={textStyle}>Customer phone: {props.customerPhone}</Text>
      <Text style={textStyle}>
        Pickup: {props.pickupDate}, {props.pickupStart}–{props.pickupEnd}
      </Text>
      <Hr />
      {props.items.map((item) => (
        <Text key={`${item.name}-${item.variant}`} style={textStyle}>
          {item.name} ({item.variant}) × {item.quantity}
        </Text>
      ))}
      <Text style={{ ...textStyle, fontWeight: 600 }}>
        Total: {formatPaise(props.totalPaise)}
      </Text>
      <Hr />
      <Text style={textStyle}>
        <a href={props.adminUrl}>View in admin</a>
      </Text>
    </EmailLayout>
  );
}
