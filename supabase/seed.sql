-- ============================================================================
-- TechVault — Optional Sample Seed Helper
-- Run AFTER at least one student user has signed up in Supabase Auth!
-- Alternatively, signed-in users can click "Load Sample Projects" inside
-- the Dashboard or Admin panel to insert sample projects via the app API.
-- ============================================================================

do $$
declare
  first_user_id uuid;
begin
  select id into first_user_id from public.profiles order by created_at asc limit 1;

  if first_user_id is null then
    raise notice 'No profile found yet. Sign up at least one account in TechVault first, then re-run seed.sql.';
    return;
  end if;

  insert into public.projects (
    owner_id,
    title,
    tagline,
    description,
    problem_statement,
    architecture_notes,
    category,
    difficulty,
    stage,
    status,
    tech_stack,
    looking_for_roles,
    repo_url,
    is_featured
  ) values
  (
    first_user_id,
    'AeroSense Autonomous Agri-Drone',
    'Multispectral edge-AI quadcopter for early crop stress detection and precision irrigation.',
    'AeroSense combines a carbon-fiber PX4 airframe with an onboard Jetson Orin Nano running quantized NDVI anomaly segmentation to map irrigation deficits in real time without cloud latency.',
    'Smallholder farms lose up to 30% of yield to delayed fungal blight and uneven irrigation due to expensive satellite imagery subscriptions.',
    'Flight Controller: Pixhawk 6C (PX4) -> Companion Compute: Jetson Orin Nano via MAVLink/ROS2 Humble -> Dual Sony IMX219 RGB+NIR Sync -> TensorRT YOLOv8-seg pipeline -> Telemetry LoRa 915MHz downlink.',
    'Aerospace & Drones',
    'Advanced',
    'Prototype',
    'Looking for Team',
    array['ROS2', 'PX4', 'Jetson Orin', 'PyTorch', 'TensorRT', 'C++', 'MAVLink'],
    array['Flight Control Engineer', 'PCB / Power Electronics Designer', 'Computer Vision Engineer'],
    'https://github.com/techvault-open/aerosense-drone',
    true
  ),
  (
    first_user_id,
    'VoltGrid Micro-Inverter Telemetry Mesh',
    'Open-hardware ESP32-S3 solar inverter monitor with MPPT efficiency diagnostics and LoRaWAN gateway.',
    'A low-cost DIN-rail telemetry node sampling DC bus voltage, AC RMS waveforms, and thermal sensors at 2 kHz, publishing compressed diagnostic frames over LoRaWAN to a Next.js monitoring dashboard.',
    'Campus and rural microgrids lack affordable open-source diagnostics to catch MPPT drift and thermal derating before inverter failure.',
    'KiCad 4-layer isolated sensing PCB (INA226 + ZMPT101B + NTC) -> ESP32-S3 FreeRTOS ring buffer -> SX1262 LoRa radio -> MQTT/Timescale telemetry bridge.',
    'CleanTech & Energy',
    'Intermediate',
    'MVP',
    'Looking for Team',
    array['ESP32-S3', 'KiCad', 'FreeRTOS', 'LoRaWAN', 'TypeScript', 'PostgreSQL'],
    array['Embedded Firmware Engineer', 'Power Systems Analyst'],
    'https://github.com/techvault-open/voltgrid-mesh',
    true
  ),
  (
    first_user_id,
    'NeuroGrip Myoelectric Prosthetic Hand',
    '3D-printed tendon-driven bionic hand controlled via 4-channel surface EMG gesture classification.',
    'An open-source SLS/PETG prosthetic actuator system using brushless micro-servos and a real-time 1D-CNN EMG classifier running on STM32H7 at <12 ms inference latency.',
    'Commercial myoelectric prosthetics cost $20k+, pricing out university clinics and developing regions.',
    '4-ch Dry Ag/AgCl EMG AFE (ADS1299) -> STM32H743 CMSIS-NN classifier -> Dual-cable tendon routing -> 5-DOF compliant TPU fingertip force feedback.',
    'Biomedical Engineering',
    'Advanced',
    'Prototype',
    'Looking for Team',
    array['STM32', 'Embedded C', 'TinyML', 'SolidWorks', 'Python', 'KiCad'],
    array['Biomedical Signal Engineer', 'Mechanical CAD Designer'],
    'https://github.com/techvault-open/neurogrip-emg',
    true
  ),
  (
    first_user_id,
    'QuakeTwin Structural Health Digital Twin',
    'MEMS accelerometer array & physics-informed modal damping analyzer for campus footbridges.',
    'Deploys synchronized PoE MEMS vibration nodes along truss spans to compute real-time FFT natural frequency shifts and detect early bolt loosening or structural fatigue.',
    'Aging pedestrian bridges and lab structures rely on infrequent visual inspections instead of continuous modal health monitoring.',
    'ADXL355 20-bit MEMS nodes -> Raspberry Pi Compute Module 4 PTP time sync -> FastAPI + SciPy OMA pipeline -> WebGL 3D deflection twin.',
    'Civil & Structural',
    'Intermediate',
    'Concept',
    'Active',
    array['Python', 'SciPy', 'Raspberry Pi', 'Three.js', 'Next.js', 'Docker'],
    array['Structural Analyst', 'Frontend 3D Visualization Dev'],
    'https://github.com/techvault-open/quaketwin-shm',
    false
  )
  on conflict do nothing;
end $$;
