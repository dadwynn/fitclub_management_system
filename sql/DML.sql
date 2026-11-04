
-- ---------- Member (7) ----------
INSERT INTO Member (fname, lname, dob, email, phone, lifting_experience, gender) VALUES
('Olivia',  'Martin',   '1998-04-12', 'olivia.martin@gmail.com',  '613-555-0101', 'beginner',     'F'),
('Liam',    'Tremblay', '1992-09-30', 'liam.tremblay@hotmail.com',  '613-555-0102', 'intermediate', 'M'),
('Emma',    'Roy',      '2001-01-22', 'emma.roy@gmail',       '613-555-0103', 'advanced',     'F'),
('Noah',    'Gagnon',   '1985-06-08', 'noah.gagnon@gmail.com',    '613-555-0104', 'beginner',     'M'),
('Ava',     'Bouchard', '1995-11-15', 'ava.bouchard@gmail.com',   '613-555-0105', 'beginner',  'NA'),
('Ethan',   'Cote',     '1979-03-03', 'ethan.cote@gmail.com',     '613-555-0106', 'intermediate', 'M'),
('Sophia',  'Pelletier','2003-07-19', 'sophia.pelletier@gmail.com','613-555-0107', 'advanced',    'F');


-- ---------- Trainer (5) ----------
INSERT INTO Trainer (fname, lname, email, phone, shift_start, shift_end) VALUES
('Marcus', 'Reid',    'marcus.reid@fitclub.com',    '613-555-0201', '10:00', '18:00'),
('Priya',  'Shah',    'priya.shah@fitclub.com',     '613-555-0202', '06:00', '14:00'),
('Daniel', 'Okafor',  'daniel.okafor@fitclub.com',  '613-555-0203', '09:00', '17:00'),
('Chloe',  'Leblanc', 'chloe.leblanc@fitclub.com',  '613-555-0204', '13:00', '21:00'),
('Jordan', 'Kim',     'jordan.kim@fitclub.com',     '613-555-0205', '16:00', '23:59');


-- ---------- adminStaff (5) ----------
INSERT INTO adminStaff (fname, lname, email, phone, role) VALUES
('Grace',  'Wilson',  'grace.wilson@fitclub.com',  '613-555-0301', 'General Manager'),
('Henry',  'Nguyen',  'henry.nguyen@fitclub.com',  '613-555-0302', 'Front Desk'),
('Isabel', 'Fortin',  'isabel.fortin@fitclub.com', '613-555-0303', 'Facilities Manager'),
('Kevin',  'Murphy',  'kevin.murphy@fitclub.com',  '613-555-0304', 'Maintenance Coordinator'),
('Leah',   'Dubois',  'leah.dubois@fitclub.com',   '613-555-0305', 'Scheduling Coordinator');


-- ---------- Room (6) ----------
INSERT INTO Room (room_name) VALUES
('Strength Zone'),
('Cardio Theather'),
('Studio A'),
('Studio B'),
('Functional Training Area'),
('Stretch & Recovery Room');


-- ---------- healthMetric (16, at least 1 per member) ----------
INSERT INTO healthMetric (member_id, recorded_at, weight, height) VALUES
(1, '2026-08-01 09:15', 142.0, 65),
(1, '2026-09-01 09:10', 139.5, 65),
(1, '2026-10-01 09:05', 137.2, 65),
(2, '2026-08-15 18:30', 188.4, 71),
(2, '2026-10-15 18:20', 184.0, 71),
(3, '2026-09-05 07:45', 128.6, 63),
(3, '2026-10-05 07:40', 129.8, 63),
(4, '2026-07-20 12:00', 221.3, 70),
(4, '2026-08-20 12:05', 215.7, 70),
(4, '2026-09-20 12:10', 210.1, 70),
(4, '2026-10-20 12:00', 206.4, 70),
(5, '2026-10-10 16:00', 155.0, 66),
(6, '2026-09-12 06:30', 176.9, 69),
(6, '2026-10-12 06:35', 174.3, 69),
(7, '2026-09-28 19:00', 119.4, 62),
(7, '2026-10-26 19:05', 121.0, 62);


