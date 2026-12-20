import { describe, expect, it } from "vitest";
import { campaignOf, type CrmLead } from "@/lib/crm/erikscrm";

const lead = (extra: Record<string, unknown>): CrmLead => ({ id: "1", name: "x", phone: "+972500000000", ...extra }) as CrmLead;

describe("campaignOf", () => {
  it("reads the portal campaign first", () => {
    expect(campaignOf(lead({ campaign: { id: "c1", name: " נהגי חלוקה חולון " }, meta: { campaign_name: "פייסבוק" } }))).toBe("נהגי חלוקה חולון");
  });
  it("falls back to the Meta campaign, then UTM", () => {
    expect(campaignOf(lead({ campaign: null, meta: { campaign_name: "גבייה" } }))).toBe("גבייה");
    expect(campaignOf(lead({ facebook_meta: { campaign_name: "שליחים" } }))).toBe("שליחים");
    expect(campaignOf(lead({ utm_campaign: "accounting" }))).toBe("accounting");
    expect(campaignOf(lead({ attribution: { utm_campaign: "drivers" } }))).toBe("drivers");
  });
  it("is empty when there is none", () => {
    expect(campaignOf(lead({ source: "Facebook", campaign: null, meta: null }))).toBe("");
  });
});
