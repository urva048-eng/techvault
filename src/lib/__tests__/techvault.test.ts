import { afterEach, describe, expect, it } from "vitest";
import {
  ideaGeneratorOutputSchema,
  projectReviewerOutputSchema,
} from "@/lib/ai";
import {
  MAX_PROJECT_FILE_SIZE_BYTES,
  formatBytes,
  parseTagInput,
  validateProjectFile,
} from "@/lib/constants";
import { isAiConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import {
  aiRequestSchema,
  collaborationCreateSchema,
  projectPayloadSchema,
  reportCreateSchema,
  taskCreateSchema,
} from "@/lib/validation";

describe("TechVault constants & file validation", () => {
  it("validates allowed project file types and size limits", () => {
    expect(
      validateProjectFile({ name: "schematic.pdf", size: 2048 })
    ).toBeNull();
    expect(
      validateProjectFile({ name: "chassis.stl", size: 1024 * 1024 })
    ).toBeNull();
    expect(validateProjectFile({ name: "empty.pdf", size: 0 })).toContain(
      "empty"
    );
    expect(
      validateProjectFile({
        name: "huge.zip",
        size: MAX_PROJECT_FILE_SIZE_BYTES + 1,
      })
    ).toContain("exceeds");
    expect(validateProjectFile({ name: "payload.exe", size: 512 })).toContain(
      "not permitted"
    );
  });

  it("parses and deduplicates comma-separated tags", () => {
    expect(parseTagInput(" ROS2 , Python, ros2, Python, , KiCad ")).toEqual([
      "ROS2",
      "Python",
      "ros2",
      "KiCad",
    ]);
  });

  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1024 * 1024 * 2.5)).toBe("2.5 MB");
  });
});

describe("TechVault Zod request validation", () => {
  it("validates project payloads and rejects malformed URLs", () => {
    const ok = projectPayloadSchema.safeParse({
      title: "Autonomous Rover",
      tagline: "ROS2 campus delivery rover",
      description:
        "A modular rover using Jetson Orin Nano and LiDAR SLAM for autonomous campus navigation.",
      category: "Robotics & Mechatronics",
      difficulty: "Advanced",
      stage: "Prototype",
      status: "Looking for Team",
      tech_stack: ["ROS2", "Python"],
      looking_for_roles: ["Embedded Engineer"],
      repo_url: "https://github.com/example/rover",
    });
    expect(ok.success).toBe(true);

    const badUrl = projectPayloadSchema.safeParse({
      title: "Autonomous Rover",
      tagline: "ROS2 campus delivery rover",
      description:
        "A modular rover using Jetson Orin Nano and LiDAR SLAM for autonomous campus navigation.",
      category: "Robotics & Mechatronics",
      repo_url: "ftp://invalid-url",
    });
    expect(badUrl.success).toBe(false);
  });

  it("validates collaboration, task, report, and AI payloads", () => {
    const uuid = "11111111-1111-4111-8111-111111111111";
    expect(
      collaborationCreateSchema.safeParse({
        project_id: uuid,
        desired_role: "Firmware Lead",
        message: "I have 2 years of STM32 and FreeRTOS experience.",
      }).success
    ).toBe(true);

    expect(
      taskCreateSchema.safeParse({
        project_id: uuid,
        title: "Calibrate IMU sensor fusion",
        status: "in_progress",
        priority: "high",
      }).success
    ).toBe(true);

    expect(
      reportCreateSchema.safeParse({
        project_id: uuid,
        reason: "Broken or malicious external links",
        details: "Repository link redirects to spam.",
      }).success
    ).toBe(true);

    expect(
      aiRequestSchema.safeParse({
        feature: "idea_generator",
        field: "Embedded Systems & IoT",
        difficulty: "Intermediate",
        interests: "LoRaWAN solar monitoring",
      }).success
    ).toBe(true);
  });
});

describe("TechVault AI schemas & environment configuration", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("rejects placeholder env values in configuration helpers", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://your-project-id.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "your-supabase-anon-key";
    process.env.GEMINI_API_KEY = "your-gemini-api-key";
    expect(isSupabaseConfigured()).toBe(false);
    expect(isAiConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abcxyz.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "real-anon-key-token";
    process.env.GEMINI_API_KEY = "AIzaRealKeySample";
    expect(isSupabaseConfigured()).toBe(true);
    expect(isAiConfigured()).toBe(true);
  });

  it("validates structured AI output shapes", () => {
    expect(
      ideaGeneratorOutputSchema.safeParse({
        ideas: [
          {
            title: "Smart Grid Inverter Monitor",
            tagline: "ESP32 telemetry node for solar MPPT diagnostics",
            difficulty: "Intermediate",
            problemStatement: "Microgrids lack low-cost telemetry.",
            architectureOutline: "INA226 -> ESP32-S3 -> LoRaWAN -> Next.js",
            techStack: ["ESP32-S3", "KiCad", "Next.js"],
            neededRoles: ["Firmware Engineer", "Frontend Developer"],
            milestones: ["Design PCB", "Flash RTOS", "Deploy Dashboard"],
            estimatedWeeks: 10,
          },
        ],
      }).success
    ).toBe(true);

    expect(
      projectReviewerOutputSchema.safeParse({
        overallScore: 86,
        readinessLevel: "Strong Prototype",
        executiveSummary: "Well-scoped architecture with clear hardware bus.",
        strengths: ["Clear sensor selection"],
        technicalGaps: ["Needs bench thermal test plan"],
        actionableImprovements: ["Add unit tests for telemetry parser"],
        securityAndDocsChecklist: ["Rotate API keys in server env only"],
      }).success
    ).toBe(true);
  });
});
