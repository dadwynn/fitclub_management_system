-- Drop existing tables so the script can be rerun from scratch.
DROP TABLE IF EXISTS MaintenanceRequest CASCADE;
DROP TABLE IF EXISTS Scheduled_in       CASCADE;
DROP TABLE IF EXISTS Equipment          CASCADE;
DROP TABLE IF EXISTS PTSession          CASCADE;
DROP TABLE IF EXISTS fitnessGoal        CASCADE;
DROP TABLE IF EXISTS healthMetric       CASCADE;
DROP TABLE IF EXISTS Room               CASCADE;
DROP TABLE IF EXISTS adminStaff         CASCADE;
DROP TABLE IF EXISTS Trainer            CASCADE;
DROP TABLE IF EXISTS Member             CASCADE;

--- Table creation
CREATE TABLE IF NOT EXISTS Member(
    member_id          INT             GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fname              VARCHAR(255)    NOT NULL,
    lname              VARCHAR(255)    NOT NULL,
    dob                DATE            NOT NULL,
    email              VARCHAR(255)    NOT NULL UNIQUE, 
    phone              VARCHAR(15)     NOT NULL UNIQUE,       
    lifting_experience VARCHAR(20)     CHECK (lifting_experience IN ('beginner', 'intermediate', 'advanced')), 
    gender             VARCHAR(2)      NOT NULL DEFAULT 'NA' CHECK (gender IN ('M', 'F', 'NA'))
);

CREATE TABLE IF NOT EXISTS Trainer(
    trainer_id   INT             GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fname        VARCHAR(255)    NOT NULL,
    lname        VARCHAR(255)    NOT NULL,
    email        VARCHAR(255)    NOT NULL UNIQUE, 
    phone        VARCHAR(15)     NOT NULL UNIQUE,
    shift_start  TIME NOT NULL,
    shift_end    TIME NOT NULL,
    
    CONSTRAINT valid_shift CHECK (shift_end > shift_start)
);

CREATE TABLE IF NOT EXISTS adminStaff(
    admin_id INT             GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fname    VARCHAR(255)    NOT NULL,
    lname    VARCHAR(255)    NOT NULL,
    email    VARCHAR(255)    NOT NULL UNIQUE, 
    phone    VARCHAR(15)     NOT NULL UNIQUE,
    role     VARCHAR(255)    NOT NULL
);

CREATE TABLE IF NOT EXISTS Room(
    room_id     INT             GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_name   VARCHAR(255)    NOT NULL UNIQUE    
);

CREATE TABLE IF NOT EXISTS healthMetric(
    metric_id   INT             GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id   INT             NOT NULL,
    recorded_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    weight      NUMERIC(4,1)    NOT NULL,  -- in lbs
    height      INT             NOT NULL, -- in inches

    FOREIGN KEY(member_id)
        REFERENCES Member(member_id) ON DELETE CASCADE, 

    CONSTRAINT valid_metrics CHECK (weight > 0 AND height > 0)
);

CREATE TABLE IF NOT EXISTS fitnessGoal(
    goal_id     INT         GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id   INT         NOT NULL,
    start_date  DATE        NOT NULL DEFAULT CURRENT_DATE,
    target_date DATE        NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'in progress' CHECK (status IN ('upcoming','in progress', 'achieved', 'abandoned')),
    description TEXT        NOT NULL, 

    FOREIGN KEY(member_id)
        REFERENCES Member(member_id) ON DELETE CASCADE ,

    CONSTRAINT valid_goal CHECK (target_date > start_date)
);

CREATE TABLE IF NOT EXISTS PTSession(
    session_id  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id   INT         NOT NULL,
    trainer_id  INT         NOT NULL,
    begin_at    TIMESTAMP   NOT NULL,
    end_at      TIMESTAMP   NOT NULL,
    description TEXT NOT NULL, 
    status      VARCHAR(20)  NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')), 

    FOREIGN KEY(member_id)
        REFERENCES Member(member_id) ON DELETE CASCADE,

    FOREIGN KEY(trainer_id)
        REFERENCES Trainer(trainer_id),

    CONSTRAINT valid_session CHECK (end_at > begin_at),

    -- session length is 30, 45 or 60 minutes
    CONSTRAINT valid_session_length CHECK (
        end_at - begin_at IN (INTERVAL '30 minutes', INTERVAL '45 minutes', INTERVAL '60 minutes')
    )
);

CREATE TABLE IF NOT EXISTS Equipment(
    equipment_id    INT          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id         INT          NOT NULL,
    name            VARCHAR(255) NOT NULL,
    status          VARCHAR(12)  NOT NULL DEFAULT 'functional' CHECK (status IN ('functional', 'out of order')), 

    FOREIGN KEY(room_id)
        REFERENCES Room(room_id)
);

