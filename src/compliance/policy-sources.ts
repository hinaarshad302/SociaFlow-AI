export type SupportedPlatform =
  | "Instagram"
  | "Facebook"
  | "YouTube"
  | "LinkedIn"
  | "TikTok"
  | "X"
  | "Pinterest"
  | "Threads"
  | "Snapchat";

export type PolicyReference = {
  platform: SupportedPlatform;
  publisher: string;
  title: string;
  url: string;
  topics: string[];
  scopeNote: string;
};

export const SUPPORTED_PLATFORMS: SupportedPlatform[] = [
  "Instagram",
  "Facebook",
  "YouTube",
  "LinkedIn",
  "TikTok",
  "X",
  "Pinterest",
  "Threads",
  "Snapchat",
];

const META_REFERENCE: PolicyReference = {
  platform: "Instagram",
  publisher: "Meta",
  title: "Community Standards",
  url: "https://transparency.meta.com/policies/community-standards/",
  topics: ["authenticity", "safety", "privacy", "harassment", "regulated goods", "intellectual property"],
  scopeNote: "Meta's shared Community Standards apply to Instagram, Facebook and Threads. Check additional product, commerce and advertising rules where relevant.",
};

export const POLICY_REFERENCES: Record<SupportedPlatform, PolicyReference> = {
  Instagram: META_REFERENCE,
  Facebook: { ...META_REFERENCE, platform: "Facebook" },
  Threads: { ...META_REFERENCE, platform: "Threads" },
  YouTube: {
    platform: "YouTube",
    publisher: "Google / YouTube",
    title: "YouTube Community Guidelines",
    url: "https://www.youtube.com/howyout works/policies/community-guidelines/".replace("howyout works", "howyoutubeworks"),
    topics: ["harmful or dangerous content", "spam and deceptive practices", "regulated goods", "misinformation", "copyright"],
    scopeNote: "Community Guidelines are only one part of YouTube's rules; monetization, advertiser-friendly and copyright policies may also apply.",
  },
  LinkedIn: {
    platform: "LinkedIn",
    publisher: "LinkedIn",
    title: "Professional Community Policies",
    url: "https://www.linkedin.com/legal/professional-community-policies",
    topics: ["professional conduct", "harassment", "misinformation", "authenticity", "spam"],
    scopeNote: "Review LinkedIn's User Agreement and any applicable advertising or product-specific terms as well.",
  },
  TikTok: {
    platform: "TikTok",
    publisher: "TikTok",
    title: "Community Guidelines",
    url: "https://www.tiktok.com/community-guidelines/en",
    topics: ["integrity and authenticity", "regulated goods", "safety", "misinformation", "commercial disclosure"],
    scopeNote: "Commercial content, branded content and regional requirements may have additional rules.",
  },
  X: {
    platform: "X",
    publisher: "X",
    title: "X Rules",
    url: "https://help.x.com/en/rules-and-policies/x-rules",
    topics: ["authenticity", "spam and platform manipulation", "privacy", "abuse", "violent content"],
    scopeNote: "Additional X policies may apply to paid partnerships, synthetic media and specific content categories.",
  },
  Pinterest: {
    platform: "Pinterest",
    publisher: "Pinterest",
    title: "Community Guidelines",
    url: "https://policy.pinterest.com/en/community-guidelines",
    topics: ["safety", "misinformation", "commercial content", "spam", "intellectual property"],
    scopeNote: "Pinterest advertising and merchant policies can impose additional requirements.",
  },
  Snapchat: {
    platform: "Snapchat",
    publisher: "Snap Inc.",
    title: "Community Guidelines",
    url: "https://values.snap.com/policy/policy-community-guidelines",
    topics: ["safety", "illegal content", "harassment", "misinformation", "regulated goods"],
    scopeNote: "Snap's content, advertising and creator requirements may vary by product and region.",
  },
};

export const POLICY_CATALOG_METADATA = {
  cataloguedAt: "2026-12-27",
  verification: "official_reference_links_not_live_verified",
  note: "This catalog provides starting points to official policy pages. It does not fetch, archive, interpret or continuously monitor live policy text.",
} as const;

export function getPolicyReferences(platforms: SupportedPlatform[]) {
  return platforms.map((platform) => POLICY_REFERENCES[platform]);
}
