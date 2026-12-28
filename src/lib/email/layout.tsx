import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";

/**
 * Shared chrome for every transactional email (Build Spec Section 16.1):
 * brand colours/logo, responsive, consistent across templates. Individual
 * templates only supply the body content.
 */
export function EmailLayout({
  brandName,
  previewText,
  children,
}: {
  brandName: string;
  previewText: string;
  children: ReactNode;
}) {
  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Body
        style={{ backgroundColor: "#FAF3E8", fontFamily: "Arial, Helvetica, sans-serif" }}
      >
        <Container style={{ maxWidth: "560px", margin: "0 auto", padding: "24px 0" }}>
          <Section
            style={{
              backgroundColor: "#3B2314",
              padding: "20px 24px",
              borderRadius: "12px 12px 0 0",
            }}
          >
            <Heading as="h1" style={{ color: "#FAF3E8", fontSize: "20px", margin: 0 }}>
              {brandName}
            </Heading>
          </Section>
          <Section
            style={{
              backgroundColor: "#ffffff",
              padding: "24px",
              borderRadius: "0 0 12px 12px",
            }}
          >
            {children}
          </Section>
          <Hr style={{ borderColor: "#3B232420", margin: "24px 0 12px" }} />
          <Text style={{ color: "#1E141099", fontSize: "12px", textAlign: "center" }}>
            This is a transactional email about your order at {brandName}.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
