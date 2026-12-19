-- Community Blood Donor Registry and Emergency Request System
-- MySQL 8+ Database Schema

CREATE DATABASE IF NOT EXISTS blood_donor_registry
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE blood_donor_registry;

-- 1. Donors Table
CREATE TABLE IF NOT EXISTS donors (
    donor_id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    mobile VARCHAR(15) NOT NULL,
    blood_group VARCHAR(20) NOT NULL,
    village VARCHAR(100) NOT NULL,
    email VARCHAR(100) NULL,
    password_hash VARCHAR(128) NULL,
    consent_to_contact TINYINT(1) NOT NULL DEFAULT 0,
    latitude DECIMAL(9, 6) NULL,
    longitude DECIMAL(9, 6) NULL,
    share_location TINYINT(1) NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_donors PRIMARY KEY (donor_id),
    CONSTRAINT chk_donors_blood_group CHECK (
        blood_group IN (
            'A_POSITIVE', 'A_NEGATIVE',
            'B_POSITIVE', 'B_NEGATIVE',
            'AB_POSITIVE', 'AB_NEGATIVE',
            'O_POSITIVE', 'O_NEGATIVE'
        )
    ),
    CONSTRAINT chk_donors_latitude CHECK (latitude IS NULL OR (latitude >= -90.0 AND latitude <= 90.0)),
    CONSTRAINT chk_donors_longitude CHECK (longitude IS NULL OR (longitude >= -180.0 AND longitude <= 180.0)),
    CONSTRAINT chk_donors_location_consent CHECK (
        (share_location = 0 AND latitude IS NULL AND longitude IS NULL)
        OR (share_location = 1)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_donors_search ON donors (active, consent_to_contact, blood_group, village);
CREATE INDEX idx_donors_location ON donors (active, consent_to_contact, share_location, latitude, longitude);

-- 2. Emergency Requests Table
CREATE TABLE IF NOT EXISTS emergency_requests (
    request_id BIGINT NOT NULL AUTO_INCREMENT,
    requester_name VARCHAR(100) NOT NULL,
    requester_mobile VARCHAR(15) NOT NULL,
    blood_group VARCHAR(20) NOT NULL,
    hospital_name VARCHAR(150) NOT NULL,
    location VARCHAR(150) NOT NULL,
    urgency VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    request_details VARCHAR(500) NULL,
    request_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    matched_donor_id BIGINT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_emergency_requests PRIMARY KEY (request_id),
    CONSTRAINT fk_emergency_requests_donor
        FOREIGN KEY (matched_donor_id) REFERENCES donors (donor_id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT chk_requests_blood_group CHECK (
        blood_group IN (
            'A_POSITIVE', 'A_NEGATIVE',
            'B_POSITIVE', 'B_NEGATIVE',
            'AB_POSITIVE', 'AB_NEGATIVE',
            'O_POSITIVE', 'O_NEGATIVE'
        )
    ),
    CONSTRAINT chk_requests_urgency CHECK (urgency IN ('NORMAL', 'URGENT', 'CRITICAL')),
    CONSTRAINT chk_requests_status CHECK (request_status IN ('PENDING', 'CONTACTED', 'FULFILLED', 'CANCELLED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_requests_status_blood ON emergency_requests (request_status, blood_group);
CREATE INDEX idx_requests_created_at ON emergency_requests (created_at);

-- 3. Blood Banks & Hospitals Table
CREATE TABLE IF NOT EXISTS blood_banks (
    bank_id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    facility_type VARCHAR(20) NOT NULL DEFAULT 'BLOOD_BANK',
    address VARCHAR(250) NOT NULL,
    city VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100) NULL,
    password_hash VARCHAR(128) NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,
    available_24x7 TINYINT(1) NOT NULL DEFAULT 1,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_blood_banks PRIMARY KEY (bank_id),
    CONSTRAINT chk_blood_banks_type CHECK (facility_type IN ('BLOOD_BANK', 'HOSPITAL')),
    CONSTRAINT chk_blood_banks_lat CHECK (latitude >= -90.0 AND latitude <= 90.0),
    CONSTRAINT chk_blood_banks_lon CHECK (longitude >= -180.0 AND longitude <= 180.0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_blood_banks_active_city ON blood_banks (active, facility_type, city);

-- 4. Donation History Table
CREATE TABLE IF NOT EXISTS donation_history (
    donation_id BIGINT NOT NULL AUTO_INCREMENT,
    donor_id BIGINT NULL,
    donor_name VARCHAR(100) NOT NULL,
    blood_group VARCHAR(20) NOT NULL,
    units_ml INT NOT NULL DEFAULT 350,
    hospital_name VARCHAR(150) NOT NULL,
    city VARCHAR(100) NOT NULL,
    donation_date DATE NOT NULL,
    certificate_code VARCHAR(40) NOT NULL,
    notes VARCHAR(300) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_donation_history PRIMARY KEY (donation_id),
    CONSTRAINT uq_donation_cert_code UNIQUE (certificate_code),
    CONSTRAINT fk_donation_donor
        FOREIGN KEY (donor_id) REFERENCES donors (donor_id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT chk_donation_units CHECK (units_ml >= 100 AND units_ml <= 1000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_donation_donor ON donation_history (donor_id, donation_date);
