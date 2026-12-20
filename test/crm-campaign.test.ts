import { describe, expect, it } from "vitest";
import { campaignOf, type CrmLead } from "@/lib/crm/erikscrm";

const lead = (extra: Record<string, unknown>): CrmLead => ({ id: "1", name: "x", phone: "+972500000000", ...extra }) as CrmLead;

describe("campaignOf", () => {
  it("reads the lead's own campaign field", () => {
    expect(campaignOf(lead({ campaign_name: " נהגי חלוקה חולון " }))).toBe("נהגי חלוקה חולון");
    expect(campaignOf(lead({ campaign: "גבייה" }))).toBe("גבייה");
  });
  it("falls back to a custom field", () => {
    expect(campaignOf(lead({ custom_fields: { "קמפיין": "הנהלת חשבונות" } }))).toBe("הנהלת חשבונות");
  });
  it("is empty when there is none", () => {
    expect(campaignOf(lead({ source: "Facebook" }))).toBe("");
  });
});
