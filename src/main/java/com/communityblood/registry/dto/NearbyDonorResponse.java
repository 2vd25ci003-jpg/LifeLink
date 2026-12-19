package com.communityblood.registry.dto;

import com.communityblood.registry.model.BloodGroup;
import com.communityblood.registry.model.Donor;
import java.time.LocalDateTime;

/**
 * Public nearby donor search result. Exposes only approximate distance in km
 * and never exposes exact latitude or longitude coordinates.
 */
public record NearbyDonorResponse(
    Long id,
    Long donorId,
    String fullName,
    String mobile,
    BloodGroup bloodGroup,
    String village,
    boolean shareLocation,
    double distanceKm,
    LocalDateTime createdAt
) {
    public static NearbyDonorResponse from(Donor donor, double distanceKm) {
        double roundedDistance = Math.round(distanceKm * 10.0) / 10.0;
        return new NearbyDonorResponse(
            donor.getDonorId(),
            donor.getDonorId(),
            donor.getFullName(),
            donor.getMobile(),
            donor.getBloodGroup(),
            donor.getVillage(),
            donor.isShareLocation(),
            roundedDistance,
            donor.getCreatedAt()
        );
    }
}
