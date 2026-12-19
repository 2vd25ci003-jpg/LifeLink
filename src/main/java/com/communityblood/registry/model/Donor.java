package com.communityblood.registry.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "donors")
public class Donor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "donor_id")
    private Long donorId;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(name = "mobile", nullable = false, length = 15)
    private String mobile;

    @Enumerated(EnumType.STRING)
    @Column(name = "blood_group", nullable = false, length = 20)
    private BloodGroup bloodGroup;

    @Column(name = "village", nullable = false, length = 100)
    private String village;

    @Column(name = "email", length = 100)
    private String email;

    @JsonIgnore
    @Column(name = "password_hash", length = 128)
    private String passwordHash;

    @Column(name = "consent_to_contact", nullable = false)
    private boolean consentToContact;

    @JsonIgnore
    @Column(name = "latitude")
    private Double latitude;

    @JsonIgnore
    @Column(name = "longitude")
    private Double longitude;

    @Column(name = "share_location", nullable = false)
    private boolean shareLocation = false;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @PrePersist
    @PreUpdate
    private void enforceLocationPrivacy() {
        if (!this.shareLocation) {
            this.latitude = null;
            this.longitude = null;
        }
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }

    public Long getDonorId() { return donorId; }
    public Long getId() { return donorId; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getMobile() { return mobile; }
    public void setMobile(String mobile) { this.mobile = mobile; }

    public BloodGroup getBloodGroup() { return bloodGroup; }
    public void setBloodGroup(BloodGroup bloodGroup) { this.bloodGroup = bloodGroup; }

    public String getVillage() { return village; }
    public void setVillage(String village) { this.village = village; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public boolean isConsentToContact() { return consentToContact; }
    public void setConsentToContact(boolean consentToContact) { this.consentToContact = consentToContact; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public boolean isShareLocation() { return shareLocation; }
    public void setShareLocation(boolean shareLocation) {
        this.shareLocation = shareLocation;
        if (!shareLocation) {
            this.latitude = null;
            this.longitude = null;
        }
    }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
