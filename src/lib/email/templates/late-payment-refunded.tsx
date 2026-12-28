import { Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, textStyle } from "@/lib/email/styles";

export interface LatePaymentRefundedProps {
  brandName: string;
  orderNumber: string;
  isOwnerCopy: boolean;
}

export function LatePaymentRefundedEmail(props: LatePaymentRefundedProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`Order ${props.orderNumber} couldn't be honoured`}
    >
      <Text style={headingStyle}>
        Order {props.orderNumber}: payment arrived too late
      </Text>
      <Text style={textStyle}>
        {props.isOwnerCopy
          ? `A payment for order ${props.orderNumber} arrived after its reservation had already expired, and the stock/pickup slot could no longer be held. The payment has been refunded automatically.`
          : `Your payment for order ${props.orderNumber} arrived after your reservation window had expired, and we could no longer guarantee the items/pickup slot. We've refunded your payment automatically — please place a new order if you'd still like these items.`}
      </Text>
    </EmailLayout>
  );
}
