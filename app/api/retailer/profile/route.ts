import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRetailer } from "@/lib/auth/guard";
import { getActiveMoqOverride, getGlobalMoqRule } from "@/lib/moq";
import { detectStateFromAddress, formatRetailerAddressLine } from "@/lib/retailer-address";

export const dynamic = "force-dynamic";

function isPhoneFormat(value: string): boolean {
  const digitsOnly = value.replace(/[\s\-()]/g, "");
  return /^\+?\d{7,15}$/.test(digitsOnly);
}

function normalizePhone(value: string): string {
  const trimmed = value.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

const updateProfileSchema = z
  .object({
    applicantName: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(120, "Name must be 120 characters or fewer"),
    gstin: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((value) => (value ? value.toUpperCase() : null))
      .refine(
        (value) => !value || /^[0-9A-Z]{15}$/.test(value),
        "GSTIN must be exactly 15 letters and numbers"
      ),
    pan: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((value) => (value ? value.toUpperCase() : null))
      .refine(
        (value) => !value || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value),
        "Enter a valid PAN, e.g. ABCDE1234F"
      ),
    whatsapp: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((value) => (value ? value : null))
      .refine(
        (value) => !value || isPhoneFormat(value),
        "Enter a valid WhatsApp number"
      )
      .transform((value) => (value ? normalizePhone(value) : null)),
    email: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((value) => (value ? value.toLowerCase() : null))
      .refine(
        (value) => !value || z.string().email().safeParse(value).success,
        "Enter a valid email address"
      ),
    billingAddress: z
      .string()
      .trim()
      .min(1, "Billing address is required")
      .max(500, "Billing address must be 500 characters or fewer"),
    sameAsBilling: z.boolean().optional().default(false),
    shippingAddress: z
      .string()
      .trim()
      .max(500, "Shipping address must be 500 characters or fewer")
      .optional(),
  })
  .refine(
    (data) => data.sameAsBilling || Boolean(data.shippingAddress && data.shippingAddress.length > 0),
    {
      message: "Shipping address is required",
      path: ["shippingAddress"],
    }
  );

