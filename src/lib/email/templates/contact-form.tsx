import { Text } from "@react-email/components";
import { EmailLayout } from "@/lib/email/layout";
import { headingStyle, textStyle } from "@/lib/email/styles";

export interface ContactFormEmailProps {
  brandName: string;
  name: string;
  email: string;
  message: string;
}

export function ContactFormEmail(props: ContactFormEmailProps) {
  return (
    <EmailLayout
      brandName={props.brandName}
      previewText={`Contact form message from ${props.name}`}
    >
      <Text style={headingStyle}>New contact form message</Text>
      <Text style={textStyle}>
        From: {props.name} ({props.email})
      </Text>
      <Text style={textStyle}>{props.message}</Text>
    </EmailLayout>
  );
}
