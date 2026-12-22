import { describe, expect, it } from "vitest";
import type { AppError } from "../../src/shared/errors/app-error.js";
import { buildLead } from "../../src/modules/leads/leads.intake.js";

const meta = { ip: "203.0.113.5", userAgent: "vitest" };
const lead = (body: Record<string, unknown>) => {
  const r = buildLead(body, meta);
  if (r.spam) throw new Error("unexpected spam");
  return r.lead;
};

describe("buildLead", () => {
  it("maps the contact form and normalises the email", () => {
    const l = lead({ form: "contact", name: " Jane ", email: "Jane@Example.COM", phoneNo: "+1 555", subject: "Hi", message: "Hello", service: "Web Development" });
    expect(l).toMatchObject({ type: "contact", name: "Jane", email: "jane@example.com", phone: "+1 555", subject: "Hi", service: "Web Development" });
    expect(l.source).toBe("Website · /contact");
  });

  it("accepts the misspelled hippa form alias and alternate field names", () => {
    const l = lead({ form: "hippa-review", fullName: "Rae", workEmail: "rae@clinic.io", companyName: "Clinic", whereAreYou: "Live", helpWith: "Audit" });
    expect(l).toMatchObject({ type: "hipaa-review", name: "Rae", company: "Clinic", stage: "Live", message: "Audit", subject: "HIPAA compliance review", service: "HIPAA Compliance Review" });
  });

  it("builds structured details and a subject for the dedicated developer form", () => {
    const l = lead({
      form: "dedicated-developers", name: "Max", email: "max@co.io", teamType: "Dedicated Developer", role: "Frontend", tech: "Next.js",
      developerLevel: "Senior", minPrice: "$4,400", maxPrice: "$6,160", skills: ["React", "Node"], additionalInfo: "No additional info provided.",
    });
    expect(l.subject).toBe("Dedicated Developer · Frontend · Next.js · Senior");
    expect(l.message).toBe("");
    expect(l.details).toContainEqual({ label: "Rate range", value: "$4,400 – $6,160/mo" });
    expect(l.details).toContainEqual({ label: "Must-have skills", value: "React, Node" });
  });

  it("silently flags honeypot submissions as spam", () => {
    expect(buildLead({ form: "contact", name: "Bot", email: "b@b.io", website: "http://spam" }, meta)).toEqual({ spam: true });
  });

  it("rejects unknown forms and missing or invalid fields with 422", () => {
    const fail = (body: unknown) => {
      try {
        buildLead(body, meta);
      } catch (e) {
        return e as AppError;
      }
      throw new Error("expected an error");
    };
    expect(fail({ form: "newsletter", name: "a", email: "a@b.io" }).details).toEqual({ fields: { form: expect.any(String) } });
    expect(fail({ form: "contact", email: "nope" }).details).toEqual({ fields: { name: "Name is required", email: "Email is not valid" } });
    expect(fail({ form: "contact", name: "x".repeat(121), email: "a@b.io" }).status).toBe(422);
    expect(fail([]).status).toBe(400);
  });
});