CREATE TABLE IF NOT EXISTS Scheduled_in(
    session_id  INT PRIMARY KEY,
    room_id     INT NOT NULL,

    FOREIGN KEY(session_id)
        REFERENCES PTSession(session_id) ON DELETE CASCADE,

    FOREIGN KEY(room_id)
        REFERENCES Room(room_id)
);

CREATE TABLE IF NOT EXISTS MaintenanceRequest(
    request_id     INT          GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_id       INT          NOT NULL,
    equipment_id   INT          NOT NULL,
    issue          TEXT         NOT NULL,
    requested_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at    TIMESTAMP,
    repair_status  VARCHAR(20)  NOT NULL DEFAULT 'open' CHECK (repair_status IN ('open', 'in progress', 'resolved')),

    FOREIGN KEY(admin_id)
        REFERENCES adminStaff(admin_id),

    FOREIGN KEY(equipment_id)
        REFERENCES Equipment(equipment_id),

    CONSTRAINT valid_resolution CHECK (resolved_at > requested_at)
);

-- Trigger, View, Index Implementation

--prevent session overlap----
CREATE OR REPLACE FUNCTION check_PTSession()
returns TRIGGER
language plpgsql
AS
$$
DECLARE
    start       TIME;
    v_end         TIME;
    room_count  INT;
    busy_count  INT;
    room        INT;
    gap         INTERVAL := INTERVAL '5 minutes';

begin
    -- skippng over cancelled and completed session
    IF NEW.status != 'scheduled' THEN 
        RETURN NEW;
    END IF;

    -- ensuring trainer is within trainers shift
    SELECT shift_start, shift_end
    INTO start, v_end
    FROM Trainer
    WHERE trainer_id = NEW.trainer_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Trainer doesnt exist';
    END IF;

    IF NEW.begin_at::date != NEW.end_at::date
       OR NEW.begin_at::time < start
       OR NEW.end_at::time > v_end THEN
        RAISE EXCEPTION 'Session must be within the trainer''s shift';
    END IF;

    -- ensuring trainer or member session doesnt overlap
    IF EXISTS (
        SELECT 1 FROM PTSession p
        WHERE p.trainer_id = NEW.trainer_id
          AND p.session_id != NEW.session_id
          AND p.status != 'cancelled'
          AND p.begin_at < NEW.end_at + gap
          AND NEW.begin_at < p.end_at + gap
    ) THEN
        RAISE EXCEPTION 'Trainer already has a session during this time';
    END IF;

    IF EXISTS (
        SELECT 1 FROM PTSession p
        WHERE p.member_id = NEW.member_id
          AND p.session_id != NEW.session_id
          AND p.status != 'cancelled'
          AND p.begin_at < NEW.end_at + gap
          AND NEW.begin_at < p.end_at + gap
    ) THEN
        RAISE EXCEPTION 'You already have a session during this time';
    END IF;

    -- ensuring room is free during this time (accounts for sessions that havent been assigned a room yet)
    SELECT COUNT(*) INTO room_count FROM Room;

    SELECT COUNT(*) INTO busy_count
    FROM PTSession p
    WHERE p.session_id != NEW.session_id
      AND p.status != 'cancelled'
      AND p.begin_at < NEW.end_at + gap
      AND NEW.begin_at < p.end_at + gap;

    IF busy_count >= room_count THEN
        RAISE EXCEPTION 'No rooms available during this time';
    END IF;

    -- preventing rescheduling when room isnt free
    SELECT room_id INTO room
    FROM Scheduled_in
    WHERE session_id = NEW.session_id;

    IF FOUND AND EXISTS (
        SELECT 1
        FROM Scheduled_in s
        JOIN PTSession p ON p.session_id = s.session_id
        WHERE s.room_id = room
          AND s.session_id != NEW.session_id
          AND p.status != 'cancelled'
          AND p.begin_at < NEW.end_at + gap
          AND NEW.begin_at < p.end_at + gap
    ) THEN
        RAISE EXCEPTION 'Room is already booked at  new time';
    END IF;

    RETURN NEW;    
end;
$$;

CREATE TRIGGER trig_ptSession
    BEFORE INSERT OR UPDATE 
    ON PTSession 
    FOR EACH ROW
    EXECUTE PROCEDURE check_PTSession();


--- preventing room double booking --------
CREATE OR REPLACE FUNCTION check_booking()
returns TRIGGER
language plpgsql
AS
$$
DECLARE
    v_begin   TIMESTAMP;
    v_end     TIMESTAMP;
    v_status  VARCHAR(20);
    gap     INTERVAL := INTERVAL '5 minutes';

