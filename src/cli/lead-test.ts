/*
 * Creates test leads with YOUR email through the real intake API (POST /api/v1/leads),
 * exactly as the website's forms would, so the admin's "Reply by email" can be tried end to end.
 *   npm run leads:test -- you@example.com              → one lead per form (contact, dedicated developer, HIPAA)
 *   npm run leads:test -- you@example.com contact      → only that form (contact | dev | hipaa)
 * The API must be running (npm run dev). Delete the test leads in the admin afterwards.
 */
import { env } from "../config/env.js";

const args = process.argv.slice(2);
const email = args.find((a) => a.includes("@"));
const only = args.find((a) => !a.includes("@"))?.toLowerCase();

const SUBMISSIONS: Record<string, Record<string, unknown>> = {
  contact: {
    form: "contact",
    name: "Test Contact",
    email,
    phoneNo: "+91 90000 00000",
    subject: "Test: website enquiry",
    message: "This is a test contact form submission to check email replies from the admin.",
    service: "Web Development",
  },
  dev: {
    form: "dedicated-developer",
    name: "Test Developer Request",
    email,
    phone: "+91 90000 00000",
    company: "Test Company",
    teamType: "Dedicated Developer",
    role: "Frontend",
    tech: "Next.js",
    developerLevel: "Senior",
    minPrice: "$3,000",
    maxPrice: "$5,000",
    startWindow: "Within 2 weeks",
    duration: "3–6 months",
    hoursPerMonth: "160",
    skills: ["React", "TypeScript"],
    additionalInfo: "Test quote request to check email replies from the admin.",
  },
  hipaa: {
    form: "hippa-review",
    fullName: "Test HIPAA Review",
    workEmail: email,
    companyName: "Test Health",
    whereAreYou: "Building an MVP",
    helpWith: "Test HIPAA review request to check email replies from the admin.",
  },
};

try {
  if (!email) throw new Error("Give your email:  npm run leads:test -- you@example.com");
  if (!env.LEADS_API_KEY) throw new Error("LEADS_API_KEY is not set in .env");
  const keys = only ? Object.keys(SUBMISSIONS).filter((k) => k === only) : Object.keys(SUBMISSIONS);
  if (!keys.length) throw new Error(`Unknown form "${only}". Use contact, dev or hipaa.`);
  const url = `http://localhost:${env.PORT}/api/v1/leads`;
  for (const key of keys) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": env.LEADS_API_KEY },
      body: JSON.stringify(SUBMISSIONS[key]),
    }).catch(() => {
      throw new Error(`The API is not running on ${url}. Start it with npm run dev.`);
    });
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    if (!res.ok) throw new Error(`${key}: ${res.status} ${body.error?.message ?? ""}`.trim());
    console.log(`✔ ${key} lead created for ${email}`);
  }
  console.log("Open Admin → Contact leads (click Refresh), open a test lead and use Reply by email.");
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  process.exitCode = 1;
}
