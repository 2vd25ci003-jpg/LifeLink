package com.communityblood.registry.dto;

import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.Donor;
import java.time.LocalDateTime;

/**
 * Public donor representation. Intentionally excludes exact GPS coordinates
 * (latitude and longitude) to protect donor location privacy.
 */
public record DonorResponse(
    Long id,
    Long donorId,
    String fullName,
    String mobile,
    BloodGroup bloodGroup,
    String village,
    String email,
    boolean consentToContact,
    boolean shareLocation,
    boolean active,
    LocalDateTime createdAt
) {
    public static DonorResponse from(Donor donor) {
        return new DonorResponse(
            donor.getDonorId(),
            donor.getDonorId(),
            donor.getFullName(),
            donor.getMobile(),
            donor.getBloodGroup(),
            donor.getVillage(),
            donor.getEmail(),
            donor.isConsentToContact(),
            donor.isShareLocation(),
            donor.isActive(),
            donor.getCreatedAt()
        );
    }
}
