-- Seed roles and 6 disaster response departments matching Android Role.kt & Department.kt

INSERT INTO roles (id, description) VALUES
  ('USER', 'Citizen / General User'),
  ('DEPARTMENT', 'Authorized Emergency Department Responder')
ON CONFLICT (id) DO NOTHING;

INSERT INTO departments (id, display_name, description) VALUES
  ('NDRF', 'NDRF Search & Rescue', 'National Disaster Response Force'),
  ('MEDICAL', 'Medical Response', 'Emergency Medical & Ambulance Services'),
  ('FIRE', 'Fire & Disaster', 'Fire Brigade & Hazard Containment'),
  ('POLICE', 'Police', 'Law Enforcement & Citizen Safety'),
  ('RAILWAY', 'Railway Commission', 'Railway Emergency & Accident Relief'),
  ('CIVIL', 'Civil Defence', 'Civil Defence & Community Evacuation')
ON CONFLICT (id) DO NOTHING;
