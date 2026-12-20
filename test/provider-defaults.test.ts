import { describe, expect, it } from "vitest";
import { pickDefaults } from "@/lib/voice/provider-defaults";

describe("pickDefaults", () => {
  it("keeps dashboard-only switches and drops per-type and per-agent settings", () => {
    const out = pickDefaults({
      asr: { provider: "scribe_v3_live", background_voice_detection: true, keywords: ["x"] },
      turn: { turn_eagerness: "eager", turn_timeout: 5, noisy_environment_detection: true, soft_timeout_config: null },
      tts: { voice_id: "v" },
    });
    expect(out).toEqual({
      asr: { provider: "scribe_v3_live", background_voice_detection: true },
      turn: { noisy_environment_detection: true },
    });
  });

  it("returns nothing for an empty config", () => {
    expect(pickDefaults(undefined)).toEqual({});
    expect(pickDefaults({ turn: { turn_timeout: 7 } })).toEqual({});
  });
});
