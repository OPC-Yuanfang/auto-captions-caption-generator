import LegalDoc from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

export default function RefundPolicyPage(props: NativeRouteProps) {
  return <LegalDoc {...props} slug="refund-policy" />;
}
