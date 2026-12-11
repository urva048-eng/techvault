import type { ProjectWithOwner } from "@/types/database";

export const CURATED_SHOWCASE_PROJECTS: ProjectWithOwner[] = [
  {
    id: "preview-aerosense-drone",
    owner_id: "preview-owner-1",
    title: "AeroSense Autonomous Agri-Drone",
    tagline:
      "Multispectral edge-AI quadcopter for early crop stress detection and precision irrigation.",
    description:
      "AeroSense combines a carbon-fiber PX4 airframe with an onboard Jetson Orin Nano running quantized NDVI anomaly segmentation to map irrigation deficits in real time without cloud latency.",
    problem_statement:
      "Smallholder farms lose up to 30% of yield to delayed fungal blight and uneven irrigation due to expensive satellite imagery subscriptions.",
    architecture_notes:
      "Pixhawk 6C (PX4) -> Companion Jetson Orin Nano via MAVLink/ROS2 Humble -> Dual Sony IMX219 RGB+NIR Sync -> TensorRT YOLOv8-seg pipeline -> Telemetry LoRa 915MHz downlink.",
    category: "Aerospace & Drones",
    difficulty: "Advanced",
    stage: "Prototype",
    status: "Looking for Team",
    tech_stack: ["ROS2", "PX4", "Jetson Orin", "PyTorch", "TensorRT", "C++"],
    looking_for_roles: [
      "Flight Control Engineer",
      "PCB Power Designer",
      "Computer Vision Engineer",
    ],
    repo_url: "https://github.com/techvault-open/aerosense-drone",
    demo_url: null,
    cover_image_url: null,
    is_featured: true,
    moderation_status: "approved",
    saves_count: 42,
    members_count: 4,
    created_at: "2026-11-18T10:00:00Z",
    updated_at: "2026-12-02T14:30:00Z",
    owner: {
      id: "preview-owner-1",
      full_name: "Amina Tariq",
      username: "amina_aero",
      avatar_url: null,
      university: "NUST Robotics & Aerospace Lab",
      major: "Mechatronics Engineering",
      is_verified: true,
    },
  },
  {
    id: "preview-voltgrid-mesh",
    owner_id: "preview-owner-2",
    title: "VoltGrid Micro-Inverter Telemetry Mesh",
    tagline:
      "Open-hardware ESP32-S3 solar inverter monitor with MPPT efficiency diagnostics and LoRaWAN gateway.",
    description:
      "A low-cost DIN-rail telemetry node sampling DC bus voltage, AC RMS waveforms, and thermal sensors at 2 kHz, publishing compressed diagnostic frames over LoRaWAN to a Next.js monitoring dashboard.",
    problem_statement:
      "Campus and rural microgrids lack affordable open-source diagnostics to catch MPPT drift and thermal derating before inverter failure.",
    architecture_notes:
      "KiCad 4-layer isolated sensing PCB (INA226 + ZMPT101B + NTC) -> ESP32-S3 FreeRTOS ring buffer -> SX1262 LoRa radio -> MQTT/PostgreSQL telemetry bridge.",
    category: "CleanTech & Energy",
    difficulty: "Intermediate",
    stage: "MVP",
    status: "Looking for Team",
    tech_stack: ["ESP32-S3", "KiCad", "FreeRTOS", "LoRaWAN", "TypeScript"],
    looking_for_roles: ["Embedded Firmware Engineer", "Power Systems Analyst"],
    repo_url: "https://github.com/techvault-open/voltgrid-mesh",
    demo_url: null,
    cover_image_url: null,
    is_featured: true,
    moderation_status: "approved",
    saves_count: 31,
    members_count: 3,
    created_at: "2026-11-24T09:00:00Z",
    updated_at: "2026-12-05T11:20:00Z",
    owner: {
      id: "preview-owner-2",
      full_name: "Daniel Okafor",
      username: "daniel_power",
      avatar_url: null,
      university: "Delft University of Technology",
      major: "Electrical Power Engineering",
      is_verified: true,
    },
  },
  {
    id: "preview-neurogrip-emg",
    owner_id: "preview-owner-3",
    title: "NeuroGrip Myoelectric Prosthetic Hand",
    tagline:
      "3D-printed tendon-driven bionic hand controlled via 4-channel surface EMG gesture classification.",
    description:
      "An open-source SLS/PETG prosthetic actuator system using brushless micro-servos and a real-time 1D-CNN EMG classifier running on STM32H7 at <12 ms inference latency.",
    problem_statement:
      "Commercial myoelectric prosthetics cost $20k+, pricing out university clinics and developing regions.",
    architecture_notes:
      "4-ch Dry Ag/AgCl EMG AFE (ADS1299) -> STM32H743 CMSIS-NN classifier -> Dual-cable tendon routing -> 5-DOF compliant TPU fingertip force feedback.",
    category: "Biomedical Engineering",
    difficulty: "Advanced",
    stage: "Prototype",
    status: "Looking for Team",
    tech_stack: ["STM32", "Embedded C", "TinyML", "SolidWorks", "Python"],
    looking_for_roles: ["Biomedical Signal Engineer", "Mechanical CAD Designer"],
    repo_url: "https://github.com/techvault-open/neurogrip-emg",
    demo_url: null,
    cover_image_url: null,
    is_featured: true,
    moderation_status: "approved",
    saves_count: 58,
    members_count: 5,
    created_at: "2026-11-29T16:15:00Z",
    updated_at: "2026-12-08T08:45:00Z",
    owner: {
      id: "preview-owner-3",
      full_name: "Sofia Chen",
      username: "sofia_biomed",
      avatar_url: null,
      university: "Georgia Institute of Technology",
      major: "Biomedical Engineering",
      is_verified: true,
    },
  },
];
