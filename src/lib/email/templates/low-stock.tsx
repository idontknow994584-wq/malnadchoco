import { Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, textStyle } from "@/lib/email/styles";

export interface LowStockProps {
  brandName: string;
  productName: string;
  variantName: string;
  stockQuantity: number;
  threshold: number;
  adminUrl: string;
}

export function LowStockEmail(props: LowStockProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`Low stock: ${props.productName}`}
    >
      <Text style={headingStyle}>Low stock alert</Text>
      <Text style={textStyle}>
        {props.productName} ({props.variantName}) has fallen to {props.stockQuantity}{" "}
        units, at or below its threshold of {props.threshold}.
      </Text>
      <Text style={textStyle}>
        <a href={props.adminUrl}>Manage inventory</a>
      </Text>
    </EmailLayout>
  );
}