async function buildRetailerProfileResponse(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { retailerProfile: true },
  });

  if (!user || !user.retailerProfile) {
    throw new Error("Wholesaler profile not found");
  }

  const retailerProfile = user.retailerProfile;

  const [addresses, override, globalRule, kyc] = await Promise.all([
    prisma.retailerAddress.findMany({
      where: { retailerProfileId: retailerProfile.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
    getActiveMoqOverride(prisma, retailerProfile.id),
    getGlobalMoqRule(prisma),
    prisma.kYCApplication.findFirst({
      where: { retailerProfileId: retailerProfile.id },
      orderBy: { submittedAt: "desc" },
      include: {
        documents: { orderBy: { uploadedAt: "asc" } },
        activities: { orderBy: { createdAt: "asc" } },
      },
    }),
  ]);

  const billing = addresses.find((a) => a.type === "billing") ?? addresses[0] ?? null;
  const shipping = addresses.find((a) => a.type === "shipping") ?? billing;

  const pickAddress = (a: typeof billing) =>
    a
      ? {
          street: a.street,
          area: a.area,
          city: a.city,
          state: a.state,
          stateCode: a.stateCode,
          pincode: a.pincode,
          landmark: a.landmark,
        }
      : null;

  const formattedBilling = formatRetailerAddressLine(billing);

  return {
    profile: {
      businessName: retailerProfile.businessName,
      applicantName: retailerProfile.applicantName,
      mobile: retailerProfile.mobile,
      whatsapp: retailerProfile.whatsapp,
      email: user.email ?? "",
      billingAddress: retailerProfile.billingAddress?.trim() || formattedBilling || null,
      gstin: retailerProfile.gstin,
      pan: retailerProfile.pan,
      businessType: retailerProfile.businessType,
      yearsInBusiness: retailerProfile.yearsInBusiness,
      status: retailerProfile.status,
    },
    moq: {
      requiredSets: override ? override.permittedMinSets : globalRule.minSets,
      overrideApplied: Boolean(override),
    },
    billingAddress: pickAddress(billing),
    shippingAddress: pickAddress(shipping),
    kyc: kyc
      ? {
          status: kyc.status,
          gstin: kyc.gstin,
          pan: kyc.pan,
          submittedAt: kyc.submittedAt,
          reviewedAt: kyc.reviewedAt,
          rejectionReason: kyc.rejectionReason,
          infoRequestNotes: kyc.infoRequestNotes,
          documents: kyc.documents.map((d) => ({
            id: d.id,
            type: d.documentType,
            name: d.originalFilename,
            sizeMb: Number((d.fileSize / (1024 * 1024)).toFixed(2)),
            uploadedAt: d.uploadedAt,
          })),
          activities: kyc.activities.map((a) => ({
            id: a.id,
            action: a.action,
            notes: a.notes,
            createdAt: a.createdAt,
          })),
        }
      : null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const guard = await requireRetailer(request);
    if ("error" in guard) {
      return NextResponse.json({ success: false, error: guard.error }, { status: guard.status });
    }

    const data = await buildRetailerProfileResponse(guard.user.id);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Wholesaler profile error:", error);
    return NextResponse.json(
      { success: false, error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}

function buildFreeTextAddressRecord(rawAddress: string) {
  const street = rawAddress.trim();
  const detected = detectStateFromAddress(street);
  return {
    street,
    area: null,
    city: "",
    state: detected.state,
    stateCode: detected.stateCode,
    pincode: "",
    landmark: null,
  };
}

export async function PATCH(request: NextRequest) {
  try {
    const guard = await requireRetailer(request);
    if ("error" in guard) {
      return NextResponse.json({ success: false, error: guard.error }, { status: guard.status });
    }

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid profile details." },
        { status: 400 }
      );
    }

    const { user, retailerProfile } = guard;
    const data = parsed.data;

    if (data.email && data.email !== user.email?.toLowerCase()) {
      const existingEmail = await prisma.user.findFirst({
        where: {
          email: data.email,
          id: { not: user.id },
        },
        select: { id: true },
      });
      if (existingEmail) {
        return NextResponse.json(
          { success: false, error: "This email address is already linked to another account." },
          { status: 409 }
        );
      }
    }

    if (data.gstin && data.gstin !== retailerProfile.gstin) {
      const existingGstin = await prisma.retailerProfile.findFirst({
        where: {
          gstin: data.gstin,
          id: { not: retailerProfile.id },
        },
        select: { id: true },
      });
      if (existingGstin) {
        return NextResponse.json(
          { success: false, error: "This GSTIN is already registered to another account." },
          { status: 409 }
        );
      }
    }

    const billingText = data.billingAddress.trim();
    const shippingText = data.sameAsBilling
      ? billingText
      : data.shippingAddress!.trim();
    const normalizedBilling = buildFreeTextAddressRecord(billingText);
    const normalizedShipping = buildFreeTextAddressRecord(shippingText);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          name: data.applicantName,
          email: data.email,
        },
      });

      await tx.retailerProfile.update({
        where: { id: retailerProfile.id },
        data: {
          applicantName: data.applicantName,
          gstin: data.gstin,
          pan: data.pan,
          whatsapp: data.whatsapp,
          billingAddress: billingText || null,
        },
      });

      const existingBilling = await tx.retailerAddress.findFirst({
        where: { retailerProfileId: retailerProfile.id, type: "billing" },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      });

      if (existingBilling) {
        await tx.retailerAddress.update({
          where: { id: existingBilling.id },
          data: {
            ...normalizedBilling,
            isDefault: true,
          },
        });
      } else {
        await tx.retailerAddress.create({
          data: {
            retailerProfileId: retailerProfile.id,
            type: "billing",
            ...normalizedBilling,
            isDefault: true,
          },
        });
      }

      const existingShipping = await tx.retailerAddress.findFirst({
        where: { retailerProfileId: retailerProfile.id, type: "shipping" },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      });

      if (existingShipping) {
        await tx.retailerAddress.update({
          where: { id: existingShipping.id },
          data: {
            ...normalizedShipping,
            isDefault: true,
          },
        });
      } else {
        await tx.retailerAddress.create({
          data: {
            retailerProfileId: retailerProfile.id,
            type: "shipping",
            ...normalizedShipping,
            isDefault: true,
          },
        });
      }
    });

    const updated = await buildRetailerProfileResponse(user.id);
    return NextResponse.json({
      success: true,
      message: "Profile updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("Update wholesaler profile error:", error);

    const prismaError = error as { code?: string; meta?: { target?: string[] } };
    if (prismaError?.code === "P2002") {
      const target = prismaError.meta?.target?.join(",") ?? "";
      const message = target.includes("email")
        ? "This email address is already linked to another account."
        : target.includes("gstin")
          ? "This GSTIN is already registered to another account."
          : "Duplicate value conflicts with an existing account.";
      return NextResponse.json({ success: false, error: message }, { status: 409 });
    }

    return NextResponse.json(
      { success: false, error: "Could not update your profile. Please try again." },
      { status: 500 }
    );
  }
}
