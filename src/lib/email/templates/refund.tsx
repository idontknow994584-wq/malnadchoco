import { Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, textStyle } from "@/lib/email/styles";
import { formatPaise } from "@/lib/money";

export interface RefundEmailProps {
  brandName: string;
  orderNumber: string;
  amountPaise: number;
  processed: boolean;
}

export function RefundEmail(props: RefundEmailProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`Refund ${props.processed ? "processed" : "initiated"} for ${props.orderNumber}`}
    >
      <Text style={headingStyle}>
        Refund {props.processed ? "processed" : "initiated"}
      </Text>
      <Text style={textStyle}>
        A refund of {formatPaise(props.amountPaise)} for order {props.orderNumber} has
        been {props.processed ? "processed" : "initiated"}.
      </Text>
      <Text style={textStyle}>
        The time it takes to reflect depends on your bank — we can&apos;t promise a fixed
        timeline.
      </Text>
    </EmailLayout>
  );
}