-- ---------- fitnessGoal (10) ----------
INSERT INTO fitnessGoal (member_id, start_date, target_date, status, description) VALUES
(1, '2026-08-01', '2026-12-31', 'in progress', 'Reach 130 lbs'),
(1, '2026-08-01', '2026-10-01', 'achieved',    'Run 5 km without stopping'),
(2, '2026-08-15', '2027-02-15', 'in progress', 'Reach 175 lbs'),
(3, '2026-09-05', '2027-01-31', 'in progress', 'Squat 1.5x body weight'),
(4, '2026-07-20', '2027-03-01', 'in progress', 'Reach 190 lbs'),
(4, '2026-07-20', '2026-09-30', 'abandoned',   'Do a muscle-up'),
(5, '2026-11-15', '2027-02-28', 'upcoming',    'Complete a beginner strength program'),
(6, '2026-09-12', '2026-12-15', 'in progress', 'Lower resting heart rate to 60 bpm'),
(7, '2026-09-28', '2027-01-15', 'in progress', 'Gain 5 lbs of muscle'),
(7, '2026-06-01', '2026-09-01', 'achieved',    'Deadlift 185 lbs');


-- ---------- PTSession (10) ----------
INSERT INTO PTSession (member_id, trainer_id, begin_at, end_at, description, status) VALUES
(1, 2, '2026-10-05 07:00', '2026-10-05 07:45', 'Intro to free weights','completed'),
(4, 3, '2026-10-12 10:00', '2026-10-12 11:00', 'Fat-loss circuit training','completed'),
(2, 4, '2026-10-19 18:00', '2026-10-19 18:45', 'Upper body','completed'),
(6, 1, '2026-10-21 11:00', '2026-10-21 11:30', 'Cardio conditioning','cancelled'),
(3, 5, '2026-11-03 19:00', '2026-11-03 20:00', 'Squat technique and mobility','scheduled'),
(7, 5, '2026-11-03 20:05', '2026-11-03 20:50', 'Deadlift progression','scheduled'),
(1, 2, '2026-11-04 08:00', '2026-11-04 08:30', 'Progress check-in','scheduled'),
(4, 3, '2026-11-04 10:00', '2026-11-04 11:00', 'Lower body strength','scheduled'),
(5, 3, '2026-11-04 11:15', '2026-11-04 11:45', 'Beginner orientation','scheduled'),
(6, 4, '2026-11-05 14:00', '2026-11-05 14:45', 'Heart-rate zone training','scheduled');


-- ---------- Equipment (30, every room has at least one) ----------
-- All start as 'functional'; the maintenance trigger updates status below.
INSERT INTO Equipment (room_id, name) VALUES

(1, 'Squat Rack #1'), (1, 'Squat Rack #2'), (1, 'Olympic Barbell Set'), (1, 'Adjustable Bench #1'), (1, 'Dumbbell Rack 5-100 lb'), (1, 'Cable Machine'),

(2, 'Treadmill #1'), (2, 'Treadmill #2'), (2, 'Stairmaster'), (2, 'Elliptical #1'), (2, 'Rowing Machine #1'), (2, 'Stationary Bike #1'),

(3, 'Spin Bike #1'), (3, 'Spin Bike #2'), (3, 'Sound System'), (3, 'Step Platform Set'),

(4, 'Yoga Mat Set'), (4, 'Pilates Reformer #1'), (4, 'Pilates Reformer #2'), (4, 'Wall Mirror Panel'),

(5, 'Kettlebell Set'), (5, 'Battle Ropes'), (5, 'Plyo Box Set'), (5, 'Sled Push Track'), (5, 'TRX Suspension Station'),

(6, 'Foam Roller Set'), (6, 'Massage Gun #1'), (6, 'Stretching Table'), (6, 'Resistance Band Set'), (6, 'Balance Ball Set');


-- ---------- Scheduled_in (5) ----------
INSERT INTO Scheduled_in (session_id, room_id) VALUES
(2, 5),   -- circuit training -> Functional Training Area
(5, 1),   -- squat technique -> Strength Zone
(6, 1),   -- deadlift -> Strength Zone
(8, 1),   -- lower body strength -> Strength Zone
(10, 2);  -- heart-rate training   -> Cardio Deck


-- ---------- MaintenanceRequest (5) ----------
INSERT INTO MaintenanceRequest (admin_id, equipment_id, issue, requested_at, resolved_at, repair_status) VALUES
(2, 8,  'Treadmill belt slipping at high speed','2026-10-20 08:30', NULL,'open'),
(3, 18, 'Reformer spring cracked','2026-10-22 14:10', NULL,'in progress'),
(4, 15, 'Left speaker crackling','2026-10-01 10:00', '2026-10-03 15:30', 'resolved'),
(3, 1,'Safety pin sticks when adjusting height','2026-10-15 09:45', '2026-10-16 11:00', 'resolved'),
(4, 13, 'Resistance knob not engaging','2026-10-27 17:20', NULL, 'open');

SELECT * FROM adminStaff
