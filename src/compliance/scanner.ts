import {
  getPolicyReferences,
  POLICY_CATALOG_METADATA,
  type SupportedPlatform,
} from "./policy-sources";

export type FindingSeverity = "high" | "medium" | "low";

export type ComplianceFinding = {
  ruleId: string;
  category: string;
  severity: FindingSeverity;
  title: string;
  evidence: string;
  recommendation: string;
  platforms: SupportedPlatform[];
};

type Rule = {
  id: string;
  category: string;
  severity: FindingSeverity;
  title: string;
  pattern: RegExp;
  evidence: string;
  recommendation: string;
};

const RULES: Rule[] = [
  {
    id: "privacy.contact-details",
    category: "Privacy and personal data",
    severity: "high",
    title: "Possible personal contact information",
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|(?:\+?\d[\d .()\-]{8,}\d)/i,
    evidence: "The draft appears to contain an email address or phone-number-like sequence.",
    recommendation: "Confirm you have permission to publish this information. Remove personal contact details unless there is a clear, lawful reason to share them.",
  },
  {
    id: "claims.medical-guarantee",
    category: "Potentially misleading claims",
    severity: "high",
    title: "Absolute health or treatment claim",
    pattern: /\b(cure[sd]?|guaranteed?\s+(?:to\s+)?(?:heal|cure|treat)|100%\s+(?:safe|effective)|no\s+side\s+effects|instant\s+(?:weight\s+loss|cure))\b/i,
    evidence: "The wording may promise a medical outcome or make an absolute health claim.",
    recommendation: "Substantiate the claim with appropriate evidence and legal review. Avoid guarantees and do not imply diagnosis, treatment or prevention without authorization and support.",
  },
  {
    id: "claims.financial-guarantee",
    category: "Potentially misleading claims",
    severity: "high",
    title: "Guaranteed financial outcome",
    pattern: /\b(guaranteed?\s+(?:profit|returns?|income|earnings?)|risk[- ]free\s+(?:investment|returns?)|double\s+your\s+money)\b/i,
    evidence: "The wording appears to guarantee earnings, profits or investment returns.",
    recommendation: "Remove guaranteed-outcome language unless it is legally permitted and fully substantiated. Add required risk disclosures and obtain specialist review.",
  },
  {
    id: "integrity.fake-engagement",
    category: "Authenticity and platform manipulation",
    severity: "medium",
    title: "Artificial engagement or follower growth",
    pattern: /\b(buy\s+(?:real\s+)?followers|buy\s+likes|guaranteed\s+followers|engagement\s+pod|fake\s+reviews?|fake\s+likes?)\b/i,
    evidence: "The draft may promote artificial engagement, fake reviews or inauthentic growth.",
    recommendation: "Use genuine audience engagement. Remove offers or instructions that encourage fake followers, likes, reviews or coordinated manipulation.",
  },
  {
    id: "integrity.deceptive-scarcity",
    category: "Transparency and advertising",
    severity: "medium",
    title: "Urgency or scarcity claim needs evidence",
    pattern: /\b(only\s+\d+\s+left|last\s+chance|ends\s+in\s+\d+\s+minutes?|limited\s+stock|limited\s+time\s+only)\b/i,
    evidence: "The draft uses urgency or scarcity language that could mislead if it is not true.",
    recommendation: "Verify stock, deadline and offer terms before publishing. Include clear conditions and remove urgency claims that cannot be substantiated.",
  },
  {
    id: "rights.third-party-media",
    category: "Copyright and intellectual property",
    severity: "medium",
    title: "Third-party media or ownership should be confirmed",
    pattern: /\b(downloaded\s+from\s+(?:google|the\s+internet)|found\s+online|no\s+copyright|don't\s+own\s+the\s+rights|do\s+not\s+own\s+the\s+rights)\b/i,
    evidence: "The wording suggests media may have been sourced from elsewhere or rights may be unclear.",
    recommendation: "Confirm licenses, permissions, attribution requirements and model/property releases for every asset before use.",
  },
  {
    id: "disclosure.sponsorship",
    category: "Advertising and endorsements",
    severity: "low",
    title: "Possible sponsored or gifted endorsement",
    pattern: /\b(sponsored\s+by|paid\s+partnership|gifted\s+by|#ad\b|#sponsored\b)\b/i,
    evidence: "The draft appears to reference a paid, sponsored or gifted relationship.",
    recommendation: "Confirm the relationship is accurately disclosed and use the platform's applicable branded-content tools and local advertising disclosures.",
  },
];

export type ComplianceScanInput = {
  content: string;
  platforms: SupportedPlatform[];
  contentType?: string;
  region?: string;
};

export function scanContent(input: ComplianceScanInput) {
  const normalized = input.content.trim();
  const findings: ComplianceFinding[] = [];

  for (const rule of RULES) {
    if (rule.pattern.test(normalized)) {
      findings.push({
        ruleId: rule.id,
        category: rule.category,
        severity: rule.severity,
        title: rule.title,
        evidence: rule.evidence,
        recommendation: rule.recommendation,
        platforms: input.platforms,
      });
    }
  }

  const references = getPolicyReferences(input.platforms);
  const highCount = findings.filter((finding) => finding.severity === "high").length;
  const mediumCount = findings.filter((finding) => finding.severity === "medium").length;

  return {
    status: highCount > 0 ? "review_required" : findings.length > 0 ? "review_recommended" : "no_flags_detected",
    disclaimer: "This is an automated preliminary screen, not legal advice, a platform decision, or a guarantee of compliance. No flags does not mean content is approved or policy-compliant.",
    scan: {
      checkedAt: new Date().toISOString(),
      contentCharacters: normalized.length,
      contentType: input.contentType ?? "unspecified",
      region: input.region ?? "unspecified",
      platforms: input.platforms,
      findingsCount: findings.length,
      highRiskCount: highCount,
      mediumRiskCount: mediumCount,
      lowRiskCount: findings.length - highCount - mediumCount,
    },
    findings,
    policyReferences: references,
    policyCatalog: POLICY_CATALOG_METADATA,
    livePolicyFetchPerformed: false,
    contentStored: false,
  };
}
