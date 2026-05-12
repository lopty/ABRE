import bcrypt from "bcrypt";
import { storage } from "./storage";

const ADMIN_EMAIL = "admin@albaselrealestate.ae";
const ADMIN_PASSWORD = "Admin@123";
const ORG_NAME = "Al Basel Real Estate Brokers";

export async function seedAdminAccount() {
  try {
    const existingUser = await storage.getUserByEmail(ADMIN_EMAIL);
    if (existingUser) {
      console.log("Admin account already exists, skipping seed.");
      return;
    }

    const existingOrg = await storage.getOrganizationByEmail(ADMIN_EMAIL);
    let organization;

    if (existingOrg) {
      organization = existingOrg;
      console.log("Organization already exists, using existing.");
    } else {
      organization = await storage.createOrganization({
        name: ORG_NAME,
        email: ADMIN_EMAIL,
        logo: "",
        plan: "enterprise",
        subscriptionStatus: "active",
        isTrialActive: false,
        memberLimit: 999,
      });
      console.log(`Organization "${ORG_NAME}" created.`);
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

    await storage.createUser({
      name: "Admin",
      email: ADMIN_EMAIL,
      passwordHash,
      role: "Admin",
      organizationId: organization.id,
      isOrganizationAccount: true,
      isActive: false,
      emailVerified: true,
    });

    console.log(`Admin account created: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
    console.log("Please change the admin password after first login.");
  } catch (error) {
    console.error("Failed to seed admin account:", error);
  }
}