begin
    SELECT begin_at, end_at, status
    INTO v_begin, v_end, v_status
    FROM PTSession
    WHERE session_id = NEW.session_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Session does not exist';
    END IF;

    IF v_status = 'cancelled' THEN
        RAISE EXCEPTION 'Cannot assign a room to a cancelled session';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM Scheduled_in s
        JOIN PTSession p ON p.session_id = s.session_id
        WHERE s.room_id = NEW.room_id
          AND s.session_id != NEW.session_id
          AND p.status != 'cancelled'
          AND p.begin_at < v_end + gap
          AND v_begin < p.end_at + gap
    ) THEN
        RAISE EXCEPTION 'Room is already booked during this time';
    END IF;

    RETURN NEW;  
end;
$$;

CREATE TRIGGER trig_roomBooking
    BEFORE INSERT OR UPDATE 
    ON Scheduled_in 
    FOR EACH ROW
    EXECUTE PROCEDURE check_booking();


-- changing equipment status when MaintenanceRequest is created or resolved
CREATE OR REPLACE FUNCTION equipment_status_change()
returns TRIGGER
language plpgsql
AS
$$
begin
    -- status is 'out of order' as long as open request remains for equipment
    UPDATE Equipment
    SET status = CASE
        WHEN EXISTS (
            SELECT 1 FROM MaintenanceRequest m
            WHERE m.equipment_id = NEW.equipment_id
              AND m.repair_status <> 'resolved'
        ) THEN 'out of order'
        ELSE 'functional'
    END
    WHERE equipment_id = NEW.equipment_id;

    RETURN NEW;
end;
$$;

CREATE TRIGGER trig_equip_status
    AFTER INSERT OR UPDATE OF repair_status 
    ON MaintenanceRequest 
    FOR EACH ROW
    EXECUTE PROCEDURE equipment_status_change();


-- indexes for member lookup operation
-- case-insensitive name search: query with LOWER(fname) / LOWER(lname)
CREATE INDEX memberIdx
ON Member (LOWER(fname), LOWER(lname)); 



-- creating a view for user dashboard operation
CREATE VIEW member_dashboard AS
SELECT
    -- basic info
    m.member_id,
    m.fname,
    m.lname,
    m.email, 
    m.phone,           
    lifting_experience, 
	gender,
    EXTRACT(YEAR FROM AGE(NOW(), dob))::INT AS age,

    -- latest health metric
    hm.weight,
    hm.height,
    ROUND(703 * hm.weight / (hm.height * hm.height), 1) AS bmi,  -- lbs and inches
    hm.recorded_at,

    -- active goals
    (SELECT COUNT(*) FROM fitnessGoal g
     WHERE g.member_id = m.member_id
       AND g.status = 'in progress') AS active_goals,

    -- past session count
    (SELECT COUNT(*) FROM PTSession p
     WHERE p.member_id = m.member_id
       AND p.status = 'completed') AS past_sessions,

    -- upcoming sessions
    (SELECT COUNT(*) FROM PTSession p
     WHERE p.member_id = m.member_id
       AND p.status = 'scheduled'
       AND p.begin_at > NOW()) AS upcoming_sessions

FROM Member m
LEFT JOIN LATERAL (
    SELECT weight, height, recorded_at
    FROM healthMetric h
    WHERE h.member_id = m.member_id
    ORDER BY recorded_at DESC
    LIMIT 1
) hm ON TRUE;



SELECT * FROM member_dashboard;

SELECT p.session_id,
       p.begin_at,
       p.end_at,
       p.description,
       p.status,
       t.fname || ' ' || t.lname AS trainer_name
FROM PTSession p
INNER JOIN Trainer t ON t.trainer_id = p.trainer_id
ORDER BY
    CASE p.status
        WHEN 'scheduled' THEN 1
        WHEN 'completed' THEN 2
        WHEN 'cancelled' THEN 3
    END, trainer_name,
    p.begin_at;



SELECT * FROM fitnessGoal
GROUP BY status, goal_id
ORDER BY 
	CASE status
		WHEN 'in progress' THEN 1
		WHEN 'upcoming'  THEN 2
		WHEN 'achieved'  THEN 3
		WHEN 'abandoned' THEN 4
		ELSE 5
	END ASC


SELECT * FROM Member

SELECT * FROM healthMetric

SELECT * FROM member_dashboard

SELECT * FROM PTSession

SELECT trainer_id, fname || ' ' || lname AS trainer_name, shift_start, shift_end
FROM Trainer
ORDER BY trainer_id
