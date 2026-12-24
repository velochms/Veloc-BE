import { describe, expect, it } from "vitest";
import type { AppError } from "../../src/shared/errors/app-error.js";
import { buildLead } from "../../src/modules/leads/leads.intake.js";

const meta = { ip: "203.0.113.5", userAgent: "vitest" };
const lead = (body: Record<string, unknown>) => {
  const r = buildLead(body, meta);
  if (r.spam) throw new Error("unexpected spam");
  return r.lead;
};

/** A contact form submission that passes the website's own validation. */
const ok = { form: "contact", name: "Jane", email: "jane@co.io", phone: "+1 415 555 0134", service: "Other", subject: "Hello", message: "A message of ten+ chars" };

describe("buildLead", () => {
  it("maps the contact form and normalises the email", () => {
    const l = lead({ form: "contact", name: " Jane ", email: "Jane@Example.COM", phoneNo: "+1 415 555 0134", company: "", subject: "New site", message: "Hello, we need a quote.", service: "Web Development" });
    expect(l).toMatchObject({ type: "contact", name: "Jane", email: "jane@example.com", phone: "+1 415 555 0134", company: "", subject: "New site", service: "Web Development" });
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
    expect(fail({ ...ok, name: "", email: "nope" }).details).toEqual({ fields: { name: "Name is required", email: "Email is not valid" } });
    expect(fail({ ...ok, name: "x".repeat(121) }).status).toBe(422);
    expect(fail([]).status).toBe(400);
  });

  it("applies the contact form's own rules (company is the only optional field)", () => {
    const errors = (body: Record<string, unknown>) => {
      try {
        buildLead({ ...ok, ...body }, meta);
        return {};
      } catch (e) {
        return ((e as AppError).details as { fields: Record<string, string> }).fields;
      }
    };
    expect(errors({})).toEqual({});
    expect(errors({ company: "" })).toEqual({});
    expect(errors({ phone: "", service: "", subject: "", message: "" })).toEqual({
      phone: "Phone number is required", service: "Please select a service", subject: "Subject is required", message: "Message is required",
    });
    expect(errors({ phone: "call me" }).phone).toBe("Please enter a valid phone number");
    expect(errors({ phone: "+1 555 01" }).phone).toBe("Phone number must be at least 10 digits");
    expect(errors({ company: "x".repeat(101) }).company).toBe("Company name must not exceed 100 characters");
    expect(errors({ subject: "Hi" }).subject).toBe("Subject must be at least 3 characters");
    expect(errors({ message: "Too short" }).message).toBe("Message must be at least 10 characters");
    expect(errors({ message: "x".repeat(1001) }).message).toBe("Message must not exceed 1000 characters");
    // Other forms keep their own, looser rules.
    expect(() => buildLead({ form: "hipaa-review", name: "Rae", email: "rae@clinic.io" }, meta)).not.toThrow();
  });
});
