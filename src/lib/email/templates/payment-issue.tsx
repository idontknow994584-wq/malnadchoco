import { Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, textStyle } from "@/lib/email/styles";

export interface PaymentIssueProps {
  brandName: string;
  orderNumber: string;
  reason: string;
  adminUrl: string;
}

export function PaymentIssueEmail(props: PaymentIssueProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`Payment issue: ${props.orderNumber}`}
    >
      <Text style={headingStyle}>Payment needs review: {props.orderNumber}</Text>
      <Text style={textStyle}>{props.reason}</Text>
      <Text style={textStyle}>
        <a href={props.adminUrl}>Review in admin</a>
      </Text>
    </EmailLayout>
  );
}
